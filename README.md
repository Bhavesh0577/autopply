# Autopply

Autopply is a Next.js job-search and auto-apply portal. It searches real job providers, stores matching jobs, selects the best parsed resume, and can run a bounded auto-apply agent batch with Puppeteer.

## Real Job Sources

No mock job data is used in the search flow.

- Remotive public API
- Remote OK public API
- Arbeitnow public API
- Perplexity web search when `PERPLEXITY_API_KEY` is set
- Adzuna API when `ADZUNA_APP_ID` and `ADZUNA_APP_KEY` are set
- Findwork API when `FINDWORK_API_KEY` is set
- Greenhouse public job board API when `GREENHOUSE_BOARD_TOKENS` is set
- Lever public postings API when `LEVER_COMPANY_SLUGS` is set

LinkedIn, Indeed, and Naukri do not expose stable free public apply APIs for general use. The app avoids pretending they do; use ATS/company apply links returned by real providers instead.

## Auto Apply Agent

Use the Search page's `Run Agent` button or call `POST /api/auto-apply` with a job query. The agent:

- searches real providers,
- saves matching jobs,
- chooses the best parsed resume,
- uploads the resume when a supported form exposes a file input,
- fills common profile fields from Settings,
- submits simple application forms or records a prefilled/manual-handoff result for complex flows.
- follows tracking links like Remote OK `/l/...` links before filling,
- detects login or verification walls instead of marking them applied.
- marks anti-bot pages such as Adzuna suspicious-traffic screens as `blocked`.

For login-required portals, do not put Google or job-board passwords in the app. Create a separate Chrome profile, sign in manually once, and set:

```bash
AUTO_APPLY_CHROME_USER_DATA_DIR="C:\\path\\to\\autopply-chrome-profile"
AUTO_APPLY_HEADLESS="false"
```

The agent will reuse that authorized local session. It will not bypass CAPTCHA, MFA, or site security.

Adzuna is treated as a discovery source only for automated runs because its redirect pages may block automated traffic with suspicious-request checks. Those jobs remain visible, but the agent will skip applying through Adzuna and favor direct ATS/company links.

## Environment

Copy `.env.example` to `.env` and fill in the values you need:

```bash
DATABASE_URL="postgresql://user:password@host.neon.tech/dbname?sslmode=require"
PERPLEXITY_API_KEY=""
ADZUNA_APP_ID=""
ADZUNA_APP_KEY=""
ADZUNA_COUNTRY="us"
FINDWORK_API_KEY=""
GREENHOUSE_BOARD_TOKENS=""
LEVER_COMPANY_SLUGS=""
AUTO_APPLY_CHROME_USER_DATA_DIR=""
AUTO_APPLY_HEADLESS="true"
```

## Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
