"""FastAPI application for AI CV Studio."""

from __future__ import annotations

import os
from pathlib import Path
from typing import Any

from dotenv import load_dotenv
from fastapi import FastAPI, File, Form, Header, HTTPException, UploadFile
from fastapi.responses import FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field

from cv_service import (
    CVServiceError,
    analyze_uploaded_cv,
    extract_text_from_upload,
    generate_tailored_cv,
    resolve_api_key,
)

load_dotenv()

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"

app = FastAPI(title="AI CV Studio", version="1.0.0")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")


class GenerateCVRequest(BaseModel):
    track: str = Field(default="software_house")
    custom_track: str = Field(default="")
    full_name: str = Field(default="")
    headline: str = Field(default="")
    email: str = Field(default="")
    phone: str = Field(default="")
    location: str = Field(default="")
    links: str = Field(default="")
    summary_notes: str = Field(default="")
    education: str = Field(default="")
    experience: str = Field(default="")
    projects: str = Field(default="")
    skills: str = Field(default="")
    publications_awards: str = Field(default="")


@app.get("/")
async def serve_index() -> FileResponse:
    return FileResponse(STATIC_DIR / "index.html")


@app.get("/api/health")
async def health() -> dict[str, Any]:
    return {
        "status": "ok",
        "env_api_key_configured": bool(os.getenv("GEMINI_API_KEY", "").strip()),
        "model": os.getenv("GEMINI_MODEL", "gemini-2.5-flash"),
    }


@app.post("/api/generate-cv")
async def api_generate_cv(
    payload: GenerateCVRequest,
    x_gemini_api_key: str | None = Header(default=None),
) -> dict[str, Any]:
    try:
        api_key = resolve_api_key(x_gemini_api_key)
        if not any(
            [
                payload.full_name.strip(),
                payload.summary_notes.strip(),
                payload.education.strip(),
                payload.experience.strip(),
                payload.projects.strip(),
            ]
        ):
            raise CVServiceError("Please enter at least your name and some CV content.", status_code=400)

        cv_data = await generate_tailored_cv(payload.model_dump(), api_key)
        return {"cv": cv_data}
    except CVServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc


@app.post("/api/analyze-cv")
async def api_analyze_cv(
    file: UploadFile | None = File(default=None),
    cv_text: str = Form(default=""),
    preferred_track: str = Form(default="software_house"),
    custom_track: str = Form(default=""),
    x_gemini_api_key: str | None = Header(default=None),
) -> dict[str, Any]:
    try:
        api_key = resolve_api_key(x_gemini_api_key)
        extracted_text = cv_text.strip()

        if file is not None and file.filename:
            raw_bytes = await file.read()
            if not raw_bytes:
                raise CVServiceError("Uploaded file is empty.", status_code=400)
            extracted_text = extract_text_from_upload(file.filename, raw_bytes)

        if len(extracted_text) < 40:
            raise CVServiceError(
                "Please upload a CV file (.pdf, .docx, .txt) or paste at least a few lines of CV text.",
                status_code=400,
            )

        analysis = await analyze_uploaded_cv(extracted_text, preferred_track, custom_track, api_key)
        return {
            "extracted_preview": extracted_text[:1600],
            "analysis": analysis,
        }
    except CVServiceError as exc:
        raise HTTPException(status_code=exc.status_code, detail=exc.message) from exc
