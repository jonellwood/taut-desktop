# TAUT Desktop roadmap

Updated December 2, 2026. Current source defines implemented behavior; [TAUT_HANDOFF.md](TAUT_HANDOFF.md) and [ROADMAP_COMPLETED.md](ROADMAP_COMPLETED.md) preserve historical decisions and validation. Checked items below are implemented; acceptance and remaining checks are stated separately.

## Current checkpoint

- Latest agreed installer release: **1.4.4-alpha.5** (December 1), Windows 11 x64/ARM64 and Apple Silicon Mac. Windows pilot users report successful daily use. Mac clean-machine acceptance remains a separate check. See [WINDOWS_ALPHA.md](WINDOWS_ALPHA.md) and [MACOS_ALPHA.md](MACOS_ALPHA.md).
- Post-release unified-search work is committed as **94584ec** on `feat/message-deletion`; not pushed at this checkpoint. Shared Media older-history expansion is implemented and user-accepted December 2, with changes still uncommitted.
- The original three-item queue (Mail attachments, signatures, Chat → Email) is complete. No replacement numbered implementation queue has been agreed.
- Installer builds remain manual and require explicit agreement to a release. Ordinary pushes may run CI; do not trigger installers for development changes.
- Automated Microsoft 365 tests use mocks only. Real tenant testing is performed deliberately by the user. Draft/recipient selection stays local until explicit send; tokens stay in Rust/secure storage. New Graph scopes require documented reasons and approval.

## Completed and accepted

These are current milestones, not new work requests. Historical implementation details remain in the feature documents and handoff.

- [x] **Chats and People:** local pending conversations, group/member workflows, formatted composition, attachment staging/sending, own-message deletion/restore, hide/unhide, pins, read/unread controls, conversation/history pagination, cached directory and rich profiles. Basic workflows accepted; specialized edge cases remain below.
- [x] **Teams attachment interoperability:** corrected sender-side file references; user confirmed recipient access from the Mac dev sender using existing recipient apps. Earlier messages are not rewritten.
- [x] **Mail:** reviewed new/reply/reply-all/forward sending, attachments/inline images, saved signature and per-draft control, Chat → Respond by email, read-state controls and Inbox unread badge, individual Move to Deleted Items, thread pins and All/Unread/Read filters. Signature checkbox and HTML/plain preference reset fixes user-accepted.
- [x] **Mail rendering and image trust:** received signature layout preservation, directional conversation cards, collapsible message details, explicit inline/external image approval, exact-address allowed senders, separately approved intranet hosts, visible validation and modal confirmation. Wildcard sender entries are rejected. Textual link references remain intentional; plain-text links stay discoverable. Bounded outgoing rich HTML signature paste is implemented; embedded/local image import remains future work.
- [x] **PDF previews:** embedded read-only viewer for Mail, Files and chat; user confirmed Files and Hannah’s shared chat PDF after approved Files.Read.All consent/reconnection. Source-specific access checks remain in place.
- [x] **Calendar:** agenda/details, RSVP and current-state Mail reconciliation, room booking, reviewed meeting creation, single-meeting organizer edits/cancellation, new Teams/hybrid meetings and Join action. User confirmed live creation/editing, room booking and invitation response/cancellation flows.
- [x] **Meeting entry:** default meeting length, date/clock icons, date-to-time focus, click-to-open time picker with five-minute choices and exact typed times; user accepted the revised UI.
- [x] **Reminders:** TAUT cards, simultaneous meetings, position/theme/accent choices, Snooze/Dismiss/Open, Full size/Compact and Preview reminder. User confirmed delivery at the expected 15-minute lead and Open meeting, plus snooze/theme/position tests. Historical intermittent cases remain targeted follow-ups below.
- [x] **Conflict warnings:** advisory composition/review warnings and Calendar overlap indicators; scheduling remains allowed. Recurring checks cover the first occurrence only. User accepted.
- [x] **Shared calendars:** mailbox-exposed sources, visibility toggles, temporary Focus with context restoration, explicit person-calendar addition, Team-source discovery and readable Cards/Agenda layouts; mini-calendar date navigation. User accepted the UI. Discovery does not guarantee access; Team calendar 403s are summarized without implying free time.
- [x] **Files:** own-OneDrive navigation, downloads, List/Icons views, file-type icons/filtering, Recently modified/Recently added sorting, reviewed uploads and New folder, selection and reviewed Recycle Bin deletion including nonempty folders. User accepted core flows, uploads, folder creation and selection/deletion behavior. Restore remains in OneDrive web.
- [x] **Files sharing and selection panel:** Email/Chat local draft flow with recipient-access review and persistent selected-item action panel implemented; panel accepted. Recipient/folder-access acceptance remains below.
- [x] **Unified search:** Mail, OneDrive, Calendar including accessible shared/person/Team sources, indexed channel messages and broader chat history; person/date filters, exact-source navigation, bounded paging, Stop/Continue, clear controls and last ten searches with filters. User accepted shared-calendar/channel results and chat exact-message navigation.
- [x] **Filter-only and automatic chat search:** blank phrase or lone `*` with person/date filters for Chats/Mail/Calendar; participant-narrowed conversations include both sent and received messages. Bounded automatic history batch with progress and honest incomplete/complete states accepted December 2. Files/Channels still require a phrase; unknown conversations require loading more conversations first.
- [x] **Shared Media older history:** explicit Look further back reads one older page and updates Images/Files/Links, with coverage/retry/busy states and preserved chat draft/scroll. User confirmed all tests December 2. No automatic crawl or client retention cutoff; admin reports six-month Teams retention.
- [x] **Appearance and polish:** runtime accent icons (Mac Dock, Windows/Linux main window, browser favicon), new-conversation and emoji modal spacing/viewport fixes, compact Calendar cards and one-time/reopenable What’s new. User accepted relevant UI changes. Installed bundle/Finder/installer icons retain their packaged appearance.

## Remaining verification and reliability

Keep these specific checks separate from accepted core features. They do not authorize automated tenant mutations.

- [ ] Files sharing: recipient opens originals from both Email and existing Chat; shared-folder contents and existing edit access are preserved. Verify OneDrive web restore after a disposable deletion.
- [ ] Clean-machine Mac installation and acceptance; ongoing Windows in-place upgrade checks. Current guides describe manual updates, not an automatic updater.
- [ ] Recurrence: daily/weekly creation exists and a live recurring event was observed; verify interval/count/end-date boundaries and daylight-saving behavior. Series editing stays in Outlook.
- [ ] Reminder edge cases: investigate if missed/late delivery or lost snooze recurs, record why pending reminders are removed, and check sleep/restart/reschedule/Outlook-dismiss interactions. A prior missing reminder had Outlook timing set to None; do not treat it as a confirmed delivery defect.
- [ ] Native macOS system-notification click routing and OS contrast/appearance changes; banner delivery and TAUT reminder Open meeting are already accepted.
- [ ] Shared-calendar coverage: verify the remaining requested Gaskins / IT Admin / Library Team sources and explain unavailable sources accurately. Team-calendar HTTP 403 root cause is unconfirmed; do not broaden scopes just to suppress an error.
- [ ] If screenshot sharing fails again, capture sender build/version and test a newly sent file; old messages predate the sender-side fix and are not rewritten.
- [ ] Mail edge cases: government-tenant restrictions, long paging and forwarded original attachment fidelity. Basic unread badge/external Outlook read-state propagation is accepted.
- [ ] Manual Mail away replies: one reply per coworker across Chat/Mail, thread association and automated-mail suppression; basic away/presence milestone is accepted.
- [ ] Group leave, private/shared/cross-tenant membership and away-reply recovery; formatted-message round-trip edge cases in channels and quotes.

## Mail and discovery backlog

- [x] **Outlook signature paste:** preserve sanitized tables, text formatting and hosted HTTPS images from clipboard HTML, with a protected preview and separate reply/forward signature. Mocked Chromium/WebKit validation passed; user and Windows pilot confirmed all signature scenarios worked as expected (December 3). Embedded/local clipboard image import remains open.
- [ ] Multiple named signatures and distinct reply versus forward selections. One primary signature plus an optional shared reply/forward signature is implemented. Intranet generator revision and received HTML comparison are complete.
- [ ] Compact meeting request/update/response cards, including empty-body Sent acceptance responses. Never infer RSVP from subject text.
- [ ] Mail folder organization, in-app restore and mailbox-synced drafts: define semantics before implementation.
- [x] Email attachment filename discovery in unified search: source email filters, explicit preview/save/open, bounded metadata paging; implemented December 2, manual acceptance pending.
- [ ] Extend unified file discovery to OneDrive/SharePoint references in messages, preserving original source/access boundaries.
- [ ] Mail → Chat editable local draft bridge.
- [ ] Reviewed external-image redirects and persisted per-email external approval, if needed; no implicit tenant-wide trust.
- [ ] Spelling/grammar assistance: evaluate native/local checking first; remote text processing requires explicit privacy review.

## Chats, Teams and People backlog

- [ ] Self-chat for notes/files accessible later in Teams mobile; explicitly review supported Graph behavior and access before implementation.
- [ ] V2 universal file drop target in navigation: stage locally, then choose Chat (including self), Email or OneDrive; review destination before any upload/send.

- [ ] Channel attachments, mentions and activity indicators.
- [ ] Create teams/channels: research roles and standard/private/shared semantics; ordinary membership management already exists.
- [ ] Existing-group renaming, guest/federated role handling and larger-group pagination.
- [x] Make presence controls accessible from the profile/avatar: reuse existing status, duration and return-to-automatic operations with pending/error states and keyboard support.
- [ ] Manually verify profile presence changes synchronize with Teams, including duration expiry and return to automatic.
- [ ] Native presence-session management, richer status messages and broader channel discovery.
- [ ] Participant photos and verified tenant-member/guest classification.
- [ ] Private, per-account local People/Chat sections with many-to-many membership; never create tenant groups.
- [ ] Bounded profile deck for small groups; searchable roster for larger groups.
- [ ] Typing indicators, subject to supported API availability.
- [ ] Administrative shared-thread deletion remains deferred; separate approval and supported role required.

## Calendar, Files and integration backlog

- [ ] Recurring-series editing, monthly/yearly patterns and adding Teams links to existing offline meetings.
- [ ] Reminder custom timing, optional sound and reminder inbox; current timing follows Outlook.
- [ ] Shared-calendar editing/RSVP and availability-only discovery require separate design. County Store/Dashboard and multiple accounts remain outside current shared-calendar scope; non-Teams group discovery is deferred.
- [ ] Verified Teams-meeting association and unified attention reconciliation without duplicate alerts.
- [ ] Files: move selected items to another own-drive folder with destination/conflict review.
- [ ] Files: accessible search-clear control restoring current folder/view/sort; consider ten recent account-local Files searches with clear history.
- [ ] Files: optional thumbnails, larger/resumable uploads and shared-media collection from Chat/Mail.
- [ ] Calls: research supported integration and permissions; decide whether Activity offers useful signal before implementing a feed.

## UI polish backlog

- [x] Panel-divider selection fix: active-pointer resizing suppresses text selection and restores it on release/cancel/lost capture, blur or removal; keyboard resizing retained. All 18 mocked Chromium/WebKit layout checks pass (December 7). User verified the fix and accepted the results December 7; no further divider work required.
- [ ] Styled rail hover/focus tooltips and optional persistent navigation labels.
- [ ] Consistent context menus that preserve useful native copy/text/writing tools.
- [ ] Additional syntax languages as needed; investigate soft attachment previews separately from original bytes.
- [ ] Profile reported Mac beachball if it recurs.
- [ ] Looping feature showcase after core workflows settle.

## Platforms — deferred work

- [ ] iOS build for the user’s iPhone: assess mobile UI/native compatibility and signing/provisioning, then explicitly agree to a personal-device build. No App Store release implied.
- [ ] Linux pilot remains tentative; Windows first and Apple Silicon Mac second were the agreed testing priorities.
- [ ] Developer ID/notarization, Windows signing and automatic updates are separate distribution decisions; existing alpha packaging does not establish these as complete.

## Current development verification

- [x] Pilot feedback moved from GitHub to guided email drafts addressed to Jon, with category/summary/details and app version; explicit Mail review/send remains required. Manual acceptance pending.

- [ ] Manually verify Read complete message on the reported long email, Show more message through its ending, and Back to preview. Complete text stays in TAUT; HTML formatting/images remain in the bounded preview.

- [ ] Live acceptance: Mail → Chat continuation — open email, Continue in chat, choose recipient, edit/send; preview the separate email context card, send, then follow the visible Continued in chat link and open the shared card/source email in TAUT. Implementation and mocked success/failure coverage complete. Local connections do not sync between devices.

- [ ] Allowed image sender list polish: searchable, bounded scrolling with sender count; Remove all with clear confirmation, suitable for 150+ entries.
- [x] Shared Media image-file classification: image attachments such as PNG screenshots hosted in OneDrive/SharePoint now appear in Images, with consistent counts and no automatic download to classify. Eight mocked Chromium/WebKit checks passed; manual acceptance pending (December 3).

- [x] My Desk: device-local notes and copied files, search/filter/pin, note editing, image preview, export and explicit local deletion. Mocked Chromium/WebKit acceptance passed; native save dialogs and drag/drop/paste await manual acceptance.
- [ ] My Desk future: explicit Send a copy to OneDrive action for phone access; keep local originals and require an intentional upload.
