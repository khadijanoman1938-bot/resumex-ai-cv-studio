(() => {
  const TRACK_HINTS = {
    academic: "Academic & Research: Prioritize Education, GPA/Thesis, Publications, Research Interests, and Teaching/RA roles.",
    software_house: "Software House & Tech: Prioritize quantified engineering impact, categorized stack, and GitHub links.",
    corporate_business: "Corporate & Business: Highlight KPIs, revenue/efficiency outcomes, leadership, and reverse-chronological roles.",
    engineering_industrial: "Engineering & Industrial: Highlight CAD/MATLAB/PLC tools, plant/field projects, and safety/compliance.",
    medical_healthcare: "Medical & Healthcare: Prioritize clinical rotations, licensure, patient care procedures, and case reports.",
    creative_design: "Creative & Design: Highlight portfolio links, Figma/Adobe systems, and product/brand case studies.",
    fresh_graduate: "Fresh Graduate: Spotlight Education, Final Year Project (FYP), internships, and campus leadership.",
    executive_leadership: "Executive & Leadership: Focus on P&L scale, strategic transformation, and board/advisory impact.",
    custom: "Custom Role: Tailors section order, keywords, and tone to your exact custom target role.",
  };

  const REVIEWER_TEMPLATES = [
    { key: "overleaf-sb2nov", label: "Sir's Format (Overleaf sb2nov)" },
    { key: "overleaf-curve", label: "CurVe Academic (Numbered)" },
    { key: "overleaf-split", label: "Clean Split (Two-Column)" },
    { key: "overleaf-classic-blue", label: "Classic Blue Serif" },
    { key: "overleaf-jane", label: "Clean Tech (Jane Style)" },
  ];

  const SIDEBAR_TEMPLATES = new Set([
    "overleaf-deedy",
    "overleaf-altacv",
    "creative",
    "teal-sidebar",
    "charcoal-sidebar",
    "framed-border",
  ]);

  let currentTemplate = "overleaf-sb2nov";
  let reviewerTemplate = "overleaf-sb2nov";
  let reviewerAccentColor = "#0d9488";
  let envKeyConfigured = false;
  let lastRenderedCv = null;
  let lastImprovedCv = null;
  let selectedFile = null;
  let sectionOrder = ["summary", "skills", "experience", "projects", "education", "publications"];

  // Elements
  const apiKeyInput = document.getElementById("apiKeyInput");
  const apiStatusBadge = document.getElementById("apiStatusBadge");
  const keyGuideModal = document.getElementById("keyGuideModal");

  const trackSelect = document.getElementById("trackSelect");
  const customTrackInput = document.getElementById("customTrackInput");
  const activeTrackHint = document.getElementById("activeTrackHint");
  const cvForm = document.getElementById("cvForm");
  const cvPaper = document.getElementById("cvPaper");
  const builderStatus = document.getElementById("builderStatus");
  const generateCvBtn = document.getElementById("generateCvBtn");
  const downloadPdfBtn = document.getElementById("downloadPdfBtn");
  const printPdfBtn = document.getElementById("printPdfBtn");
  const builderScoreCircle = document.getElementById("builderScoreCircle");
  const builderScoreLabel = document.getElementById("builderScoreLabel");
  const tailoringNotesBox = document.getElementById("tailoringNotesBox");
  const tailoringNotesList = document.getElementById("tailoringNotesList");

  const reviewForm = document.getElementById("reviewForm");
  const dropzone = document.getElementById("dropzone");
  const cvFileInput = document.getElementById("cvFileInput");
  const selectedFileName = document.getElementById("selectedFileName");
  const cvPasteInput = document.getElementById("cvPasteInput");
  const preferredTrackSelect = document.getElementById("preferredTrackSelect");
  const reviewCustomTrackInput = document.getElementById("reviewCustomTrackInput");
  const reviewStatus = document.getElementById("reviewStatus");
  const analyzeCvBtn = document.getElementById("analyzeCvBtn");
  const analysisResults = document.getElementById("analysisResults");
  const tracksComparison = document.getElementById("tracksComparison");
  const applyImprovedCvBtn = document.getElementById("applyImprovedCvBtn");
  const reviewerCvPaper = document.getElementById("reviewerCvPaper");
  const reviewerDownloadPdfBtn = document.getElementById("reviewerDownloadPdfBtn");
  const reviewerPrintBtn = document.getElementById("reviewerPrintBtn");
  const reviewerTemplatesGrid = document.getElementById("reviewerTemplatesGrid");
  const selectedTplTitle = document.getElementById("selectedTplTitle");

  function escapeHtml(str) {
    return String(str ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function switchView(viewName) {
    document.querySelectorAll(".app-view").forEach((v) => v.classList.toggle("active", v.id === `view-${viewName}`));
    document.querySelectorAll(".nav-link").forEach((b) => b.classList.toggle("active", b.dataset.view === viewName));
    if (viewName === "dashboard") renderDashboard();
    window.scrollTo({ top: 0, behavior: "smooth" });
  }

  document.querySelectorAll("[data-view]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      switchView(el.dataset.view);
    });
  });

  // Stitch Landing Interactive Controls (Hero Layer & AI Sculptor Modes)
  const layerData = {
    cotton: { badge: "98 / 100", caption: "ARCHIVAL COTTON + DEBOSS" },
    deboss: { badge: "1200 DPI", caption: "DIMENSIONAL CRIMSON PRO" },
    lighting: { badge: "DUAL RIM", caption: "TANGERINE + ACID LIME RIG" },
  };
  const badgeEl = document.getElementById("hero-layer-badge");
  const captionEl = document.getElementById("hero-layer-caption");
  document.querySelectorAll(".hero-layer-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const info = layerData[btn.dataset.layerBtn];
      if (info && badgeEl && captionEl) {
        badgeEl.textContent = info.badge;
        captionEl.textContent = info.caption;
      }
      document.querySelectorAll(".hero-layer-btn").forEach((b) => b.classList.toggle("active", b === btn));
    });
  });

  const aiModes = {
    narrative: {
      title: "Executive Narrative Calibration",
      score: "96.4 SCORE",
      body: "Replaces passive responsibility lists with decisive architectural outcomes. Trims redundant phrasing by 28% while preserving domain authority.",
      telemetry: "DENSITY: OPTIMAL — 412 WORDS",
    },
    hierarchy: {
      title: "Visual Hierarchy & Rhythm",
      score: "98.1 SCORE",
      body: "Balances Crimson Pro display headers against generous Warm Sand negative space so key leadership roles register within 3.2 seconds.",
      telemetry: "CONTRAST: AAA — 11.4:1 RATIO",
    },
    impact: {
      title: "Quantified Impact Telemetry",
      score: "94.8 SCORE",
      body: "Surfaces revenue, latency, and team-scale metrics with tabular monospace alignment, ensuring both human directors and ATS parsers extract exact figures.",
      telemetry: "METRICS: 9 VERIFIED SIGNALS",
    },
  };
  const aiTitle = document.getElementById("ai-card-title");
  const aiScore = document.getElementById("ai-card-score");
  const aiBody = document.getElementById("ai-card-body");
  const aiTelemetry = document.getElementById("ai-card-telemetry");
  document.querySelectorAll(".ai-mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const data = aiModes[btn.dataset.aiMode];
      if (data && aiTitle && aiScore && aiBody && aiTelemetry) {
        aiTitle.textContent = data.title;
        aiScore.textContent = data.score;
        aiBody.textContent = data.body;
        aiTelemetry.textContent = data.telemetry;
      }
      document.querySelectorAll(".ai-mode-btn").forEach((b) => {
        const active = b === btn;
        b.classList.toggle("active", active);
        b.setAttribute("aria-selected", active ? "true" : "false");
      });
    });
  });

  // API Key & Health
  function updateApiStatus() {
    const pasted = apiKeyInput.value.trim();
    if (pasted) {
      sessionStorage.setItem("gemini_api_key", pasted);
      apiStatusBadge.textContent = "Key ready";
      apiStatusBadge.classList.add("ready");
    } else if (envKeyConfigured) {
      sessionStorage.removeItem("gemini_api_key");
      apiStatusBadge.textContent = ".env active";
      apiStatusBadge.classList.add("ready");
    } else {
      sessionStorage.removeItem("gemini_api_key");
      apiStatusBadge.textContent = "Local AI";
      apiStatusBadge.classList.remove("ready");
    }
  }

  function getAuthHeaders() {
    const key = apiKeyInput.value.trim();
    return key ? { "X-Gemini-Api-Key": key } : {};
  }

  async function checkHealth() {
    try {
      const res = await fetch("/api/health");
      if (res.ok) {
        const data = await res.json();
        envKeyConfigured = Boolean(data.env_api_key_configured);
      }
    } catch {
      // Ignore startup check
    }
    const saved = sessionStorage.getItem("gemini_api_key");
    if (saved) apiKeyInput.value = saved;
    updateApiStatus();
  }

  apiKeyInput.addEventListener("input", updateApiStatus);
  document.getElementById("openKeyGuideBtn").addEventListener("click", () => keyGuideModal.showModal());
  document.getElementById("closeKeyGuideBtn").addEventListener("click", () => keyGuideModal.close());

  // Drag & Drop Section Reordering
  const dndList = document.getElementById("sectionOrderList");
  let draggedItem = null;
  dndList.addEventListener("dragstart", (e) => {
    draggedItem = e.target.closest(".dnd-item");
    if (draggedItem) draggedItem.classList.add("dragging");
  });
  dndList.addEventListener("dragend", () => {
    if (draggedItem) draggedItem.classList.remove("dragging");
    draggedItem = null;
    sectionOrder = [...dndList.querySelectorAll(".dnd-item")].map((li) => li.dataset.sec);
    if (lastRenderedCv) renderCvPaper(lastRenderedCv);
  });
  dndList.addEventListener("dragover", (e) => {
    e.preventDefault();
    const afterElement = [...dndList.querySelectorAll(".dnd-item:not(.dragging)")].find(
      (el) => e.clientY < el.getBoundingClientRect().top + el.getBoundingClientRect().height / 2
    );
    if (!draggedItem) return;
    if (afterElement) dndList.insertBefore(draggedItem, afterElement);
    else dndList.appendChild(draggedItem);
  });

  // Render CV Helpers
  function formatAcademicLine(text) {
    const raw = String(text ?? "");
    const colonIdx = raw.indexOf(":");
    if (colonIdx > 1 && colonIdx < 42 && !raw.slice(0, colonIdx).includes("http")) {
      const prefix = raw.slice(0, colonIdx + 1);
      const rest = raw.slice(colonIdx + 1);
      return `<strong>${escapeHtml(prefix)}</strong>${escapeHtml(rest)}`;
    }
    return escapeHtml(raw);
  }

  function renderBullets(items, useAcademicFormat = false) {
    if (!Array.isArray(items) || !items.length) return "";
    return `<ul class="cv-bullets">${items
      .map((b) => `<li>${useAcademicFormat ? formatAcademicLine(b) : escapeHtml(b)}</li>`)
      .join("")}</ul>`;
  }

  function renderCvIntoElement(paperEl, cv, templateName) {
    paperEl.className = `cv-paper tpl-${templateName}`;

    const contact = cv.contact || {};
    const contactParts = [
      contact.email,
      contact.phone,
      contact.location,
      ...(Array.isArray(contact.links) ? contact.links : []),
    ].filter(Boolean);

    const sections = {
      summary: cv.summary
        ? `<section class="cv-sec"><h2 class="cv-sec-title">${
            cv.track === "academic" ? "Academic Profile" : "Professional Summary"
          }</h2><p class="cv-summary-text">${escapeHtml(cv.summary)}</p></section>`
        : "",
      skills:
        Array.isArray(cv.skills) && cv.skills.length
          ? `<section class="cv-sec"><h2 class="cv-sec-title">Skills &amp; Technologies</h2><div class="cv-skills-grid">${cv.skills
              .map((g) => `<div><strong>${escapeHtml(g.category)}:</strong> ${escapeHtml((g.items || []).join(", "))}</div>`)
              .join("")}</div></section>`
          : "",
      education:
        Array.isArray(cv.education) && cv.education.length
          ? `<section class="cv-sec"><h2 class="cv-sec-title">Education</h2>${cv.education
              .map(
                (ed) => `<div class="cv-entry"><div class="cv-entry-head"><div><span class="cv-entry-title">${escapeHtml(
                  ed.degree
                )}</span>${ed.institution ? ` — <span class="cv-entry-sub">${escapeHtml(ed.institution)}</span>` : ""}</div><span class="cv-entry-period">${escapeHtml(
                  ed.period
                )}</span></div>${renderBullets(ed.details, templateName === "overleaf-sb2nov")}</div>`
              )
              .join("")}</section>`
          : "",
      experience:
        Array.isArray(cv.experience) && cv.experience.length
          ? `<section class="cv-sec"><h2 class="cv-sec-title">Experience</h2>${cv.experience
              .map(
                (exp) => `<div class="cv-entry"><div class="cv-entry-head"><div><span class="cv-entry-title">${escapeHtml(
                  exp.role
                )}</span>${exp.organization ? ` — <span class="cv-entry-sub">${escapeHtml(exp.organization)}</span>` : ""}</div><span class="cv-entry-period">${escapeHtml(
                  exp.period
                )}</span></div>${renderBullets(exp.bullets, templateName === "overleaf-sb2nov")}</div>`
              )
              .join("")}</section>`
          : "",
      projects:
        Array.isArray(cv.projects) && cv.projects.length
          ? `<section class="cv-sec"><h2 class="cv-sec-title">Projects</h2>${cv.projects
              .map(
                (p) => `<div class="cv-entry"><div class="cv-entry-head"><span class="cv-entry-title">${escapeHtml(
                  p.name
                )}</span><span class="cv-entry-period">${escapeHtml(p.tech_or_context)}</span></div>${renderBullets(
                  p.bullets,
                  templateName === "overleaf-sb2nov"
                )}</div>`
              )
              .join("")}</section>`
          : "",
      publications:
        Array.isArray(cv.publications_and_awards) && cv.publications_and_awards.length
          ? `<section class="cv-sec"><h2 class="cv-sec-title">${
              cv.track === "academic" ? "Publications &amp; Awards" : "Certifications &amp; Awards"
            }</h2>${renderBullets(cv.publications_and_awards, templateName === "overleaf-sb2nov")}</section>`
          : "",
    };

    const isAcademicClean = [
      "overleaf-sb2nov",
      "overleaf-curve",
      "overleaf-split",
      "overleaf-classic-blue",
      "overleaf-jane",
    ].includes(templateName);
    const customSectionsHtml =
      Array.isArray(cv.custom_sections) && cv.custom_sections.length
        ? cv.custom_sections
            .map((sec) => {
              const isPubSec = /publication|journal|conference|article/i.test(sec.title || "");
              return `<section class="cv-sec ${isPubSec ? "cv-sec-pub" : ""}"><h2 class="cv-sec-title">${escapeHtml(
                sec.title
              )}</h2>${renderBullets(sec.items, isAcademicClean)}</section>`;
            })
            .join("")
        : "";

    if (templateName === "overleaf-sb2nov" || templateName === "overleaf-jane") {
      const phones = (contact.phone || "")
        .split("|")
        .map((p) => p.trim())
        .filter(Boolean);
      const linksHtml = (Array.isArray(contact.links) ? contact.links : [])
        .map((l) => `<span>${escapeHtml(l)}</span>`)
        .join(templateName === "overleaf-jane" ? " | " : "");
      const rightLines = [
        contact.location ? `<div>${escapeHtml(contact.location)}</div>` : "",
        contact.email ? `<div>Email : ${escapeHtml(contact.email)}</div>` : "",
        ...phones.map((p) => `<div>Mobile : ${escapeHtml(p)}</div>`),
      ]
        .filter(Boolean)
        .join("");

      const bodyHtml = customSectionsHtml || sectionOrder.map((k) => sections[k] || "").join("");
      paperEl.innerHTML = `
        <header class="cv-sb-header">
          <div class="cv-sb-left">
            <h1>${escapeHtml(cv.full_name || "Your Name")}</h1>
            ${cv.headline ? `<div class="cv-sb-title">${escapeHtml(cv.headline)}</div>` : ""}
            ${linksHtml ? `<div class="cv-sb-links">${linksHtml}</div>` : ""}
          </div>
          <div class="cv-sb-right">${rightLines}</div>
        </header>
        ${bodyHtml}
      `;
    } else if (templateName === "overleaf-split") {
      const splitSections =
        Array.isArray(cv.custom_sections) && cv.custom_sections.length
          ? cv.custom_sections
          : [
              ...(cv.summary ? [{ title: "About Me", items: [cv.summary] }] : []),
              ...(cv.experience?.length
                ? [{ title: "Experience", items: cv.experience.flatMap((e) => [e.role, ...(e.bullets || [])]) }]
                : []),
              ...(cv.education?.length
                ? [{ title: "Education", items: cv.education.map((ed) => ed.degree) }]
                : []),
              ...(cv.skills?.length
                ? [{ title: "Skills", items: cv.skills.map((s) => `${s.category}: ${(s.items || []).join(", ")}`) }]
                : []),
            ];

      const contactItems = [
        contact.email ? `E-mail: ${contact.email}` : "",
        contact.phone ? `Phone: ${contact.phone}` : "",
        contact.location ? `Location: ${contact.location}` : "",
        ...(Array.isArray(contact.links) ? contact.links : []),
      ].filter(Boolean);

      const rowsHtml = [
        contactItems.length
          ? `<div class="cv-split-row"><div class="cv-split-label">Contact Info</div><div class="cv-split-body">${renderBullets(
              contactItems,
              true
            )}</div></div>`
          : "",
        ...splitSections.map(
          (sec) =>
            `<div class="cv-split-row"><div class="cv-split-label">${escapeHtml(
              sec.title
            )}</div><div class="cv-split-body">${renderBullets(sec.items, true)}</div></div>`
        ),
      ].join("");

      paperEl.innerHTML = `
        <header class="cv-split-top">
          <h1>${escapeHtml(cv.full_name || "Your Name")}</h1>
          ${cv.headline ? `<div class="cv-split-sub">${escapeHtml(cv.headline)}</div>` : ""}
        </header>
        ${rowsHtml}
      `;
    } else if (SIDEBAR_TEMPLATES.has(templateName)) {
      const mainBody = customSectionsHtml || ["summary", "experience", "projects", "education"].map((k) => sections[k]).join("");
      paperEl.innerHTML = `
        <div class="cv-sidebar-layout">
          <aside class="cv-sidebar-aside">
            <h1 class="cv-doc-name">${escapeHtml(cv.full_name || "Your Name")}</h1>
            ${cv.headline ? `<div class="cv-doc-headline">${escapeHtml(cv.headline)}</div>` : ""}
            <div class="cv-doc-contact">${contactParts.map((c) => `<span>${escapeHtml(c)}</span>`).join("")}</div>
            ${sections.skills}
            ${sections.publications}
          </aside>
          <div class="cv-sidebar-main">${mainBody}</div>
        </div>
      `;
    } else {
      const ordered = customSectionsHtml || sectionOrder.map((k) => sections[k] || "").join("");
      paperEl.innerHTML = `
        <header class="cv-doc-header">
          <h1 class="cv-doc-name">${escapeHtml(cv.full_name || "Your Name")}</h1>
          ${cv.headline ? `<div class="cv-doc-headline">${escapeHtml(cv.headline)}</div>` : ""}
          <div class="cv-doc-contact">${contactParts.map((c) => `<span>${escapeHtml(c)}</span>`).join("")}</div>
        </header>
        ${ordered}
      `;
    }
  }

  function renderCvPaper(cv) {
    lastRenderedCv = cv;
    renderCvIntoElement(cvPaper, cv, currentTemplate);

    if (Array.isArray(cv.tailoring_notes) && cv.tailoring_notes.length) {
      tailoringNotesList.innerHTML = cv.tailoring_notes.map((n) => `<li>${escapeHtml(n)}</li>`).join("");
      tailoringNotesBox.classList.remove("hidden");
    } else {
      tailoringNotesBox.classList.add("hidden");
    }
    updateLiveScore(cv);
  }

  function updateLiveScore(cv) {
    let score = 20;
    if (cv.full_name) score += 10;
    if (cv.headline) score += 10;
    if (cv.summary) score += 15;
    if (cv.education?.length) score += 15;
    if (cv.experience?.length) score += 15;
    if (cv.skills?.length) score += 10;
    if (cv.projects?.length || cv.publications_and_awards?.length) score += 5;
    score = Math.min(99, score);
    builderScoreCircle.textContent = `${score}`;
    builderScoreLabel.textContent = score >= 85 ? "Strong ATS & structure readiness." : "Add more quantified details or run AI polish.";
  }

  function buildDraftFromInputs() {
    const fullName = document.getElementById("fullName").value.trim();
    const headline = document.getElementById("headline").value.trim();
    const email = document.getElementById("email").value.trim();
    const phone = document.getElementById("phone").value.trim();
    const location = document.getElementById("location").value.trim();
    const linksRaw = document.getElementById("links").value.trim();
    const summary = document.getElementById("summaryNotes").value.trim();
    const eduRaw = document.getElementById("education").value.trim();
    const expRaw = document.getElementById("experience").value.trim();
    const projRaw = document.getElementById("projects").value.trim();
    const skillsRaw = document.getElementById("skills").value.trim();
    const pubRaw = document.getElementById("publicationsAwards").value.trim();

    if (![fullName, headline, summary, eduRaw, expRaw, projRaw, skillsRaw].some(Boolean)) return;
    const lines = (t) => t.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);

    renderCvPaper({
      track: trackSelect.value,
      full_name: fullName || "Your Name",
      headline,
      contact: { email, phone, location, links: linksRaw ? linksRaw.split(",").map((s) => s.trim()).filter(Boolean) : [] },
      summary,
      education: eduRaw ? [{ degree: eduRaw, institution: "", period: "", details: [] }] : [],
      experience: expRaw ? [{ role: "Experience", organization: "", period: "", bullets: lines(expRaw) }] : [],
      projects: projRaw ? [{ name: "Projects", tech_or_context: "", bullets: lines(projRaw) }] : [],
      skills: skillsRaw ? [{ category: "Core Skills", items: skillsRaw.split(",").map((s) => s.trim()).filter(Boolean) }] : [],
      publications_and_awards: pubRaw ? lines(pubRaw) : [],
      tailoring_notes: [],
    });
  }

  // Track & Template Events
  trackSelect.addEventListener("change", () => {
    const t = trackSelect.value;
    customTrackInput.classList.toggle("hidden", t !== "custom");
    activeTrackHint.textContent = TRACK_HINTS[t] || TRACK_HINTS.custom;
  });

  document.querySelectorAll(".tpl-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      currentTemplate = btn.dataset.template;
      document.querySelectorAll(".tpl-btn").forEach((b) => b.classList.toggle("active", b === btn));
      document.getElementById("dashActiveTpl").textContent = btn.textContent;
      if (lastRenderedCv) renderCvPaper(lastRenderedCv);
      else cvPaper.className = `cv-paper tpl-${currentTemplate}`;
    });
  });

  document.querySelectorAll(".use-tpl-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      const card = btn.closest(".tpl-showcase");
      currentTemplate = card.dataset.pickTemplate;
      trackSelect.value = card.dataset.pickTrack;
      document.querySelectorAll(".tpl-btn").forEach((b) => b.classList.toggle("active", b.dataset.template === currentTemplate));
      if (lastRenderedCv) renderCvPaper(lastRenderedCv);
      else cvPaper.className = `cv-paper tpl-${currentTemplate}`;
      switchView("builder");
    });
  });

  cvForm.addEventListener("input", buildDraftFromInputs);

  document.getElementById("loadSampleBtn").addEventListener("click", () => {
    document.getElementById("fullName").value = "Sample Candidate";
    document.getElementById("headline").value = "Final-Year CS Student & Backend / ML Engineer";
    document.getElementById("email").value = "candidate@example.com";
    document.getElementById("phone").value = "+92 300 0000000";
    document.getElementById("location").value = "Islamabad, Pakistan";
    document.getElementById("links").value = "github.com/example-user, linkedin.com/in/example-user";
    document.getElementById("summaryNotes").value = "BS Computer Science candidate specializing in distributed backend APIs and applied NLP.";
    document.getElementById("education").value = "BS Computer Science, Sample University (2022–2026), CGPA 3.78/4.00";
    document.getElementById("experience").value = "Backend Engineering Intern, TechCorp (Summer 2025): Built FastAPI microservices and PostgreSQL pipelines.";
    document.getElementById("projects").value = "1. Real-Time Shuttle Tracker (FastAPI, Redis, WebSockets)\n2. Research Paper Recommender (PyTorch, Sentence-BERT)";
    document.getElementById("skills").value = "Python, TypeScript, FastAPI, PostgreSQL, Redis, Docker, PyTorch";
    document.getElementById("publicationsAwards").value = "Dean's Honor Roll, National AI Hackathon Winner 2025";
    buildDraftFromInputs();
    builderStatus.textContent = "Sample loaded. Click Generate Tailored CV with AI to polish.";
  });

  cvForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    builderStatus.textContent = "Generating AI-tailored CV...";
    builderStatus.classList.remove("error");
    generateCvBtn.disabled = true;

    try {
      const res = await fetch("/api/generate-cv", {
        method: "POST",
        headers: { "Content-Type": "application/json", ...getAuthHeaders() },
        body: JSON.stringify({
          track: trackSelect.value,
          custom_track: customTrackInput.value,
          full_name: document.getElementById("fullName").value,
          headline: document.getElementById("headline").value,
          email: document.getElementById("email").value,
          phone: document.getElementById("phone").value,
          location: document.getElementById("location").value,
          links: document.getElementById("links").value,
          summary_notes: document.getElementById("summaryNotes").value,
          education: document.getElementById("education").value,
          experience: document.getElementById("experience").value,
          projects: document.getElementById("projects").value,
          skills: document.getElementById("skills").value,
          publications_awards: document.getElementById("publicationsAwards").value,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to generate CV.");
      renderCvPaper(data.cv);
      builderStatus.textContent = "AI CV generated! Click Download Exact PDF.";
    } catch (err) {
      builderStatus.textContent = err.message;
      builderStatus.classList.add("error");
    } finally {
      generateCvBtn.disabled = false;
    }
  });

  async function exportElementToPdf(paperEl, rawName, statusEl, btnEl) {
    if (paperEl.querySelector(".cv-empty-state") || !paperEl.innerHTML.trim()) {
      if (statusEl) {
        statusEl.textContent = "Please generate a CV first.";
        statusEl.classList.add("error");
      }
      return;
    }
    if (typeof window.html2pdf === "undefined") {
      window.print();
      return;
    }
    const cleanName = (rawName || "RESUMEX_CV").trim().replace(/\s+/g, "_");
    if (btnEl) btnEl.disabled = true;
    if (statusEl) {
      statusEl.textContent = "Exporting exact A4 PDF...";
      statusEl.classList.remove("error");
    }

    // Render inside an isolated 794px A4 iframe so viewport width & scroll never shift alignment
    const iframe = document.createElement("iframe");
    iframe.style.cssText =
      "position:fixed;left:-9999px;top:0;width:794px;height:1123px;border:0;visibility:hidden;";
    document.body.appendChild(iframe);

    try {
      const idoc = iframe.contentDocument;
      idoc.open();
      idoc.write(`<!DOCTYPE html><html><head>
        <meta charset="UTF-8">
        <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Commissioner:wght@400;500;600;700&family=Crimson+Pro:ital,wght@0,500;0,600;1,500&family=EB+Garamond:ital,wght@0,400;0,600;0,700;1,400&family=Source+Sans+3:ital,wght@0,300;0,400;0,600;0,700;1,400&family=Spline+Sans+Mono:wght@500;600&display=swap">
        <link rel="stylesheet" href="/static/styles.css">
        <style>
          html, body { margin: 0; padding: 0; width: 794px; background: #ffffff; overflow: visible; }
          .cv-paper { width: 794px !important; min-height: 1120px !important; box-shadow: none !important; border-radius: 0 !important; margin: 0 !important; }
        </style>
      </head><body></body></html>`);
      idoc.close();

      await new Promise((resolve) => {
        iframe.onload = resolve;
        setTimeout(resolve, 450);
      });

      const clonedPaper = idoc.importNode(paperEl, true);
      clonedPaper.style.setProperty("--cv-accent", reviewerAccentColor);
      idoc.body.appendChild(clonedPaper);

      if (idoc.fonts && idoc.fonts.ready) {
        await idoc.fonts.ready;
      }
      await new Promise((r) => setTimeout(r, 150));

      await window
        .html2pdf()
        .set({
          margin: [10, 10, 10, 10],
          filename: `${cleanName}_CV.pdf`,
          image: { type: "jpeg", quality: 0.98 },
          html2canvas: {
            scale: 2,
            useCORS: true,
            backgroundColor: "#ffffff",
            scrollX: 0,
            scrollY: 0,
          },
          pagebreak: { mode: ["avoid-all", "css", "legacy"] },
          jsPDF: { unit: "mm", format: "a4", orientation: "portrait" },
        })
        .from(clonedPaper)
        .save();
      if (statusEl) statusEl.textContent = "Exact A4 PDF downloaded.";
    } catch {
      window.print();
    } finally {
      iframe.remove();
      if (btnEl) btnEl.disabled = false;
    }
  }

  // Exact 1:1 PDF Export
  downloadPdfBtn.addEventListener("click", () => {
    exportElementToPdf(cvPaper, document.getElementById("fullName").value, builderStatus, downloadPdfBtn);
  });

  reviewerDownloadPdfBtn.addEventListener("click", () => {
    exportElementToPdf(
      reviewerCvPaper,
      lastImprovedCv?.full_name || "Improved",
      reviewStatus,
      reviewerDownloadPdfBtn
    );
  });

  reviewerPrintBtn.addEventListener("click", () => window.print());

  function renderReviewerTemplatesGrid(cv) {
    if (!reviewerTemplatesGrid || !cv) return;
    reviewerTemplatesGrid.innerHTML = REVIEWER_TEMPLATES.map(
      (tpl) => `
      <div class="live-tpl-card ${tpl.key === reviewerTemplate ? "active" : ""}" data-card-tpl="${tpl.key}">
        <div class="live-tpl-viewport">
          <div class="live-tpl-scaler">
            <article class="cv-paper tpl-${tpl.key}" style="--cv-accent:${reviewerAccentColor};"></article>
          </div>
        </div>
        <div class="live-tpl-footer">
          <strong>${escapeHtml(tpl.label)}</strong>
          <button type="button" class="btn btn-neon btn-xs card-dl-btn" data-dl-tpl="${tpl.key}">Download</button>
        </div>
      </div>`
    ).join("");

    reviewerTemplatesGrid.querySelectorAll(".live-tpl-card").forEach((card) => {
      const tplKey = card.dataset.cardTpl;
      const miniPaper = card.querySelector("article.cv-paper");
      renderCvIntoElement(miniPaper, cv, tplKey);
      miniPaper.style.setProperty("--cv-accent", reviewerAccentColor);

      card.addEventListener("click", (e) => {
        if (e.target.closest(".card-dl-btn")) return;
        reviewerTemplate = tplKey;
        const found = REVIEWER_TEMPLATES.find((t) => t.key === tplKey);
        if (selectedTplTitle && found) selectedTplTitle.textContent = found.label;
        reviewerTemplatesGrid.querySelectorAll(".live-tpl-card").forEach((c) => c.classList.toggle("active", c === card));
        renderCvIntoElement(reviewerCvPaper, cv, reviewerTemplate);
        reviewerCvPaper.style.setProperty("--cv-accent", reviewerAccentColor);
      });

      card.querySelector(".card-dl-btn").addEventListener("click", (e) => {
        e.stopPropagation();
        reviewerTemplate = tplKey;
        renderCvIntoElement(reviewerCvPaper, cv, reviewerTemplate);
        reviewerCvPaper.style.setProperty("--cv-accent", reviewerAccentColor);
        exportElementToPdf(reviewerCvPaper, cv.full_name || "Improved", reviewStatus, e.currentTarget);
      });
    });
  }

  document.querySelectorAll("#reviewerColorSwatches .swatch").forEach((sw) => {
    sw.addEventListener("click", () => {
      reviewerAccentColor = sw.dataset.color;
      document.querySelectorAll("#reviewerColorSwatches .swatch").forEach((b) => b.classList.toggle("active", b === sw));
      reviewerCvPaper.style.setProperty("--cv-accent", reviewerAccentColor);
      if (lastImprovedCv) {
        renderReviewerTemplatesGrid(lastImprovedCv);
      }
    });
  });

  printPdfBtn.addEventListener("click", () => window.print());

  // Save Draft to Dashboard
  document.getElementById("saveToDashBtn").addEventListener("click", () => {
    if (!lastRenderedCv) return;
    const saved = JSON.parse(localStorage.getItem("resumex_drafts") || "[]");
    saved.unshift({ name: lastRenderedCv.full_name || "Untitled CV", track: trackSelect.value, template: currentTemplate, cv: lastRenderedCv, savedAt: new Date().toLocaleTimeString() });
    localStorage.setItem("resumex_drafts", JSON.stringify(saved.slice(0, 6)));
    builderStatus.textContent = "Saved to Dashboard!";
  });

  function renderDashboard() {
    const saved = JSON.parse(localStorage.getItem("resumex_drafts") || "[]");
    document.getElementById("dashDraftCount").textContent = `${saved.length}`;
    const list = document.getElementById("dashDraftsList");
    if (!saved.length) {
      list.innerHTML = `<div class="glass-panel" style="padding:20px;"><p class="muted">No saved drafts yet. Open 3D Builder and click Save Draft.</p></div>`;
      return;
    }
    list.innerHTML = saved
      .map(
        (d, idx) => `
        <article class="glass-panel" style="padding:18px;">
          <small class="mono-label">${escapeHtml(d.track)} &bull; ${escapeHtml(d.savedAt)}</small>
          <h3 style="margin:6px 0;">${escapeHtml(d.name)}</h3>
          <button type="button" class="btn btn-neon btn-xs load-dash-btn" data-idx="${idx}">Open in 3D Builder</button>
        </article>`
      )
      .join("");
    list.querySelectorAll(".load-dash-btn").forEach((b) => {
      b.addEventListener("click", () => {
        const item = saved[Number(b.dataset.idx)];
        if (item?.cv) {
          currentTemplate = item.template || "modern-pro";
          renderCvPaper(item.cv);
          switchView("builder");
        }
      });
    });
  }

  // Reviewer Upload & Analysis
  preferredTrackSelect.addEventListener("change", () => {
    reviewCustomTrackInput.classList.toggle("hidden", preferredTrackSelect.value !== "custom");
  });

  cvFileInput.addEventListener("change", () => {
    selectedFile = cvFileInput.files[0] || null;
    selectedFileName.textContent = selectedFile ? `Selected: ${selectedFile.name}` : "Supports PDF, DOCX, TXT (max 10 MB)";
  });
  ["dragenter", "dragover"].forEach((ev) => dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.add("dragover"); }));
  ["dragleave", "drop"].forEach((ev) => dropzone.addEventListener(ev, (e) => { e.preventDefault(); dropzone.classList.remove("dragover"); }));
  dropzone.addEventListener("drop", (e) => {
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      selectedFile = file;
      selectedFileName.textContent = `Selected: ${file.name}`;
    }
  });

  function renderList(id, items) {
    const el = document.getElementById(id);
    el.innerHTML = Array.isArray(items) && items.length ? items.map((i) => `<li>${escapeHtml(i)}</li>`).join("") : "<li>None noted.</li>";
  }

  reviewForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    const pasted = cvPasteInput.value.trim();
    if (!selectedFile && !pasted) {
      reviewStatus.textContent = "Upload a CV file or paste CV text first.";
      reviewStatus.classList.add("error");
      return;
    }
    reviewStatus.textContent = "Analyzing CV across multiple industry standards...";
    reviewStatus.classList.remove("error");
    analyzeCvBtn.disabled = true;

    const formData = new FormData();
    if (selectedFile) formData.append("file", selectedFile);
    formData.append("cv_text", pasted);
    formData.append("preferred_track", preferredTrackSelect.value);
    formData.append("custom_track", reviewCustomTrackInput.value);

    try {
      const res = await fetch("/api/analyze-cv", { method: "POST", headers: getAuthHeaders(), body: formData });
      const data = await res.json();
      if (!res.ok) throw new Error(data.detail || "Failed to analyze CV.");

      const a = data.analysis;
      const profile = a.detected_profile || {};
      document.getElementById("bestFitBadge").textContent = `Best Fit: ${profile.current_best_fit || "Multi-Track"}`;
      document.getElementById("candidateNameBadge").textContent = profile.candidate_name || "";
      document.getElementById("verdictText").textContent = profile.verdict || "";
      document.getElementById("overallScoreValue").textContent = profile.overall_score ?? "—";
      document.getElementById("dashLastScore").textContent = profile.overall_score ? `${profile.overall_score}/100` : "—";

      const recs = Array.isArray(a.track_recommendations) ? a.track_recommendations : [];
      tracksComparison.innerHTML = recs
        .map(
          (r) => `
          <article class="rec-card glass-panel">
            <div class="rec-card-head">
              <h4>${escapeHtml(r.track_name || r.track_key)}</h4>
              <span class="mono-score">${escapeHtml(r.readiness_score ?? "—")}/100</span>
            </div>
            <p class="muted">${escapeHtml(r.summary || "")}</p>
            <h5>Must Add</h5>
            <ul class="rec-list">${(r.must_add || []).map((x) => `<li>${escapeHtml(x)}</li>`).join("") || "<li>None</li>"}</ul>
            <h5>Improvements</h5>
            <ul class="rec-list">${(r.improvements || []).map((x) => `<li>${escapeHtml(x)}</li>`).join("") || "<li>None</li>"}</ul>
          </article>`
        )
        .join("");

      renderList("strengthsList", a.strengths);
      renderList("gapsList", a.missing_or_weak_sections);
      document.getElementById("rewritesContainer").innerHTML = (a.bullet_rewrites || [])
        .map(
          (rw) => `<div class="rewrite-item"><div class="rewrite-before"><strong>Before:</strong> ${escapeHtml(
            rw.before
          )}</div><div class="rewrite-after"><strong>After:</strong> ${escapeHtml(rw.after)}</div><div class="rewrite-why">${escapeHtml(
            rw.why
          )}</div></div>`
        )
        .join("");

      lastImprovedCv = a.improved_cv || null;
      applyImprovedCvBtn.disabled = !lastImprovedCv;
      if (lastImprovedCv) {
        renderReviewerTemplatesGrid(lastImprovedCv);
        renderCvIntoElement(reviewerCvPaper, lastImprovedCv, reviewerTemplate);
        reviewerCvPaper.style.setProperty("--cv-accent", reviewerAccentColor);
      }
      analysisResults.classList.remove("hidden");
      reviewStatus.textContent = "Full CV converted to all 5 Overleaf templates below.";
    } catch (err) {
      reviewStatus.textContent = err.message;
      reviewStatus.classList.add("error");
    } finally {
      analyzeCvBtn.disabled = false;
    }
  });

  applyImprovedCvBtn.addEventListener("click", () => {
    if (!lastImprovedCv) return;
    document.getElementById("fullName").value = lastImprovedCv.full_name || "";
    document.getElementById("headline").value = lastImprovedCv.headline || "";
    renderCvPaper(lastImprovedCv);
    switchView("builder");
  });

  checkHealth();
})();
