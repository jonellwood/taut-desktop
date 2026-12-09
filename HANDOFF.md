# Development handoff

Updated December 9, 2026. Current source and Git state are authoritative.

## Current objective

Implement the approved notification plan: reliable native click activation/navigation, independent Message/Email preferences, read-only new Inbox email alerts, and an unsigned iOS simulator build. Never trigger macOS/Windows native builds or installer/release workflows.

## Changes completed / files modified

- `src-tauri/src/notifications.rs`: independent persisted email flag, old-preference migration, typed session-bound chat/mail targets, bounded email baseline/dedup policy, metadata/identity reader, independent preference revision and policy tests.
- `src-tauri/src/lib.rs`: target-independent main-thread native activation, explicit frontend event, read-only Inbox polling with single-token identity validation, generation/revision guards and error/backoff handling. Existing chat suppression retained.
- `src/App.svelte`, `src/lib/MailWorkspace.svelte`: independent switches, immediate/pending click routing, message retrieval, busy-operation deferral, visible failures, phone individual-message opening, saved draft preservation and account checks.
- `src/demo/mock-graph.ts`, `tests/ui/fixtures.ts`, `tests/ui/notifications.spec.ts`: typed mocked destinations, event bridge and focused regression checks.
- `NOTIFICATIONS.md`, `DECISIONS.md`, `PROJECT_STATUS.md`, `HANDOFF.md`: behavior, constraints and verification.

## Tests performed / results

152 focused Chromium/WebKit notification, Mail composer, phone workspace, Calendar reminder and card cases passed. 130 Node tests, UI TypeScript and normal/demo frontend builds passed with existing Svelte/chunk warnings. 19 Rust policy tests passed directly from the actual module in an isolated `/tmp/taut-notification-policy` Cargo harness, without Tauri or native desktop compilation. `rustfmt` parsed native integration; full native integration compilation is reserved for the authorized iOS build. Automated checks use mocks and never contact Microsoft 365. All eight isolated demo smoke checks passed. `git diff --check` passed. Signed implementation commit `8295852` and its previously accepted parent `58d4865` were explicitly approved for push and published to `origin/feat/message-deletion`. [CI run 48402400161](https://github.com/jonellwood/taut-desktop/actions/runs/48402400161) is running from `8295852`, with `ios_build=true`, `ios_demo=false`, `desktop_checks=false`. iOS and frontend jobs started; the desktop Rust matrix is confirmed skipped. No installer/release workflow dispatched.

## Unresolved issues

Native notification delivery/callback/window-focus acceptance still requires installed-app manual testing. Polling covers the latest 50 chat previews/Inbox messages while running, not remote push or iOS suspended-app notifications. iOS is an unsigned ARM64 simulator artifact, not an iPhone-installable signed app; existing mobile authentication/secure-storage limitations remain in IOS.md. No version change or desktop installer/release dispatch.

## Exact next steps

Inspect iOS run `48402400161` to completion, fix any task-related compile errors, then verify the simulator artifact ZIP/checksum and app identity when available. Full remote frontend CI is also pending; do not claim it passed from local checks. Native click/delivery acceptance requires a future agreed installed build. Do not dispatch macOS/Windows native/installer workflows, create release tags or change the version. The source commit is pushed; this documentation checkpoint may remain local without another push.

## Assumptions requiring confirmation

None for this checkpoint: the user explicitly approved implementation, the source push and unsigned simulator build. Physical-device signing and background push are not included.
