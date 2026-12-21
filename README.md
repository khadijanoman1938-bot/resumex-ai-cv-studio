# AI CV Studio — Academic, Software House & General Purpose CV Builder & Reviewer

A Python (FastAPI) + vanilla HTML/CSS/JS web application powered by Google Gemini API.

## Features
- **AI CV Builder**: Enter your content and generate a tailored, print-ready A4 CV for **Academic**, **Software House**, or **General Purpose** tracks.
- **CV Upload & AI Recommendations**: Upload a `.pdf`, `.docx`, or `.txt` CV (or paste text) to receive structured recommendations across **Academic**, **Software House**, and **General Purpose** standards, missing-section alerts, and Before → After bullet rewrites.
- **One-Click Conversion**: Turn any uploaded CV + AI recommendations into a polished, downloadable PDF CV.

## Setup & Run
1. Activate the virtual environment:
   ```powershell
   cd c:\AIproject\ai-cv-studio
   .\.venv\Scripts\Activate.ps1
   ```
2. Add your Gemini API key in `.env` (copy `.env.example` to `.env`) OR paste it directly in the website's top bar.
3. Start the server:
   ```powershell
   uvicorn app:app --reload --port 8000
   ```
4. Open http://localhost:8000 in your browser.
