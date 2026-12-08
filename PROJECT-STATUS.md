# Shared project status

## Approved release baseline

- The approved Git baseline is `f20b50b` (PR #3), matching the locally recorded
  `origin/main`. The live deployment SHA has not been verified.
- The site contains 29 public static HTML pages, shared CSS and JavaScript,
  Vercel clean URLs, and a separate Supabase-backed Team Portal. Preserve the
  approved homepage, found-animal guidance, and other existing functionality.

## Current Mac checkout

- The checkout is on `work-in-progress` at `f20b50b` after the approved local
  fast-forward. A public fetch confirmed that `origin/main` remains at
  `f20b50b` and `origin/work-in-progress` remains at `82d5c98`. The local
  branch is three commits ahead of its upstream. The seven organization
  files are unstaged. Local `main` and `redesign/humanitarian-futurism` were
  left at their existing commits.
- The private archive at `~/Documents/HappysFoundation-Archive/` retains a
  verified checkpoint of the seven files, runnable experiment copies, and
  the relocated prototype originals, raw images, visual captures, and three
  intact historical backups. The local redesign branch remains available
  for experiments. Open the standalone snapshot for previewing the existing
  prototypes outside the shared checkout.

## Verification and planned functionality

- The organization pass found no tracked runtime differences from `f20b50b`.
  JavaScript syntax, Python preview-script parsing, Vercel JSON parsing, and
  local HTML references on all 29 public pages passed. Browser and database
  suites were not run for this documentation and exclusion change.
- Earlier static and browser checks covered public routes, local references,
  representative responsive layouts, navigation and species selection. The
  portal browser fixture uses synthetic data and the SQL harness uses isolated
  PostgreSQL via PGlite. See `DEVELOPMENT.md` and `team/README.md`.
- Public form delivery, public account flows, newsletter signup, and shop
  transactions are intentionally incomplete. Scope each before implementation.
- Supabase was previously reported inactive. Current service status, live
  OAuth, role permissions, private storage, and applied migrations remain
  unverified. Use synthetic fixtures for local testing and obtain separate
  approval before service changes or live verification.
- Complete repeatable public-route smoke coverage, native zoom, and
  reduced-motion checks as relevant to future changes. Confirm pending image
  provenance in `IMAGE-SOURCES.md` before approving new publication uses.

## Historical checkpoints

- `be8fece` captured the pre-redesign site and local clean-URL server.
  `82d5c98` recorded photo rights and clarified stock imagery.
- Earlier rollout notes, checks, and the prototype handoff are preserved
  in the 2026-12-07 private design experiment snapshot.
- Deployment settings observed on November 4, 2026 tracked `main` for
  production and unassigned branches for previews, using the Automatic
  Ignored Build Step. Recheck those settings before an approved push.

## Next handoff

Record the computer and branch, approved baseline, staged or local-only work,
checks run, open issues, and the next action requiring approval. Keep private
material out of Git and deployment uploads.
