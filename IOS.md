# iOS build checkpoint

The existing CI workflow has a manual `ios_build` input. Dispatch `ci.yml` on the development branch with `ios_build=true` and `desktop_checks=false`. Pushes run frontend/mocked checks only; native desktop checks now require explicit manual opt-in. Desktop installer workflows must not be dispatched or triggered with release tags for this task.

The iOS job installs Xcode project tools, initializes the Tauri project from source, and builds an unsigned ARM64 simulator app. Generated Xcode files are ignored locally. It uploads a zipped `.app` and SHA-256 checksum; this artifact is for an Apple Silicon iOS Simulator, not installation on an iPhone. No release or App Store upload is performed. The macOS runner hosts the iOS toolchain; it does not build the macOS app.

First-build scope is compile/package discovery. Existing mobile entry point is present. Device signing/provisioning, mobile-safe OAuth browser callback, iOS secure token persistence, responsive phone layout, desktop reminder windows and native file actions still require compatibility review and acceptance. Unsupported platforms currently fail secure-vault operations rather than storing tokens in plaintext. No Graph scopes or authentication semantics are changed by the build setup. Automated tests must remain mocked.

The existing prerelease app version is retained; Tauri normalizes its Apple marketing version and the iOS build version is explicitly 6. Local initialization was blocked by missing Homebrew device tooling; runner initialization is the authoritative first build attempt.

First runner attempt (48121544512) reached Rust compilation and failed on desktop-only window APIs. Mobile builds now omit unminimize, runtime window icons and floating reminder-window presentation; desktop behavior is retained. Frontend suite contains 988 mocked cases and exceeded the former 15-minute budget; budget raised to 45 minutes. Individual test failures seen before cancellation are investigated separately rather than treated as a successful suite.

## First successful simulator build

[Run 48133606380](https://github.com/jonellwood/taut-desktop/actions/runs/48133606380), source `7f0c847`, completed the iOS job successfully. [Simulator artifact](https://github.com/jonellwood/taut-desktop/actions/runs/48133606380/artifacts/16199613570) contains a zipped app and SHA-256 checksum. Downloaded ZIP integrity and checksum match were verified; Info.plist identifies iPhoneSimulator, `app.taut.desktop`, version 1.4.4/build 6. This verifies compilation/packaging only; simulator launch and functional acceptance remain untested. Desktop Rust job was skipped. Full mocked browser CI was still running at this checkpoint.

## Installation on Xcode 27.2

Drag/drop installation is listed as new in Xcode 27.3. On 27.2, boot the simulator in Device Hub and use Terminal (replace the app path):

```sh
xcrun simctl install booted "/path/to/TAUT.app"
xcrun simctl launch booted app.taut.desktop
```

Installation and launch command succeeded on the user's iPhone 18 Pro / iOS 27.2 simulator. UI and functional acceptance remain pending.

## TAUT Demo

Separate app identity: `app.taut.demo`, display name **TAUT Demo**. The build uses `tauri.demo.conf.json`, Cargo `demo` feature and Vite demo mode. Config selects the feature automatically. Native demo startup skips Graph/away/reminder/notification workers and plugins; its IPC handler rejects native commands. Frontend routes commands exclusively to the browser-safe shared mock backend, rejects unknown commands without fallback and disables external links/file export. Demo CSP excludes Microsoft connections. No OAuth, tokens, Entra edits or Graph permissions are involved.

Sample chats, multi-message Mail threads, current-date meetings, directory profiles, Teams content and file metadata are populated at launch. Banner selects Populated / Empty / Errors. Reset reloads sample data; mock changes are memory-only, while local display preferences/drafts may persist within this separate app container. Native file operations and external links intentionally show demo-only errors. My Desk keeps its existing local-only behavior. This is a data baseline for layout review, not a phone layout redesign.

Local browser: `npm run dev:demo` (port 1422). Validation: `npx playwright test --config playwright.demo.config.ts`. Native simulator: dispatch CI with `ios_build=true`, `ios_demo=true`, `desktop_checks=false`. Generated Xcode project and build both receive the demo configuration. No macOS/Windows app build or installer is requested.

Successful demo build: [run 48142335694](https://github.com/jonellwood/taut-desktop/actions/runs/48142335694), source `0855cb3`. [Download TAUT Demo](https://github.com/jonellwood/taut-desktop/actions/runs/48142335694/artifacts/16208250597). Checksum/ZIP verified; metadata identifies `app.taut.demo` / TAUT Demo / iPhoneSimulator. Installed and launched in the user's iPhone 18 Pro / iOS 27.2 simulator; populated screen visually verified. Initial black launch screen cleared after startup. No sign-in required. Full frontend CI was still running at this checkpoint; desktop jobs skipped.

Demo core API routing uses a Vite module alias; native Tauri IPC globals are read-only and remain untouched. Native browser smoke tests emulate that read-only bridge. Default production builds retain the original core API and exclude demo code.

## Phone Chats layout

At viewport widths up to 700 px, Chats opens as a full-width conversation list. Tap a row to open a full-width timeline; Back restores list position and preserves unfinished drafts. Info opens a separate details screen; quoted replies use the same on-demand space. Bottom tabs provide Chats, Mail, Calendar, People and More (Teams, Files, My Desk, Settings, status). Chats, Mail and Calendar have phone layouts; other workspaces remain follow-up work.

Phone chat and quoted-reply composers send plain text with explicit Send, even if a draft previously used desktop formatting. Enter inserts a newline. File/photo attachment selection remains available; toolbar/code and extra emoji controls are omitted. Received bold, italics and code still render. Desktop panels/formatting and their saved preferences remain intact; keyboard/safe-area fit needs native acceptance. Demo attachment staging uses mocks only.

Phone Chats demo: [run 48148611354](https://github.com/jonellwood/taut-desktop/actions/runs/48148611354), source `ab12892`; [artifact 16208812762](https://github.com/jonellwood/taut-desktop/actions/runs/48148611354/artifacts/16208812762). Verified SHA-256, ZIP and app identity; installed in the user's simulator and visually verified the full-width list/bottom tabs. Keyboard/touch acceptance remains pending.

Simulator update note: the correct new binary initially showed cached old web assets. Terminating only app.taut.demo and moving its `Library/Caches/app.taut.demo/WebKit/NetworkCache` and `CacheStorage` to `/tmp/taut-phone-web-cache-backup` resolved it. Preserve LocalStorage, IndexedDB/My Desk, preferences and all other containers; do not uninstall or clear all app data as a shortcut. No app-wide cache policy change is included.

## Phone Mail and Calendar

Mail follows mailbox → conversation overview → individual message. Back preserves list/conversation position and drafts; media/details and composition are separate screens. The phone composer uses plain body text, retains signatures/attachments and exposes Review at the top before explicit Send confirmation. Automatic read marking uses the existing preference only on a visible individual-message screen; overview, mailbox, media and hidden readers cannot trigger it. Late body responses do not move a conversation after Back, and uncertain sends keep their persisted retry protection.

Calendar starts with an agenda and current date/range caption. Tap an event for full-width details; Back restores the agenda. Dates, calendar sources and meeting summary are separate screens; meeting drafts remain local and invitation creation still requires review. Desktop layouts and Graph permissions are unchanged.

Latest Mail/Calendar demo: [run 48333860168](https://github.com/jonellwood/taut-desktop/actions/runs/48333860168), source `0d9240f`; [artifact 16300955313](https://github.com/jonellwood/taut-desktop/actions/runs/48333860168/artifacts/16300955313). iOS build succeeded, desktop jobs skipped, full frontend CI still running at this checkpoint. SHA-256, ZIP, app identity and installed executable verified. Installed on iPhone 18 Pro / iOS 27.2; native mailbox/conversation/HTML message and agenda/event screens visually verified. Demo web-resource cache backup: `/tmp/taut-mail-calendar-web-cache-48333860168`; other app data preserved. User touch/keyboard acceptance remains pending.

## December 9 — notification implementation build

Notification source `8295852` pushed after explicit user approval, together with the previously accepted Mail-recipient fix. [Run 48402400161](https://github.com/jonellwood/taut-desktop/actions/runs/48402400161) dispatched with `ios_build=true`, `ios_demo=false`, `desktop_checks=false`: unsigned normal-app ARM64 simulator build. iOS compilation/package/upload succeeded; desktop Rust matrix was skipped. The full frontend UI step failed, so the overall workflow is not green. No macOS/Windows installer workflow, release, version increment or real Microsoft 365 test was triggered. Local validation is recorded in HANDOFF.md.

December 10 installation: artifact `16334760767` downloaded and verified against the GitHub artifact SHA-256; inner ZIP checksum and ZIP integrity passed. Confirmed `app.taut.desktop` / `iphonesimulator`. Replaced the old normal TAUT binary on iPhone 18 Pro / iOS 27.2 using `simctl install`, preserving app data and leaving TAUT Demo untouched. Old app bundle is gone; installed executable and Info.plist match the artifact. Launch succeeded and the signed-out Chats screen was visually verified. Existing unsupported iOS secure-credential storage notice is visible; sign-in, notification delivery and functional acceptance remain untested. Temporary files/screenshots: `/tmp/taut-ios-48402400161`. No new builds or workflow dispatches.

## December 10 — latest TAUT Demo installed

Current simulator testing target is **TAUT Demo** (`app.taut.demo`), with fictional populated data and no Microsoft connection. The normal TAUT app installed earlier was the wrong variant for this testing stage.

[Demo run 48556021330](https://github.com/jonellwood/taut-desktop/actions/runs/48556021330), source `8295852`, built successfully with `ios_build=true`, `ios_demo=true`, `desktop_checks=false`; desktop Rust matrix skipped. [Artifact 16410123677](https://github.com/jonellwood/taut-desktop/actions/runs/48556021330/artifacts/16410123677) outer/inner SHA-256 and ZIP integrity verified. Confirmed `app.taut.demo` / `iphonesimulator`; replaced the old Demo binary on iPhone 18 Pro / iOS 27.2 with `simctl install`, without uninstall/reset/cache clearing. Installed executable/Info.plist match artifact. Launched **TAUT Demo** and visually verified populated chats and the “DEMO · Fictional data · No Microsoft connection” banner. Normal TAUT left unchanged. Temporary download/screenshot: `/tmp/taut-demo-48556021330`. Full remote frontend CI remains running at this checkpoint. No source changes, additional build dispatch, desktop build or tenant actions during installation.

## Phone People and Mail density (development)

People uses a compact phone heading and aligned full-width search/Sort/Department controls; roster results retain their scroll area. Mail places New email, Inbox and Sent on one row with a divider after New email. Search and read filters start collapsed behind **Search & filters**; active search/filter context remains visible, and Done/Escape return focus to the toggle. Drafts remain accessible from the list. Desktop controls remain expanded. This development change is not in installed demo source `8295852`; no new native build or installation is included in this task.
