# Development handoff

Updated December 9, 2026. Current source and Git state are authoritative.

## Current objective

Extend the accepted phone Chats pattern to Mail and Calendar; build/install the updated isolated iOS demo. No macOS/Windows native builds or tenant changes.

## Changes completed / files modified

- `src/App.svelte`: passes phone layout state to Mail and Calendar.
- `src/lib/MailWorkspace.svelte`: mailbox/conversation/message/details/compose screens, preserved Back context, late-response scroll guard, visible access/error/empty states, focused read-timer eligibility, read-filter release on return, top-bar Review and busy Back protection.
- `src/lib/MailComposer.svelte`: optional phone controls, plain body composition with existing signature/attachment semantics, review action exposure and busy-state reporting; existing uncertain-send persistence retained.
- `src/lib/CalendarWorkspace.svelte`: agenda-first phone layout; event, date/source and meeting-summary screens; preserved agenda/form context and date caption. Desktop callbacks remain unchanged.
- `src/phone.css`: full-width phone Mail/Calendar styling, form/touch sizing and readable message/event headers.
- `tests/ui/phone-workspaces.spec.ts`, `tests/demo/demo.spec.ts`: phone navigation, scroll, drafts, read safety, uncertain sends, recoverable states and populated demo screenshots.
- `ARCHITECTURE.md`, `DECISIONS.md`, `PROJECT_STATUS.md`, `IOS.md`, `HANDOFF.md`: current behavior and checkpoint.

## Verification

20 focused phone Mail/Calendar cases, eight standalone demo cases and 224 existing Mail/Calendar/meeting/Chats cases passed across Chromium/WebKit. 130 Node tests, demo/normal frontend builds and UI typecheck passed with existing frontend warnings. Final visual refinements reran successfully: all 20 phone and eight demo cases, both builds and UI typecheck pass. No real Microsoft 365 writes, OAuth, Rust/Graph changes or permissions expansion.

## Unresolved issues / exact next steps

Implementation and tests are staged, but the signed commit failed: configured 1Password SSH signer returned “failed to fill whole buffer” (exec session 47122 ended; no pending commit). User has been asked to unlock/authenticate 1Password before retrying. Do not disable signing without instruction. Exact next step: stage this handoff update, retry signed commit after user readiness, verify push, then dispatch CI with ios_build=true, ios_demo=true, desktop_checks=false. Verify simulator artifact identity/checksum, update app.taut.demo on the booted simulator, and refresh only demo WebKit resource caches with backup if stale frontend persists. Preserve preferences, LocalStorage, IndexedDB/My Desk, cookies and the separate real TAUT app. Visually verify the native phone workspace; keyboard/touch acceptance remains manual.

No release tags, installers or app version changes. Other workspace layouts and native iOS auth remain future work. Prior full CI had an independent WebKit Files PDF focus-restoration failure; not claimed fixed here.

## Assumptions requiring confirmation

Chats visual/navigation acceptance was explicit; keyboard and file-picker acceptance was not. Mail/Calendar pattern was approved. Native Mail/Calendar acceptance remains pending.
