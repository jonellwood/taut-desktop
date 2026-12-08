# Development handoff

Updated December 8, 2026. Current source and Git state are authoritative.

## Current objective

Separate fictional-data iOS simulator demo is built, installed and visually verified. Await user layout review; no macOS/Windows native builds, and iOS authentication remains deferred.

## Changes completed / files modified

- `src/demo/`: shared mock command backend extracted verbatim from UI fixtures, populated current-date dataset, build-time IPC adapter, labeled scenario controls and demo banner styles.
- `tests/ui/fixtures.ts`: imports/re-exports shared mock backend; behavior preserved.
- `src/App.svelte`: demo connection/account labels explicitly say local sample data, never a real Microsoft connection.
- `vite.config.ts`, `src/demo/core.ts`: demo-only module alias, preserving read-only native IPC globals.
- `src/main.ts`, `.env.demo`, `package.json`: demo-only startup and separate demo frontend build/output.
- `src-tauri/Cargo.toml`, `src-tauri/src/lib.rs`, `src-tauri/tauri.demo.conf.json`: separate TAUT Demo app identity; native demo commands rejected, plugins/workers skipped, restricted CSP/capabilities, config selects Cargo demo feature.
- `.github/workflows/ci.yml`: manual ios_demo input passed to init/build; demo frontend/browser checks in CI. Desktop jobs remain manual opt-in.
- `playwright.demo.config.ts`, `tests/demo/`, `tsconfig.ui.json`, `.gitignore`: browser smoke/safety/scenario/phone tests; separate demo artifacts directory.
- `IOS.md`, `DECISIONS.md`, `PROJECT_STATUS.md`, `HANDOFF.md`: build notes and checkpoint. Existing uncommitted simulator-install/auth investigation notes were incorporated.

## Verification

130 Node tests, demo and normal frontend builds, UI typecheck passed. Normal production assets exclude demo startup/data. Shared mock extraction compared verbatim (except paths/type export). Six standalone demo checks passed across Chromium/WebKit: all workspaces, local chat send/reset, empty/errors/recovery, phone banner and blocked unknown/native/external operations; no external requests or browser errors.

Representative existing regression run: 134/136 passed; two Mail checks failed only on missing trace files because simultaneous runs shared output directories. Demo now has a separate output directory; all four focused Chromium/WebKit cases passed on rerun. No desktop native compile, real Microsoft writes or OAuth interaction.

Previous full CI 48133606380: iOS simulator build succeeded, desktop jobs skipped; browser suite finished 987/988 with one WebKit Files PDF focus restoration failure. That issue is separate and not claimed fixed.

## Unresolved issues / exact next steps

Implementation pushed through `0855cb3`. Final demo run: https://github.com/jonellwood/taut-desktop/actions/runs/48142335694 . iOS simulator job succeeded, desktop Rust job skipped; frontend full CI still in progress at this checkpoint. Artifact ID 16208250597 downloaded to `/tmp/taut-demo-48142335694`; SHA-256 and ZIP integrity verified. Info.plist confirms `app.taut.demo`, name `TAUT Demo`, platform `iphonesimulator`. Installed and launched on iPhone 18 Pro / iOS 27.2 (PID 18158). Initial transient black launch screen cleared; screenshot `/tmp/taut-demo-launch-2.png` visually confirms demo banner, three populated conversations, Mail badge and local-data status without sign-in. Existing `app.taut.desktop` remains separate. All six demo checks reran successfully against final adapter/labels; demo/normal builds and UI typecheck passed with existing warnings.

Next: user inspect populated workspaces, identify phone navigation/layout priorities, then implement the agreed layout changes. Check final frontend CI separately and track the preceding WebKit PDF focus failure without claiming it fixed. Phone signing and native auth/secure persistence remain future work. No release tags, installers, version change or tenant edits.

## Assumptions requiring confirmation

No new approval needed for the agreed simulator demo. Some mock actions are simplified or explicitly unavailable; no real delivery/download is claimed. Local preferences/drafts may persist, mock data resets on reload.
