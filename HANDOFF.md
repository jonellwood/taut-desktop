# Development handoff

Updated December 8, 2026. Current source and Git state are authoritative.

## Current objective

Commit all pending work, push development updates, and trigger the first iOS simulator build. No macOS/Windows app builds or installers.

## Changes completed / files modified

- Checkpoint pending profile status implementation/tests, AGENTS.md, ARCHITECTURE.md, roadmap notes and shared-calendar concept assets.
- `.github/workflows/ci.yml`: desktop Rust checks require manual opt-in; manual iOS simulator build generates Xcode project, builds unsigned app and uploads checksum/artifact.
- `.gitignore`, `src-tauri/tauri.ios.conf.json`, `IOS.md`: generated-project exclusion, iOS build version and build/compatibility notes.
- `DECISIONS.md`, `PROJECT_STATUS.md`, `HANDOFF.md`: current decisions and checkpoint.

## Verification

130 Node tests, frontend production build, UI typecheck and four focused mocked Chromium/WebKit presence checks passed. Existing frontend warnings remain. Whitespace check passed. Local iOS init stopped at missing Homebrew tooling; no generated project or native desktop build. GitHub auth/remote read succeeded with normal keychain/network access. No real Microsoft 365 writes.

## Unresolved issues / exact next steps

Checkpoint `496b197` and all five earlier local commits were pushed to `origin/feat/message-deletion`. Manually dispatched `ci.yml` with `ios_build=true`, `desktop_checks=false`: https://github.com/jonellwood/taut-desktop/actions/runs/48121544512 . Verified iOS job running and desktop Rust job skipped. Build success/artifact availability is not yet established. Push CI was superseded by the manual dispatch; frontend checks also run in that dispatch. Follow-up workflow concurrency separates push from manual runs to protect the iOS build from subsequent documentation pushes. Next: inspect this run’s final result and address compile/package failures if any. No release tags. Phone signing, OAuth, secure storage, layout and native feature acceptance remain separate work; see IOS.md. Live presence acceptance remains pending.

## Assumptions requiring confirmation

First artifact targets an Apple Silicon iOS Simulator; installation on the user's iPhone will need later signing/provisioning. No current user confirmation is needed for the authorized simulator build.
