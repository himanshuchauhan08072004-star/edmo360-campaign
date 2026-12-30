# EDMO 360 Campaign Planner

Turns an event brief into approved campaigns for the fictional Connected University. **Launch is simulated**: no ad platform is contacted.

## Setup (Node 20.6+, MongoDB)
Run from the project root in PowerShell:

```powershell
Copy-Item server/.env.example server/.env   # then fill in the values
npm --prefix server install
npm --prefix client install
npm --prefix server run dev
npm --prefix client run dev                  # in a second terminal
```

Open http://localhost:5173.

| Variable | Where | Purpose |
|---|---|---|
| MONGODB_URI, JWT_SECRET | server | required |
| CLIENT_ORIGIN, PORT | server | CORS origin (no trailing slash), port |
| VITE_API_URL | client | API base URL, no trailing slash |

Demo logins (password `Demo@1234`): `marketing@example.edu`, `advisor@example.edu` (gets 403).

Tests: `cd server; npm test`. Database calls are mocked in tests.

## Architecture
```
React + Vite + Tailwind  --JWT/REST-->  Express  -->  MongoDB
                                         |- rules.ts      checks and launch gate
                                         |- recommend.ts  channel budgets and reasons
                                         |- generator.ts  TextGenerator interface + templates
```

## Data model
`User` (role) → `Campaign` (brief, status, launch report) → `CampaignRecommendation` and `CampaignAsset`. `AuditLog` references user and campaign.

## API
`POST /api/auth/login`; `GET|POST /api/campaigns`; `GET /api/campaigns/:id`; `PUT /api/campaigns/:id/plan`;
`POST /api/campaigns/:id/assets/:type/(edit|regenerate|approve)`; `POST /api/campaigns/:id/launch`; `GET /api/audit`.

## Key decisions
- Role checks, content checks and approval gates run on the server.
- Launch re-validates every asset, not only its stored status.
- Re-approving a plan discards old drafts and approvals.
- Budget weights and costs per registration are illustrative assumptions.

## Limitations
No LLM provider yet (the interface is ready), pattern-based promise detection, no Save Draft, brief editing or login rate limit.

## What I would build next
1. LLM provider behind `TextGenerator`, with templates as fallback.
2. Chat panel that runs the same flow, with a confirm button before every approval or launch.
3. Integration tests against a real database, and login rate limiting.

## AI tool use
Code was generated with Claude. I ran it locally and checked the campaign flow, audit log and advisor access by hand.
