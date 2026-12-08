# Working from Mac and Windows

## Local preview and checks

Run from the repository root:

```sh
python3 scripts/serve-local.py --port 4173
```

Open `http://127.0.0.1:4173/`. The local server mirrors Vercel clean URLs,
including direct navigation and refresh on routes such as `/mission`.

- Run `node --check script.js` and `node --check team/team.js` for syntax.
- For mocked browser checks, run `python3 -m http.server 8000` and open
  `http://localhost:8000/team/tests/browser.html` at both fixture widths.
- See `team/README.md` for the isolated PGlite SQL harness, its separately
  supplied dependency, and the limits of local portal verification.
- Follow the seven-step visual verification in `AGENTS.md` for approved
  changes to appearance or behavior. Use `DESIGN.md` as the reference.

## Public-site regression suite

Use Node.js 22+ and an existing Playwright 1.48+ installation with its matching
Chromium browser. Run the local preview command above in one terminal and
the following from the repo root in a second terminal. Both Claude Code
and Codex can use the same commands.

If `require('playwright')` already resolves locally:

```sh
node tests/public-site/regression.cjs
```

For a global Playwright CLI installation that bundles Playwright, pass the
module path explicitly. On macOS:

```sh
node tests/public-site/regression.cjs "$(npm root -g)/@playwright/cli/node_modules/playwright"
```

On Windows PowerShell:

```powershell
$playwright = Join-Path (npm.cmd root -g) '@playwright/cli/node_modules/playwright'
node tests/public-site/regression.cjs $playwright
```

The runner exits nonzero on failure. Keep the checked-in route list aligned
with approved public pages. The suite uses loopback-only Chromium, blocks
external requests, and tests preview forms with synthetic data and intercepted
submission attempts. The Team Portal has its own suite.

**Automated checks.** The suite loads all 29 clean URLs at 1280, 768, and 390
CSS pixels, including the intentional `/account` redirect. It checks local
links, anchors, linked and loaded assets, overflow, and browser errors.
It exercises keyboard navigation, the found-animal emergency flow, and
public preview-form validation. It also checks reduced-motion content and
representative reflow at 320 CSS pixels. The reflow check approximates the
available width at 400% zoom from 1280px.

**Visual review.** For an approved targeted visual change, follow all seven
steps in `AGENTS.md`. Before and after the edit, capture the same page at
the three shared widths, using the same OS, browser and local settings.
Append `--capture /mission before` or `--capture /mission after` to the
applicable test command above. Use a fresh label
for every capture. Each run saves full-page and section images plus a manifest
under the ignored `artifacts/public-site/<label>/` directory.

```sh
git diff --no-index artifacts/public-site/before/manifest.json artifacts/public-site/after/manifest.json
```

Review unexpected changes to neighboring sections in the corresponding
images. Section hashes and geometry flag differences for inspection. Review
typography with the approved fonts available, native browser zoom, clipping,
image crops, contrast, headings, and focus visibility separately. Offline
captures use fallback fonts for externally hosted font files. Chromium
coverage does not certify other engines or assistive technologies.

## Branches and two-computer handoffs

- Use `main` for approved production releases.
- Use `work-in-progress` for ongoing development and handoffs. Edit from one
  computer at a time. GitHub carries committed work and shared documents.
  Keep each computer's conversations and working copy local.
- Use a dedicated branch or worktree for substantial features and local design
  experiments. Keep experiment pages and dependencies together, preview them
  locally, and keep them outside release diffs and Vercel uploads.
- Read `AGENTS.md` and `PROJECT-STATUS.md` at the start of each session.
  Inspect branch, status and local history. If the tree is dirty, branches
  diverge, or a conflict exists, stop and preserve local work before proceeding.
- With approval and a clean checkout, refresh refs and use fast-forward-only
  updates. Preserve the original Mac checkout and conversation. Any
  reconciliation happens in the owner's local session. Never auto-stash,
  force-push, or overwrite work.
- Before switching computers, update `PROJECT-STATUS.md`, record verification,
  and obtain approval for the exact commit and push. Put private originals,
  backups, and local evidence in private storage outside the repository.

## Release process

Review the diff and run the relevant local checks before proposing a PR from
`work-in-progress` to `main`. Obtain approval before committing, pushing,
merging, or deploying. Confirm Vercel production and preview branch settings,
deployment skipping behavior, and integrations before publishing. A push can
trigger a preview, and a merge to `main` can deploy production. Verify the
deployed SHA and live behavior after an approved release.
