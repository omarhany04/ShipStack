# ShipStack

ShipStack is an AI website builder. Describe a business in any language, attach your own photos if you have them, and get a complete, individually designed website with a working backend: a Next.js project you can preview live, edit by prompt, reopen later, and download.

**Live:** [ship-stack-ai.vercel.app](https://ship-stack-ai.vercel.app)

## Highlights

- **No two sites alike.** 14 design directions, generated colour palettes, curated font pairings, and more than 40 section layouts are combined per site. Directions used in your latest projects are skipped.
- **Complete, not a mockup.** Every project has multiple pages, navigation, a contact form that stores inquiries, a cart for stores, a private dashboard, a REST API, a Prisma schema with seed data, SEO metadata, and a README.
- **Your images.** Attach up to 6 photos, a logo, or a screenshot of a look you like. Vision models describe them, and the site and its colours are built around them.
- **Edits that stay in scope.** A follow-up request becomes a patch on the stored design, so everything it does not mention stays exactly as it was.
- **27 free models with fallbacks.** Gemini, Groq, OpenRouter, and Cloudflare models are tried in order, with health tracking, cooldowns, and hedged requests when one is slow. Vercel AI Gateway adds 8 more once its free credit is activated.
- **Any language.** Copy is written in the language of the brief. Arabic sites are right-to-left with Arabic typefaces.
- **Live preview** in the browser through WebContainer, on desktop and mobile frames.

## How It Works

The models never write application code. They make the creative decisions (positioning, copy, structure, art direction) as validated JSON, and a typed component kit turns that JSON into the project. The result always compiles, and each model call stays small enough for free tiers.

1. **Plan.** The brief becomes a blueprint: brand, pages, features, and data models.
2. **Design.** A direction, palette, and type pairing are chosen, with contrast checked in OKLCH.
3. **Write.** Pages are written in parallel requests and validated section by section.
4. **Render.** `site-kit/` components and the blueprint become a full Next.js project.
5. **Edit.** Follow-up prompts return a patch that is merged into the stored design.

## Tech Stack

| Layer | Stack |
| --- | --- |
| Frontend | Next.js 14 App Router, React 18, Tailwind CSS |
| Backend | Next.js Route Handlers, NextAuth |
| Database | Prisma + PostgreSQL / Supabase |
| AI | Gemini, Groq, OpenRouter, Cloudflare, Vercel AI Gateway |
| Preview Runtime | WebContainer |
| Utilities | JSZip, bcryptjs, TypeScript |

## Getting Started

### 1. Install dependencies

```bash
npm install
```

### 2. Configure environment variables

Create a local `.env` file from `.env.example` and fill in the required values.

Required:

- `DATABASE_URL`
- `NEXTAUTH_SECRET`
- `NEXTAUTH_URL`
- At least one of `GEMINI_API_KEY`, `GROQ_API_KEY`, `OPENROUTER_API_KEY`. All three have free tiers, and each one adds fallback models. `CLOUDFLARE_API_TOKEN` with `CLOUDFLARE_ACCOUNT_ID` adds Workers AI. On Vercel, AI Gateway needs no key: the deployment signs in with its own OIDC token. Elsewhere, set `AI_GATEWAY_API_KEY` to use it.

Optional:

- `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `NEXT_PUBLIC_GOOGLE_AUTH_ENABLED` for Google sign-in. Add `<NEXTAUTH_URL>/api/auth/callback/google` as an authorised redirect URI.
- `AI_MODEL_CHAIN` to try specific models first, for example `gemini:gemini-3.8-flash,groq:openai/gpt-oss-120b`
- Cache and retry settings from `.env.example`

### 3. Sync the database schema

```bash
npm run db:push
```

### 4. Start the app

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment Example

```env
GEMINI_API_KEY=your_gemini_api_key_here
GROQ_API_KEY=your_groq_api_key_here
OPENROUTER_API_KEY=your_openrouter_api_key_here
# CLOUDFLARE_API_TOKEN=your_workers_ai_token_here
# CLOUDFLARE_ACCOUNT_ID=your_cloudflare_account_id_here
# AI_GATEWAY_API_KEY=your_ai_gateway_key_here

DATABASE_URL="postgresql://postgres.your-project-ref:your-password@aws-1-your-region.pooler.supabase.com:5432/postgres"

NEXTAUTH_SECRET="generate-a-long-random-secret"
NEXTAUTH_URL="http://localhost:3000"
NEXT_PUBLIC_GOOGLE_AUTH_ENABLED=false
```

## Available Scripts

| Script | Purpose |
| --- | --- |
| `npm run dev` | Start the Next.js development server |
| `npm run build` | Pack the site kit, run `prisma generate`, and build the production app |
| `npm run start` | Start the production server |
| `npm run lint` | Run Next.js linting |
| `npm run type-check` | Type-check the app and the site kit |
| `npm run kit:build` | Pack `site-kit/` into the generator. Run it after changing the kit |
| `npm run db:generate` | Generate Prisma client |
| `npm run db:push` | Push Prisma schema to the database |
| `npm run db:seed` | Seed the database |

## System Architecture

```mermaid
flowchart LR
    User["User"] --> UI["Next.js App Router UI"]
    UI --> GenerateAPI["/api/generate"]
    UI --> ProjectsAPI["/api/projects"]
    UI --> ChatAPI["/api/chat"]
    UI --> Preview["WebContainer preview"]
    UI --> Zip["Zip download in the browser"]

    GenerateAPI --> Validation["Input + image validation"]
    Validation --> Planner["Blueprint planner"]
    Planner --> Designer["Site designer"]
    Designer --> Renderer["Project renderer"]
    Kit["site-kit/ components"] --> Renderer

    Planner --> Orchestrator["AI orchestrator"]
    Designer --> Orchestrator
    ChatAPI --> Orchestrator
    Orchestrator --> Gemini["Gemini"]
    Orchestrator --> Groq["Groq"]
    Orchestrator --> OpenRouter["OpenRouter"]
    Orchestrator --> Cloudflare["Cloudflare Workers AI"]
    Orchestrator --> Gateway["Vercel AI Gateway"]

    Renderer --> ProjectService["Project service"]
    ProjectsAPI --> ProjectService
    ProjectService --> DB["Prisma + PostgreSQL"]
```

## AI Orchestration Flow

```mermaid
flowchart TD
    Request["AI task"] --> Chain["Build the model chain for the task<br/>skip models without a key, vision, or enough tokens"]
    Chain --> Call["Call the next healthy model"]
    Call --> Slow{"No answer after 9 s?"}
    Slow -- Yes --> Hedge["Start the next model alongside it"]
    Hedge --> Valid
    Slow -- No --> Valid{"Valid JSON that passes the task's checks?"}
    Valid -- Yes --> Return["Return the first usable answer"]
    Valid -- No --> Cooldown["Record the failure, cool the model down"]
    Cooldown --> Call
```

Quality tasks (planning, copy, edits) start with the strongest models. Fast tasks (chat, image analysis) start with low-latency ones, which keeps the quality quota free. Models that a provider retires are skipped automatically.

## Request Lifecycle

```mermaid
sequenceDiagram
    participant UI as Browser
    participant API as /api/generate
    participant AI as AI orchestrator
    participant Site as Site designer
    participant DB as Project service
    participant WC as WebContainer

    UI->>API: brief, attached images
    API->>AI: describe images
    API->>AI: plan brand, pages, data models
    API->>Site: choose direction, palette, fonts
    par Home, inner pages, sample records
        Site->>AI: write content as JSON
    end
    Site-->>API: validated design
    API->>API: render the project
    API->>DB: save blueprint and files
    API-->>UI: files, blueprint
    UI->>WC: boot live preview
    UI->>API: follow-up request
    API->>AI: patch for the stored design
    API-->>UI: updated files, applied to the running preview
```

## Preview Runtime Flow

```mermaid
flowchart TD
    Files["Prepared generated files"] --> FS["Build virtual file system tree"]
    FS --> PkgRewrite["Rewrite package.json for preview"]
    PkgRewrite --> MockPrisma["Inject Prisma mock into src/lib/prisma.ts"]
    MockPrisma --> Mount["Mount files into WebContainer"]
    Mount --> Install["npm install --legacy-peer-deps"]
    Install --> Dev["npm run dev"]
    Dev --> Ready["server-ready event"]
    Ready --> Embedded["Embedded iframe preview"]
    Ready --> Standalone["Standalone preview page"]
```

The preview runs the same project without a database. ShipStack swaps the generated Prisma client for an in-memory one filled with the site's sample records, so the dashboard and API work in the browser. Follow-up edits are written into the running preview instead of rebooting it.

## Persistence Model

```mermaid
erDiagram
    User ||--o{ Project : owns
    User ||--o{ UsageLog : produces
    Project ||--|| Blueprint : has
    Project ||--o{ Generation : records
    Project ||--o| Deployment : tracks

    User {
      string id
      string email
      string role
      string avatarUrl
    }

    Project {
      string id
      string userId
      string name
      string status
    }

    Blueprint {
      string id
      string projectId
      json data
    }

    Generation {
      string id
      string projectId
      json files
      int totalFiles
    }

    Deployment {
      string id
      string projectId
      string status
      string vercelUrl
    }

    UsageLog {
      string id
      string provider
      string task
      boolean success
    }
```

Projects are the central unit in persistence. Each saved project can own one current blueprint, many generations, optional deployment metadata, and related AI usage history through the owning user.

## Project Structure

```text
site-kit/                 Components, dashboard, and API helpers shipped with every generated site
scripts/                  Packs site-kit/ into the generator
prisma/                   Schema of ShipStack itself
src/
  ai/                     Model catalog, provider clients, orchestrator, health tracking
  app/                    Pages, UI components, and route handlers
  builder/                File preparation and zip export
  generator/
    blueprint.ts          Create, edit, and sync a site
    site/                 Design engine: directions, colour, photos, prompts, designer, renderer
  lib/                    Auth, services, hooks, WebContainer runtime
  validators/             Input and blueprint validation
```

## Key Routes

| Route | Purpose |
| --- | --- |
| `POST /api/generate` | Create a site, apply a follow-up request, or sync an edited blueprint |
| `GET /api/projects` | List saved projects for the current user |
| `GET /api/projects/[id]` | Load a saved project workspace |
| `DELETE /api/projects/[id]` | Delete a saved project |
| `POST /api/auth/signup` | Create a credentials-based account |
| `/api/auth/[...nextauth]` | NextAuth session and provider handling |
| `GET /api/health` | Health snapshot |
| `GET /api/usage` | AI usage and provider telemetry |
| `POST /api/chat` | Project-aware assistant chat |

## Architecture Decisions

- **Structured output over generated code.** Models return content and design choices, and typed components render them. Free models are reliable at this, and a bad answer is rejected before it reaches the project.
- **The design is data.** The whole site is stored in the blueprint, so edits are patches, reopening is instant, and fixes in the kit reach older sites when they are rendered again.
- **Curated photography.** Stock photos come from a hand-reviewed, tagged library, and stock portraits are never used for named people.
- **One Next.js application.** UI, API, auth, orchestration, and persistence share one codebase and one deployment.

## Known Constraints

- Free-tier quotas affect speed. A new site usually takes 15 to 60 seconds, plus about a minute for the first preview to install.
- The live preview needs a browser that supports WebContainer. Chromium-based browsers work best.
- Prices, opening hours, and similar details that are missing from the brief are placeholders to review before publishing.
- Generated stores have a cart that sends the order as an inquiry. Online payment is not included.

## Recommended Local / Deployment Setup

- Local development: Next.js + Prisma + Supabase session-pooler connection string.
- Auth: NextAuth credentials by default, optional Google sign-in when Google env vars are provided.
- Deployment: Vercel + Supabase is the most natural setup for the current project structure.
