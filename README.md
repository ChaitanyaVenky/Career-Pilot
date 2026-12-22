# CareerPilot — Local-First AI Job Search & Resume Command Center

An enterprise-grade, local-first job application command center combining:
- **[AienTech/dossier](https://github.com/AienTech/dossier)**: Centralized verified profile, strictly fact-grounded resume/cover-letter/email tailoring, interactive refinement chat, ATS templates + PDF export, and local Ollama + cloud AI providers.
- **[career-ops-hq/career-ops](https://github.com/career-ops-hq/career-ops)**: Zero-key public ATS/job board discovery (Remotive, Arbeitnow, Himalayas, Greenhouse, Lever, Ashby), 1–5 fit scoring rubric, deterministic ATS keyword & fact verification, and application screening answers.
- **[ai-job-search-dev/ai-job-search](https://github.com/ai-job-search-dev/ai-job-search)**: Independent secondary Reviewer Agent critique loop with 1-click fix application.

## Run Locally (Zero API Keys Required)
```powershell
npm.cmd install
npm.cmd run dev
```
Open **http://localhost:3000** (defaults to local Ollama `llama3.1:latest` + free public job boards + built-in SQLite).

## Build Windows Desktop `.exe`
```powershell
npm.cmd install -D electron electron-builder
npm.cmd run build:exe
```
Outputs portable & installer `.exe` files into `dist-desktop/`.

## Build Windows `.exe` & Android `.apk` Automatically via GitHub Actions
Push this repository to GitHub, then go to **Actions → Build CareerPilot Releases (Windows EXE & Android APK) → Run workflow** (or push a version tag like `git tag v1.0.0 && git push origin v1.0.0`). GitHub Actions builds and uploads both:
- `CareerPilot-Windows-EXE` (`.exe`)
- `CareerPilot-Android-APK` (`.apk`)

See [API_KEYS_AND_REQUIREMENTS.md](./API_KEYS_AND_REQUIREMENTS.md) for all optional API keys and configuration details.
