import json
import os
import time
from typing import Any, Literal

from bson import ObjectId
from google import genai
from google.genai import types
from langchain_core.messages import AIMessage, BaseMessage, HumanMessage
from langchain_core.output_parsers import PydanticOutputParser
from langchain_core.prompts import ChatPromptTemplate, MessagesPlaceholder, PromptTemplate
from langchain_core.runnables import RunnableBranch, RunnableLambda, RunnableParallel
from pydantic import BaseModel, Field

from rag_engine import MongoVectorRAGStore


# --- CampusX Sec 3: Pydantic Structured Output Schemas ---
class IntentRoute(BaseModel):
    intent: Literal["policy_rag", "finance_ledger", "complaint_help"] = Field(
        description="policy_rag for bylaws/rules/timing/penalties, finance_ledger for bills/reserve/expenses, complaint_help for maintenance issues/SLA"
    )


class ChatAnswer(BaseModel):
    answer: str = Field(description="Clear, concise answer in INR (₹) in the EXACT same language/style as the user's question (English, Gujarati, Gujlish, Hindi, Hinglish, etc.)")
    detectedLanguage: str = Field(default="en-IN", description="BCP-47 voice code matching user language: 'en-IN', 'gu-IN', or 'hi-IN'")
    confidence: Literal["high", "medium", "low"] = Field(description="Confidence based on retrieved context")
    usedSources: list[str] = Field(default_factory=list, description="Exact sourceFile names cited")


class ComplaintTriage(BaseModel):
    category: Literal["Water", "Electricity", "Cleaning", "Security", "Lift", "Other"]
    priority: Literal["low", "medium", "high", "urgent"]
    sopAdvice: str = Field(description="1-sentence SLA/SOP guidance from retrieved documents")


class ExpenseAudit(BaseModel):
    verdict: Literal["VERIFIED", "WARNING", "UNCONTRACTED"]
    reason: str = Field(description="1-2 sentence audit comparing amount against contract cap and historical avg")
    citedSource: str = Field(default="None", description="Exact sourceFile name or None")


def _to_messages(history: list[dict[str, str]] | None) -> list[BaseMessage]:
    """CampusX Sec 2: Converts raw chat history dicts into LangChain HumanMessage/AIMessage."""
    msgs: list[BaseMessage] = []
    for item in (history or [])[-6:]:
        role = item.get("role")
        content = (item.get("content") or "").strip()
        if not content:
            continue
        msgs.append(HumanMessage(content=content) if role == "user" else AIMessage(content=content))
    return msgs


class SocietyLangChainService:
    """Pure CampusX LCEL Service: ChatPromptTemplate, MessagesPlaceholder, PydanticOutputParser, RunnableParallel & RunnableBranch."""

    def __init__(self, store: MongoVectorRAGStore) -> None:
        self.store = store
        api_key = os.getenv("AI_API_KEY") or os.getenv("my_api_key", "")
        self.client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=25000, retry_options=types.HttpRetryOptions(attempts=2)),
        )
        # CampusX Sec 4: RunnableLambda wrapping Gemini + PydanticOutputParser
        self.llm = RunnableLambda(self._call_gemini)
        self.intent_parser = PydanticOutputParser(pydantic_object=IntentRoute)
        self.chat_parser = PydanticOutputParser(pydantic_object=ChatAnswer)
        self.complaint_parser = PydanticOutputParser(pydantic_object=ComplaintTriage)
        self.audit_parser = PydanticOutputParser(pydantic_object=ExpenseAudit)

    def _call_gemini(self, prompt_value: Any) -> str:
        text = prompt_value.to_string() if hasattr(prompt_value, "to_string") else str(prompt_value)
        return self.client.interactions.create(model="gemini-3.1-flash-lite", input=text).output_text or ""

    def _live_ledger(self, user_id: str, user_role: str) -> dict[str, Any]:
        db = self.store.db
        paid = list(db["bills"].find({"status": "paid"}, {"totalPaid": 1}))
        expenses = list(db["expenses"].find({}, {"title": 1, "category": 1, "amount": 1, "vendorName": 1}))
        collected = sum(b.get("totalPaid", 0) for b in paid)
        spent = sum(e.get("amount", 0) for e in expenses)

        b_filter = {} if user_role == "admin" else ({"resident": ObjectId(user_id)} if ObjectId.is_valid(user_id) else {})
        bills = list(db["bills"].find(b_filter).sort("createdAt", -1).limit(8))
        comps = list(db["complaints"].find(b_filter).sort("createdAt", -1).limit(6))
        return {
            "fundSummary": {"collectedINR": collected, "spentINR": spent, "availableReserveINR": collected - spent},
            "bills": [f"{b.get('title')} ({b.get('flatNumber')}): ₹{b.get('amount')} [{b.get('status')}]" for b in bills],
            "expenses": [f"{e.get('title')} [{e.get('category')}] {e.get('vendorName') or 'Vendor'}: ₹{e.get('amount')}" for e in expenses[-6:]],
            "complaints": [f"{c.get('title')} [{c.get('category')}/{c.get('priority')}] {c.get('status')}" for c in comps],
        }

    def hybrid_rag_chat(
        self,
        message: str,
        user_id: str,
        user_role: str,
        user_name: str = "",
        history: list[dict[str, str]] | None = None,
    ) -> dict[str, Any]:
        # CampusX Sec 4: RunnableParallel fetches live MongoDB ledger AND vector PDF chunks simultaneously
        fetch_context = RunnableParallel(
            ledger=RunnableLambda(lambda x: self._live_ledger(x["user_id"], x["user_role"])),
            rag=RunnableLambda(lambda x: self.store.retrieve(query=x["message"], user_role=x["user_role"], top_k=5)),
        )
        ctx = fetch_context.invoke({"message": message, "user_id": user_id, "user_role": user_role})
        live_ledger = ctx["ledger"]
        chunks, retrieval_method = ctx["rag"]
        doc_context = "\n\n".join(
            f"[Source: {c['sourceFile']} | Page {c['page']} | Score {c.get('score', 0)}]\n{c['text']}" for c in chunks
        ) or "No society documents indexed yet."

        # CampusX Sec 4: RunnableBranch routes prompt style by intent (multilingual word-safe routing)
        intent_branch = RunnableBranch(
            (lambda q: any(w in q.lower().split() for w in ("₹", "rs", "rupee", "rupees", "bill", "bills", "due", "dues", "reserve", "expense", "expenses", "balance", "paid", "spend", "spending", "audit", "cap", "ketlu", "kitna", "kharch", "baki", "paise", "rupia", "rupiya")), RunnableLambda(lambda _: "FINANCE AUDIT MODE: Focus on exact INR numbers from LIVE LEDGER & contract rules.")),
            (lambda q: any(w in q.lower().split() for w in ("complaint", "complaints", "lift", "water", "electric", "electricity", "stuck", "leak", "sla", "broken", "pani", "bijli", "farayad", "shikayat")), RunnableLambda(lambda _: "COMPLAINT SLA MODE: Mention category SLA, rescue/safety steps, and open tickets.")),
            RunnableLambda(lambda _: "POLICY RAG MODE: Answer precisely from official society documents & chat history."),
        )
        mode_hint = intent_branch.invoke(message)

        # CampusX Sec 2: ChatPromptTemplate + MessagesPlaceholder (Multi-Turn Memory + Multilingual!)
        prompt = ChatPromptTemplate.from_messages([
            (
                "system",
                "You are SocietyAI, a warm, concise residential society copilot using INR (₹).\n"
                "{mode_hint}\n"
                "Language Rule: Automatically detect the user's exact language and script (English, Gujarati script, Roman Gujlish like 'ketlu che balance', Hindi script, Roman Hinglish). Reply STRICTLY in that exact same language and script style, naturally and concisely for voice playback. Set detectedLanguage to 'gu-IN', 'hi-IN', or 'en-IN'.\n"
                "Rules: Ground answers ONLY in LIVE LEDGER and SOCIETY DOCUMENTS. Never invent rules; if missing, politely state in the user's language that it is not found in the official society documents.\n"
                "User: {user_name} (Role: {user_role})\n"
                "LIVE LEDGER: {live_ledger}\n"
                "SOCIETY DOCUMENTS:\n{doc_context}\n"
                "{format_instructions}",
            ),
            MessagesPlaceholder(variable_name="history"),
            ("human", "{question}"),
        ]).partial(format_instructions=self.chat_parser.get_format_instructions())

        chain = prompt | self.llm | self.chat_parser
        try:
            parsed: ChatAnswer = chain.invoke({
                "mode_hint": mode_hint,
                "user_name": user_name or "Member",
                "user_role": user_role,
                "live_ledger": json.dumps(live_ledger, separators=(",", ":")),
                "doc_context": doc_context,
                "history": _to_messages(history),
                "question": message,
            })
            reply, detected_lang, confidence, used = parsed.answer, parsed.detectedLanguage or "en-IN", parsed.confidence, set(parsed.usedSources)
        except Exception as exc:
            fund = live_ledger["fundSummary"]
            snips = "\n".join(f"• [{c['sourceFile']} p.{c['page']}]: {c['text'][:160].replace(chr(10), ' ')}..." for c in chunks[:2])
            reply = f"Gemini is temporarily busy ({type(exc).__name__}), live retrieval summary:\n• Reserve: ₹{fund['availableReserveINR']} (Collected: ₹{fund['collectedINR']}, Spent: ₹{fund['spentINR']})\n{snips}"
            detected_lang, confidence, used = "en-IN", "low", set()

        citations = [
            {
                "sourceFile": c["sourceFile"],
                "page": c["page"],
                "score": round(float(c.get("score", 0)), 3),
                "snippet": c["text"][:150].replace("\n", " ") + ("..." if len(c["text"]) > 150 else ""),
            }
            for c in chunks
            if (not used or c["sourceFile"] in used) and float(c.get("score", 0)) >= 0.25
        ]
        return {"reply": reply, "detectedLanguage": detected_lang, "confidence": confidence, "citations": citations, "retrievalMethod": retrieval_method, "routeMode": mode_hint.split(":")[0]}

    def analyze_complaint(self, title: str, description: str, block_name: str = "", user_role: str = "resident") -> dict[str, Any]:
        chunks, _ = self.store.retrieve(query=f"{title} {description}", user_role=user_role, top_k=2)
        sop_text = "\n".join(f"[{c['sourceFile']} p.{c['page']}]: {c['text']}" for c in chunks) or "None"

        prompt = PromptTemplate(
            template="Classify this residential society complaint and extract 1-sentence SOP/SLA advice.\nTitle: {title}\nDescription: {description}\nSOP Snippets:\n{sop_text}\n{format_instructions}",
            input_variables=["title", "description", "sop_text"],
            partial_variables={"format_instructions": self.complaint_parser.get_format_instructions()},
        )
        try:
            res: ComplaintTriage = (prompt | self.llm | self.complaint_parser).invoke({"title": title, "description": description, "sop_text": sop_text})
            category, priority, sop_advice = res.category, res.priority, res.sopAdvice
        except Exception:
            tl = f"{title} {description}".lower()
            category = "Lift" if ("lift" in tl or "elevator" in tl) else "Water" if ("water" in tl or "leak" in tl) else "Electricity" if ("power" in tl or "light" in tl) else "Security" if ("gate" in tl or "guard" in tl) else "Cleaning" if ("clean" in tl or "garbage" in tl) else "Other"
            priority = "urgent" if any(w in tl for w in ("stuck", "fire", "burst", "urgent")) else "medium"
            sop_advice = chunks[0]["text"][:140].replace("\n", " ") if chunks else ""

        dup_q: dict[str, Any] = {"category": category, "status": {"$in": ["Pending", "In Progress"]}}
        if block_name:
            dup_q["blockName"] = block_name
        return {"category": category, "priority": priority, "sopAdvice": sop_advice, "activeSimilarInBlock": self.store.db["complaints"].count_documents(dup_q)}

    def audit_expense(self, title: str, category: str, amount: float, vendor_name: str = "") -> dict[str, Any]:
        hist = list(self.store.db["expenses"].find({"category": category}, {"amount": 1}))
        avg_spend = round(sum(h.get("amount", 0) for h in hist) / len(hist), 2) if hist else 0.0
        chunks, method = self.store.retrieve(query=f"{title} {category} {vendor_name} approved contract cap price", user_role="admin", top_k=3)
        contract_ctx = "\n\n".join(f"[{c['sourceFile']} p.{c['page']}]: {c['text']}" for c in chunks) or "None"

        prompt = PromptTemplate(
            template="Anti-Scam Society Auditor: compare ₹{amount} against vendor contracts & category avg ₹{avg_spend}.\nExpense: {title} | Category: {category} | Vendor: {vendor_name}\nContracts:\n{contract_ctx}\n{format_instructions}",
            input_variables=["title", "category", "vendor_name", "amount", "avg_spend", "contract_ctx"],
            partial_variables={"format_instructions": self.audit_parser.get_format_instructions()},
        )
        try:
            res: ExpenseAudit = (prompt | self.llm | self.audit_parser).invoke({
                "title": title, "category": category, "vendor_name": vendor_name or "Unspecified",
                "amount": amount, "avg_spend": avg_spend, "contract_ctx": contract_ctx,
            })
            verdict, reason = res.verdict, res.reason
        except Exception:
            verdict = "WARNING" if (avg_spend and amount > avg_spend * 1.25) else "VERIFIED" if chunks else "UNCONTRACTED"
            reason = f"Compared ₹{amount} against {category} avg ₹{avg_spend} and {len(chunks)} contract chunk(s)."

        return {
            "verdict": verdict,
            "reason": reason,
            "historicalAvgINR": avg_spend,
            "retrievalMethod": method,
            "citations": [{"sourceFile": c["sourceFile"], "page": c["page"], "score": c.get("score", 0)} for c in chunks if float(c.get("score", 0)) >= 0.25],
        }

    def run_eval_benchmark(self) -> dict[str, Any]:
        suite = [
            {"q": "What is the late fee for overdue maintenance bills?", "k": "100"},
            {"q": "Can a resident sell or vacate their flat with pending dues?", "k": "pending"},
            {"q": "What is the maximum quarterly Lift AMC cap?", "k": "1500"},
            {"q": "What are the allowed renovation working hours?", "k": "9"},
        ]
        results, hits, total_ms = [], 0, 0.0
        for item in suite:
            t0 = time.perf_counter()
            chunks, _ = self.store.retrieve(query=item["q"], user_role="admin", top_k=3)
            ms = round((time.perf_counter() - t0) * 1000, 1)
            total_ms += ms
            hit = item["k"] in " ".join(c["text"].lower() for c in chunks)
            hits += int(hit)
            results.append({"question": item["q"], "hit": hit, "topScore": chunks[0]["score"] if chunks else 0, "topSource": f"{chunks[0]['sourceFile']} p.{chunks[0]['page']}" if chunks else "None", "latencyMs": ms})
        return {"totalQuestions": len(suite), "retrievalHitRate": round((hits / len(suite)) * 100, 1), "avgRetrievalLatencyMs": round(total_ms / len(suite), 1), "results": results}
