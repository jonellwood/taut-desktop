# Development handoff

Updated December 8, 2026. Current source and Git state are authoritative.

## Current objective

Implement and install the agreed phone Chats layout in TAUT Demo: separate full-width list/conversation/details, bottom tabs, compact plain-text composer. Preserve desktop behavior; no macOS/Windows native builds.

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

Signed commit is waiting on the configured 1Password SSH signer (`commit.gpgsign=true`, `gpg.ssh.program=/Applications/1Password.app/Contents/MacOS/op-ssh-sign`). First attempt failed with “failed to fill whole buffer”; the retry (exec session 77309) failed with the same error; no commit is pending or created. Implementation and tests are staged. User has been asked to unlock 1Password for another signed retry or explicitly authorize one unsigned commit; do not disable signing without instruction. A premature old-source dispatch 48147220776 was cancelled. Exact next step: wait for user direction on signing, stage the handoff update, create the commit and verify its hash, then push. Only after verifying push, dispatch CI with ios_build=true, ios_demo=true, desktop_checks=false. Verify artifact and install the updated app.taut.demo on the booted simulator. Review native phone list and obtain keyboard/touch acceptance from user. Other workspace layouts and native iOS auth remain future work. Previous full CI had an independent WebKit Files PDF focus-restoration failure (987/988); not claimed fixed here. No tags, installers or version change.

## Assumptions requiring confirmation

Chats-first scope is approved. Native keyboard/attachment-picker behavior remains for manual acceptance; browser reduced-height checks are not a substitute for that. iPad retains existing wider layouts.
