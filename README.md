# PitchPilot AI

An AI-powered startup development and critical evaluation platform built with React, TypeScript, Tailwind CSS, Recharts, and the official Google GenAI SDK (`@google/genai`) through a secure server-side API layer.

> "Don't just validate an idea. Challenge it, improve it and prepare it for the real world."

## Features

1. **Dashboard**: Overview of saved startup projects, workflow progress (`Idea → Evaluation → Business Model → Validation → Market Analysis → Pitch Deck`), recent activity, and quick access to all six tools.
2. **AI Idea Evaluator**: Critical 8-dimension startup evaluation with score breakdowns, radar & bar visualizations, strengths, weaknesses, challenges, improvement recommendations, and next steps.
3. **Smart Business Model Generator (Lean Canvas)**: Interactive 9-section Lean Canvas tailored to the startup idea, with inline editing, single-section regeneration, copy-to-clipboard, save, Markdown download, and printable PDF export.
4. **Startup Reality Check**: Assumption risk detector (High / Medium / Low), 8–10 skeptical founder challenge questions, structured validation experiments, and a selectable 7-day or 14-day validation roadmap.
5. **Market & Competitor Analyzer**: Distinguishes user-provided facts, externally grounded search results (optional Google Search grounding), and AI-generated hypotheses requiring verification, with a full competitor comparison table.
6. **Startup Financial Planner**: Mathematically calculated Conservative, Realistic, and Optimistic 12-month projections, break-even analysis, unit-economics charts, and AI risk interpretation grounded strictly in the computed numbers.
7. **AI Pitch Deck Generator**: Complete 13-slide pitch deck builder with editing, per-slide regeneration, presentation preview, speaker notes, transparent assumption/placeholder callouts, and printable PDF / HTML export.
8. **Saved Projects & Settings**: Reliable browser-based `localStorage` persistence (no fake login/auth), JSON backup export/import, currency & region defaults, and live backend health check.

## Architecture & Security

- The browser **never** imports `@google/genai` or accesses `GEMINI_API_KEY`.
- All AI requests pass through `POST /api/ai/:action` (handled by `server.ts` locally and `netlify/functions/api.ts` on Netlify), sharing `server/geminiService.ts`.
- Request inputs are validated with Zod; Gemini outputs use structured JSON schemas and runtime validation with retry/backoff and clear error propagation.
- Projects are stored in the current browser's `localStorage` and are not automatically synced across devices.

## 1. Install Dependencies

```bash
npm install
```

## 2. Configure the Gemini API Key

Copy `.env.example` to `.env` and add your Gemini API key:

```bash
cp .env.example .env
```

Edit `.env`:

```env
GEMINI_API_KEY="your-actual-gemini-api-key"
APP_URL="http://localhost:3000"
```

Never commit `.env` or prefix `GEMINI_API_KEY` with `VITE_`.

## 3. Start the Application Locally

```bash
npm run dev
```

Open `http://localhost:3000`. The Express server mounts Vite middleware and serves `/api/health` and `/api/ai/:action`.

## 4. Test the AI Functionality

Try creating projects across diverse industries:
- An online platform connecting local farmers directly with customers
- A mobile application for university student transportation
- An AI-powered personal budgeting service
- An online marketplace for handmade products
- A food delivery service targeting university students

Verify that `/api/health` returns `geminiConfigured: true` (check inside **Settings → Check Backend Connection**).

## 5. Build the Production Version

```bash
npm run build
```

This creates the production frontend bundle in `dist/`.

## 6. Deploy to Netlify

1. Push this repository to GitHub, GitLab, or Bitbucket.
2. Log into Netlify and select **Add new site → Import an existing project**.
3. Confirm the build settings (automatically detected from `netlify.toml`):
   - **Build command**: `npm run build`
   - **Publish directory**: `dist`
   - **Functions directory**: `netlify/functions`
4. Deploy the site.

## 7. Configure Environment Variables on Netlify

1. In Netlify, go to **Site configuration → Environment variables**.
2. Add a variable named `GEMINI_API_KEY` with your Gemini API key (scoped to Functions / Runtime).
3. Trigger a redeploy so the serverless function picks up the variable.
4. All `/api/*` requests automatically route to `/.netlify/functions/api/:splat` via `netlify.toml`.
