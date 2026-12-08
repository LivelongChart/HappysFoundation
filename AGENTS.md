# Happy's Foundation project instructions

## Start here
- Repository: LivelongChart/HappysFoundation.
- Read PROJECT-STATUS.md and DEVELOPMENT.md before working.
- Check Git status, branch, and remote history before editing.
- Treat the user's handoff as context; verify implementation claims against code.
- Never overwrite, discard, or automatically stash existing work.

## Preserve the website
- No redesign or visual/content changes unless explicitly requested.
- Preserve the Wix-derived identity, fonts, typography, colors, spacing, layouts,
  imagery, animations, navigation, and responsive behavior.
- Preserve any existing checkerboard/color progression; do not implement proposed
  handoff designs merely because they are described there.
- Keep the static HTML/CSS/JavaScript architecture and working features.
- Make targeted changes; avoid broad rewrites and new dependencies.

## Content and backend
- Do not invent achievements, partnerships, legal status, or capabilities.
- Keep nonprofit and commercial activities clearly distinct.
- Do not imply emergency dispatch, guaranteed placement, or tax deductibility.
- Use real, appropriately licensed photography; record sources.
- Preserve Supabase Auth, RLS, private storage, existing data, and configuration.
- Never expose secrets or commit environment files.
- Do not resume, migrate, reset, or alter production services without approval.

## Two-computer workflow
- GitHub shares committed code and documentation, not local chat history.
- Preserve the original Mac conversation. Never access or change the Mac remotely.
  Update its checkout only in the owner's Mac session after inspecting local work.
- Use one active computer at a time on the shared `work-in-progress` branch.
- Keep substantial features and local design experiments on separate branches or
  worktrees. Keep experiments out of release diffs and deployment uploads.
- Stop before editing, switching, pulling, or reconciling if the tree is dirty,
  branches have diverged, or conflicts exist. Identify and preserve local work
  before proceeding with owner approval.
- Do not force-push, reset destructively, or change main without approval.
- Ask before committing, pushing, merging, or deploying.
- A push may trigger Vercel; verify deployment behavior before publishing.

## Verify and hand off
- Run checks appropriate to the change; do not claim untested behavior works.
- For approved visual edits, test relevant widths and provide screenshots.
- Update PROJECT-STATUS.md with decisions, work completed, tests, blockers, and
  the next step; distinguish planned work from implemented work.
- Report modified files and material limitations.

## Seven-step visual verification

Follow this workflow for approved changes to the appearance or behavior of the
site. Use `DESIGN.md` and the relevant rendered page as design references.

1. **Identify the target.** Open the rendered page and locate the exact element
   or section. Use the owner's screenshot, approved design, or named section.
2. **Capture the baseline.** Inspect its HTML, computed CSS, and dimensions.
   Take before screenshots at about 390, 768, and 1280 CSS pixels wide. Include
   the full page if surrounding layout could shift.
3. **Define the scope.** List the files and selectors that may change and the
   neighboring sections to compare. Include any breakpoints the edit affects.
4. **Implement the smallest approved change.** Reuse existing markup, styles,
   and design values. Keep unrelated refactors and formatting outside the edit.
5. **Verify the rendered result.** Take after screenshots at matching viewport
   sizes and scroll positions. Check relevant computed values and interactions.
6. **Compare and check for regressions.** Compare the target against the approved
   reference and neighboring sections against the baseline. Review the Git diff,
   responsive alignment, overflow, clipped imagery, keyboard focus, contrast,
   heading order, alt text, and any new browser console errors.
7. **Report what was verified.** Provide before and after screenshots and list
   the viewport sizes checked. Identify any checks that could not be completed.
