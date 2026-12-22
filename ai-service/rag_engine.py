import math
import os
import tempfile
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from google import genai
from google.genai import types
from langchain_community.document_loaders import CSVLoader, PyMuPDFLoader, PyPDFLoader, TextLoader, WebBaseLoader
from langchain_core.documents import Document
from langchain_core.embeddings import Embeddings
from langchain_text_splitters import RecursiveCharacterTextSplitter
from pymongo import MongoClient
from pymongo.operations import SearchIndexModel


class GeminiGenAIEmbeddings(Embeddings):
    """LangChain Embeddings wrapper backed by Google GenAI `gemini-embedding-001`."""

    def __init__(self, api_key: str, model: str = "gemini-embedding-001") -> None:
        self.client = genai.Client(
            api_key=api_key,
            http_options=types.HttpOptions(timeout=25000, retry_options=types.HttpRetryOptions(attempts=2)),
        )
        self.model = model

    def embed_documents(self, texts: list[str]) -> list[list[float]]:
        if not texts:
            return []
        vectors: list[list[float]] = []
        batch_size = 20
        for i in range(0, len(texts), batch_size):
            batch = texts[i : i + batch_size]
            try:
                res = self.client.models.embed_content(model=self.model, contents=batch)
                if len(res.embeddings) == len(batch):
                    vectors.extend([list(e.values) for e in res.embeddings])
                    continue
            except Exception:
                pass
            for text in batch:
                res = self.client.models.embed_content(model=self.model, contents=text)
                vectors.append(list(res.embeddings[0].values))
        return vectors

    def embed_query(self, text: str) -> list[float]:
        res = self.client.models.embed_content(model=self.model, contents=text)
        return list(res.embeddings[0].values)


def _cosine_similarity(a: list[float], b: list[float]) -> float:
    if not a or not b or len(a) != len(b):
        return 0.0
    dot = sum(x * y for x, y in zip(a, b))
    na = math.sqrt(sum(x * x for x in a))
    nb = math.sqrt(sum(y * y for y in b))
    return dot / (na * nb) if na and nb else 0.0


class MongoVectorRAGStore:
    """CampusX RAG store: Multi-Loaders + RecursiveCharacterTextSplitter + Role-Scoped MongoDB Vectors."""

    VECTOR_INDEX_NAME = "society_vector_index"
    EMBEDDING_DIMS = 3072

    def __init__(self) -> None:
        mongo_uri = os.getenv("MONGODB_URI", "")
        api_key = os.getenv("AI_API_KEY") or os.getenv("my_api_key", "")
        if not mongo_uri or not api_key:
            raise RuntimeError("MONGODB_URI and AI_API_KEY must be set in ai-service/.env")

        self.mongo_client = MongoClient(mongo_uri, serverSelectionTimeoutMS=15000)
        self.db = self.mongo_client.get_default_database(default="test")
        self.chunks = self.db["knowledge_chunks"]
        self.embeddings = GeminiGenAIEmbeddings(api_key=api_key)
        self.splitter = RecursiveCharacterTextSplitter(chunk_size=700, chunk_overlap=120)

    def ensure_vector_index(self) -> dict[str, Any]:
        try:
            existing = [idx.get("name") for idx in self.chunks.list_search_indexes()]
            if self.VECTOR_INDEX_NAME in existing:
                return {"status": "exists", "indexName": self.VECTOR_INDEX_NAME}
            model = SearchIndexModel(
                definition={
                    "fields": [
                        {"type": "vector", "path": "embedding", "numDimensions": self.EMBEDDING_DIMS, "similarity": "cosine"},
                        {"type": "filter", "path": "visibility"},
                        {"type": "filter", "path": "docType"},
                    ]
                },
                name=self.VECTOR_INDEX_NAME,
                type="vectorSearch",
            )
            self.chunks.create_search_index(model=model)
            return {"status": "created", "indexName": self.VECTOR_INDEX_NAME}
        except Exception as exc:
            return {"status": "fallback_cosine", "detail": str(exc)}

    def _index_documents(
        self,
        raw_docs: list[Document],
        source_file: str,
        visibility: str,
        doc_type: str,
        loader_used: str,
    ) -> dict[str, Any]:
        cleaned: list[Document] = []
        for idx, doc in enumerate(raw_docs, start=1):
            text = (doc.page_content or "").strip()
            if text:
                page = int(doc.metadata.get("page", idx - 1)) + 1 if isinstance(doc.metadata.get("page"), int) else idx
                cleaned.append(
                    Document(
                        page_content=text,
                        metadata={"sourceFile": source_file, "page": page, "visibility": visibility, "docType": doc_type},
                    )
                )
        if not cleaned:
            raise ValueError(f"No readable text extracted using {loader_used}.")

        split_docs = self.splitter.split_documents(cleaned)
        vectors = self.embeddings.embed_documents([d.page_content for d in split_docs])
        self.chunks.delete_many({"sourceFile": source_file})

        now = datetime.now(timezone.utc)
        records = [
            {
                "sourceFile": doc.metadata["sourceFile"],
                "page": doc.metadata["page"],
                "chunkIndex": idx,
                "visibility": doc.metadata["visibility"],
                "docType": doc.metadata["docType"],
                "loader": loader_used,
                "text": doc.page_content,
                "embedding": vec,
                "createdAt": now,
            }
            for idx, (doc, vec) in enumerate(zip(split_docs, vectors))
        ]
        self.chunks.insert_many(records)
        return {
            "sourceFile": source_file,
            "loader": loader_used,
            "pagesProcessed": len(cleaned),
            "chunksIndexed": len(records),
            "visibility": visibility,
            "docType": doc_type,
            "vectorIndex": self.ensure_vector_index(),
        }

    def ingest_file_bytes(
        self,
        file_bytes: bytes,
        source_file: str,
        visibility: str = "public",
        doc_type: str = "bylaws",
    ) -> dict[str, Any]:
        """Loads PDF (PyMuPDFLoader / PyPDFLoader), TXT/MD (TextLoader), or CSV (CSVLoader)."""
        ext = Path(source_file).suffix.lower()
        if ext not in {".pdf", ".txt", ".md", ".csv"}:
            raise ValueError("Supported file types: .pdf, .txt, .md, .csv")

        with tempfile.NamedTemporaryFile(delete=False, suffix=ext) as tmp:
            tmp.write(file_bytes)
            tmp_path = tmp.name

        try:
            if ext == ".pdf":
                try:
                    raw_docs = PyMuPDFLoader(tmp_path).load()
                    loader_used = "PyMuPDFLoader"
                except Exception:
                    raw_docs = PyPDFLoader(tmp_path).load()
                    loader_used = "PyPDFLoader"
            elif ext == ".csv":
                raw_docs = CSVLoader(tmp_path, encoding="utf-8").load()
                loader_used = "CSVLoader"
            else:
                raw_docs = TextLoader(tmp_path, encoding="utf-8").load()
                loader_used = "TextLoader"
            return self._index_documents(raw_docs, source_file, visibility, doc_type, loader_used)
        finally:
            Path(tmp_path).unlink(missing_ok=True)

    def ingest_pdf_bytes(self, file_bytes: bytes, source_file: str, visibility: str = "public", doc_type: str = "bylaws") -> dict[str, Any]:
        return self.ingest_file_bytes(file_bytes, source_file, visibility, doc_type)

    def ingest_url(self, url: str, visibility: str = "public", doc_type: str = "web") -> dict[str, Any]:
        """Loads a live web page (WebBaseLoader) and indexes it into MongoDB Vector Search."""
        if not url.startswith(("http://", "https://")):
            raise ValueError("URL must start with http:// or https://")
        raw_docs = WebBaseLoader(url).load()
        label = url.replace("https://", "").replace("http://", "").strip("/")[:60]
        return self._index_documents(raw_docs, f"WEB: {label}", visibility, doc_type, "WebBaseLoader")

    def list_documents(self) -> list[dict[str, Any]]:
        pipeline = [
            {
                "$group": {
                    "_id": "$sourceFile",
                    "chunks": {"$sum": 1},
                    "visibility": {"$first": "$visibility"},
                    "docType": {"$first": "$docType"},
                    "loader": {"$first": "$loader"},
                    "updatedAt": {"$max": "$createdAt"},
                }
            },
            {"$sort": {"updatedAt": -1}},
        ]
        return [
            {
                "sourceFile": d["_id"],
                "chunks": d["chunks"],
                "visibility": d.get("visibility", "public"),
                "docType": d.get("docType", "general"),
                "loader": d.get("loader") or "PyPDFLoader",
                "updatedAt": d["updatedAt"].isoformat() if d.get("updatedAt") else None,
            }
            for d in self.chunks.aggregate(pipeline)
        ]

    def delete_document(self, source_file: str) -> int:
        return self.chunks.delete_many({"sourceFile": source_file}).deleted_count

    def retrieve(
        self,
        query: str,
        user_role: str = "resident",
        top_k: int = 5,
        doc_type: str | None = None,
    ) -> tuple[list[dict[str, Any]], str]:
        """Role-scoped similarity search: residents can ONLY access `visibility == 'public'`."""
        allowed_vis = ["public", "admin_only"] if user_role == "admin" else ["public"]
        query_vec = self.embeddings.embed_query(query)

        try:
            search_filter: dict[str, Any] = {"visibility": {"$in": allowed_vis}}
            if doc_type:
                search_filter["docType"] = doc_type
            pipeline = [
                {
                    "$vectorSearch": {
                        "index": self.VECTOR_INDEX_NAME,
                        "path": "embedding",
                        "queryVector": query_vec,
                        "numCandidates": max(top_k * 10, 40),
                        "limit": top_k,
                        "filter": search_filter,
                    }
                },
                {
                    "$project": {
                        "_id": 0,
                        "sourceFile": 1,
                        "page": 1,
                        "visibility": 1,
                        "docType": 1,
                        "text": 1,
                        "score": {"$meta": "vectorSearchScore"},
                    }
                },
            ]
            results = list(self.chunks.aggregate(pipeline))
            if results:
                return results, "mongodb_atlas_vector_search"
        except Exception:
            pass

        mongo_filter: dict[str, Any] = {"visibility": {"$in": allowed_vis}}
        if doc_type:
            mongo_filter["docType"] = doc_type
        candidates = list(
            self.chunks.find(
                mongo_filter,
                {"_id": 0, "sourceFile": 1, "page": 1, "visibility": 1, "docType": 1, "text": 1, "embedding": 1},
            )
        )
        scored = [
            {
                "sourceFile": c["sourceFile"],
                "page": c["page"],
                "visibility": c["visibility"],
                "docType": c["docType"],
                "text": c["text"],
                "score": round(_cosine_similarity(query_vec, c.get("embedding", [])), 4),
            }
            for c in candidates
        ]
        scored.sort(key=lambda x: x["score"], reverse=True)
        return scored[:top_k], "mongodb_cosine_vector_store"
