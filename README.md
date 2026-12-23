# CareerPilot — Local-First AI Job Search & Resume Command Center

**CareerPilot** is a free, local-first, privacy-respecting AI job application workspace for **Windows (`.exe`)** and **Android (`.apk`)** — with **zero cloud hosting required** and **zero mandatory API keys**.

Upload your resume once, let CareerPilot audit your ATS readiness, discover matching jobs across free public boards & company ATS portals, generate strictly fact-grounded tailored resumes & cover letters, verify them with an independent Reviewer Agent, and track applications & recruiter emails — all stored locally on your own PC in SQLite.

---

## ✨ Key Features

- **Centralized Verified Profile & Resume Audit**: Upload PDF, DOCX, TXT, or Markdown resumes (or fill in your profile manually). CareerPilot parses your experience and evaluates ATS readiness, impact, clarity, and missing sections with actionable fixes.
- **Zero-Key Job Discovery**: Automatically scan free public job boards and direct company ATS feeds (**Remotive**, **Arbeitnow**, **Himalayas**, **Greenhouse**, **Lever**, **Ashby**) with a built-in **10-minute query cache** to protect rate limits. Optional support for **JSearch** (LinkedIn/Indeed/Glassdoor) and **Adzuna**.
- **1–5 Fit Scoring Rubric**: Every job is scored against your verified profile and preferences (`Apply Now`, `Tailor & Apply`, `Worth Considering`, `Skip`) with matched/missing skills, pros, cons, and legitimacy notes.
- **Zero-Hallucination Resume & Cover Letter Tailoring**: Reframes and highlights your *real* experience to match JD keywords without ever inventing companies, degrees, or fake metrics.
- **Deterministic ATS & Fact Verification**: Checks keyword coverage and verifies that every company and school in the tailored resume actually exists in your profile.
- **Independent Reviewer Agent & Refinement Chat**: A second hiring-manager critique pass flags weak bullets or red flags, plus interactive chat refinement to polish your resume & cover letter.
- **Ready-to-Apply Playbook & Email Tracker**: Generates portal steps, screening answers, and recruiter outreach notes. Analyze received emails, extract deadlines/next steps, draft replies, and optionally send via SMTP.
- **Built-in Hardware Check & Live Token Telemetry**: On every Home load, see your PC's CPU/RAM specs, local Ollama readiness, recommended model, Android APK connect URL, estimated tokens per action, and live cost/token usage.

---

## 🌐 3 Ways to Use CareerPilot

1. **Windows Desktop App (`.exe`)** — 100% local SQLite + Ollama (free/private) or Cloud API key.
2. **Android Companion App (`.apk`)** — Connects directly to your Windows PC running CareerPilot over Wi-Fi/Tailscale.
3. **Cloud Web App (Vercel)** — Open **[careerpilot-one-pearl.vercel.app](https://careerpilot-one-pearl.vercel.app)** from any device, paste your own **Google Gemini (free tier)**, OpenAI, Anthropic, or OpenRouter API key, and search/tailor jobs immediately. *(Note: On serverless Vercel, `/tmp` SQLite storage is ephemeral per instance and resets on cold starts — best for single-user testing or quick cloud sessions.)*

## 📦 Download Windows `.exe` & Android `.apk`

Pre-built binaries are automatically built and published on the **[GitHub Releases](../../releases)** page:
- **Windows Desktop Installer**: `CareerPilot-<version>-Windows-Setup.exe` (Desktop & Start Menu shortcuts)
- **Windows Portable**: `CareerPilot-<version>-Windows-Portable.exe` (no installation required)
- **Android Companion App**: `app-debug.apk`

---

## 🖥️ PC Requirements & AI Options

CareerPilot shows your exact detected PC specs right on the Home screen on every load.

| AI Mode | PC Requirements | Recommended Model | Speed | Cost |
|---|---|---|---|---|
| **Local Ollama (Recommended on capable PCs)** | **Min:** 8 GB RAM, 4+ CPU cores<br>**Best:** 16 GB+ RAM, 8+ CPU cores | `llama3.2:3b` (8–15 GB RAM)<br>`llama3.1:latest` (16+ GB RAM) | 8–70s / action | **100% Free & Private** |
| **Cloud API Key (Any PC)** | Any PC (works even with < 8 GB RAM / no GPU) | **Google Gemini (free tier)**, OpenAI, Anthropic Claude, or OpenRouter | 1–5s / action | Free tier / BYOK |

To use local Ollama:
1. Install Ollama from [ollama.com/download](https://ollama.com/download)
2. Run: `ollama pull llama3.1:latest` (or `llama3.2:3b` for 8 GB RAM PCs)
3. Launch CareerPilot — it automatically detects Ollama.

To use a free Gemini API key instead:
1. Create a key at [aistudio.google.com/apikey](https://aistudio.google.com/apikey)
2. Paste it in CareerPilot's Startup Setup modal or **Settings & AI**.

---

## 📱 How Windows `.exe` & Android `.apk` Work Together

No cloud server or Vercel account is needed:
1. Install & launch **CareerPilot** on your Windows PC. The embedded server runs locally on port `3847` and stores your SQLite database in `%APPDATA%\careerpilot\data\careerpilot.db`.
2. On the CareerPilot Home screen, copy the **Android APK Connect URL** (e.g., `http://192.168.1.10:3847`).
3. Ensure your Android phone and Windows PC are on the **same Wi-Fi** (or connected via Tailscale).
4. Open the **CareerPilot Android app**, paste that URL, and tap **Connect**.
5. *If Windows Firewall asks for permission when opening CareerPilot, allow **Private Networks** so your phone can reach port `3847`.*

---

## 🛠️ Run & Build From Source

> **Requirements:** Node.js **22.13+** (for built-in `node:sqlite`). On Windows PowerShell, use `npm.cmd` / `npx.cmd` if script execution is restricted.

```bash
# 1. Install dependencies & run locally
npm install
npm run dev
# Open http://localhost:3000

# 2. Build Windows .exe (Portable + NSIS Installer)
npm run build:exe
# Outputs to dist-desktop/
```

For optional environment variables and API keys, see [API_KEYS_AND_REQUIREMENTS.md](./API_KEYS_AND_REQUIREMENTS.md).

---

## 🐛 Found an Issue or Have a Suggestion?

Your feedback helps make CareerPilot better! Please open an issue on **[GitHub Issues](../../issues)** and include:
- **Platform**: Windows `.exe` (Portable/Setup), Android `.apk`, or running from source
- **AI Provider & Model**: Ollama (`llama3.1:latest`, `llama3.2:3b`), Gemini, OpenAI, Anthropic, or OpenRouter
- **PC Specs**: RAM & CPU (shown on the CareerPilot Home screen)
- **Steps to reproduce** and any error message or screenshot

Pull requests, bug reports, and feature ideas are always welcome!

---

## 🙏 Acknowledgments

CareerPilot combines workflow ideas from open-source tools including:
- [AienTech/dossier](https://github.com/AienTech/dossier)
- [career-ops-hq/career-ops](https://github.com/career-ops-hq/career-ops)
- [ai-job-search-dev/ai-job-search](https://github.com/ai-job-search-dev/ai-job-search)
