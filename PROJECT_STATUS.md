# Project status

Updated December 9, 2026; validation dates below apply to their respective tasks.

- Package version: **1.4.4-alpha.6**. Release baseline: `8b226a4`. The scrolling closeout is committed separately; use Git for the latest hash. This does not establish remote publication or installer completion.
- Profile/avatar presence panel, reusing existing status and duration commands. Implementation and mocked browser validation are complete; live Teams synchronization acceptance remains pending.
- Build and UI typecheck passed December 7; nine existing Svelte warnings and bundle-size warnings remain. Four focused mocked presence checks passed across Chromium/WebKit.
- Scrolling validation: all 12 history/scrolling checks passed across Chromium/WebKit. Broader chat/history/Shared Media/Discovery run: 79/80 passed with one WebKit pending-draft detached-button timeout; final history/conversation rerun passed all 30, including that test. Build, UI typecheck and diff whitespace checks passed after the final code change. No Rust changes.
- Chat scrolling fixes are implemented: visible-message anchoring at response application, bottom-follow through delayed layout growth and guarded chat-open completion. User confirmed December 7 that the fix resolved the issue and accepted the result; task complete.
- Existing profile work and shared-calendar concept assets are included in the December 8 checkpoint.
- No automated real Microsoft 365 mutations occurred. Scrolling code, tests and closeout documentation are committed locally; no push, version increment or installer dispatch.

Use HANDOFF.md for the next action, TODO.md for the backlog and TAUT_HANDOFF.md for historical development notes. Older release/backlog checkpoints may be stale; verify current source and Git state.

## December 7 — scrolling repair

Reproduced appended-message height-delta jumps and stale pre-request scroll snapshots in both browsers. Replaced height-delta restoration with visible-message anchoring captured when applying responses; activity-name updates use the same approach. Snap to Now now jumps immediately and follows later content sizing, with observer cleanup and protection against queued scroll events cancelling that intent. Chat-open serial is captured before asynchronous loading and fulfilled open intent is cleared for unchanged cached lists. Existing open-to-latest behavior remains.

Added four mocked browser scenarios for append/delayed reads, older-page anchoring and Snap/content-size behavior; scoped a pre-existing retry assertion to avoid duplicate timeline/Shared Media alerts. User confirmed the issue resolved and accepted the fix December 7; task complete. Existing unrelated presence changes and concept assets remain intact; only scrolling changes and closeout documentation are included in the local commit; no push, version increment or installer build.

## December 7 — panel-divider selection

Implemented drag-only selection suppression for the conversation sidebar divider using a Svelte action. Active-pointer tracking, capture-state fallback, release/cancel/lost-capture handling, window blur and action destruction restore normal selection. Existing 220–490 px limits and keyboard resizing remain. Other panel borders are not draggable.

Verified all 18 mocked Chromium/WebKit layout checks, frontend production build, UI typecheck and diff whitespace check. Nine pre-existing Svelte warnings and bundle-size warnings remain. User verified the fix and accepted the results December 7; task complete. Closeout UI typecheck and all 18 mocked layout checks passed again. No Rust/Graph changes or real Microsoft writes. Task changes are committed locally; no push, version increment or installer build. Existing unrelated worktree changes were preserved.

## December 7 — Mail thread reading order

Implemented Settings → Mail thread order (oldest/newest first), device-global persistence, selected-email positioning, persistent newest-loaded/collapse controls and visible-message preservation during pagination/order changes. Existing quiet-refresh anchoring and keyed message bodies are retained. No Rust/Graph permission change. Verified 131 Node tests, build/typecheck, 96 existing mocked Mail browser checks and four focused ordering checks across Chromium/WebKit (ordering checks rerun after the final fix). User verified and accepted the result December 7; task complete. Closeout rerun passed all 131 Node tests, all 100 mocked Chromium/WebKit Mail checks, build, UI typecheck and whitespace checks. Task changes are committed locally and queued for the next agreed release; no push, version increment or installer build. The user’s verification platform was not specified.

## December 8 — Mail High Importance acceptance

User verified and accepted the existing indicators; task complete. Graph importance metadata is retained for list, conversation and message reads. The conversation row reflects the latest loaded message; individual headers reflect their own message, never inferred from subject text. No implementation changes were needed; proposed visual refinements were not implemented. Closeout validation: focused Rust metadata-selection test and both mocked Chromium/WebKit importance checks passed. No real Microsoft 365 mutations, push, version change or installer build.

## December 8 — Mail Outlook button removal

Removed the Mail conversation header’s Open in Outlook button and its unused handler, styles and link-validation helper. Calendar’s separate action and attachment links retain their existing behavior; no Rust/Graph changes. User verified and accepted the result; task complete. Five Mail unit tests, both mocked Chromium/WebKit reading checks and UI typecheck passed again at closeout. Production build passed during implementation with existing warnings; task whitespace check passed. No real Microsoft 365 writes, push, version increment or installer build. Queued for the next agreed release.

## December 8 — iOS build preparation

User authorized committing all pending files, pushing development updates and starting the first iOS simulator build, without macOS or Windows app builds. Profile presence code, tests, architecture instructions and shared-calendar concept assets are checkpointed together. Validation: all 130 Node tests, frontend production build, UI typecheck and four focused mocked Chromium/WebKit presence tests passed; existing Svelte/bundle warnings remain. CI desktop Rust jobs are now manual opt-in; the separate manual iOS job generates Xcode files and builds an unsigned ARM64 simulator artifact. See IOS.md. No real Microsoft 365 writes, desktop installers or version increment. Remote build results are recorded in HANDOFF.md.

First iOS simulator job dispatched and verified running: [Actions run 48121544512](https://github.com/jonellwood/taut-desktop/actions/runs/48121544512), source `496b197`. Desktop Rust job verified skipped. Build result pending; no simulator artifact claimed yet.

## December 8 — first iOS build failure repair

First iOS run reached Rust compilation and exposed four desktop-only window API calls. Those operations are now guarded for desktop; mobile floating reminder presentation is deferred. Frontend CI timeout increased to 45 minutes for 988 cases. Corrected stale presence/showcase fixtures and explicit Eastern calendar test timezone; CI assertion budget is 10 seconds. All 60 focused mocked Chromium/WebKit tests and UI typecheck pass locally. Simulator packaging now identifies the app by its platform metadata. Full CI and mobile compile/package results await retry; no desktop native builds or real Microsoft writes.

Retry [48133606380](https://github.com/jonellwood/taut-desktop/actions/runs/48133606380) at `7f0c847`: **iOS simulator job succeeded**, desktop Rust job skipped. Uploaded artifact ID 16199613570 verified locally: SHA-256 and ZIP integrity pass; Info.plist confirms iPhoneSimulator, app.taut.desktop, version 1.4.4/build 6. Full frontend CI remains in progress; no full-suite success or phone readiness claimed.

## December 8 — isolated iOS demo implementation

User selected fictional-data demo before mobile authentication/layout work. Separate TAUT Demo identity/container with populated chats, Mail, Calendar, People, Teams and file metadata; empty/error scenarios and reset controls. Frontend mock IPC never falls back to native; Cargo demo build rejects native commands and skips native workers/plugins. Demo-only CSP/capabilities; no OAuth/Graph or scope changes. Normal production assets exclude demo data. Six standalone demo browser checks, 130 unit tests, frontend builds and UI typecheck pass. Representative regression run had 134 passes and two trace-artifact cleanup collisions; all four focused cases passed on rerun. Native demo build/install subsequently verified below.

Previous full CI result now checked: 987/988 browser checks passed; one WebKit Files PDF focus-restoration failure remains separate. iOS simulator job succeeded and desktop jobs were skipped.

TAUT Demo completed: [run 48142335694](https://github.com/jonellwood/taut-desktop/actions/runs/48142335694), source `0855cb3`, iOS job succeeded and desktop jobs skipped. Artifact 16208250597 checksum/ZIP and app identity `app.taut.demo` verified; installed/launched on iPhone 18 Pro / iOS 27.2. Native screenshot confirms populated conversations, Mail badge and explicit demo/local-data labels. Existing real app preserved. Six final demo browser checks and frontend builds/typecheck passed; current full CI pending. Phone layout remains visibly crowded/clipped and is the next review topic, not claimed fixed.

## December 8 — phone Chats navigation and compact composer

Implemented a full-width phone conversation list, timeline and on-demand details, with Back preserving list scroll/drafts and bottom navigation/More. Native visual viewport sizing supports reduced keyboard space; touch targets and composer text are sized for phones. Phone sends and quoted replies are explicitly plain text; Enter adds a line, formatting/code/extra emoji controls are omitted, and received formatting remains visible. Desktop layout preferences are restored after phone-size transitions; list/timeline stay mounted. Demo attachments are enabled against mocks. Other workspace layouts and native iOS auth are deferred. No Rust/Graph/permission changes. Validation/build checkpoint in HANDOFF.md.

Phone Chats completed and installed: signed source `ab12892`, [iOS run 48148611354](https://github.com/jonellwood/taut-desktop/actions/runs/48148611354) succeeded; desktop jobs skipped. Artifact 16208812762 checksum/ZIP and identity verified, installed binary matched. Native simulator screenshot confirms full-width list and bottom tabs after backing up only stale demo WebKit resource caches; preferences/local data preserved. All 34 phone/quoted-reply/Settings checks, six demo checks, 130 Node tests, frontend builds and UI typecheck pass. Full remote frontend CI remains pending. Native keyboard/touch acceptance and other workspace redesigns remain next steps.

## December 9 — phone Mail and Calendar

User accepted phone Chats appearance and navigation; native keyboard/attachment-picker acceptance was not separately stated. Extended the same pattern to Mail and Calendar. Mail has a full-width mailbox, conversation overview, individual message, media and composer screens; Back preserves scroll/drafts, Review stays reachable, and hidden readers cannot auto-mark mail read. Phone composition is plain text while signatures/attachments and explicit send review remain. Calendar opens on a full-width agenda, with event details, dates/calendar controls and meeting summary on demand. No Rust/Graph/permission changes. Validation: 20 focused phone checks, eight isolated demo checks and 224 existing Mail/Calendar/meeting/Chats checks passed in Chromium/WebKit; 130 unit tests, frontend builds and UI typecheck passed with existing warnings. Native build/install checkpoint follows in HANDOFF.md.

## December 9 — Mail/Calendar iOS demo installed

Signed implementation `0d9240f` pushed. CI run `48333860168` produced verified simulator artifact `16300955313`; desktop native jobs skipped. Installed in the user's iPhone 18 Pro / iOS 27.2 simulator with local data preserved. Native mailbox, conversation, individual HTML message, agenda and event screens visually verified. Full frontend CI remains running; user touch/keyboard acceptance pending. No release/version change or real Microsoft mutations.

## December 9 — desktop Mail recipient suggestions

Reproduced the empty-cache discrepancy in Chromium/WebKit: New Chat searched the directory while Mail relied solely on a cache populated by opening People. Mail To/Cc/Bcc now use immediate cached matches and a 300 ms read-only directory fallback when no cached match exists, with stale-response guards and visible search states. Recipient focus rereads the cache. Replaced expanding coworker lookup with a modal, explicit destination and Escape/Close/focus restoration. Selection remains local; manual addresses and existing send review/recovery remain. No Rust, Graph scope or authentication changes. User verified and accepted the desktop fix December 9. Closeout validation: 64 mocked Mail composer checks across Chromium/WebKit, 130 Node tests and UI TypeScript pass; the implementation frontend build also passed with existing unrelated warnings. No native builds, workflow dispatches or pushes; app version unchanged. User explicitly deferred iOS for this task.

## December 9 — independent chat/email notifications and click routing

Implemented independent Message/Email toggles with migration preserving the old message preference and defaulting email off. Rust monitors read-only Inbox metadata every ~30 seconds, with quiet baselines, bounded deduplication and account/preference guards; no new Graph scopes. Generic email banners omit subjects/senders/content. Native taps request restore/show/focus even for test/stale banners; valid session targets directly signal chat or individual-email navigation, with busy-operation deferral, saved-draft preservation and visible unavailable-content errors. Calendar reminders remain independent.

Validation: 152 focused mocked Chromium/WebKit notification, Mail composer, phone workspace and reminder checks pass; 130 Node tests, UI TypeScript and normal/demo frontend builds pass with existing warnings. 19 Rust policy tests pass in an isolated harness without compiling a desktop app; all eight isolated demo smoke checks pass. Native OS click/delivery acceptance remains pending. Source `8295852` pushed with explicit user approval. Unsigned normal-app iOS simulator run `48402400161` is running, desktop Rust matrix confirmed skipped; native compilation/artifact and full remote frontend results remain pending. See HANDOFF.md and IOS.md. No macOS/Windows native build, installer or release triggered.

## December 10 — latest normal iOS Simulator app installed

Installed source `8295852` from successful iOS run `48402400161`, artifact `16334760767`, on iPhone 18 Pro / iOS 27.2. Verified outer/inner checksums, ZIP integrity, app identity and installed executable/Info.plist. Old binary replaced with local app data preserved; TAUT Demo untouched. Launch and signed-out Chats screen visually verified; existing iOS secure-storage notice remains. No sign-in/tenant action, new build or workflow dispatch. Full remote frontend UI step failed and needs separate investigation; native notifications/functionality are not accepted by this installation check.

## December 10 — correct Demo variant installed

User clarified that simulator testing needs TAUT Demo rather than normal TAUT/O365 authentication. Demo run `48556021330` (source `8295852`, artifact `16410123677`) succeeded, desktop jobs skipped. Verified checksums, ZIP, app identity and installed executable/Info.plist; replaced only `app.taut.demo` with no uninstall/data reset and launched it on iPhone 18 Pro / iOS 27.2. Populated chats and no-Microsoft-connection banner visually verified. Normal TAUT unchanged; full remote frontend CI still running. No source changes or new workflow dispatch in the installation turn.

## December 10 — compact phone People and Mail controls

Phone People now uses a compact heading and aligned search/Sort/Department fields with 44 px controls. Phone Mail groups New email, Inbox and Sent in one row, with a divider after New email; search/read filters start collapsed behind Search & filters. Applied query/filter context remains visible; Done/Escape restore focus, and draft access stays in the list. Desktop controls stay expanded. Changes are local development source, not yet in the installed Demo (`8295852`); no native build, workflow dispatch, push or real Microsoft mutation for this task. Validation: all 186 focused Chromium/WebKit checks, eight demo smoke checks, 130 Node tests, UI TypeScript and normal/demo frontend builds pass. Chromium/WebKit screenshots reviewed; native acceptance pending. See HANDOFF.md.
