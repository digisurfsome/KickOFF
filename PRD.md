# Kickoff

A private, operator-only mobile-first web app that turns a filled-in project intake form into every document the build pipeline needs and tracks progress through a per-project eight-step checklist. Built on the `aic26codebase` boilerplate; all auth, roles, admin console, and app shell are inherited, not rebuilt.

> **Build notes (corrections applied after PRD check):**
> - AI is **out of v1**. All P1 AI-assist items are deferred; the app must work fully with `AI_PROVIDER` unset and all AI controls hidden. If AI is added later it goes through the shared adapter (`convex/aiRun.ts`, `convex/aiJobs.ts`) copied unchanged from HubHill — never AI SDK / OpenRouter / `@anthropic-ai/sdk`.
> - New code only under `app/(app)/**`, `components/**`, `convex/**`, plus `app/api/projects/[id]/export/route.ts` (the one permitted route handler, zip export). Do not edit `authGate.ts`, `access.ts`, `auth.ts`, `email.ts`, `ai.ts`, `provisioning.ts`, `provisionHttp.ts`, `seed.ts`, or the admin console.
> - Repo already exists (`https://github.com/digisurfsome/KickOFF`, boilerplate as `upstream`). Do not scaffold a new Next app.
> - `templateRepo` Standard Text seeds to `martincrumlish/aic26codebase`.
> - The seeded `buildContext` block must open with a hard-override preamble that forbids known generator drift by name (no OpenRouter, no AI SDK, no `@anthropic-ai/sdk`, no `create-next-app`, no `OPENROUTER_API_KEY`, repo already exists — never scaffold). Seed content provided in `seed/`.
> - New Standard Text block `prdDisallowList` (11 blocks total) feeds the P0 PRD auto-check.

---

## Goals

- Turn a completed intake form into all five pipeline documents (description, feature list, PRD context addendum, dispatch instructions, PRD checklist) in under ten minutes on a phone.
- Give every project a persistent eight-step checklist with inline copy buttons so the operator never needs to re-ask what comes next.
- Keep all Standard Text blocks editable so future generations reflect updated conventions without touching code.
- Enforce operator-only access throughout; degrade AI-assist features gracefully when the AI provider is unavailable.

---

## Users

- **Operator** (role `operator`, the only role in use): full read, create, update, delete access to all projects, intakes, documents, checklist steps, standard text, and GitHub token. No other role can access any route. Signup is token-gated and closed; no self-registration.

---

## Features

### Accounts and auth (boilerplate prerequisites, not rebuilt)

- Sign in via Convex Auth email/password at `/signin`. (P0, existing)
- Token-gated account provisioning via `/join/[token]` and `/activate/[token]`. (P0, existing)
- Password recovery and reset via Resend magic link at `/reset`. (P0, existing)
- Password change in account settings. (P0, existing)
- Sign out from any screen via sidebar footer or mobile nav. (P0, existing)
- Account profile page showing operator email and role. (P0, existing)

### App shell and navigation (boilerplate prerequisites, not rebuilt)

- Authenticated app shell with left sidebar on desktop. (P0, existing)
- Mobile-friendly navigation; new bottom nav bar for thumb-friendly primary navigation on phone. (P0, new bottom nav)
- Dashboard home page replacing the boilerplate dashboard page. (P0, new)
- Empty state on dashboard prompting the first new project. (P0, new)

### Projects

- Dashboard list of projects as cards: name, slug, template badge, current step fraction, progress bar, last-updated timestamp, and a red "No repo" pill when step 0 is incomplete. (P0)
- Project status filter on the dashboard: active, shipped, archived. (P1)
- Create a new project, opening the intake form. (P0)
- Import intake on the new-project screen: paste a JSON block, fill every field, confirm before overwriting filled fields, show import validation summary. (P0)
- Open a project to its detail page. (P0)
- Duplicate a project: copies intake data and later-versions rows, resets all checklist progress and document versions. (P0)
- Archive or mark a project as shipped, changing its status badge. (P0)
- Delete a project with full cascade removal of intake, documents, step progress, later-versions rows, notes, links, and GitHub token rows. (P0)

### Intake form

- Multi-screen mobile intake form with one field group per screen and Next/Back navigation. (P0)
- "Show all" single-page mode toggle for the same form. (P0)
- Import intake paste field on the intake form itself: same JSON import behaviour as on the new-project screen. (P0)
- Fields: app name, slug (auto-derived from name, editable, validated `[a-z0-9-]`), GitHub repo URL (optional while drafting, validated as `https://github.com/owner/repo`, "Open repo" link once saved), template (Hub-Internal or Public), AI provider (auto from template, editable), one-line description, problem and goal textarea, target user (defaults to operator-only text), operator email (defaults from Settings), repo name (auto from slug), build model (defaults to "Fable 5"). (P0)
- Repeatable row fields: core features (title and detail), supporting features (title and detail), data tables (table name, fields, indexes), out-of-scope items (pre-filled from `outOfScopeDefaults` Standard Text block, editable), acceptance criteria (pre-filled from `acceptanceDefaults` Standard Text block, editable). (P0)
- Repeatable row field "Later versions": title, detail, version tag (v2/v3/later). (P0)
- User flow narrative textarea. (P0)
- Inline validation on every field with mobile-friendly error messages. (P0)
- Save as draft at any time. (P0)
- Autosave every 10 seconds. (P0)

### Document generator

- Generate all five documents from the current intake using deterministic string templates; no AI required. (P0)
- Description document: two-sentence app description. (P0)
- Feature List document in doc-05 format covering all eleven sections, pulling `buildContext` and `conventions` from the Standard Text store. (P0)
- PRD Context Addendum in doc-06 format with template, provider, slug, out-of-scope items, acceptance criteria, and later-versions items under "Out of scope for v1 -- planned". (P0)
- Dispatch Instructions in doc-07 format with repo URL, repo name, operator email, model, env-set commands, and the `superpowersInstruction` Standard Text value; renders as a placeholder with no Copy button when repo URL is absent. (P0)
- PRD checklist in doc-00 Step-5 format as a checkable list. (P0)
- Rendered markdown preview for each document. (P0)
- Copy whole document button per document. (P0)
- Download document as a `.md` file per document. (P0)
- Regenerate button that re-runs the template from the current intake and increments the document version, recording which Standard Text block versions were used. (P0)
- Store generated documents (not recomputed on every view); record which Standard Text block versions were used at generation time. (P0)
- Paste PRD field: stores the PRD returned by AI Coder Tools as a versioned document of kind `prd` on the project. (P0)
- Later-versions items render in the Feature List and PRD Context Addendum under "Out of scope for v1 -- planned". (P0)

### Standard Text store

- Settings section listing all editable Standard Text blocks: `buildContext`, `conventions`, `touchList`, `outOfScopeDefaults`, `acceptanceDefaults`, `dispatchTemplate`, `envHubInternal`, `envPublic`, `superpowersInstruction`, `templateRepo`, `prdDisallowList`. (P0)
- Edit any block in a textarea and save, incrementing its version. (P0)
- Seed all blocks from the current doc set on first run via a seed command. (P0)
- Record which block versions were used when a document was generated. (P0)
- Editing a block affects future generations only; already-stored documents are immutable. (P0)

### Pipeline checklist

- Per-project eight-step checklist (steps 0 through 7) with title, plain-English instructions, and relevant document Copy buttons inline. (P0)
- Step 0: Create GitHub repo, with a one-tap "Create repo from boilerplate" button and a manual fallback with instructions and a URL paste field; sub-checks for repo created and URL saved. (P0)
- Step 1: Toggle "Vet this idea first" (default off = skip vetting); when on, step 1 gains one sub-check "Vetting reviewed" and its instructions include the vetting screen link. (P0)
- Steps 1 through 5: unlocked and completable in any order without a repo URL. (P0)
- Step 6 locked (Copy button disabled, lock icon, explanatory message) until repo URL is saved and step 0 is ticked. (P0)
- Step 7 locked until step 6 is ticked. (P0)
- Sub-checkboxes inside steps 5 and 7 for granular check items and ship items. (P0)
- Ticking the last sub-item in a step automatically advances the project's `currentStep`. (P0)
- Optional note field per step. (P0)
- Completion timestamp recorded per step. (P0)
- Checklist state persists across sessions and devices via Convex reactive queries. (P0)
- Large touch targets and one-handed usability throughout. (P0)

### GitHub repo creator

- Settings section for GitHub token: paste a fine-grained or classic personal access token, save and verify. (P0)
- Verify token with a live call to `GET https://api.github.com/user` before saving; store the returned GitHub login. (P0)
- Display token status as configured or not configured, showing login and last four characters only; raw token never returned to the client. (P0)
- Delete or rotate the saved token from Settings. (P0)
- "Create repo from boilerplate" action: calls GitHub's create-from-template endpoint, saves the returned URL to the project, and ticks step 0 on success. (P0)
- Handle 422 name-already-exists by offering "Use existing repo" or "Pick another slug". (P0)
- Handle all other GitHub API errors by showing the error message without throwing to the UI. (P0)
- Template repo owner and name sourced from the `templateRepo` Standard Text value, not hardcoded. (P0)

### Project export

- "Export project bundle": downloads a zip of all generated documents, the PRD, and the intake as JSON. (P0)
- "Copy all" button: concatenates all documents with headings for pasting into a chat. (P0)

### Settings and defaults

- Settings page with sections for defaults, Standard Text, and GitHub. (P0)
- Default operator email, default build model, and default template configurable in Settings. (P0)
- All settings persisted per operator in Convex. (P0)

### Notes and links

- Per-project Notes tab: timestamped free-text log entries, add from phone, newest first. (P0)
- Per-project Links section: repo URL, Vercel URL, Convex dashboard URL, live URL, hub card URL; all editable; shown on the project detail page. (P0)

### PWA install (P0 — standard for every app in this suite)

- Web app manifest (`app/manifest.ts`): app name "Kickoff", short name, standalone display, theme and background colors matching the design direction, start URL `/dashboard`. (P0)
- App icons at 192px and 512px (plus `apple-touch-icon`), generated from a simple monogram consistent with the design direction. (P0)
- Installable from the browser ("Add to Home Screen" on Android/Chrome and iOS/Safari): opens full-screen standalone with its own icon, no URL bar. (P0)
- No offline support, no service-worker caching, no push notifications in v1 — manifest and icons only. The app still requires a connection; this is purely an install-to-home-screen affordance. (P0)

### AI assist (P1 — DEFERRED, not in v1; degrades gracefully when `AI_PROVIDER` is unavailable)

- "Draft core features from my rough notes" assist button on the core features intake field; hidden when AI is unavailable. (P1)
- "Suggest out-of-scope items" assist button on the out-of-scope intake field; hidden when AI is unavailable. (P1)
- "Tighten acceptance criteria" assist button on the acceptance criteria intake field; hidden when AI is unavailable. (P1)
- All AI-assist controls are hidden (not errored) when AI is unavailable. (P1)

### PRD auto-check (P0 — promoted from P1 after the OpenRouter/scaffold drift incidents)

- Mechanical PRD check that scans the pasted PRD for missing verbatim AC markers, disallowed package references, and edits outside the touch-list paths. (P0)
- Disallow list is data, seeded from the `prdDisallowList` Standard Text block (initial entries: `@openrouter/ai-sdk-provider`, `ai` SDK, `@anthropic-ai/sdk`, `create-next-app`, `OPENROUTER_API_KEY`, AES-GCM token encryption, `getUserIdentity()` without `requireOperator`). Editable in Settings like every other block; every future generator mistake adds a line. (P0)
- Inline results shown alongside the manual PRD checklist on the Documents tab, immediately on PRD paste. (P0)

---

## User stories

1. As an operator, I want to sign in with my email and password so that I can access my private project workspace.
2. As an operator, I want to create a new project and fill the intake form on my phone so that I can generate all five pipeline documents in one session.
3. As an operator, I want to import an intake JSON block into a new or existing project so that I can reuse a previous project's data without re-typing.
4. As an operator, I want to tap "Generate documents" and immediately see rendered markdown previews with Copy buttons so that I can paste each document into the pipeline without leaving the app.
5. As an operator, I want a persistent eight-step checklist per project so that I always know which step is next and can tick off progress from my phone.
6. As an operator, I want to tap "Create repo from boilerplate" and have the GitHub repo created and its URL saved automatically so that I do not need to visit GitHub manually.
7. As an operator, I want to edit any Standard Text block in Settings so that future document generations reflect updated conventions without a code change.
8. As an operator, I want to export a project bundle as a zip so that I have a local archive of all documents and the intake.
9. As an operator, I want to add timestamped notes to a project from my phone so that I can log decisions and context as I work.
10. As an operator, I want to change my password in account settings so that I can maintain secure access.
11. As an operator, I want AI-assist buttons to be silently hidden when the AI provider is unavailable so that the app never shows errors for missing AI features.

---

## Data model

Convex Auth owns identity, credentials, password hashes, magic-link tokens, and session records in its own internal tables. The application `users` table is the boilerplate's existing table; do not modify its schema.

- **`users`** (existing boilerplate): operator profile linked to Convex Auth identity; fields `email` (source of truth, mirrored from auth identity), `name`, `role` (`operator`/`creator`/`member`), `status`; owned per auth identity. Do not alter.

- **`operatorSettings`**: per-operator defaults; fields `userId` (ref `users`), `defaultEmail`, `defaultBuildModel`, `defaultTemplate`; one row per operator; index `by_user`.

- **`projects`**: one row per project; fields `userId`, `name`, `slug`, `template`, `aiProvider`, `status` (`active`/`shipped`/`archived`), `currentStep` (0-7), `repoUrl` (nullable), `createdAt`, `updatedAt`; indexes `by_user`, `by_user_status`, `by_slug`.

- **`intake`**: one row per project; fields `projectId`, `appName`, `slug`, `repoUrl`, `template`, `aiProvider`, `description`, `problemAndGoal`, `targetUser`, `operatorEmail`, `repoName`, `buildModel`, `userFlowNarrative`, `coreFeatures` (array of `{title, detail}`), `supportingFeatures` (array of `{title, detail}`), `dataTables` (array of `{tableName, fields, indexes}`), `outOfScopeItems` (array of `{text}`), `acceptanceCriteria` (array of `{text}`), `laterVersions` (array of `{title, detail, versionTag}`), `isDraft` (bool), `updatedAt`; index `by_project`.

- **`documents`**: one row per generated document version; fields `projectId`, `kind` (`description`/`featureList`/`prdAddendum`/`dispatch`/`prdChecklist`/`prd`), `version` (int), `content` (markdown string), `standardTextVersions` (object mapping block key to version int at generation time), `generatedAt`; indexes `by_project`, `by_project_kind`.

- **`standardText`**: one row per block key; fields `key` (string, unique), `content` (string), `version` (int), `updatedAt`; index `by_key`. Source of truth for all Standard Text blocks.

- **`stepProgress`**: one row per project per step; fields `projectId`, `stepIndex` (0-7), `completed` (bool), `completedAt` (nullable), `note` (nullable string), `subChecks` (array of `{label, checked, checkedAt}`), `vetEnabled` (bool, step 1 only); indexes `by_project`, `by_project_step`.

- **`githubTokens`**: one row per operator; fields `userId`, `tokenEncrypted` (stored server-side only, never returned to client), `login` (GitHub username), `last4` (last four characters of token), `verifiedAt`; index `by_user`. Follows the boilerplate `userApiKeys` write-only pattern exactly.

- **`projectNotes`**: per-project timestamped notes; fields `projectId`, `userId`, `body` (string), `createdAt`; index `by_project`.

- **`projectLinks`**: one row per project; fields `projectId`, `repoUrl`, `vercelUrl`, `convexDashboardUrl`, `liveUrl`, `hubCardUrl`, `updatedAt`; index `by_project`.

---

## Key flows

### 1. Create project, fill intake, generate documents

1. Operator taps "New project" on the dashboard. Screen: `/projects/new`.
2. Optional: pastes intake JSON into the Import field; app validates, shows field summary, asks confirmation before overwriting any filled fields; fills matching intake fields.
3. Operator fills the multi-screen intake form (or toggles "Show all"). Autosave fires every 10 seconds; "Save draft" button available at any time. Mutation: `intake.upsert`, persists to `intake` table.
4. Operator taps "Generate documents". Server action: `documents.generateAll`. Reads current `intake` row and all relevant `standardText` rows, runs deterministic template functions, writes five rows to `documents` (version 1), records `standardTextVersions` map.
5. App navigates to the project's Documents tab. Each document renders as a markdown preview with Copy and Download buttons. Dispatch document shows a placeholder with no Copy button if `repoUrl` is absent.
6. Operator taps Copy on a document; clipboard receives the full markdown. Toast: "Copied."

### 2. Account lifecycle and first sign-in (boilerplate)

1. Operator receives a provisioning email with a `/join/[token]` link.
2. Operator opens the link, sets a password on the activation screen `/activate/[token]`.
3. Operator is redirected to `/signin`, signs in with email and password.
4. Convex Auth validates credentials, creates a session. App redirects to `/dashboard`.
5. `users` row already exists from provisioning; `operatorSettings` row is created on first dashboard load if absent.

### 3. Password recovery and change

- **Recovery**: operator visits `/reset`, enters email, receives a Resend magic-link email, clicks the link, lands on the reset screen, sets a new password. Handled entirely by the boilerplate.
- **Change**: operator visits `/account` (Profile page), fills current password, new password, and confirmation fields, submits. Convex Auth validates the current password and updates the credential. Success toast shown; form cleared.

### 4. GitHub repo creation

1. Operator opens Settings, pastes a GitHub personal access token, taps "Verify and save".
2. Server action `githubTokens.verifyAndSave`: calls `GET https://api.github.com/user` with the token. On success, stores encrypted token, `login`, and `last4` in `githubTokens`; returns `{configured: true, login, last4}` to the client. Raw token never leaves the server after this point.
3. Operator opens a project's Checklist tab, step 0, taps "Create repo from boilerplate".
4. Server action `github.createRepoFromTemplate`: reads `templateRepo` Standard Text value for owner/name, reads the project slug for the new repo name, calls GitHub's create-from-template endpoint using the stored token (fetched via internal query).
5. On success: saves the returned repo URL to `projects.repoUrl` and `intake.repoUrl`, ticks step 0's "Repo created" and "URL saved" sub-checks, advances `projects.currentStep` to 1 if it was 0.
6. On 422: shows an inline choice -- "Use existing repo" (opens a URL paste field) or "Pick another slug" (opens slug edit field).
7. On other errors: shows the GitHub error message inline; no toast throw.

### 5. Standard Text edit and document regeneration

1. Operator opens Settings, Standard Text section, selects a block (e.g., `buildContext`).
2. Edits the textarea, taps "Save". Mutation: `standardText.update`, increments `version`, writes `updatedAt`.
3. Operator opens a project, Documents tab, taps "Regenerate" on the Feature List document.
4. Server action `documents.regenerate`: reads current `intake`, reads current `standardText` rows, runs the feature-list template function, writes a new `documents` row with `version` incremented, records the new `standardTextVersions` map.
5. Previously stored document rows are untouched. The new version is shown in the preview.

---

## UI

### Design direction

- Visual character: technical, utilitarian, mobile-first. Optimised for one-handed phone use with generous touch targets (minimum 44px).
- Font: Geist Sans for all UI text; Geist Mono for slugs, code values, and document previews.
- Primary accent: a single mid-blue (Tailwind `blue-600` / `blue-500` on dark surfaces) used for primary buttons, active nav indicators, and progress bars. No decorative gradients.
- Surfaces: white (`background`) and `muted` (`gray-50`) for cards and sections. Dark mode supported via Tailwind `dark:` classes using the shadcn/ui theme tokens.
- Borders: `border` token (`gray-200`), `rounded-lg` for cards, `rounded-md` for inputs and buttons.
- Spacing: compact but breathable. `p-4` on mobile cards, `p-6` on desktop panels.
- Information density: medium-high. Cards show all useful metadata without overflow. Long text truncates with a tooltip.
- Icons: Lucide throughout, `size-4` inline, `size-5` for nav items, `size-6` for empty-state illustrations.
- Motif: pipeline/checklist aesthetic. Step numbers in filled circles, progress bars on project cards, monospace document previews.

### Authentication shell (boilerplate, reused as-is)

The following screens exist in the boilerplate and must not be redesigned. They use a two-column desktop layout with a branded left pane (wordmark, value proposition, subtle grid/pipeline visual) and a right pane with a centred auth card (360-440px wide). Mobile collapses to single-column with wordmark above the form.

- `/signin`: email and password sign-in form.
- `/join/[token]`: token-gated account activation.
- `/activate/[token]`: password-set screen after provisioning.
- `/reset`: password recovery email entry.

### Authenticated application shell (boilerplate sidebar extended with bottom nav)

**Desktop sidebar** (existing boilerplate, 240px fixed, non-collapsing):
- Top: "Kickoff" wordmark with a small rocket or checklist Lucide icon.
- Navigation items (with Lucide icons, active state: `bg-muted` + `text-blue-600` left border):
  - Dashboard (`LayoutDashboard`) -> `/dashboard`
  - Projects (`FolderKanban`) -> `/projects` (same as dashboard; alias)
  - Settings (`Settings`) -> `/settings`
- Sidebar footer: operator email (truncated), "Account" link -> `/account`, "Log out" button (destructive text style).

**Bottom navigation bar** (new, mobile only, `fixed bottom-0`, full width, `z-50`, white background with top border):
- Four tabs: Dashboard (`LayoutDashboard`), New (`PlusCircle`), Settings (`Settings`), Account (`UserCircle`).
- Active tab: `text-blue-600`, filled icon variant where available.
- "New" tab opens the new-project flow directly.
- Shown only on screens narrower than `md` breakpoint; hidden on desktop.

**Mobile top bar** (existing boilerplate Sheet-based menu, retained):
- Wordmark left, menu button right.
- Sheet contains the same nav links plus account block and Log out at the bottom.

**Main content area**: `max-w-2xl mx-auto` on mobile-first pages; `max-w-4xl` on document and settings pages. `px-4 py-6` padding.

**Page header pattern**: `<h1>` (text-xl font-semibold) + supporting text (text-sm text-muted-foreground) + primary action button, all in a flex row, `mb-6`.

**Unauthenticated access**: redirect to `/signin` with `?redirect=` param. Unauthorised role: `/unauthorised` page. Unknown route: `/not-found` page.

### Routes and screens

`/dashboard` -- **Dashboard / Projects list**: operator; shows all projects with status filter; desktop: two-column card grid; mobile: single-column card list.
- **Page header**: "Projects" + "New project" Button (primary, `Plus` icon).
- **Status filter** (P1): segmented control or Tabs (`active` / `shipped` / `archived` / `all`), defaults to `active`.
- **Project cards** (Card component, full width on mobile, half-width on desktop `md:grid-cols-2`): Top row: project name (font-semibold), template Badge (`Hub-Internal` blue / `Public` green), status Badge. Second row: slug in Geist Mono (text-xs text-muted-foreground). Progress: step fraction text (`Step 3 of 7`) + Progress bar (blue, `h-1.5`, `rounded-full`). Footer row: last-updated relative timestamp (text-xs), red "No repo" Badge when `repoUrl` is null and step 0 incomplete. Card is tappable; navigates to `/projects/[id]`. DropdownMenu (three-dot, `MoreVertical` icon) with: Open, Duplicate, Archive/Ship, Delete.
- **Empty state**: centred illustration (`FolderPlus` icon, size-12, muted), heading "No projects yet", subtext "Create your first project to start the pipeline.", "New project" Button.
- **Loading state**: three Card Skeletons.
- **Delete confirmation**: AlertDialog "Delete project?" with cascade warning text, destructive confirm button.
- **Mobile**: single-column, bottom nav visible, cards full width.

`/projects/new` -- **New project**: operator; create project and optionally import intake; desktop: centred single-column form (max-w-lg); mobile: full-width.
- **Page header**: "New project" + back chevron.
- **Import intake section** (collapsible, `ChevronDown` toggle): Textarea for JSON paste, "Import" Button; on import: validates JSON against intake schema, shows a summary Sheet listing each field as "filled", "skipped" (blank in JSON), or "conflict -- will overwrite" (if form already has data); operator confirms; fields populate.
- **Quick fields**: app name (Input, required), slug (Input, auto-derived, editable, `[a-z0-9-]` validation), template (Select: Hub-Internal / Public).
- **Actions**: "Continue to intake" Button (primary) -> navigates to `/projects/[id]/intake`; "Save draft and close" Button (secondary).
- **Loading**: Button spinner on save. **Error**: inline field validation messages, toast on server error.

`/projects/[id]` -- **Project detail**: operator; hub for all project sub-sections; desktop: left detail panel + right tab content; mobile: stacked, tabs below header.
- **Page header**: project name (h1) + status Badge + "Edit intake" Button + DropdownMenu (Duplicate, Archive/Ship, Export bundle, Copy all, Delete).
- **Links section** (below header, horizontal chip row on desktop, stacked on mobile): repo URL (with `ExternalLink` icon), Vercel URL, Convex URL, live URL, hub card URL. Each chip is a link if set, or a muted "Add" placeholder that opens an inline edit. "Edit links" Button opens a Sheet with all five URL fields.
- **Tabs** (`Tabs` component): Checklist, Documents, Intake, Notes.
- **Loading**: Skeleton for each tab panel. **Mobile**: tabs scroll horizontally; bottom nav visible.

`/projects/[id]/intake` -- **Intake form**: operator; fill or edit all intake fields; mobile-first multi-screen or single-page.
- **Mode toggle**: "Step by step" / "Show all" SegmentedControl at top right (persisted to localStorage per project).
- **Step-by-step mode**: one field group per screen with a step indicator (e.g., "3 of 9"), Back and Next Buttons, progress bar at top. Groups: (1) App basics (name, slug, template, AI provider, build model), (2) Description and goals (one-line description, problem/goal textarea), (3) Target user and operator email, (4) Core features repeatable rows, (5) Supporting features repeatable rows, (6) Data tables repeatable rows, (7) User flow narrative, (8) Out-of-scope items repeatable rows + acceptance criteria repeatable rows, (9) Later versions repeatable rows.
- **Show-all mode**: all groups on one scrollable page with section headings.
- **Import intake** (available in both modes): same JSON import affordance as on `/projects/new`, shown as a collapsible section at the top.
- **Repeatable rows**: each row has a Card with fields inline, a `Trash2` delete icon, and an "Add row" Button below the list. Drag-to-reorder not required.
- **Out-of-scope and acceptance criteria rows**: pre-filled from `outOfScopeDefaults` and `acceptanceDefaults` Standard Text blocks on first open; operator can edit or delete rows.
- **Later versions rows**: fields title (Input), detail (Textarea), version tag (Select: v2/v3/later).
- **Repo URL field**: Input with `https://github.com/owner/repo` placeholder; when saved and valid, shows an "Open repo" `ExternalLink` link inline.
- **Autosave**: fires every 10 seconds; shows a "Saved" indicator (text-xs text-muted-foreground, fades after 2 s) in the top right.
- **Save draft** Button: always visible in the header.
- **Validation**: inline error messages below each field on blur; slug uniqueness checked on blur via a Convex query.
- **AI-assist buttons** (P1, deferred, hidden when AI unavailable): small secondary Button with `Sparkles` icon next to core features, out-of-scope, and acceptance criteria sections. Tapping opens a Sheet with a textarea for rough notes and a "Draft" Button; result streams into the section's rows.
- **Loading**: Skeleton rows while intake loads. **Mobile**: full-width inputs, large tap targets, sticky Back/Next footer bar.

`/projects/[id]` (Checklist tab) -- **Pipeline checklist**: operator; track eight-step pipeline progress; mobile-first accordion list.
- **Step cards**: each step is an Accordion item (shadcn/ui `Accordion`). Header row: filled step-number circle (blue when complete, muted when incomplete, locked icon when locked), step title, completion checkmark or lock Badge.
- **Step 0 (Create repo)**: Instructions text. "Create repo from boilerplate" Button (primary, `Github` icon); disabled and shows spinner while in progress. Manual fallback: collapsible section with instructions text and a URL paste Input + "Save URL" Button. Sub-checks: "Repo created" Checkbox, "URL saved" Checkbox (auto-ticked when URL saved). On 422 error: inline choice Buttons "Use existing repo" / "Pick another slug". On other error: inline error Alert (no toast throw).
- **Step 1 (Vet idea)**: Toggle Switch "Vet this idea first" (default off). When off, step shows "Skipped -- vetting disabled" and is auto-complete. When on: instructions text with link to vetting screen, sub-check "Vetting reviewed" Checkbox.
- **Steps 2-5**: instructions text, relevant document Copy Buttons (inline, labelled by document name), optional note Textarea (collapsed by default, "Add note" link to expand), completion Checkbox.
- **Step 5**: sub-checkboxes for granular PRD check items (from `prdChecklist` document rows).
- **Step 6 (Dispatch)**: Locked state: lock `Lock` icon, "Complete step 0 and save a repo URL to unlock" message, Copy Button disabled. Unlocked state: dispatch document Copy Button, instructions, completion Checkbox.
- **Step 7 (Ship)**: Locked until step 6 ticked. Sub-checkboxes for ship items.
- **Auto-advance**: when the last sub-check in a step is ticked, `projects.currentStep` is updated via mutation; a toast "Step [n] complete" is shown.
- **Note field**: per step, Textarea, saves on blur via mutation. **Completion timestamp**: shown below the step title when complete (text-xs, relative time). **Loading**: Skeleton accordion items. **Mobile**: full-width accordion, 48px minimum tap targets on checkboxes and buttons.

`/projects/[id]` (Documents tab) -- **Documents**: operator; view, copy, download, and regenerate all five generated documents plus the pasted PRD.
- **Layout**: vertical list of document sections, each in a Card.
- **Document card structure**: Header: document name (e.g., "Feature List (doc-05)"), version Badge (`v2`), generated-at timestamp. Actions row: "Copy" Button (`Copy` icon), "Download .md" Button (`Download` icon), "Regenerate" Button (`RefreshCw` icon). Dispatch card: Copy Button disabled with `Lock` icon and tooltip "Add repo URL to unlock" when `repoUrl` is absent. Body: rendered markdown preview in a `prose` div (using `@tailwindcss/typography`), Geist Mono for code blocks, max-height with scroll on mobile.
- **Paste PRD section** (below generated documents): Textarea labelled "Paste PRD from AI Coder Tools", "Save PRD" Button; on save, writes a `documents` row of kind `prd` with version incremented; shows the stored PRD in a collapsible preview.
- **PRD auto-check panel** (P0, shown when a `prd` document exists): runs the mechanical check on the stored PRD content; shows results as a list of Pass/Fail/Warning items with icons (`CheckCircle2` green / `XCircle` red / `AlertTriangle` yellow); updates reactively when the PRD is re-pasted.
- **Regenerate confirmation**: if a document already exists at version > 1, a small inline confirmation "Regenerate and replace v[n]?" with Confirm/Cancel Buttons (not an AlertDialog, as it is not destructive data loss).
- **Empty state** (no documents generated yet): "No documents yet" text + "Generate all documents" Button (primary). **Loading**: Skeleton cards. **Mobile**: cards full width, action buttons wrap to two rows if needed.

`/projects/[id]` (Notes tab) -- **Project notes**: operator; timestamped log; mobile-first.
- **Add note**: Textarea (3 rows, placeholder "Add a note...") + "Add note" Button (primary, `Plus` icon). Submits on button tap or `Cmd+Enter`.
- **Notes list**: newest first, each note in a compact Card with body text and relative timestamp (text-xs text-muted-foreground). No edit; delete via `Trash2` icon with a brief inline confirmation ("Delete this note?" inline, not AlertDialog).
- **Empty state**: "No notes yet. Add context, decisions, or links here." **Loading**: Skeleton list items. **Mobile**: full-width, large Textarea.

`/settings` -- **Settings**: operator; three sections: Defaults, Standard Text, GitHub.
- **Page header**: "Settings".
- **Section: Defaults** (Card): Default operator email (Input). Default build model (Input, default "Fable 5"). Default template (Select: Hub-Internal / Public). "Save defaults" Button; success toast "Defaults saved."
- **Section: Standard Text** (Card per block, or a Select to pick the block then a single edit panel): Block selector: Select or vertical list of block keys as Buttons (left column on desktop, dropdown on mobile). Selected block: key label (Geist Mono, text-sm), current version Badge, Textarea (min 8 rows, font-mono), "Save" Button. On save: version increments, success toast "Block saved (v[n])." All eleven blocks listed: `buildContext`, `conventions`, `touchList`, `outOfScopeDefaults`, `acceptanceDefaults`, `dispatchTemplate`, `envHubInternal`, `envPublic`, `superpowersInstruction`, `templateRepo`, `prdDisallowList`.
- **Section: GitHub** (Card): Status line: "Token: configured (login: `<login>`, ...abcd)" or "Token: not configured" with a `CheckCircle2` or `AlertCircle` icon. Token paste Input (type password, placeholder "ghp_..."), "Verify and save" Button. On verify: Button shows spinner; on success, status updates; on failure, inline error Alert. "Delete token" Button (destructive variant, AlertDialog confirmation "Delete GitHub token? You will need to re-enter it to create repos.").
- **Loading**: Skeleton for each section. **Mobile**: single-column, sections stack vertically.

`/account` -- **Account / Profile**: operator; view email, edit profile, change password, sign out.
- **Page header**: "Account".
- **Profile section** (Card): Email: read-only Input showing the Convex Auth identity email (source of truth). Role: read-only Badge (`operator`). Name: editable Input; "Save" Button; success toast.
- **Change password section** (Card): Current password (Input type password). New password (Input type password, min 8 chars). Confirm new password (Input type password). "Change password" Button; inline validation; success toast "Password changed."; form clears on success. Error Alert for wrong current password or mismatch.
- **Sign out section** (Card): "Sign out" Button (destructive variant); signs out immediately, redirects to `/signin`.
- **Loading**: Skeleton for each Card. **Mobile**: single-column, full-width Cards.

`/not-found` -- **404**: all users; "Page not found" heading, brief message, "Go to dashboard" Button.
`/unauthorised` -- **403**: authenticated non-operator; "Access restricted" heading, role explanation, "Sign out" Button.
`/error` -- **Unexpected error**: all users; "Something went wrong" heading, error message (non-sensitive), "Reload" and "Go to dashboard" Buttons.

### Responsive behaviour and states

- **Desktop (md+)**: sidebar visible, bottom nav hidden, two-column card grid on dashboard, max-w-4xl content area.
- **Tablet (sm-md)**: sidebar collapses to icon-only (boilerplate behaviour), bottom nav visible, single-column cards.
- **Mobile (< sm)**: sidebar hidden, bottom nav fixed, all content single-column, sticky form footers for Back/Next.
- **Loading**: Skeleton components matching the shape of the content they replace; no spinner-only states on main content areas.
- **Empty states**: always include an icon, a heading, a one-sentence explanation, and a primary action Button.
- **Form validation**: inline error messages below each field on blur; submit Button disabled while submitting; Button shows spinner during async operations.
- **Error Alerts**: shadcn/ui `Alert` with `AlertCircle` icon and non-sensitive message; shown inline above the relevant form or section.
- **Success toasts**: Sonner toasts, bottom-centre on mobile, bottom-right on desktop; 3 s auto-dismiss.
- **Destructive confirmation**: AlertDialog for project delete and GitHub token delete; inline confirmation (not AlertDialog) for note delete and document regenerate.
- **Long content**: document previews have `max-h-96 overflow-y-auto` on mobile; full height on desktop.
- **Overflow**: project names and slugs truncate with `truncate` class and a Tooltip showing the full value.

---

## Tech notes

- Next.js 16 App Router; separate route groups `(auth)` (public) and `(app)` (protected) with shared layouts. The `(auth)` layout is the boilerplate two-column auth shell. The `(app)` layout is the boilerplate sidebar shell extended with the new bottom nav component.
- Convex for all application data: reactive queries power the dashboard card list, checklist state, and document previews in real time across devices.
- Convex Auth (boilerplate) owns all credentials, sessions, magic-link tokens, and password hashes. Application tables never store these.
- `requireOperator` called at the top of every new Convex query, mutation, and action. Actions gate through internal queries/mutations per boilerplate convention.
- `githubTokens` table follows the boilerplate `userApiKeys` write-only pattern: the raw token is accessible only via an internal Convex query called from a Convex action; the public-facing query returns `{configured, login, last4}` only.
- GitHub API calls (token verification and repo creation from template) run inside Convex actions, not Next.js route handlers, so the token never transits the browser.
- Document generation is implemented as pure TypeScript functions in `convex/lib/templates.ts` (intake JSON in, markdown string out). These functions have no side effects and are fully unit-tested with Vitest.
- AI-assist (P1, deferred): if implemented later, runs through the shared adapter `convex/aiRun.ts` / `convex/aiJobs.ts` copied unchanged from HubHill (`AI_PROVIDER=subscription-worker`). No AI SDK, no OpenRouter provider package, no `@anthropic-ai/sdk`. v1 ships with `AI_PROVIDER` unset and all AI controls hidden.
- PRD auto-check (P0) is a pure synchronous function over the stored PRD string; no AI required. Runs client-side after the PRD is loaded from Convex.
- Zip export uses the `jszip` library in a Next.js route handler at `app/api/projects/[id]/export/route.ts` (the one permitted route handler); the handler must verify the operator session before reading project data; streams the zip to the browser.
- `@tailwindcss/typography` for rendered markdown `prose` styling in document previews.
- Autosave implemented with a `useEffect` debounce (10 s) calling the `intake.upsert` mutation.
- `npx tsc --noEmit` and `npm test` must pass before every commit. `npx convex codegen` run if `_generated` drifts.
- All config via `npx convex env set`; nothing hardcoded; nothing in `.env.local` for app-level config.
- Vercel free tier for hosting; Convex prod deployment.

---

## Setup

- Repo already exists: `https://github.com/digisurfsome/KickOFF` (created from the `aic26codebase` template; boilerplate as git remote `upstream`). Clone it; do not scaffold a new Next app. Read `README.md` first.
- `npx convex dev` to initialise Convex; create a new cloud project `kickoff`.
- Convex Auth is already configured in the boilerplate; `AUTH_RESEND_KEY` optional.
- Configure password recovery redirect URL in Convex Auth settings to `$SITE_URL/reset`.
- Tailwind CSS already configured in the boilerplate; add `@tailwindcss/typography` plugin.
- shadcn/ui already initialised in the boilerplate; add any missing components from: `button`, `card`, `input`, `textarea`, `select`, `tabs`, `accordion`, `dialog`, `alert-dialog`, `alert`, `badge`, `progress`, `skeleton`, `sheet`, `dropdown-menu`, `tooltip`, `switch`, `separator`, `sonner`.
- Lucide icons and Geist font: already in boilerplate.
- JSZip: `npm install jszip`.
- Extend the `(app)` layout with the bottom nav component.
- Run the Standard Text seed command: `npx convex run standardText:seed` (idempotent; skips if rows already exist). `templateRepo` seeds to `martincrumlish/aic26codebase`.
- Create a Convex prod deployment; run `npx convex deploy`.
- Create a Vercel project; connect the repository; set environment variables.

**Required environment variables** (set via `npx convex env set` on the Convex deployment, plus Vercel project settings for Next.js):

| Variable | Where | Purpose |
|---|---|---|
| `SITE_URL` | Convex + Vercel | Auth callback and reset redirect base URL |
| `OPERATOR_EMAIL` | Convex | Default operator email pre-fill |
| `AI_PROVIDER` | Convex | Leave UNSET for v1 (AI hidden). Later: `subscription-worker` |
| `AUTH_RESEND_KEY` | Convex | Resend API key for magic-link emails (optional) |
| `CONVEX_DEPLOY_KEY` | Vercel | Lets Vercel build deploy Convex (`npx convex deploy --cmd 'npm run build'`) |
| `NEXT_PUBLIC_CONVEX_URL` | Vercel | Public Convex URL for the client (written by convex deploy) |
| `PROVISION_WEBHOOK_SECRET` | Convex | Unset (boilerplate; not used) |

`OPENROUTER_API_KEY` is NOT used.

---

## Non-functional

- Every Convex query, mutation, and action begins with `requireOperator`; hidden UI is not access control.
- Credentials, sessions, and tokens managed entirely by Convex Auth and the `githubTokens` write-only pattern; raw secrets never returned to the client.
- All user inputs validated server-side in Convex mutations (slug format, URL format, required fields) in addition to client-side inline validation.
- Minimum necessary data: no analytics, no tracking, no third-party scripts beyond Convex and Vercel.
- Initial dashboard load target: under 1 s on a 4G connection (Convex reactive query, no waterfall). Document generation target: under 500 ms (pure template functions, no AI).
- Fully responsive from 375px (iPhone SE) through 1440px desktop.
- WCAG AA contrast for all text and interactive elements. Visible focus rings on all interactive elements. All form fields have associated `<label>` elements. Semantic heading hierarchy (`h1` per page, `h2` per section). Accordion and Sheet components use correct ARIA roles from shadcn/ui.
- Convex reactive queries provide implicit observability; all mutations log to Convex dashboard. GitHub API errors logged via `console.error` in the Convex action for Vercel log visibility.
- Loading, empty, and error states implemented for every screen; no blank or spinner-only fallbacks on main content.

---

## Build order

**Milestone 1: Project foundation and schema**
- Clone `https://github.com/digisurfsome/KickOFF`; confirm the boilerplate runs locally.
- Add `@tailwindcss/typography`, JSZip, any missing shadcn/ui components.
- Define the complete `convex/schema.ts` additions: `projects`, `intake`, `documents`, `standardText`, `stepProgress`, `githubTokens`, `projectNotes`, `projectLinks`, `operatorSettings`.
- Append new tables to `deleteUserAccount` cascade in `convex/operator.ts`.
- Write and pass Vitest unit tests for all schema validators.

**Milestone 2: Standard Text store and seed**
- Implement `convex/standardText.ts`: `seed` (idempotent), `list`, `get`, `update` mutations/queries, all gated with `requireOperator`.
- Seed all eleven Standard Text blocks from the current doc set.
- Settings page Standard Text section (UI + mutations).
- Write Vitest tests for `update` version increment and `seed` idempotency.

**Milestone 3: Projects and intake**
- `convex/projects.ts`: `create`, `list`, `get`, `update`, `duplicate`, `archive`, `delete` (cascade).
- `convex/intake.ts`: `upsert`, `get`.
- `convex/projectLinks.ts`: `upsert`, `get`.
- `convex/operatorSettings.ts`: `get`, `upsert`.
- Replace `/dashboard` with the projects list page (cards, empty state, status filter shell).
- `/projects/new` page with quick fields and import intake.
- `/projects/[id]` detail page with Links section and tab shell (Checklist, Documents, Intake, Notes).
- `/projects/[id]/intake` multi-screen and show-all form with autosave, validation, and import.
- Settings Defaults section.
- Write Vitest tests for slug validation, duplicate logic, and cascade delete.

**Milestone 4: Document generator**
- Implement pure template functions in `convex/lib/templates.ts` for all five document kinds.
- `convex/documents.ts`: `generateAll`, `regenerate`, `get`, `list`, `savePrd` mutations/queries.
- Documents tab UI: rendered previews, Copy, Download, Regenerate, Paste PRD.
- Later-versions rows in intake and their rendering in Feature List and PRD Context Addendum.
- Write Vitest unit tests for each template function (intake JSON in, expected markdown out, including later-versions rendering).

**Milestone 5: Pipeline checklist and GitHub integration**
- `convex/stepProgress.ts`: `get`, `upsert`, `tickSubCheck`, `setNote` mutations/queries.
- Checklist tab UI: all eight steps, sub-checks, auto-advance, lock logic, note fields, timestamps.
- `convex/githubTokens.ts`: `verifyAndSave`, `getStatus`, `delete` (write-only pattern).
- `convex/github.ts` action: `createRepoFromTemplate`, error handling (422 and other).
- Settings GitHub section UI.
- Step 0 UI: "Create repo from boilerplate" button, manual fallback, 422 inline choice.
- Write Vitest tests for lock logic, auto-advance, and GitHub action with `vi.stubGlobal("fetch", ...)`.

**Milestone 6: Export, notes, and bottom nav**
- `convex/projectNotes.ts`: `add`, `list`, `delete`.
- Notes tab UI.
- `app/api/projects/[id]/export/route.ts` using JSZip (session-checked).
- "Copy all" button on project detail.
- Bottom nav component (mobile only).
- Project status filter on dashboard (P1).
- Write Vitest tests for zip export content.

**Milestone 7: PRD auto-check (P0). AI assist DEFERRED — skip.**
- PRD auto-check pure function: scan for AC markers, packages/strings from the `prdDisallowList` Standard Text block, touch-list paths.
- PRD auto-check panel UI on Documents tab (shown when `prd` document exists).
- Write Vitest tests for PRD auto-check function with fixture PRD strings.
- AI-assist: do not build in v1. Leave the "hidden when `AI_PROVIDER` unset" guard in place so it can be added later through the shared adapter.

**Milestone 8: Polish, accessibility, and deployment**
- PWA: add `app/manifest.ts` and 192/512 icons + `apple-touch-icon`; verify Chrome shows the install prompt and the installed app opens standalone at `/dashboard`.
- Audit all touch targets (minimum 44px), focus rings, label associations, heading hierarchy.
- Add `/not-found`, `/unauthorised`, and `/error` pages.
- End-to-end smoke test: create project, fill intake, generate documents, tick checklist steps 0-7.
- `npx tsc --noEmit` and `npm test` pass with zero errors.
- `npx convex deploy` to prod; Vercel production deployment; confirm all env vars set.

---

## Acceptance criteria

### Auth and accounts (boilerplate)
- A provisioned operator can complete the `/join/[token]` -> `/activate/[token]` -> `/signin` flow and reach `/dashboard`.
- Invalid credentials show a clear error without exposing password details.
- Password recovery via `/reset` sends a Resend email; the reset link sets a new password and allows sign-in.
- A signed-in operator can change their password on `/account`; wrong current password shows an inline error.
- Sign out from the sidebar footer or `/account` ends the session and redirects to `/signin`.
- Every authenticated route redirects unauthenticated requests to `/signin?redirect=...`.

### App shell and navigation
- Desktop: left sidebar visible with "Kickoff" wordmark, Dashboard, Projects, and Settings nav items, active state highlighted.
- Mobile: bottom nav bar visible with four tabs; tapping "New" opens the new-project flow.
- Sidebar footer shows the operator's email, a Profile link, and a Log out action.
- Mobile Sheet navigation includes the same account block and Log out action.

### Projects
- Operator can create a project, which appears on the dashboard as a card with name, slug, template badge, step fraction, progress bar, and last-updated timestamp.
- A project with no repo URL shows a red "No repo" pill on its card.
- Duplicating a project creates a new project with copied intake data and later-versions rows, with all checklist progress reset to zero.
- Archiving or marking a project as shipped changes its status badge; the project moves to the correct filter tab (P1).
- Deleting a project removes it and all associated rows (intake, documents, step progress, notes, links, GitHub token rows) from Convex.
- Dashboard empty state shows the "New project" prompt when no projects exist.

### Intake form
- All fields validate inline on blur; slug is validated as `[a-z0-9-]`; repo URL is validated as `https://github.com/owner/repo`.
- Autosave fires within 10 seconds of a change; the "Saved" indicator appears and fades.
- "Save draft" saves immediately without navigating away.
- Out-of-scope and acceptance criteria rows are pre-filled from the corresponding Standard Text blocks on first open.
- Later-versions rows accept title, detail, and version tag (v2/v3/later).
- Import intake: pasting a valid JSON block fills all matching fields; a conflict summary is shown before overwriting any filled field; invalid JSON shows a validation error; no data is silently dropped.
- "Show all" mode renders all field groups on one scrollable page.

### Document generator
- Tapping "Generate all documents" from a project with a complete intake produces five document rows in Convex and renders them in the Documents tab within 500 ms.
- The Feature List document contains all eleven sections and includes `buildContext` and `conventions` content from the Standard Text store.
- The PRD Context Addendum includes template, provider, slug, out-of-scope items, acceptance criteria, and later-versions items under "Out of scope for v1 -- planned".
- The Dispatch document shows a placeholder with no Copy button when `repoUrl` is absent; Copy is enabled once a repo URL is saved.
- Each document has a Copy button that writes the full markdown to the clipboard; a "Copied" toast appears.
- Each document has a Download button that triggers a `.md` file download.
- Regenerating a document increments its version and records the current Standard Text block versions.
- Editing a Standard Text block and regenerating a document reflects the new block content; previously stored document versions are unchanged.
- The generated Feature List, Addendum, and Dispatch documents for a "Hub-Internal" intake match the existing Hub docs 05/06/07 in structure, sections, and standard text content.
- Pasting a PRD into the Paste PRD field and saving stores it as a `prd` document row; the stored PRD is shown in a collapsible preview.

### Standard Text store
- All eleven blocks are seeded on first run; the seed command is idempotent.
- Editing a block and saving increments its version; the new version is shown in the version Badge.
- The next document generation uses the updated block content; the `standardTextVersions` map on the new document row records the new version numbers.

### Pipeline checklist
- The eight-step checklist persists across sessions and devices via Convex reactive queries.
- Step 0 sub-checks ("Repo created", "URL saved") can be ticked manually or auto-ticked by the GitHub repo creator.
- Steps 1 through 5 are completable in any order without a repo URL.
- Step 6 Copy button is disabled and shows a lock icon until repo URL is saved and step 0 is ticked; once unlocked, the Copy button works.
- Step 7 is locked until step 6 is ticked.
- Ticking the last sub-item in a step automatically advances `projects.currentStep`; a "Step [n] complete" toast appears.
- Step 1 "Vet this idea first" toggle: when off, step 1 is auto-complete; when on, a "Vetting reviewed" sub-check appears and must be ticked to complete the step.
- Optional note fields save on blur and persist across sessions.
- Completion timestamps are shown below each completed step title.
- All checklist touch targets are at least 44px.

### GitHub repo creator
- Pasting a GitHub token and tapping "Verify and save" calls `GET https://api.github.com/user`; on success, the status line shows "configured (login: ..., ...last4)"; the raw token is never returned to the client.
- Tapping "Create repo from boilerplate" on a project creates a private repo `<login>/<slug>` from the template repo specified in the `templateRepo` Standard Text block, saves the URL to the project, and ticks step 0 sub-checks -- no browser visit to GitHub required.
- A 422 error shows inline "Use existing repo" and "Pick another slug" options.
- Other GitHub API errors show the error message inline without throwing to the UI.
- Deleting the token requires AlertDialog confirmation; after deletion, the status shows "not configured".

### Project export
- "Export project bundle" downloads a zip containing all generated documents as `.md` files, the PRD as a `.md` file, and the intake as a `.json` file.
- "Copy all" concatenates all documents with headings and writes them to the clipboard.

### Notes and links
- Adding a note saves it immediately; it appears at the top of the notes list with a relative timestamp.
- Deleting a note shows an inline confirmation; the note is removed on confirm.
- All five link fields (repo, Vercel, Convex, live, hub card) are editable via the "Edit links" Sheet and display as chips on the project detail page.

### AI assist (P1, deferred)
- When `AI_PROVIDER` is unset, all AI-assist buttons are hidden; no errors are surfaced. (This is the v1 state.)

### PRD auto-check (P0)
- When a `prd` document exists, the PRD auto-check panel appears on the Documents tab.
- The panel shows pass/fail/warning items for missing AC markers, disallowed packages, and out-of-touch-list edits.
- The disallowed-package scan reads its entries from the `prdDisallowList` Standard Text block; adding an entry in Settings changes the next check with no code change.
- A PRD containing `OPENROUTER_API_KEY` or `create-next-app` fails the check with a red item naming the match.
- Results update reactively when the PRD is re-pasted.

### Mandatory acceptance criteria (verbatim from build context)
1. On a phone, an operator can create a project, fill the intake, and see all five documents generated with Copy buttons in under 10 minutes.
2. The generated Feature List, Addendum, and Dispatch docs for the "Hub" intake match the existing Hub docs 05/06/07 in structure and content (same sections, same standard text).
3. Editing a Standard Text block changes the next generation and is recorded on the document's version.
4. The eight-step checklist persists across sessions and devices; ticking the last sub-item advances the project's current step. Step 6 (dispatch) cannot be copied or ticked until a valid GitHub repo URL is saved and step 0 is done.
5. The app works fully with AI unavailable; AI-assist controls are hidden, nothing errors.
6. `npx tsc --noEmit` and `npm test` pass; every new Convex function begins with `requireOperator`.
7. With a GitHub token saved, tapping "Create repo from boilerplate" on a new project creates a private repo `<login>/<slug>` from `martincrumlish/aic26codebase`, saves its URL, and ticks step 0 -- no browser visit to GitHub required. The raw token is never returned to the client.

### General
- Loading, empty, error, success, and destructive-confirmation states work as specified on every screen.
- The interface is keyboard navigable with visible focus states on all interactive elements.
- The app renders correctly at 375px, 768px, and 1280px viewport widths.
- The production application runs successfully on Vercel with all environment variables set.
- The deployed app serves a valid web app manifest with 192px and 512px icons; "Add to Home Screen" installs it, and it launches standalone (no browser URL bar) opening at `/dashboard`.

---

## Success metrics

- **Activation**: operator creates a first project and generates all five documents within the first session (target: 100% of sessions where a project is created).
- **Core workflow completion**: percentage of projects that reach step 6 (dispatch) with a valid repo URL (target: >80% of active projects within 7 days of creation).
- **Checklist utilisation**: average number of checklist steps ticked per project (target: >5 of 8 steps ticked before a project is marked shipped).
- **Document generation reliability**: percentage of "Generate all" actions that produce all five documents without a server error (target: >99.5%).

---

## Risks

- **Access-control gap**: a bug in `requireOperator` or a missing call in a new Convex function could expose project data. Mitigation: Vitest tests assert that every new function throws when called without an operator session; code review checklist item before every merge.
- **GitHub token exposure**: a mistake in the `githubTokens` query could return the raw token to the client. Mitigation: the public query is typed to return only `{configured, login, last4}`; the internal query is only callable from Convex actions; a dedicated Vitest test asserts the public query never returns a `token` field.
- **Template function drift**: if Standard Text blocks are updated but the template functions hardcode structural assumptions, generated documents may diverge from the expected doc-05/06/07 format. Mitigation: Vitest snapshot tests for each template function using fixture intakes; run on every commit.
- **Mobile usability regression**: complex repeatable-row forms and accordion checklists can become unusable on small screens if touch targets shrink or inputs overflow. Mitigation: manual smoke test on a 375px viewport (iPhone SE) at the end of every milestone; 44px minimum touch target enforced via a Tailwind custom utility.
