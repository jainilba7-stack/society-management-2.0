from pathlib import Path
from dotenv import load_dotenv

load_dotenv(dotenv_path=Path(__file__).resolve().parent / ".env")

from fastapi import FastAPI, File, Form, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from chains import SocietyLangChainService
from rag_engine import MongoVectorRAGStore

app = FastAPI(title="SocietyOS CampusX LangChain Hybrid RAG", version="2.1.0")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

store = MongoVectorRAGStore()
ai_service = SocietyLangChainService(store)


class ChatRequest(BaseModel):
    message: str
    userId: str = ""
    userRole: str = "resident"
    userName: str = "Member"
    history: list[dict[str, str]] = Field(default_factory=list)


class UrlIngestRequest(BaseModel):
    url: str
    visibility: str = "public"
    docType: str = "web"


class ComplaintAnalyzeRequest(BaseModel):
    title: str = ""
    description: str = ""
    blockName: str = ""
    userRole: str = "resident"


class AuditExpenseRequest(BaseModel):
    title: str
    category: str = "Maintenance"
    amount: float
    vendorName: str = ""


@app.get("/health")
def health():
    return {
        "status": "OK",
        "service": "SocietyOS CampusX LangChain Hybrid RAG",
        "loaders": ["PyMuPDFLoader", "PyPDFLoader", "TextLoader", "CSVLoader", "WebBaseLoader"],
        "model": "gemini-3.1-flash-lite",
        "embeddingModel": "gemini-embedding-001",
        "indexedDocuments": len(store.list_documents()),
    }


@app.post("/ingest")
async def ingest_file(
    file: UploadFile = File(...),
    visibility: str = Form("public"),
    docType: str = Form("bylaws"),
):
    content = await file.read()
    try:
        result = store.ingest_file_bytes(
            file_bytes=content,
            source_file=file.filename,
            visibility=visibility if visibility in {"public", "admin_only"} else "public",
            doc_type=docType,
        )
        return {"success": True, **result}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.post("/ingest-url")
def ingest_url(req: UrlIngestRequest):
    try:
        result = store.ingest_url(
            url=req.url.strip(),
            visibility=req.visibility if req.visibility in {"public", "admin_only"} else "public",
            doc_type=req.docType or "web",
        )
        return {"success": True, **result}
    except Exception as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@app.get("/documents")
def list_documents():
    return {"success": True, "documents": store.list_documents()}


@app.delete("/documents/{source_file}")
def delete_document(source_file: str):
    return {"success": True, "deletedChunks": store.delete_document(source_file)}


@app.post("/chat")
def chat(req: ChatRequest):
    if not req.message.strip():
        raise HTTPException(status_code=400, detail="Message is required")
    return {"success": True, **ai_service.hybrid_rag_chat(req.message.strip(), req.userId, req.userRole, req.userName, req.history)}


@app.post("/analyze-complaint")
def analyze_complaint(req: ComplaintAnalyzeRequest):
    if not req.title.strip() and not req.description.strip():
        raise HTTPException(status_code=400, detail="Title or description required")
    return {"success": True, **ai_service.analyze_complaint(req.title, req.description, req.blockName, req.userRole)}


@app.post("/audit-expense")
def audit_expense(req: AuditExpenseRequest):
    return {"success": True, **ai_service.audit_expense(req.title, req.category, req.amount, req.vendorName)}


@app.get("/eval")
def evaluate_rag():
    return {"success": True, **ai_service.run_eval_benchmark()}
