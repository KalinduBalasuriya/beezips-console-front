---
name: run-beezips-erp-frontend
description: Run, start, drive and screenshot the Beezips ERP frontend (Next.js) in a real headless Chrome — open a page or Quick Action form, click through it, check it at 375px mobile width, and verify a UI change against the live backend API. Use when asked to run the app, take a screenshot, test a page/form in the browser, or check a component at mobile and desktop width.
---

Drive the running Next.js app with `.claude/skills/run-beezips-erp-frontend/driver.mjs`:
a step-by-step runner on `playwright-core` with the installed Chrome. It
opens a route, clicks, waits, takes screenshots and reports console
errors. All paths are relative to the frontend root
(`beezips-erp-frontend/`). The host is Windows, and these commands run in Git Bash.

## Prerequisites

- Node 22 + pnpm (verified: Node v22.19.0, pnpm 11.1.1).
- Google Chrome installed (Edge works too: `--channel msedge`).
- The .NET API (sibling repo `../beezips-erp-api`) serving at the URL in
  `.env.local` → `NEXT_PUBLIC_API_BASE_URL` (here `https://localhost:7032/api`).
  This skill does not start it. If the check below fails, ask the user to
  start it.

## Setup (once per machine)

The driver's one dependency lives outside the repo, so `package.json` and
the lockfile stay untouched:

```bash
npm install --prefix "$HOME/.cache/beezips-run-tools" playwright-core@1
```

No browser download is needed. It drives the installed Chrome.

## Start / check the servers

```bash
curl -s -o /dev/null -w "frontend %{http_code}\n" http://localhost:3000/       # 307 -> /dashboard = up
curl -sk -o /dev/null -w "api %{http_code}\n" "https://localhost:7032/api/flavors"   # 200 = up
```

If the frontend isn't up, start it in the background and wait for
"Ready". Never start a second one; see Gotchas.

```bash
pnpm dev
```

## Run (agent path)

Each argument is one step, run in order. Quote any step that contains spaces.

```bash
# P&L page: default view, toggle, month change, full-page screenshot
node .claude/skills/run-beezips-erp-frontend/driver.mjs goto:/finance/profit-loss \
  "wait:How each distributor's balance changed" click:Profit \
  "wait:Profit from each distributor" "click:Previous month" sleep:1500 shot:pl-desktop

# A Quick Action form on a phone: open it from the dashboard, add a row, check sideways overflow
node .claude/skills/run-beezips-erp-frontend/driver.mjs --mobile goto:/dashboard "wait:Issue stock" overflow \
  "click:Issue stock" "wait:Bottles issued" "click:Add flavor" snap:issue-mobile overflow

# Type into a form and check the live total (in Edge this time)
node .claude/skills/run-beezips-erp-frontend/driver.mjs --channel msedge goto:/dashboard "wait:Add income" \
  "click:Add income" "wait:Record distributor payment" "fill:Amount for payment 1=500" "wait:500.00Rs" snap:fill
```

Nothing here submits a form. Don't press a form's save button (e.g.
`click:Record payment`) unless the user asks: it writes to their real database.

Screenshots go to `$TMP/beezips-shots/` (Windows: `%LOCALAPPDATA%\Temp\beezips-shots\`).
That folder cleans itself: on every run the driver deletes screenshots in it
that are older than a day, so it never grows. A folder given with
`--out <dir>` is never cleaned, so use one when the user wants to keep pictures.
The driver prints each file's path. **Open the PNG and look at it**, since a
step passing doesn't mean the layout is right. The exit code is 1 when a step
fails or the page logged console errors, and a `failure.png` is saved.

| step | does |
|---|---|
| `goto:<path>` | open a route (`/dashboard`, `/finance/profit-loss`, …; see `lib/routes.ts`) |
| `wait:<text>` | wait up to 30 s for visible text |
| `click:<name>` | click the button/link with that exact accessible name (aria-label or text) |
| `fill:<aria-label>=<value>` | type into an input by its aria-label, e.g. `"fill:Amount for payment 1=500"` |
| `text:<css>` | print innerText, e.g. `"text:section[aria-labelledby=pl-distributors-heading] table"` |
| `shot:<name>` / `snap:<name>` | full-page / viewport-only screenshot |
| `overflow` | sideways page overflow in px; must be `0` at `--mobile` |
| `sleep:<ms>` | pause |

Options: `--mobile` (375×812; CLAUDE.md requires every UI change to be checked at this
width), `--base <url>`, `--channel msedge`, `--out <dir>`, `--headed`.

Dashboard Quick Action button names: `Add purchase`, `Extract pulp`,
`Add production`, `Issue stock`, `Add expense`, `Add income`.

For checks that go beyond these steps (computed colours, `aria-pressed`, per-section
text), write a throwaway `.mjs` in the scratchpad. Load playwright-core the same way
driver.mjs does (`createRequire` from `~/.cache/beezips-run-tools`).

## Test

There is no test suite: `package.json` has only dev/build/start/lint.

```bash
npx tsc --noEmit -p .                    # type-check, whole project (~5 s)
npx eslint <the files you changed>       # lint just your files
```

`pnpm lint` currently fails on files that were already there:
`app/(shell)/testing/page.tsx` (a rules-of-hooks error) and
`.github/modernize/.runtime/...`. So a red full lint doesn't mean your change broke it.

## Gotchas

- **Only one `next dev` per folder.** Next 16 refuses a second dev server here,
  even on another port: `pnpm dev --port 3100` boots and then exits with
  "Another next dev server is already running", giving the PID. The user usually
  has one running on :3000, so reuse it and never kill it.
- **Full-page screenshots of dialogs.** A Quick Action dialog is fixed-position
  (a bottom sheet on a phone), and `shot:` stitches the page scrolling underneath
  onto it. Use `snap:` for dialogs.
- **Quick Action names differ by width.** On desktop a dashboard card's
  accessible name includes its description ("Add income Record distributor
  payment"). On a phone the description is hidden, so the name is just "Add
  income". `click:` tries an exact visible match first, then a visible name
  that contains the text. Keep that fallback in custom scripts.
- **Hidden duplicate text.** Some titles, e.g. "Record distributor payment",
  also exist hidden earlier in the DOM. The driver's `wait:` only matches visible
  text, so in a custom script use `.locator("visible=true")`.
- **Mock vs API data.** The dashboard greeting, "Recent bottle movements" and
  the stock snapshot come from `data/mockData` (dated Sept 2026, user "Nayani").
  Only RTK Query screens (`store/api/*`) show backend data. Don't treat the mock
  figures as a bug.
- **A fake hydration error from screenshots.** Playwright hides the text cursor
  during a screenshot by changing input styles. A shot taken before React finishes
  hydrating then logs "A tree hydrated but some attributes … didn't match"
  (`caret-color: transparent` on the top-bar search box). The driver takes shots
  with `caret: "initial"` to avoid it. Do the same in custom scripts, and don't
  report that error as an app bug.
- **Dev overlays in shots.** The Next.js "N" badge (bottom left) and a "Compiling…"
  pill on the first visit to a route appear in screenshots. They aren't app UI.
  The first `goto` to a route can take a few seconds while it compiles.
- **API over https with a dev certificate.** The driver sets
  `ignoreHTTPSErrors`, so requests to `https://localhost:7032` load
  headless. Keep it in custom scripts.

## Troubleshooting

- **`playwright-core not found in …\.cache\beezips-run-tools`**: run the
  Setup command (exit code 2).
- **`FAIL locator.click: Timeout 30000ms exceeded`** on a button you can see
  in `failure.png`: its accessible name isn't what's printed on it, as with
  Quick Action cards. Use a shorter part of the name, or the `aria-label`
  from the component.
- **Exit 1 with `console errors: Failed to load resource … 404`**: the route
  doesn't exist (e.g. `goto:/nope`). Check `lib/routes.ts`.
- **`FAIL locator.waitFor: Timeout 30000ms exceeded`** on text you can see in
  `failure.png`: you're waiting on a hidden copy in a custom script (see Gotchas).
  Otherwise the text really differs, so copy it from the component.

## Remove everything (only when the user asks)

If the user asks to delete the test skill's files or cache, there are three
places. List them first so the user sees what goes, then delete:

| What | Where | Size |
|---|---|---|
| Screenshots | `$TMP/beezips-shots/` (`C:\Users\balas\AppData\Local\Temp\beezips-shots\`) | ~1 MB |
| Browser tool (playwright-core) | `$HOME/.cache/beezips-run-tools/` (`C:\Users\balas\.cache\beezips-run-tools\`) | ~14 MB |
| The skill itself | `.claude/skills/run-beezips-erp-frontend/` in this repo | ~20 KB |

```bash
rm -rf "$(node -p "require('os').tmpdir()")/beezips-shots" "$HOME/.cache/beezips-run-tools"
rm -rf .claude/skills/run-beezips-erp-frontend      # only if they want the skill gone too
```

The installed Chrome/Edge and the project's own files are not part of this,
so never touch them. Deleting only the first two keeps the skill: the next run
prints the one-line Setup command to reinstall the browser tool.
