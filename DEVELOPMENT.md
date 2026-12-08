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
