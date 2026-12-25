"""Document extraction and Gemini AI services for CV generation and review."""

from __future__ import annotations

import io
import json
import os
import re
from typing import Any

import httpx
from docx import Document
from pypdf import PdfReader

DEFAULT_MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")
GEMINI_ENDPOINT = "https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
OPENAI_ENDPOINT = "https://api.openai.com/v1/chat/completions"
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
NVIDIA_ENDPOINT = "https://integrate.api.nvidia.com/v1/chat/completions"
NVIDIA_MODEL = os.getenv("NVIDIA_MODEL", "qwen/qwen2.5-72b-instruct")

TRACK_DESCRIPTIONS = {
    "academic": (
        "Academic & Research CV: Prioritize Education (institution, degree, CGPA/honors, thesis title), "
        "Research Interests, Publications & Conferences, Research/Teaching Assistantships, Academic Projects, "
        "Grants/Scholarships, and Technical/Lab Skills. Use formal scholarly tone."
    ),
    "software_house": (
        "Software House / Tech Industry CV: Prioritize crisp 1-2 page ATS-friendly impact. Highlight "
        "GitHub/Portfolio links, categorized Tech Stack (Languages, Frameworks, Cloud/DB, Tools), "
        "quantified engineering achievements (action verb + what you built + measurable result), "
        "and high-signal Software Projects with architecture details."
    ),
    "corporate_business": (
        "Corporate, Finance & Business CV: Prioritize Professional Summary, Business Impact & KPIs "
        "(revenue, cost savings, process efficiency, client growth), Work Experience in reverse chronological order, "
        "Core Competencies, and Business/Management Certifications."
    ),
    "engineering_industrial": (
        "Engineering & Industrial CV (Civil, Mechanical, Electrical, Mechatronics): Prioritize Technical Standards & "
        "Tools (CAD, MATLAB, PLC, AutoCAD, ANSYS), Field/Plant/Lab Projects, Safety & Compliance, "
        "Internships, and Engineering Licensure/Memberships."
    ),
    "medical_healthcare": (
        "Medical & Healthcare CV: Prioritize Medical Education & Degrees, Clinical Rotations / House Job, "
        "Licensure & Registrations, Patient Care & Clinical Procedures, Research/Case Reports, and Workshops."
    ),
    "creative_design": (
        "Creative, UI/UX & Design CV: Prioritize Portfolio/Behance/Dribbble links, Design Systems & Tools "
        "(Figma, Adobe CC, Motion, Prototyping), Case Studies with user/business outcomes, and Exhibitions/Awards."
    ),
    "fresh_graduate": (
        "Fresh Graduate / Entry-Level CV: Prioritize Education & Relevant Coursework, Final Year Project (FYP), "
        "Academic & Personal Projects, Internships/Volunteer Work, Technical/Soft Skills, and Campus Leadership."
    ),
    "executive_leadership": (
        "Executive & Senior Leadership CV: Prioritize Executive Profile, Strategic Initiatives, P&L / Team Scale, "
        "Board/Advisory Roles, Cross-Functional Transformation, and Key Career Milestones."
    ),
}


class CVServiceError(Exception):
    """Domain error with an HTTP status code for clean API responses."""

    def __init__(self, message: str, status_code: int = 400) -> None:
        super().__init__(message)
        self.message = message
        self.status_code = status_code


def resolve_api_key(request_key: str | None) -> str:
    """Resolve Gemini or OpenAI API key from request override or environment (empty if none)."""
    return (request_key or "").strip().strip('"').strip("'") or os.getenv("GEMINI_API_KEY", "").strip()


def extract_text_from_upload(filename: str, data: bytes) -> str:
    """Extract plain text from PDF, DOCX, or TXT CV uploads."""
    lower = (filename or "").lower()
    if lower.endswith(".pdf"):
        try:
            reader = PdfReader(io.BytesIO(data))
            pages = [page.extract_text() or "" for page in reader.pages]
            text = "\n".join(pages).strip()
        except Exception as exc:
            raise CVServiceError(f"Could not read PDF file: {exc}", status_code=400) from exc
    elif lower.endswith(".docx"):
        try:
            doc = Document(io.BytesIO(data))
            parts = [p.text for p in doc.paragraphs if p.text.strip()]
            for table in doc.tables:
                for row in table.rows:
                    row_text = " | ".join(cell.text.strip() for cell in row.cells if cell.text.strip())
                    if row_text:
                        parts.append(row_text)
            text = "\n".join(parts).strip()
        except Exception as exc:
            raise CVServiceError(f"Could not read DOCX file: {exc}", status_code=400) from exc
    elif lower.endswith(".txt") or lower.endswith(".md"):
        text = data.decode("utf-8", errors="replace").strip()
    else:
        raise CVServiceError(
            "Unsupported file type. Please upload a .pdf, .docx, or .txt file.",
            status_code=400,
        )

    if len(text) < 40:
        raise CVServiceError(
            "Could not extract enough readable text from this file. "
            "If it is a scanned image PDF, please paste the CV text directly.",
            status_code=400,
        )
    return text


def _parse_json_response(raw_text: str) -> dict[str, Any]:
    """Parse JSON returned by Gemini, stripping accidental markdown fences."""
    cleaned = raw_text.strip()
    cleaned = re.sub(r"^```(?:json)?\s*", "", cleaned)
    cleaned = re.sub(r"\s*```$", "", cleaned)
    try:
        return json.loads(cleaned)
    except json.JSONDecodeError as exc:
        raise CVServiceError(
            f"AI returned malformed JSON. Please try again. ({exc})",
            status_code=502,
        ) from exc


async def _call_openai_json(prompt: str, api_key: str, model: str = OPENAI_MODEL) -> dict[str, Any]:
    """Call OpenAI Chat Completions endpoint expecting structured JSON output."""
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    payload = {
        "model": model,
        "temperature": 0.35,
        "response_format": {"type": "json_object"},
        "messages": [
            {"role": "system", "content": "You are a helpful career strategist. Always respond with valid JSON only."},
            {"role": "user", "content": prompt},
        ],
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        try:
            resp = await client.post(OPENAI_ENDPOINT, headers=headers, json=payload)
        except httpx.RequestError as exc:
            raise CVServiceError(f"Network error reaching OpenAI API: {exc}", status_code=502) from exc

    if resp.status_code in (401, 403):
        raise CVServiceError(
            "OpenAI API key was rejected (unauthorized). Please check your sk-... key.",
            status_code=401,
        )
    if resp.status_code == 429:
        raise CVServiceError("OpenAI API rate limit or quota exceeded.", status_code=429)
    if resp.status_code >= 400:
        raise CVServiceError(f"OpenAI API error ({resp.status_code}): {resp.text[:250]}", status_code=502)

    data = resp.json()
    try:
        text = data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as exc:
        raise CVServiceError("Unexpected response structure from OpenAI API.", status_code=502) from exc

    return _parse_json_response(text)


async def _call_nvidia_json(prompt: str, api_key: str, model: str = NVIDIA_MODEL) -> dict[str, Any]:
    """Call NVIDIA NIM Chat Completions endpoint expecting structured JSON output."""
    headers = {"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"}
    payload = {
        "model": model,
        "temperature": 0.3,
        "max_tokens": 4096,
        "messages": [
            {
                "role": "system",
                "content": "You are a career strategist and CV expert. Output ONLY valid JSON with no markdown or extra text.",
            },
            {"role": "user", "content": prompt},
        ],
    }

    async with httpx.AsyncClient(timeout=90.0) as client:
        try:
            resp = await client.post(NVIDIA_ENDPOINT, headers=headers, json=payload)
        except httpx.RequestError as exc:
            raise CVServiceError(f"Network error reaching NVIDIA NIM API: {exc}", status_code=502) from exc

    if resp.status_code in (401, 403):
        raise CVServiceError(
            "NVIDIA API key was rejected (unauthorized). Please verify your nvapi-... key at build.nvidia.com.",
            status_code=401,
        )
    if resp.status_code == 429:
        raise CVServiceError("NVIDIA API rate limit or quota exceeded.", status_code=429)
    if resp.status_code >= 400:
        raise CVServiceError(f"NVIDIA API error ({resp.status_code}): {resp.text[:250]}", status_code=502)

    data = resp.json()
    try:
        text = data["choices"][0]["message"]["content"]
    except (KeyError, IndexError, TypeError) as exc:
        raise CVServiceError("Unexpected response structure from NVIDIA NIM API.", status_code=502) from exc

    return _parse_json_response(text)


async def _call_gemini_json(prompt: str, api_key: str, model: str = DEFAULT_MODEL) -> dict[str, Any]:
    """Call Gemini (AIza...), OpenAI (sk-...), or NVIDIA NIM (nvapi-...) expecting structured JSON output."""
    cleaned_key = api_key.strip().strip('"').strip("'")
    if cleaned_key.startswith("nvapi-"):
        return await _call_nvidia_json(prompt, cleaned_key)
    if cleaned_key.startswith("sk-"):
        return await _call_openai_json(prompt, cleaned_key)

    url = GEMINI_ENDPOINT.format(model=model)
    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.35,
            "responseMimeType": "application/json",
        },
    }

    async with httpx.AsyncClient(timeout=60.0) as client:
        try:
            resp = await client.post(url, params={"key": cleaned_key}, json=payload)
        except httpx.RequestError as exc:
            raise CVServiceError(f"Network error reaching Gemini API: {exc}", status_code=502) from exc

    if resp.status_code == 400:
        raise CVServiceError(f"Invalid request or API key format for Gemini API: {resp.text[:220]}", status_code=400)
    if resp.status_code in (401, 403):
        try:
            err_msg = resp.json().get("error", {}).get("message", resp.text[:220])
        except Exception:
            err_msg = resp.text[:220]
        raise CVServiceError(
            f"Gemini API rejected key ({resp.status_code}): {err_msg}",
            status_code=401,
        )
    if resp.status_code == 429:
        raise CVServiceError(
            "Gemini API rate limit reached. Wait a few seconds and try again.",
            status_code=429,
        )
    if resp.status_code >= 400:
        raise CVServiceError(f"Gemini API error ({resp.status_code}): {resp.text[:300]}", status_code=502)

    data = resp.json()
    try:
        text = data["candidates"][0]["content"]["parts"][0]["text"]
    except (KeyError, IndexError, TypeError) as exc:
        raise CVServiceError("Unexpected response structure from Gemini API.", status_code=502) from exc

    return _parse_json_response(text)


def _split_lines(text: str) -> list[str]:
    return [ln.strip(" •-*\t") for ln in (text or "").splitlines() if ln.strip(" •-*\t")]


def _polish_bullet(line: str) -> str:
    """Strengthen weak bullet phrasing with a clear action-oriented opening."""
    clean = line.strip()
    if not clean:
        return clean
    lower = clean.lower()
    weak_starts = ("worked on ", "helped with ", "did ", "made ", "responsible for ", "assisted in ")
    for prefix in weak_starts:
        if lower.startswith(prefix):
            rest = clean[len(prefix):].strip()
            return f"Engineered and delivered {rest}" if rest else clean
    return clean[0].upper() + clean[1:]


def _local_generate_cv(payload: dict[str, Any], track: str, custom_track: str, note_reason: str = "") -> dict[str, Any]:
    """Build a structured, track-tailored CV locally when no working cloud API key is active."""
    full_name = (payload.get("full_name") or "Candidate Name").strip()
    headline = (payload.get("headline") or (custom_track if track == "custom" and custom_track else TRACK_DESCRIPTIONS.get(track, "Professional CV").split(":")[0])).strip()
    links = [x.strip() for x in (payload.get("links") or "").split(",") if x.strip()]
    summary = (payload.get("summary_notes") or "").strip()
    if not summary:
        summary = f"Results-driven {headline} with hands-on experience across projects, problem-solving, and structured execution."

    edu_lines = _split_lines(payload.get("education", ""))
    exp_lines = [_polish_bullet(x) for x in _split_lines(payload.get("experience", ""))]
    proj_lines = [_polish_bullet(x) for x in _split_lines(payload.get("projects", ""))]
    pub_lines = _split_lines(payload.get("publications_awards", ""))
    skill_items = [x.strip() for x in re.split(r"[,\n|]+", payload.get("skills", "")) if x.strip()]

    notes = [
        f"Structured specifically for the {custom_track or track.replace('_', ' ').title()} track.",
        "Action-oriented phrasing applied to experience and project bullets.",
    ]
    if note_reason:
        notes.append(note_reason)

    return {
        "track": track if track in TRACK_DESCRIPTIONS else "software_house",
        "full_name": full_name,
        "headline": headline,
        "contact": {
            "email": (payload.get("email") or "").strip(),
            "phone": (payload.get("phone") or "").strip(),
            "location": (payload.get("location") or "").strip(),
            "links": links,
        },
        "summary": summary,
        "research_interests": [headline] if track == "academic" else [],
        "education": [{"degree": ln, "institution": "", "period": "", "details": []} for ln in edu_lines],
        "experience": [{"role": "Experience", "organization": "", "period": "", "bullets": exp_lines}] if exp_lines else [],
        "projects": [{"name": "Key Projects", "tech_or_context": "", "bullets": proj_lines}] if proj_lines else [],
        "publications_and_awards": pub_lines,
        "skills": [{"category": "Core Competencies & Tools", "items": skill_items}] if skill_items else [],
        "tailoring_notes": notes,
    }


def _extract_sections_from_cv_text(cv_text: str) -> dict[str, Any]:
    """Parse raw CV text into structured sections preserving every original heading and item."""
    raw_lines = [ln.strip() for ln in (cv_text or "").splitlines() if ln.strip()]
    email_match = re.search(r"[\w.+-]+@[\w-]+\.[\w.-]+", cv_text)
    phones = re.findall(r"(?:\+?\d[\d\s\-()]{8,}\d)", cv_text[:900])
    links = re.findall(
        r"(?:https?://)?(?:www\.)?(?:github\.com|linkedin\.com|scholar\.google\.com|behance\.net)/[^\s,|]+",
        cv_text,
        re.I,
    )

    first_line = raw_lines[0] if raw_lines else "Candidate"
    raw_first = re.split(r"\b(?:Email|Mobile|Phone|Tel)\b", first_line, flags=re.I)[0].strip(" |:-")
    candidate_name = raw_first if raw_first and len(raw_first.split()) <= 5 else " ".join(raw_first.split()[:4]) or "Candidate"

    second_line = raw_lines[1] if len(raw_lines) > 1 else ""
    raw_second = re.split(r"\b(?:Email|Mobile|Phone|Tel)\b", second_line, flags=re.I)[0].strip(" |:-")
    headline = raw_second if raw_second and len(raw_second) < 90 and "@" not in raw_second and "http" not in raw_second else "Professional Candidate"

    known_headers = {
        "education": ("education", "academic qualification", "academic background"),
        "academic_awards": ("academic awards", "awards/honors", "honors", "awards", "achievements", "certifications", "licenses"),
        "experience": ("experience", "work experience", "employment", "work history", "professional experience", "internships"),
        "research_projects": ("research projects", "selected projects", "academic projects", "projects"),
        "skills": ("skills & tools", "technical skills", "core competencies", "skills", "technologies", "tools"),
        "journal_publications": ("journal publications", "publications", "research publications"),
        "conference_proceedings": ("conference proceedings", "conferences"),
        "grants": ("research projects and grants", "grants", "funding"),
        "reviewer_tpc": ("reviewer/tpc member", "reviewer", "tpc member"),
        "languages": ("languages",),
        "references": ("references",),
        "summary": ("summary", "professional summary", "career objective", "objective", "profile", "about me", "about"),
    }

    sections_ordered: list[dict[str, Any]] = []
    buckets: dict[str, list[str]] = {k: [] for k in known_headers}
    current_key = "summary"
    current_title = "Profile Summary"
    current_items: list[str] = []

    for ln in raw_lines[1:]:
        cleaned_ln = ln.strip(" •◦-*\t")
        if not cleaned_ln:
            continue
        low = cleaned_ln.lower().rstrip(":")
        matched_key = None
        if len(cleaned_ln.split()) <= 6 and not cleaned_ln.startswith(("http", "www.")):
            for key, kws in known_headers.items():
                if any(low == kw or low.startswith(kw) for kw in kws):
                    matched_key = key
                    break
        if matched_key:
            if current_items:
                sections_ordered.append({"key": current_key, "title": current_title, "items": current_items})
            current_key = matched_key
            current_title = cleaned_ln.rstrip(":")
            current_items = []
        else:
            # Skip repeated header contact lines from top block
            if current_key == "summary" and (
                "@" in cleaned_ln
                or "mobile" in cleaned_ln.lower()
                or "email" in cleaned_ln.lower()
                or cleaned_ln.startswith(("http", "www.", "Phone"))
            ):
                continue
            # Merge orphan continuation lines (e.g. "2025" or wrapped lowercase line) into previous item
            if current_items and (
                re.fullmatch(r"(?:19|20)\d{2}\.?", cleaned_ln)
                or (cleaned_ln[0].islower() and not cleaned_ln.startswith(("www.", "http")))
            ):
                current_items[-1] = f"{current_items[-1]} {cleaned_ln}"
                if buckets[current_key]:
                    buckets[current_key][-1] = current_items[-1]
                continue
            current_items.append(cleaned_ln)
            buckets[current_key].append(cleaned_ln)

    if current_items:
        sections_ordered.append({"key": current_key, "title": current_title, "items": current_items})

    return {
        "candidate_name": candidate_name,
        "headline": headline,
        "email": email_match.group(0) if email_match else "",
        "phone": " | ".join(dict.fromkeys(p.strip() for p in phones[:2])),
        "links": list(dict.fromkeys(links)),
        "buckets": buckets,
        "sections_ordered": sections_ordered,
    }


def _build_exact_cv_from_parsed(
    parsed: dict[str, Any],
    preferred_track: str,
    custom_track: str,
    note_reason: str = "",
) -> dict[str, Any]:
    """Build a template-ready CV dict preserving 100% of the uploaded CV's exact content."""
    buckets = parsed["buckets"]
    skill_tokens = [s.strip() for s in re.split(r"[,|\n]+", " ".join(buckets.get("skills", []))) if len(s.strip()) > 1]
    pub_items = (
        buckets.get("academic_awards", [])
        + buckets.get("journal_publications", [])
        + buckets.get("conference_proceedings", [])
    )
    return {
        "track": preferred_track if preferred_track in TRACK_DESCRIPTIONS else "academic",
        "full_name": parsed["candidate_name"],
        "headline": custom_track.strip() if preferred_track == "custom" and custom_track.strip() else parsed["headline"],
        "contact": {
            "email": parsed["email"],
            "phone": parsed["phone"],
            "location": "",
            "links": parsed["links"],
        },
        "summary": " ".join(buckets.get("summary", [])),
        "research_interests": [],
        "education": [{"degree": ln, "institution": "", "period": "", "details": []} for ln in buckets.get("education", [])],
        "experience": [{"role": "Experience", "organization": "", "period": "", "bullets": list(buckets.get("experience", []))}]
        if buckets.get("experience")
        else [],
        "projects": [{"name": "Projects", "tech_or_context": "", "bullets": list(buckets.get("research_projects", []))}]
        if buckets.get("research_projects")
        else [],
        "publications_and_awards": pub_items,
        "skills": [{"category": "Skills & Tools", "items": skill_tokens}] if skill_tokens else [],
        "custom_sections": parsed.get("sections_ordered", []),
        "tailoring_notes": [note_reason] if note_reason else ["Converted uploaded CV accurately with all original sections preserved."],
    }


def _local_analyze_cv(cv_text: str, preferred_track: str, custom_track: str, note_reason: str = "") -> dict[str, Any]:
    """Analyze uploaded CV locally and produce multi-track recommendations + improved CV."""
    parsed = _extract_sections_from_cv_text(cv_text)
    buckets = parsed["buckets"]
    low = cv_text.lower()

    has_github = "github" in low or "scholar.google" in low or "linkedin" in low
    has_metrics = bool(re.search(r"\b\d+%|\b\d+x\b|\b\d+\+", cv_text))
    has_thesis_or_pub = any(k in low for k in ("thesis", "publication", "ieee", "journal", "research", "gpa", "cgpa", "phd"))
    has_tech = any(k in low for k in ("python", "java", "javascript", "react", "sql", "fastapi", "docker", "c++", "ml", "ai"))
    has_edu = bool(buckets.get("education")) or any(k in low for k in ("bs ", "b.s", "ms ", "phd", "bachelor", "master", "university"))
    has_exp = bool(buckets.get("experience")) or any(k in low for k in ("intern", "engineer", "developer", "manager", "professor", "director"))
    has_proj = bool(buckets.get("research_projects")) or "project" in low
    has_pubs = bool(buckets.get("journal_publications")) or bool(buckets.get("conference_proceedings"))
    has_awards = bool(buckets.get("academic_awards")) or bool(buckets.get("grants"))

    acad_score = min(98, 48 + (16 if has_edu else 0) + (18 if has_thesis_or_pub else 0) + (10 if has_pubs else 0) + (6 if has_awards else 0))
    tech_score = min(96, 45 + (15 if has_tech else 0) + (15 if has_github else 0) + (10 if has_proj else 0) + (10 if has_metrics else 0))
    corp_score = min(94, 50 + (16 if has_exp else 0) + (12 if has_metrics else 0) + (10 if buckets.get("summary") else 0))
    grad_score = min(94, 52 + (18 if has_edu else 0) + (14 if has_proj else 0) + (10 if buckets.get("skills") else 0))

    overall = round((acad_score + tech_score + corp_score + grad_score) / 4)
    best_fit = "Software House & Tech" if tech_score >= max(acad_score, corp_score) else (
        "Academic & Research" if acad_score >= corp_score else "Corporate & Business"
    )

    strengths = []
    if has_edu:
        strengths.append("Clear academic/educational foundation detected.")
    if has_tech:
        strengths.append("Relevant technical tools and programming skills are present.")
    if has_exp:
        strengths.append("Includes practical work or internship history.")
    if has_metrics:
        strengths.append("Uses quantified metrics to demonstrate impact.")
    if not strengths:
        strengths.append("Readable plain-text structure extracted successfully.")

    gaps = []
    if not has_github:
        gaps.append("Missing GitHub / Portfolio / LinkedIn URLs for recruiter verification.")
    if not has_metrics:
        gaps.append("Add measurable outcomes (e.g., %, time saved, users served) to bullet points.")
    if not has_thesis_or_pub:
        gaps.append("Missing CGPA, thesis topic, or research/publications for Academic applications.")
    if not buckets.get("summary"):
        gaps.append("Add a sharp 2-3 line Career Summary at the top tailored to your target role.")

    raw_bullets = (buckets.get("experience", []) + buckets.get("research_projects", []))[:3]
    rewrites = [
        {
            "before": b,
            "after": _polish_bullet(b) + (" — delivering measurable reliability and performance gains." if not has_metrics else ""),
            "why": "Starts with a strong action verb and highlights concrete outcome.",
        }
        for b in raw_bullets
    ]

    improved_cv = _build_exact_cv_from_parsed(parsed, preferred_track, custom_track, note_reason)

    return {
        "detected_profile": {
            "candidate_name": parsed["candidate_name"],
            "current_best_fit": best_fit,
            "overall_score": overall,
            "verdict": f"Your CV is strongest for {best_fit}. {note_reason}".strip(),
        },
        "strengths": strengths,
        "missing_or_weak_sections": gaps,
        "track_recommendations": [
            {
                "track_key": "academic",
                "track_name": "Academic & Research CV",
                "readiness_score": acad_score,
                "summary": "Evaluates research depth, GPA/thesis visibility, and scholarly credentials.",
                "must_add": ["CGPA & Thesis Title", "Research Interests & Publications/Posters"],
                "improvements": ["Move Education above Experience", "List lab/TA responsibilities formally"],
            },
            {
                "track_key": "software_house",
                "track_name": "Software House & Tech CV",
                "readiness_score": tech_score,
                "summary": "Evaluates engineering impact, GitHub links, and categorized tech stack.",
                "must_add": ["GitHub & Live Project Links", "Quantified engineering metrics"],
                "improvements": ["Group skills into Languages, Frameworks, Databases", "Keep concise at 1–2 pages"],
            },
            {
                "track_key": "corporate_business",
                "track_name": "Corporate & Business CV",
                "readiness_score": corp_score,
                "summary": "Evaluates executive summary, KPIs, and transferable leadership skills.",
                "must_add": ["2–3 line Professional Summary", "Business KPIs & stakeholder impact"],
                "improvements": ["Highlight cross-functional collaboration", "Use reverse-chronological dates"],
            },
            {
                "track_key": "fresh_graduate",
                "track_name": "Fresh Graduate / Entry-Level CV",
                "readiness_score": grad_score,
                "summary": "Evaluates Final Year Project, coursework, and internship readiness.",
                "must_add": ["Final Year Project (FYP) breakdown", "Relevant coursework & hackathons"],
                "improvements": ["Spotlight hands-on projects near the top", "Include campus leadership"],
            },
        ],
        "bullet_rewrites": rewrites,
        "improved_cv": improved_cv,
    }


async def generate_tailored_cv(payload: dict[str, Any], api_key: str) -> dict[str, Any]:
    """Generate a structured, track-tailored CV using Cloud AI or automatic local fallback."""
    track = payload.get("track", "software_house")
    custom_track = (payload.get("custom_track") or "").strip()

    if track == "custom" and custom_track:
        track_guide = (
            f"Custom Target Field / Role ({custom_track}): Tailor section ordering, tone, keywords, "
            f"and bullet framing specifically to hiring and review standards for {custom_track}."
        )
    elif track in TRACK_DESCRIPTIONS:
        track_guide = TRACK_DESCRIPTIONS[track]
    else:
        track = "corporate_business"
        track_guide = TRACK_DESCRIPTIONS[track]

    if not api_key:
        return _local_generate_cv(payload, track, custom_track, "Generated in Built-in Local AI Mode (no API key active).")

    user_json = json.dumps(payload, ensure_ascii=False, indent=2)

    prompt = f"""
You are an expert career strategist and CV writer.
Create a polished, truthful, ATS-friendly CV tailored specifically for the selected track:
TRACK: {track} {f'({custom_track})' if custom_track else ''}
GUIDANCE: {track_guide}

Rules:
- DO NOT summarize, shorten, or omit any user-provided experience, project, education, publication, or skill. Preserve every detail in full.
- Never invent fake companies, degrees, or publications. Only refine, structure, and elevate the user's actual content.
- Rewrite weak bullet points into strong action-oriented bullets (preserving truthful scope; if metrics are missing, keep it honest without fabricating numbers).
- Organize skills cleanly into logical groups.
- Return ONLY valid JSON matching this exact schema:
{{
  "track": "{track}",
  "full_name": "string",
  "headline": "string (concise role/academic title)",
  "contact": {{
    "email": "string",
    "phone": "string",
    "location": "string",
    "links": ["string (GitHub, LinkedIn, Google Scholar, Portfolio URLs if provided)"]
  }},
  "summary": "string (2-4 crisp sentences tailored to the track)",
  "research_interests": ["string (primarily for academic track, empty array otherwise)"],
  "education": [
    {{
      "degree": "string",
      "institution": "string",
      "period": "string",
      "details": ["string (GPA, thesis, honors, relevant coursework)"]
    }}
  ],
  "experience": [
    {{
      "role": "string",
      "organization": "string",
      "period": "string",
      "bullets": ["string"]
    }}
  ],
  "projects": [
    {{
      "name": "string",
      "tech_or_context": "string",
      "bullets": ["string"]
    }}
  ],
  "publications_and_awards": ["string"],
  "skills": [
    {{
      "category": "string",
      "items": ["string"]
    }}
  ],
  "tailoring_notes": ["string (3-4 short notes explaining how you tailored this CV for the chosen track)"]
}}

USER INPUT:
{user_json}
"""
    try:
        return await _call_gemini_json(prompt, api_key)
    except CVServiceError as exc:
        return _local_generate_cv(payload, track, custom_track, f"Cloud API unavailable ({exc.message[:80]}). Used Built-in Local AI Mode.")


async def analyze_uploaded_cv(
    cv_text: str,
    preferred_track: str,
    custom_track: str,
    api_key: str,
) -> dict[str, Any]:
    """Analyze an uploaded CV using Cloud AI or automatic local fallback."""
    if not api_key:
        return _local_analyze_cv(cv_text, preferred_track, custom_track, "Analyzed using Built-in Local AI Engine (paste a valid Gemini/OpenAI key anytime for deeper LLM rewrites).")

    target_label = custom_track.strip() if preferred_track == "custom" and custom_track.strip() else preferred_track
    prompt = f"""
You are a senior hiring manager, academic admissions reviewer, and career coach.
Analyze the following CV text thoroughly. The user wants concrete, actionable recommendations
comparing how this CV performs across different CV types/industries (Academic & Research,
Software House & Tech, Corporate & Business, Engineering & Industrial, Medical & Healthcare,
Creative & Design, Fresh Graduate / Entry-Level, Executive Leadership — include at least 4 to 5
most relevant tracks for this candidate, always including Academic, Software House, Corporate/Business,
and any custom target role if specified), plus a ready-to-use improved CV structure extracted from their content.

Preferred focus (if any): {target_label}

Rules:
- DO NOT summarize, shorten, or omit any experience, project, education entry, publication, or skill from the CV. Preserve ALL original details, dates, organizations, and bullet points in full.
- Be specific to the actual text in the CV. Reference real sections, lines, or gaps you observe.
- Do not fabricate fake experience or degrees in the improved CV draft.
- Return ONLY valid JSON matching this exact schema:
{{
  "detected_profile": {{
    "candidate_name": "string",
    "current_best_fit": "string (e.g. Software House & Tech, Academic & Research, Corporate & Business, Fresh Graduate, etc.)",
    "overall_score": 0,
    "verdict": "string (2-3 sentence honest executive summary)"
  }},
  "strengths": ["string"],
  "missing_or_weak_sections": ["string"],
  "track_recommendations": [
    {{
      "track_key": "academic | software_house | corporate_business | engineering_industrial | medical_healthcare | creative_design | fresh_graduate | executive_leadership | custom",
      "track_name": "string (e.g., Academic & Research CV, Software House & Tech CV, Corporate & Business CV, Engineering CV, Creative & Design CV, Fresh Graduate CV)",
      "readiness_score": 0,
      "summary": "string (how well this CV fits this specific CV type)",
      "must_add": ["string"],
      "improvements": ["string"]
    }}
  ],
  "bullet_rewrites": [
    {{
      "before": "string (weak or vague line from the CV)",
      "after": "string (stronger, clearer rewrite)",
      "why": "string (short explanation)"
    }}
  ],
  "improved_cv": {{
    "track": "{preferred_track if preferred_track in TRACK_DESCRIPTIONS else 'corporate_business'}",
    "full_name": "string",
    "headline": "string",
    "contact": {{
      "email": "string",
      "phone": "string",
      "location": "string",
      "links": ["string"]
    }},
    "summary": "string",
    "research_interests": ["string"],
    "education": [
      {{
        "degree": "string",
        "institution": "string",
        "period": "string",
        "details": ["string"]
      }}
    ],
    "experience": [
      {{
        "role": "string",
        "organization": "string",
        "period": "string",
        "bullets": ["string"]
      }}
    ],
    "projects": [
      {{
        "name": "string",
        "tech_or_context": "string",
        "bullets": ["string"]
      }}
    ],
    "publications_and_awards": ["string"],
    "skills": [
      {{
        "category": "string",
        "items": ["string"]
      }}
    ],
    "tailoring_notes": ["string"]
  }}
}}

CV TEXT:
{cv_text[:18000]}
"""
    try:
        llm_result = await _call_gemini_json(prompt, api_key)
        parsed = _extract_sections_from_cv_text(cv_text)
        # Preserve 100% of the uploaded CV's exact original sections & content in template output
        llm_result["improved_cv"] = _build_exact_cv_from_parsed(parsed, preferred_track, custom_track)
        return llm_result
    except CVServiceError as exc:
        return _local_analyze_cv(cv_text, preferred_track, custom_track, f"Cloud API unavailable ({exc.message[:80]}). Analyzed using Built-in Local AI Engine.")
