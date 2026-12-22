# CareerPilot — Requirements & API Keys Guide

CareerPilot is designed **local-first**: you can run the entire workflow (resume parsing, resume evaluation, job discovery, 1–5 fit scoring, fact-grounded resume tailoring, Reviewer Agent critique, PDF export, and post-application email analysis) with **ZERO paid API keys** using **Ollama** + **free public job boards**.

When you want faster/stronger cloud models, broader LinkedIn/Indeed job aggregation, or one-click SMTP email sending, add any optional keys below in either:
1. The **AI & API Keys** tab inside the web app (`http://localhost:3000`), OR
2. A `.env.local` file copied from `.env.example`.

---

## 1. System Requirements

| Requirement | Minimum Version | Status / Notes |
| --- | --- | --- |
| **Node.js** | v22.5+ (uses built-in `node:sqlite`) | Verified working on Node v26.13.1 |
| **npm** | v10+ | Included with Node.js |
| **Database** | SQLite (built into Node.js) | **Zero setup** — stored locally in `data/careerpilot.db` |
| **Ollama** *(Optional, recommended for free local AI)* | Latest | Pre-installed on your machine with `llama3.1:latest` |

---

## 2. AI Model Providers (Choose ONE)

| Provider | Required? | Cost / Free Tier | Env Variables | Where to Get Key |
| --- | --- | --- | --- | --- |
| **Ollama (Local)** | Default (No key needed) | **100% Free & Private** | `AI_PROVIDER=ollama`<br>`OLLAMA_URL=http://localhost:11434`<br>`OLLAMA_MODEL=llama3.1:latest` | https://ollama.com (already installed locally!) |
| **Google Gemini** | Optional | Generous free tier | `AI_PROVIDER=gemini`<br>`GEMINI_API_KEY=...`<br>`GEMINI_MODEL=gemini-2.5-flash` | https://aistudio.google.com/apikey |
| **OpenAI** *(or Groq / LM Studio / DeepSeek)* | Optional | Pay-as-you-go | `AI_PROVIDER=openai`<br>`OPENAI_API_KEY=...`<br>`OPENAI_BASE_URL=https://api.openai.com/v1`<br>`OPENAI_MODEL=gpt-4o-mini` | https://platform.openai.com/api-keys |
| **Anthropic Claude** | Optional | Pay-as-you-go | `AI_PROVIDER=anthropic`<br>`ANTHROPIC_API_KEY=...`<br>`ANTHROPIC_MODEL=claude-3-5-sonnet-latest` | https://console.anthropic.com/ |
| **OpenRouter** | Optional | Free & paid models | `AI_PROVIDER=openrouter`<br>`OPENROUTER_API_KEY=...`<br>`OPENROUTER_MODEL=anthropic/claude-3.5-sonnet` | https://openrouter.ai/keys |

> **Tip:** If you want faster cloud responses without paying, **Google Gemini (`gemini-2.5-flash`)** has a free API tier, and **Ollama (`llama3.1:latest`)** runs completely offline on your PC.

---

## 3. Job Search & Discovery Sources

### Built-In FREE Sources (No API Keys Needed!)
These work immediately out of the box:
- **Remotive** — Remote tech, software, product, and design jobs.
- **Arbeitnow** — Global & European tech/remote job board.
- **Himalayas** — Remote jobs with salary & location metadata.
- **Public ATS Company Boards (Greenhouse, Lever, Ashby)** — Direct zero-token scanning of company career pages (inspired by `career-ops`). Customize the list in Settings or `ATS_COMPANY_BOARDS`, e.g.:
  ```env
  ATS_COMPANY_BOARDS=greenhouse:stripe,greenhouse:figma,greenhouse:airbnb,lever:netflix,ashby:linear,ashby:openai
  ```
- **Manual URL / Job Description Paste** — Paste any job posting URL (auto-fetched) or raw JD text from LinkedIn, Indeed, Naukri, Wellfound, etc.

### Optional Paid / Free-Tier Job Aggregator Keys
| Source | Coverage | Env Variables | Where to Get Key |
| --- | --- | --- | --- |
| **JSearch** | Aggregates LinkedIn, Indeed, Glassdoor, ZipRecruiter via Google for Jobs | `JSEARCH_API_KEY=...`<br>`JSEARCH_HOST=rapidapi` *(or `openwebninja`)* | https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch or https://openwebninja.com/ |
| **Adzuna** | Global job listings (US, UK, IN, DE, CA, AU, etc.) | `ADZUNA_APP_ID=...`<br>`ADZUNA_APP_KEY=...`<br>`ADZUNA_COUNTRY=us` | https://developer.adzuna.com/ |

---

## 4. Optional SMTP Email Sending (Direct Email Applications)

You do **NOT** need SMTP to apply — CareerPilot always gives you:
- **Copy Email** & **Open in Mail App (`mailto:`)** for direct email applications
- **How to Apply & Win This Role** step-by-step portal playbooks + pre-filled screening answers
- **Post-Application Email Analyzer** (paste any email you receive to classify it, update status, and draft a reply)

If you want CareerPilot to send direct application emails on your click, configure SMTP:

| Variable | Example (Gmail) | Notes |
| --- | --- | --- |
| `SMTP_HOST` | `smtp.gmail.com` | Your email provider's SMTP host |
| `SMTP_PORT` | `587` | `587` (STARTTLS) or `465` (SSL) |
| `SMTP_USER` | `you@gmail.com` | Your email login |
| `SMTP_PASS` | `xxxx xxxx xxxx xxxx` | Use a **Google App Password** (not your normal Gmail password): https://myaccount.google.com/apppasswords |
| `SMTP_FROM` | `Your Name <you@gmail.com>` | Display name & sender email |

---

## 5. Quick Start Checklist

1. Start the app:
   ```powershell
   npm.cmd run dev
   ```
2. Open **http://localhost:3000** in your browser.
3. Go to **AI & API Keys** → click **Test AI Connection** (defaults to your local Ollama `llama3.1:latest`, or switch to Gemini/OpenAI/Anthropic/OpenRouter).
4. Go to **Profile & Resume** → upload your resume (PDF/DOCX/TXT/MD) OR fill out the manual form → review the AI evaluation → save your Job Preferences.
5. Go to **Job Discovery** → search online jobs → click **Evaluate Fit** → click **Tailor Resume & Apply**.
