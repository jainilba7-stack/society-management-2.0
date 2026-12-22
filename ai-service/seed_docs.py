"""Generates & ingests 2 official demo PDFs into MongoDB Vector Store for immediate RAG demos."""
from pathlib import Path
from dotenv import load_dotenv

load_dotenv(dotenv_path=Path(__file__).resolve().parent / ".env")

from rag_engine import MongoVectorRAGStore


def _build_simple_pdf_bytes(pages_text: list[str]) -> bytes:
    """Builds a valid multi-page PDF binary with pure Python (no extra libraries needed)."""
    objects: list[bytes] = []

    def add_obj(body: bytes) -> int:
        objects.append(body)
        return len(objects)

    font_id = add_obj(b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>")
    pages_placeholder_idx = add_obj(b"")  # id = 2
    page_ids: list[int] = []

    for page_text in pages_text:
        lines = [ln.strip() for ln in page_text.strip().splitlines() if ln.strip()]
        stream_cmds = [b"BT", b"/F1 11 Tf", b"50 750 Td", b"16 TL"]
        for ln in lines:
            safe = ln.replace("\\", "\\\\").replace("(", "\\(").replace(")", "\\)")
            stream_cmds.append(f"({safe}) Tj T*".encode("latin-1", "replace"))
        stream_cmds.append(b"ET")
        stream_data = b"\n".join(stream_cmds)
        content_id = add_obj(f"<< /Length {len(stream_data)} >>\nstream\n".encode() + stream_data + b"\nendstream")
        page_id = add_obj(
            f"<< /Type /Page /Parent {pages_placeholder_idx} 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 {font_id} 0 R >> >> /Contents {content_id} 0 R >>".encode()
        )
        page_ids.append(page_id)

    kids = " ".join(f"{pid} 0 R" for pid in page_ids)
    objects[pages_placeholder_idx - 1] = f"<< /Type /Pages /Kids [{kids}] /Count {len(page_ids)} >>".encode()
    catalog_id = add_obj(f"<< /Type /Catalog /Pages {pages_placeholder_idx} 0 R >>".encode())

    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for idx, obj in enumerate(objects, start=1):
        offsets.append(len(out))
        out.extend(f"{idx} 0 obj\n".encode() + obj + b"\nendobj\n")

    xref_pos = len(out)
    out.extend(f"xref\n0 {len(objects) + 1}\n0000000000 65535 f \n".encode())
    for off in offsets[1:]:
        out.extend(f"{off:010d} 00000 n \n".encode())
    out.extend(f"trailer\n<< /Size {len(objects) + 1} /Root {catalog_id} 0 R >>\nstartxref\n{xref_pos}\n%%EOF\n".encode())
    return bytes(out)


BYLAWS_PAGES = [
    """SOCIETYOS OFFICIAL RESIDENTIAL BYLAWS & RULES (2026)
1. Monthly Maintenance Due Date & Late Fee Policy:
Monthly maintenance bills are due on the 10th of every month.
Any overdue payment after the due date automatically incurs a flat late fee of Rs 100.
Online payments must be verified via Razorpay or logged offline by the Secretary.
2. Flat Ownership & Vacate / Resale Rules:
Each flat can only have one active registered owner in a given block.
A resident cannot vacate, transfer, or sell their flat while pending maintenance dues exist.
All pending dues must be cleared to Rs 0 before vacating the flat.""",
    """3. Renovation, Parking & Society Security Rules:
Flat interior renovation and drilling work are strictly permitted only between 9:00 AM and 6:00 PM on Monday to Saturday.
No noisy renovation work is allowed on Sundays or public holidays.
Each flat is allotted one covered parking slot; visitor vehicles must register at the main security gate.
4. Complaint Escalation SLA:
Urgent Lift or Water pipeline issues must be inspected within 4 hours of reporting.""",
]

CONTRACT_PAGES = [
    """APPROVED VENDOR AMC & SERVICE CONTRACTS (CONFIDENTIAL ADMIN RECORD)
1. Lift Maintenance Contract (Kone Elevators Care):
Approved Quarterly Lift AMC rate is capped at Rs 1500 per quarter.
Any single quarterly invoice exceeding Rs 1500 requires special committee approval and triggers an audit warning.
Emergency lift trap response SLA is 45 minutes; helpline extension 104.
2. Security Guard Agency (Apex Guard Services):
Approved monthly watchman salary allocation is capped at Rs 2000 per shift block.
Vendor must submit GST-stamped invoices before release of society reserve funds.""",
]


if __name__ == "__main__":
    store = MongoVectorRAGStore()
    bylaws_pdf = _build_simple_pdf_bytes(BYLAWS_PAGES)
    contract_pdf = _build_simple_pdf_bytes(CONTRACT_PAGES)

    r1 = store.ingest_pdf_bytes(bylaws_pdf, "Society_Bylaws_and_Rules.pdf", visibility="public", doc_type="bylaws")
    r2 = store.ingest_pdf_bytes(contract_pdf, "Vendor_AMC_Contracts.pdf", visibility="admin_only", doc_type="contract")
    print("INGESTED_BYLAWS:", r1)
    print("INGESTED_CONTRACTS:", r2)
