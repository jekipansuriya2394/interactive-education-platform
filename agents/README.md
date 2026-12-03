# Autonomous AI Website Management System (24/7)

## Architecture
- **Multi-Agent Engine (`agents/core/`)**: 9 independent Node.js agents coordinated by `supervisor.mjs`.
- **Persistent State (`content/agents/`)**: JSON database storing `config.json`, `tasks.json`, `research.json`, `approvals.json`, `seo.json`, `analytics.json`, `health.json`, `calendar.json`, `media.json`, `activityLogs.json`, and `errorLogs.json`.
- **24/7 Cloud Scheduler (`.github/workflows/ai-agents-24x7.yml`)**: Runs autonomously on GitHub Actions servers even when your local PC is off, committing updates directly to `main`.
- **Admin Control Center (`src/components/AgentsDashboard.jsx`)**: Accessible in `/admin` → **AI Agents (24/7)**.

## CLI Usage
```bash
node agents/runner.mjs --mode monitoring_24x7
node agents/runner.mjs --mode morning_research
node agents/runner.mjs --mode content_production
node agents/runner.mjs --mode evening_analytics
node agents/runner.mjs --mode weekly_update
node agents/runner.mjs --mode monthly_growth
node agents/runner.mjs --agent marketResearch
```

## Optional Cloud Secrets (GitHub Repository Secrets)
- `GEMINI_API_KEY` or `OPENAI_API_KEY`: Enables AI synthesis & writing (falls back to structured educational writer if unset).
- `GA4_PROPERTY_ID`, `GSC_SITE_URL`, `GOOGLE_SERVICE_ACCOUNT_JSON`: Enables Google Analytics 4 & Search Console telemetry.
