# Development handoff

Updated December 8, 2026. Current source and Git state are authoritative.

## Current objective

Repair the first iOS simulator CI failure and frontend timeout; keep macOS/Windows native builds disabled.

## Changes completed / files modified

- `src-tauri/src/lib.rs`: restore minimized windows only on desktop; omit floating reminder-window creation on mobile.
- `src-tauri/src/app_icon.rs`: runtime window icons only on desktop; iOS retains installed icon.
- `.github/workflows/ci.yml`: frontend timeout 15 → 45 minutes for 988 mocked cases; identify simulator artifact by Info.plist platform rather than assumed app name/path.
- `playwright.config.ts`, four affected UI specs: CI assertions allow 10 seconds, calendar cases pin Eastern timezone, preferences enable mock presence permission, showcase assertion matches current release.
- `IOS.md`, `HANDOFF.md`: failure findings and resumption checkpoint.

## Verification

First run 48121544512 reached iOS Rust compilation, failing on four desktop-only API calls (two unminimize, set_icon, reminder window decorations). Desktop Rust job was skipped. Frontend reached 789 of 988 tests before cancellation, with seven earlier Chromium failures; full success is not claimed. Initial focused Chromium reproduction passed 28/30, identifying stale permission/headline fixtures. After correction, all 60 focused Chromium/WebKit tests passed, including PDF and calendar cases. UI typecheck and whitespace checks passed. No desktop native compilation or real Microsoft 365 writes.

## Unresolved issues / exact next steps

Push fixes, dispatch CI on feat/message-deletion with ios_build=true and desktop_checks=false. Inspect iOS compile/package result and frontend failures. iPhone signing, OAuth, secure vault and phone UI remain future compatibility work; see IOS.md. No release tags or installers.

## Assumptions requiring confirmation

No new confirmation needed for the authorized simulator retry. Simulator success will not establish phone readiness.
