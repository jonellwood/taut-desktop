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

Signed implementation `0d9240f` is pushed to `feat/message-deletion`; 1Password signing is working. CI [48333860168](https://github.com/jonellwood/taut-desktop/actions/runs/48333860168) completed the iOS demo job successfully with desktop jobs skipped; the full frontend suite remains running at this checkpoint. Artifact [16300955313](https://github.com/jonellwood/taut-desktop/actions/runs/48333860168/artifacts/16300955313) passed SHA-256/ZIP/identity checks. Installed executable matches the artifact on iPhone 18 Pro / iOS 27.2 (`app.taut.demo`). Only demo WebKit NetworkCache/CacheStorage were moved to `/tmp/taut-mail-calendar-web-cache-48333860168`; preferences, LocalStorage, IndexedDB/My Desk, cookies and the real app were preserved.

Native visual checks verified the full-width mailbox, conversation overview, individual HTML message, Calendar agenda and event details. No real Microsoft interactions occurred. Exact next steps: user reviews Mail/Calendar touch, keyboard and composer behavior; check the remaining full frontend CI result. No further build is needed for this review.
No release tags, installers or app version changes. Other workspace layouts and native iOS auth remain future work. Prior full CI had an independent WebKit Files PDF focus-restoration failure; not claimed fixed here.

## Assumptions requiring confirmation

Chats visual/navigation acceptance was explicit; keyboard and file-picker acceptance was not. Mail/Calendar pattern was approved. Native Mail/Calendar acceptance remains pending.
