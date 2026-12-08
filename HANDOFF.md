# Development handoff

Updated December 8, 2026. Current source and Git state are authoritative.

## Current objective

Build and install a separate fictional-data iOS simulator demo for phone layout review. No macOS/Windows native builds; iOS authentication remains deferred.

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

Demo implementation committed/pushed as `75e2827`; first demo dispatch 48141769896 will be superseded by corrected account-label build. Label correction pushed as `11da40a` (run 48142043561). Native runtime inspection then showed IPC is read-only; demo now uses a build-time module alias, verified with read-only IPC trap in all six browser checks. Push adapter correction and dispatch CI with ios_build=true, ios_demo=true, desktop_checks=false. Download/verify artifact, install app.taut.demo on the booted simulator and inspect launch. Preserve existing real app. Then user review populated layout before choosing navigation/layout changes. Phone signing and native auth/secure persistence remain future work. No release tags, installers, version change or tenant edits.

## Assumptions requiring confirmation

No new approval needed for the agreed simulator demo. Some mock actions are simplified or explicitly unavailable; no real delivery/download is claimed. Local preferences/drafts may persist, mock data resets on reload.
