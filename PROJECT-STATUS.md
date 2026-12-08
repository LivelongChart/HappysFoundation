# Shared project status

## Approved release baseline

- The approved Git baseline is `f20b50b` (PR #3), matching the locally recorded
  `origin/main`. The live deployment SHA has not been verified.
- The site contains 29 public static HTML pages, shared CSS and JavaScript,
  Vercel clean URLs, and a separate Supabase-backed Team Portal. Preserve the
  approved homepage, found-animal guidance, and other existing functionality.

## Current Mac checkout

- The Dec 7 fundraising changes are local to the Mac checkout on
  `work-in-progress`. Before editing, the clean checkout and locally recorded
  `origin/work-in-progress` both pointed to `9522ad7`.
- The homepage now leads with the Houston mission and adds a direct giving
  route. The donation page describes the first $2,000 goal, suggested gifts,
  startup uses, current public resources, and other ways to help. Partnership
  and contact pages lead with email and disclose preview-only forms. About
  distinguishes published resources from plans and removes a duplicate
  placeholder biography.
- The primary donation action now links to the owner-supplied Stripe Payment
  Link. The page explains Stripe processing and donor-selected amounts, and
  retains the suggested gifts and foundation email.
- All 108 public-site tests passed after the Stripe link update, including
  fundraising navigation, an intercepted handoff to the exact Stripe URL,
  email links, and reflow checks on affected pages at 320 CSS pixels.
  The donation-page captures in `artifacts/public-site/stripe-before/` and
  `artifacts/public-site/stripe-after/` show matching section dimensions and
  pixel-identical headers, campaign details, and footers at all three widths.
  The original campaign before/after captures at
  1280, 768, and 390 CSS pixels are indexed under
  `artifacts/public-site/fundraising-comparison.html`. Offline captures use
  fallback fonts for hosted web fonts.
- A private local archive retains a verified checkpoint of the seven files, runnable experiment copies, and
  the relocated prototype originals, raw images, visual captures, and three
  intact historical backups. The local redesign branch remains available
  for experiments. Open the standalone snapshot for previewing the existing
  prototypes outside the shared checkout.

## Verification and planned functionality

- The Vercel rule in `9522ad7` disables automatic Git deployments from
  `work-in-progress`. Local configuration is the evidence for this rule.
  Hosted CI and live deployment behavior have not been checked this session.
- The Chromium regression suite ran all 29 approved public routes at 1280,
  768 and 390 CSS pixels. The initial run reproduced a mobile Escape focus
  defect. After the approved fix in `script.js`, all 107 tests passed with
  the original assertions. Escape now restores focus to the mobile toggle
  when it closes the menu with focus inside. Homepage before and after
  captures matched at all three widths.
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
- Review native browser zoom and visual accessibility for affected pages.
  Confirm pending image provenance in `IMAGE-SOURCES.md` before approving
  new publication uses.

## Historical checkpoints

- `be8fece` captured the pre-redesign site and local clean-URL server.
  `82d5c98` recorded photo rights and clarified stock imagery.
- Earlier rollout notes, checks, and the prototype handoff are preserved
  in the 2026-12-07 private design experiment snapshot.
- Deployment settings observed on November 4, 2026 tracked `main` for
  production and unassigned branches for previews, using the Automatic
  Ignored Build Step. Recheck those settings before an approved push.

## Next handoff

The campaign is on `work-in-progress` in PR #4 and requires separate
approval before merging or deploying to production. GitHub requires the
`public-site` check on `main`. The first hosted runs timed out waiting for
the intercepted Stripe navigation to finish. The test now returns a local
document so Chromium can finish the navigation.
The owner reported a successful live donation and receipt before integration.
Local Playwright intercepted the checkout navigation, so verification sent
no request to Stripe. Confirm the foundation inbox is monitored for the Dec 8
outreach and verify the published donation route after an approved release.
