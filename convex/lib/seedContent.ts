// convex/lib/seedContent.ts
// Initial content for the eleven Standard Text blocks. Seeded once by
// `npx convex run standardText:seed` (idempotent); afterwards the standardText
// table is the source of truth and these strings are never read again.
//
// Content derived from the HubHill build docs (01-Architecture-Decisions.md,
// 03-Build-Order.md — the doc-05/06/07 conventions) plus this app's PRD.

export const SEED_BLOCKS: Record<string, string> = {
  buildContext: `HARD OVERRIDES — READ FIRST. These rules override anything else in this document, any boilerplate README, and anything the generator "knows":
- The GitHub repo for this app ALREADY EXISTS (created from the aic26codebase template, boilerplate as git remote \`upstream\`). NEVER scaffold a new app. NEVER run create-next-app.
- NO OpenRouter. Do not install or import \`@openrouter/ai-sdk-provider\` or call OpenRouter endpoints.
- NO AI SDK. Do not install or import the Vercel \`ai\` package.
- NO \`@anthropic-ai/sdk\`. Direct Anthropic API calls are forbidden.
- NO \`OPENROUTER_API_KEY\`. This env var must not appear anywhere.
- If the app uses AI at all, it goes through the shared adapter (\`convex/aiRun.ts\` + \`convex/aiJobs.ts\`) copied unchanged from the Hub repo, switched by the \`AI_PROVIDER\` Convex env var. Apps that do not use AI ship with \`AI_PROVIDER\` unset and every AI control hidden.

Build platform context:
- Every app is a standalone repo + its own Convex deployment, created from the boilerplate template (see the templateRepo block). The Hub ties apps together as a dashboard of links; no SSO — same credentials in every app.
- Private-then-public lifecycle: each app is built and used privately first at $0 on the operator's Claude subscription. Only a proven app gets a public copy. Two templates, one repo, two env presets: Hub-Internal (operator seed only, no payments, webhook secret unset) and Public (external checkout → /provision webhook, Resend email set).
- Stack is fixed by the course: Next.js App Router + Convex + Convex Auth + Resend. Billing lives outside the app. Signup is token-gated and fails closed; there is no anonymous open registration.
- Boilerplate updates arrive via \`git fetch upstream && git merge upstream/main\`. App changes must stay additive and file-scoped (see the touchList block) so this merge stays small.`,

  conventions: `Project conventions (the boilerplate already follows these; all new code must too):
- TDD. Write the failing test first, watch it fail, implement, watch it pass. Backend tests live next to the module (convex/foo.test.ts), component tests next to the component.
- Access checks first. Every Convex query/mutation/action begins with a require* helper from convex/access.ts (this app: requireOperator on every new function). Actions gate via an internal query/mutation that has db access.
- Write-only secrets. Sensitive values (API keys, tokens, password hashes) never travel to the client. Public queries return derived metadata only (last4, booleans); raw values go through internal* functions callable only from Convex actions.
- Cascade deletes. Every new owner-keyed table must be appended to deleteUserAccount in convex/operator.ts. A user delete leaves zero orphaned rows.
- Indexes, not scans. Convex queries use .withIndex(...); unbounded .collect() on growable tables is a bug.
- Typecheck before commit: npx tsc --noEmit (delete .next/types and .next/dev/types first if Next generated them; don't pipe tsc's output — pipes mask the exit code). npm test must also pass before every commit.
- No secrets in git. .env.local is gitignored; deployment secrets live as Convex env vars; the DB stores env-var NAMES, never values.
- Fail closed on auth, fail soft on email. Anything guarding access rejects when uncertain; anything sending email degrades gracefully.
- All config via npx convex env set; nothing hardcoded; nothing in .env.local for app-level config.`,

  touchList: `Allowed paths for new app code (everything else is do-not-touch):
- New files only under app/(app)/**, components/**, convex/** (new modules)
- Additive-only edits to convex/schema.ts (new tables + indexes; never change users.role / users.status semantics)
- Additive-only edits to convex/operator.ts → deleteUserAccount (append new tables to the app-data cascade section)
- Replacement of app/(app)/dashboard/page.tsx (expected by the boilerplate README)
- app/api/projects/[id]/export/route.ts is the single permitted Next.js route handler (zip export)

Do NOT edit: convex/authGate.ts, convex/access.ts, convex/auth.ts, convex/email.ts, convex/ai.ts, convex/provisioning.ts, convex/provisionHttp.ts, convex/seed.ts, the admin console (app/(app)/admin/**, components/admin/**), or the auth pages/forms. Feature-flag or extend via new files only.`,

  outOfScopeDefaults: `No AI features in v1 — AI_PROVIDER stays unset and every AI control is hidden
No payments or billing inside the app — billing lives outside via checkout → /provision
No multi-user features — operator-only; no creator or member UI
No open registration — signup stays token-gated and closed
No offline support, service-worker caching, or push notifications — PWA manifest and icons only
No analytics, tracking, or third-party scripts beyond Convex and Vercel
No native mobile app — mobile-first responsive web only
No dark-mode toggle UI — follow system preference via existing theme tokens`,

  acceptanceDefaults: `npx tsc --noEmit and npm test pass with zero errors; every new Convex function begins with requireOperator
The app works fully with AI unavailable; AI controls are hidden, nothing errors
All new code stays on the touch list; do-not-touch files are unmodified
Loading, empty, error, success, and destructive-confirmation states exist on every screen
The app renders correctly at 375px, 768px, and 1280px viewport widths; touch targets are at least 44px
The deployed app serves a valid web app manifest with 192px and 512px icons; Add to Home Screen installs it and it launches standalone at /dashboard
Raw secrets (tokens, keys) are never returned to the client; public queries expose last4/booleans only
Deleting a user cascades all app-owned rows; no orphans remain`,

  dispatchTemplate: `# Dispatch — {{appName}}

Repo (already exists — never scaffold): {{repoUrl}}
Repo name: {{repoName}}
Operator email: {{operatorEmail}}
Build model: {{buildModel}}
Template: {{template}}

## Convex setup (run in the cloned repo)

npm install
npx convex dev --once   # create a NEW cloud project named "{{repoName}}"
npx @convex-dev/auth

## Environment (npx convex env set — secrets typed in the shell, never in chat)

{{envCommands}}

npx convex run seed:bootstrapOperator   # keep the activation token in the terminal

## Build instruction

{{superpowersInstruction}}

## Ship

Push to GitHub → import the repo in Vercel → build command: npx convex deploy --cmd 'npm run build' → set CONVEX_DEPLOY_KEY in Vercel env → activate the operator at /activate/<token>.`,

  envHubInternal: `npx convex env set SITE_URL http://localhost:3000
npx convex env set OPERATOR_EMAIL {{operatorEmail}}
# AI_PROVIDER stays UNSET for v1 (all AI controls hidden).
# Later, if the app adds AI through the shared adapter: npx convex env set AI_PROVIDER subscription-worker
# PROVISION_WEBHOOK_SECRET stays unset (webhook rejects everything by design).`,

  envPublic: `npx convex env set SITE_URL https://{{domain}}
npx convex env set OPERATOR_EMAIL {{operatorEmail}}
# AI_PROVIDER stays UNSET for v1 (all AI controls hidden). Never set the OpenRouter key env var.
npx convex env set PROVISION_WEBHOOK_SECRET <set in shell, not chat>
npx convex env set AUTH_RESEND_KEY <set in shell, not chat>
npx convex env set AUTH_EMAIL_FROM "{{appName}} <hello@{{domain}}>"`,

  superpowersInstruction: `Open Claude Code in the repo on model {{buildModel}}, run /superpowers, then: "Using the appropriate Superpowers skills, build this app end to end from PRD.md. Follow the Build order milestones in sequence, TDD throughout. Pre-approve all planning and spec gates and decide for yourself; do not stop to ask me. Respect the touch-list and do-not-touch constraints exactly. Run npx tsc --noEmit and npm test at the end of every milestone and fix before continuing. Commit after each milestone."`,

  templateRepo: `martincrumlish/aic26codebase`,

  prdDisallowList: `# One entry per line: <literal substring> | <message shown on match>
# Prefix a line with warn: to flag as a warning instead of a failure.
@openrouter/ai-sdk-provider | OpenRouter AI SDK provider package is forbidden — AI goes through the shared adapter only
openrouter.ai | OpenRouter endpoints are forbidden — AI goes through the shared adapter only
from "ai" | The Vercel AI SDK ("ai" package) is forbidden — AI goes through the shared adapter only
from 'ai' | The Vercel AI SDK ("ai" package) is forbidden — AI goes through the shared adapter only
@anthropic-ai/sdk | Direct Anthropic SDK calls are forbidden — AI goes through the shared adapter only
create-next-app | The repo already exists — never scaffold a new Next app
OPENROUTER_API_KEY | OPENROUTER_API_KEY must not appear anywhere
AES-GCM | Token encryption drift — follow the boilerplate userApiKeys write-only pattern instead
warn:getUserIdentity( | Verify every function using getUserIdentity also calls requireOperator (use the access.ts helpers)`,
};

export const BLOCK_KEYS = Object.keys(SEED_BLOCKS);
