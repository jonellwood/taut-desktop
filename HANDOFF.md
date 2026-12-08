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

Fixes committed/pushed as `7f0c847`. Retry: https://github.com/jonellwood/taut-desktop/actions/runs/48133606380 . iOS simulator job succeeded; desktop Rust job skipped. Artifact `TAUT-ios-simulator-7f0c847c3d87281f563264a380339e701d5250ac` (ID 16199613570) downloaded to `/tmp/taut-ios-48133606380` and verified: SHA-256 matches, ZIP integrity passes, app metadata identifies `app.taut.desktop`, marketing version 1.4.4, build 6, platform iPhoneSimulator. Full 988-case frontend CI suite is still running; do not claim full CI success. Next: inspect its final result and any remaining test failures. iPhone signing, OAuth, secure vault and phone UI remain future compatibility work; see IOS.md. No release tags or installers.

## Assumptions requiring confirmation

No new confirmation needed for the authorized simulator retry. Simulator success will not establish phone readiness.
