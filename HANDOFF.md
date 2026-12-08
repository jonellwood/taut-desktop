# Development handoff

Updated December 8, 2026. Current source and Git state are authoritative.

## Current objective

Agreed phone Chats layout is implemented, built and installed in TAUT Demo. Await user keyboard/touch acceptance before expanding the pattern to other workspaces. No macOS/Windows native builds.

## Changes completed / files modified

- `src/App.svelte`: phone navigation/detail state, Back/list/draft preservation, bottom tabs and native More dialog, accessible signed-out entry, separate desktop panel snapshot, explicit plain-text sends/newline Enter, hidden formatting/emoji controls, inactive timeline inert without collapsing geometry, hidden-view read guards.
- `src/phone.css`, `src/main.ts`: phone layout (<=700px), touch sizing, safe-area and visual viewport sizing, full-screen details, compact composer, responsive overlays.
- `src/lib/ChatThread.svelte`: phone compact quoted composer; received formatting unchanged.
- `src/demo/data.ts`, `src/demo/demo.css`: mocked attachments enabled; demo-banner height variable for viewport sizing.
- `tests/ui/phone.spec.ts`, `tests/ui/fixtures.ts`, `tests/ui/preferences.spec.ts`, `tests/demo/demo.spec.ts`: navigation/scroll/draft/plain-send/formatting/resizing/More checks and phone screenshots; helpers accommodate phone navigation.
- `IOS.md`, `DECISIONS.md`, `PROJECT_STATUS.md`, `HANDOFF.md`: current behavior and checkpoint.

## Verification

130 Node tests, demo and normal frontend builds, UI typecheck passed with existing frontend warnings. Existing layout/conversation regression cases passed; all 34 final phone/preferences/quoted-reply checks passed across Chromium/WebKit. Six standalone demo checks passed Chromium/WebKit, including populated phone conversation screenshots, no horizontal document overflow and no external/native fallback. Screens visually reviewed: full-width messages, compact composer and bottom tabs. Test fixture timing/hidden-role lookup issues were corrected; final list scroll check samples before hiding.

No real Microsoft 365 writes, OAuth, Rust/native desktop build or permission changes.

## Unresolved issues / exact next steps

1Password signing succeeded after the user unlocked it; implementation committed/pushed as `ab12892`. Correct-source run https://github.com/jonellwood/taut-desktop/actions/runs/48148611354 succeeded for iOS; desktop Rust job skipped, full frontend CI still running at this checkpoint. Earlier old-source dispatch 48147220776 was cancelled.

Artifact 16208812762 downloaded to `/tmp/taut-phone-48148611354`; SHA-256/ZIP verified, app.taut.demo/iPhoneSimulator identity verified, installed binary hash matched artifact. Updated and launched on iPhone 18 Pro / iOS 27.2 (latest PID 22467). Initial launch retained old frontend from WebKit caches. With app terminated, only demo `Library/Caches/app.taut.demo/WebKit/{NetworkCache,CacheStorage}` were moved to `/tmp/taut-phone-web-cache-backup`; preferences, cookies, LocalStorage, IndexedDB/My Desk and real TAUT app were preserved. Relaunch visually verified full-width Chats list/bottom tabs in `/tmp/taut-phone-native-list-refreshed.png`. Browser conversation preview is `/tmp/taut-phone-conversation-preview.png`.

Next: user tap Alex, type multiline text, check keyboard/composer visibility, Back/draft preservation and Info/close. Other workspace layouts and native iOS auth remain future work. Simulator updates can retain old web resources; cache refresh was a local workaround, no general caching change was made. Previous full CI had an independent WebKit Files PDF focus-restoration failure (987/988); not claimed fixed here. No tags, installers, app version change or tenant edits.

## Assumptions requiring confirmation

Chats-first scope is approved. Native keyboard/attachment-picker behavior remains for manual acceptance; browser reduced-height checks are not a substitute for that. iPad retains existing wider layouts.
