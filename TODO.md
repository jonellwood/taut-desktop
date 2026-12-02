# TAUT Desktop roadmap

Updated November 22, 2026. Work in the numbered queue in order. Keep new ideas in the later backlog unless we explicitly reprioritize them.

## Current checkpoint

People v1 and the Mail milestone are accepted. Calendar agenda/details, RSVP, meeting composition and room discovery are implemented, along with individual Mail Move to Deleted Items and stronger Teams attachment access verification. On November 19 the user rebuilt and confirmed Mail/Calendar work after the reported Microsoft outage. The user also confirmed successful manual room booking on November 19. Active branch: `feat/message-deletion`; this checkpoint follows `e67c920`. Mail and meeting drafts remain local to this Mac.

Completed milestones and their original validation notes are preserved in [ROADMAP_COMPLETED.md](ROADMAP_COMPLETED.md). Feature documents and current source define behavior. Automated testing always uses mocks; manual tenant testing is performed by the user.

## Next — in order

1. [x] **Mail attachments and inline images.** File picker, clipboard image paste and file drop; locally persisted attachment drafts; image placement in the body; names/sizes/inline status in review; explicit send only. Preserve failed/uncertain drafts. Start with bounded small files under existing Mail.Send; larger uploads need a separate design and permission review. See [MAIL.md](MAIL.md).
2. [x] **Mail signatures.** Saved signature editor, defaults for new mail/replies/forwards, preview and per-draft control. Defaults are edited in Settings → Mail. Keep signature changes separate from the user's message and attachment review.
3. [x] **Chat → Respond by email.** Create an editable local draft with quoted source attribution; review recipients and any attachments explicitly. Never send or cross-post on selection. Reverse Mail → Chat is a later extension.

The three-item implementation queue is complete; signature sending and the received chat quote were user-validated. Received inline image approval and Mail read-state controls were manually validated by the user, including read/unread propagation to Outlook web and native.

## Next agreed release — What’s new

- [x] **Post-install/update feature showcase.** Implemented for approved 1.4.4-alpha.5: once per release after connection, reopen from Settings → What’s new, theme/accent, keyboard/Escape/focus return, benefit-focused highlights and current access limitations. No feature action sends or modifies Microsoft 365 data.

## Platform testing — near term

- [x] **Installable macOS alpha for a tester.** Apple Silicon alpha.3 DMG built and verified November 23; ad-hoc signed, not notarized. See MACOS_ALPHA.md. Clean-machine tester acceptance pending. Prepare an installable package for another Mac user, confirm their Mac architecture and distribution/signing requirements, and document installation and basic acceptance checks. Build only when explicitly agreed.
- [ ] **iOS build for the user's iPhone.** Assess mobile compatibility and required UI/native adaptations, configure device signing/provisioning, and prepare a build the user can install on their own iPhone. This is a personal device test, not an App Store release. Build only when explicitly agreed.

Both items were requested November 22 for the near future; no implementation or build is requested now.

## Mail and discovery — later

- [x] Mail All / Unread / Read filters over loaded folder/search messages, preserving the open conversation across read-state changes. Implemented December 1; manual acceptance pending.

- [x] **Pin email threads.** Pin / Unpin and a Pinned section in Mail. Conversation identity, per-account device-local persistence, current-folder/search scope, no Outlook synchronization. Implemented December 1; manual acceptance pending.
- [ ] Multiple named signatures, with separate defaults for new emails, replies and forwards (for example, full and short forms).
- [x] High Importance indicator in the list and message header, using actual metadata.
- [ ] Compact meeting request/update/response cards, including empty-body Sent acceptance responses. Never infer RSVP state from subject text.
- [x] Mail read state: right-click Mark read / Mark unread and configurable mark-read-after-viewing delay, with focus/visibility guards and server reconciliation. Delegated Mail.ReadWrite approved and Entra admin consent confirmed November 10, 2026; see MAIL.md. Requested scope and implementation added.
- [x] Mail Inbox unread badge from server folder metadata, visible/online quiet checks, stale/backoff behavior, and preserved Mail drafts/selection/scroll/paging. Other folders/subfolders excluded.
- [x] Individual email Move to Deleted Items with confirmation (restore in Outlook); existing Mail.ReadWrite, no new scopes.
- [ ] Mail folder organization, in-app restore and mailbox-synced drafts: document semantics and obtain explicit feature approval.
- [x] Explicit per-image approval: Preview renders a received inline/CID image in HTML view, modal preview in plain text; remember approval per account/message/image and provide revocation. Never treat a click as sender-wide trust.
- [x] Exact-address allowed image senders on this device, Settings management and explicit per-email confirmation; intranet approval remains separate. Plain-text link references preserved. Manual acceptance pending.
- [x] Unified search filters and Calendar integration: sender/date filters, matching control styling, bounded paging, and primary/shared/Team/added-person Calendar search with source labels and view-only shared-event navigation. User confirmed live shared-calendar search and navigation worked December 1, 2026. Queued for the next agreed release.
- [ ] Unified channel search implemented December 1: Microsoft-indexed channel messages, labels, bounded paging, person/date filters and verified original-thread navigation. Mocked validation complete; live tenant acceptance pending. No new scopes.
- [x] Broader chat-history search implemented December 1: explicit five-page actions across known visible chats narrowed by conversation participant (both sides included), Stop/Continue, checked-page coverage, unavailable-history retry, filters and exact-message revalidation on open. User confirmed finding the November 5 message and jumping to its original chat location. Other conversations require Load more conversations in Chats first.
- [x] Unified search finishing touches: last ten searches with their filters, account/device-local history, explicit rerun/remove/clear, query reset and collapsed coverage guidance. Implemented December 1; mocked validation complete, manual acceptance pending.
- [x] Filter-only unified search: blank phrase or lone `*` with person/date filters for Chats, Mail and Calendar; whole-mailbox Mail scope, bounded continuation and readable recent searches. Files and Channels still require a phrase. Implemented December 1; manual acceptance pending.
- [x] Search automatically checks a bounded chat-history batch, with progress, Stop/Continue and distinct incomplete/complete empty states. December 1; user confirmed automatic search acceptance December 2.
- [x] **Embedded Mail PDF viewer.** Read-only page navigation, fit width/zoom, page text and Save original; local bundled renderer, existing attachment checks/limits. Implemented December 1; native acceptance pending.
- [x] Reuse the PDF viewer for chat and Files, preserving their source-specific access/download boundaries. Implemented December 1; native acceptance pending.
- [ ] Unified file discovery across mailbox attachments and OneDrive/SharePoint references, preserving source links and access boundaries.
- [ ] Mail → Chat local draft bridge.

## Teams, chats and people — later

- [x] Pilot attachment download: direct-file references use SharePoint file GUID/webDavUrl. User confirmed the fix using the Mac dev sender and existing recipient apps; no new Windows build needed. Earlier messages are not rewritten.
- [x] Paginate beyond the newest 50 conversations with explicit Load more conversations, preserved selection/drafts/history, retry and account guards. User confirmed manual acceptance November 20; queued for next agreed installer release. Admin-reported Teams message retention is six months; TAUT imposes no client-side retention cutoff.
- [ ] Extend Shared Media beyond loaded history. Chat message history has explicit older-page loading and preserves loaded pages during refresh; Vance history recovery via older-page loading was user-confirmed November 20.
- [x] Explicit Mark as unread in chat right-click/options menus, using existing Chat.ReadWrite and verified self identity. Active-chat automatic read marking pauses until an explicit revisit. User confirmed manual acceptance November 20; queued for next agreed release.
- [ ] Channel attachments, mentions and activity indicators.
- [ ] Create teams/channels: research standard/private/shared semantics, role restrictions and least-privilege permissions before implementation. Ordinary membership management already exists.
- [ ] Existing group renaming, guest/federated role handling and larger group pagination.
- [ ] Native presence-session management, richer status messages and broader channel discovery.
- [ ] Participant photos.
- [ ] Distinguish tenant members and guests using verified directory metadata.
- [ ] Private local People/Chat sections: many-to-many membership, per-account persistence, never create tenant groups or Teams.
- [ ] Bounded member profile deck for small groups; searchable roster for large groups.
- [ ] Typing indicators, subject to supported API availability.
- [ ] Administrative shared-thread deletion stays deferred; requires separate approval and supported admin role.

## Calendar, Files and calls

- [x] Calendar reminders using Outlook timing, opt-in desktop notifications while TAUT runs, durable duplicate prevention and open-event routing. Mocked checks pass; native acceptance and next agreed release pending.
- [x] TAUT reminder cards: four corner positions, local countdown/time, Join/Open, persistent five-minute snooze, dismiss and stacked simultaneous meetings. Mocked checks pass; native window/focus/action acceptance pending.
- [ ] Investigate missed/late reminders and snoozed cards disappearing after Outlook dismissal. The local pending queue was empty after the failed snooze; removal reason is not yet recorded. Verify before considering native reminder acceptance complete.
- [x] Advisory meeting conflict warnings during composition/editing and review, with Calendar overlap indicators. Creation remains allowed. Loaded events give immediate warnings; read-only Calendar range checks refresh them, including review. Cancelled/Free/declined events and the edited event are excluded; tentative and unavailable coverage are distinguished. Recurring checks cover the first occurrence only. User confirmed warnings November 23.
- [x] Reminder card size preference: Full size / Compact in Calendar settings. Persisted locally; visible cards update live and compact uses a shorter native window. Every action remains available. Mocked/browser and native unit validation complete; manual acceptance pending.
- [x] Preview reminder button in Calendar settings: temporary, clearly labeled sample in the actual reminder window using the selected size/position/theme, with Dismiss and automatic expiry. No calendar event, Graph request, saved reminder or enabled-state changes; sample meeting actions disabled. Manual acceptance pending.
- [ ] Calendar reminder follow-ups: custom timing, optional sound and reminder inbox. Initial timing stays in Outlook.
- [x] Calendar meeting composer, local draft, room picker, advisory availability and reviewed invitation creation.
- [x] New daily/weekly recurring meetings with weekdays, interval, explicit end date or occurrence count; named time zone retained across daylight saving. Pending native acceptance and next agreed release.
- [ ] Calendar follow-ups: recurring series editing, monthly/yearly patterns, and adding Teams links to existing offline meetings. Organizer edits/cancellation are implemented for single meetings; manage recurring series in Outlook.
- [x] Teams meeting option for new Calendar events, supported-provider check, reviewed hybrid room/people invitations and safe Join Teams meeting action in details. Mocked validation complete; manual tenant acceptance pending and queued for next agreed installer release.
- [x] Meeting time-entry refinement: separate date/time controls for creation/editing; Settings → Calendar default meeting length; auto-fill new draft end times while preserving manual overrides; explain availability prerequisites and optional hybrid rooms. Mocked validation complete; native Mac acceptance pending.
- [x] Time picker redesign: hour/minute wheels with five-minute choices and explicit AM/PM buttons; direct typing accepts exact minutes. Unchanged off-grid values and stored precision are preserved; normal fields hide seconds/milliseconds. Mocked Chromium/WebKit checks pass; manual Mac acceptance pending.
- [x] Click-to-open meeting time picker with hour/minute/AM–PM controls, keyboard entry and cancel/Escape behavior. Hide Show meeting summary while the details panel is open. Manual Mac acceptance pending.
- [x] Matching accented calendar/clock icons and automatic focus from a committed date to its corresponding time field. Browser validation complete; native Mac acceptance pending.

- [x] Calendar v1: read-only date/agenda/details workspace, recurring occurrences, attendee and recorded response status. Delegated Calendars.Read approved; user validated successfully.
- [x] Calendar/Mail: resolve invitations to current calendar status; reviewed Accept/Tentative/Decline and Change response with approved Calendars.ReadWrite.
- [x] Calendar/Mail response reconciliation: current recorded RSVP, explicit superseded-request metadata, Change response for answered events, read-only refresh on return and bounded post-response confirmation. Unread mail and event version changes never imply a new response is required.
- [ ] Teams meeting association and unified attention reconciliation: use verified calendar links/identities and avoid duplicate alerts across future surfaces.
- [x] Files v1: own OneDrive folder browser, breadcrumbs, loaded-item sorting/pagination, explicit native downloads up to 100 MiB, browser opening, and OneDrive results in unified search. Uses existing Files.ReadWrite; mocked validation complete, manual acceptance pending. See FILES.md.
- [x] Files display options: compact column list and Finder-style Icons grid, saved device view preference, type-specific vector icons and local loaded-item type filter. Folder-first sorting and file actions retained. Browser/Node checks pass; user accepted List/Icons, filtering and recently modified sorting November 24.
- [x] Reviewed OneDrive uploads: choose/drop individual files, exact destination and duplicate policy, explicit confirm, acknowledged progress, partial-batch feedback and no automatic write retries. Five files / 10 MiB each / 25 MiB total; Keep both or Stop on conflict, no overwrites. Mocked acceptance complete; user confirmed a live upload November 24.
- [ ] Files polish: Recently added sort using OneDrive createdDateTime, alongside Recently modified; clearly label sorting as loaded items until server-side sorting is implemented.
- [ ] New Folder in the currently browsed own-drive folder: validate name, review destination, handle duplicates and uncertain results without automatic creation retries.
- [ ] Move OneDrive files/folders to Recycle Bin with explicit confirmation, clear folder-content impact and stale-version checks. Existing Files.ReadWrite covers Graph delete; no new permission requested. No permanent deletion or automatic retries. Restore initially remains in OneDrive web.
- [ ] Share via Email / Share via Chat from a file: open an editable local draft with a stable source link, choose recipients, review before sending. Separate link delivery from granting access; verify intended-recipient access and review any permission change. Do not create public/organization-wide links implicitly. Determine least-privilege requirements before adding scopes.
- [ ] Files follow-ups: optional thumbnail previews; larger/resumable uploads; shared file/media collection from chats and Mail. Keep source links and access boundaries.
- [ ] Calls: research supported native integration and permissions before defining scope.
- [ ] Decide whether Activity adds useful signal before implementing a feed.

## Polish and validation

- [ ] Panel divider dragging selects surrounding text from the grab point onward (user reproduced December 1). Prevent text selection during resizing, preserve normal text selection afterward, and clean up on pointer release/cancel or lost capture. Check all draggable panel dividers on macOS/Windows and retain keyboard resizing.

- [ ] Files search clear control: accessible × button clears the query/results and returns to the current folder, preserving view and sort preferences.
- [ ] Consider recent Files searches: up to ten distinct search phrases, clickable to rerun, stored locally per account with a Clear history action. User suggested as future polish; not implementation scope yet.

- [x] Mail presentation reset after automatic mark-as-read: explicit HTML/plain choice is scoped to message ID and survives read/unread object refreshes, without changing the default. Regression checks cover both defaults, initially read/unread messages, automatic read and manual unread. User confirmed the fix November 23; existing Mac alpha.3 DMG predates it.
- [ ] Styled rail tooltips for hover/focus and an optional persistent navigation-label preference.
- [ ] Consistent context menus while preserving useful native text/copy/writing tools.
- [ ] Additional syntax languages as needed.
- [ ] Investigate soft attachment previews separately from original uploaded bytes.
- [ ] Recheck the reported macOS beachball; profile if it recurs.
- [ ] Targeted manual edge cases: leave group; private/shared/cross-tenant membership; away-reply recovery. Basic presence/membership/away milestone was user-validated.
- [ ] Manual Mail away replies: one reply per coworker across chat/mail, thread association, automated-mail suppression. Mail.Send consent is confirmed; this specific test remains outstanding.
- [ ] Further signature rendering polish and chat-to-email edge cases; basic signature sending and received quote were user-validated, as were attachments and inline image sending.
- [ ] Manual Mail edge cases: Inbox unread count and external Outlook read/unread synchronization, government-tenant policy, long pagination, forwarded original attachment fidelity. New mail sending, replies, draft restart and PDF save were user-validated.
- [ ] Native macOS notification click routing and OS appearance/contrast changes. Banner delivery was user-validated; automated theme/contrast coverage passes.
- [ ] Remaining formatted-message round-trip edge cases in channels and quoted replies; long PHP send and IDE copy were user-validated.
- [x] Accent-matched runtime app icon, promoted by user November 23: five accent variants; macOS Dock and Windows/Linux main-window icon updates, browser favicon, saved-accent restoration. Bundle/Finder/installer icons remain unchanged. Native macOS compile and mocked appearance checks pass; user confirmed the Dock icon November 23.
- [ ] Looping feature showcase after core workflows settle.
- [ ] Desktop alpha after Calendar acceptance: Windows 11 ARM64 first (two testers), macOS second (one tester), Linux deferred (tentative tester). Windows compatibility implementation and build pipeline are prepared; see WINDOWS_ALPHA.md. First ARM64 installer built and checksum verified; clean-device native acceptance remains pending; installer/clean-machine verification and Settings feedback link to GitHub Issues (implemented per user preference). Recurring editing remains deferred. New Teams meeting links are implemented in development and await manual acceptance/next agreed release; shipped alpha.2 does not include them.


### Files development — November 24
- [x] Recently added sorting using OneDrive creation timestamps (loaded items, folders first).
- [x] Reviewed New folder in current own-drive folder; fail on duplicate names, no automatic retries. Manual acceptance pending.
- [x] User confirmed manual file upload success.
- [x] Delete to OneDrive Recycle Bin with explicit confirmation (development; manual acceptance pending).
- [x] Share via Email / Chat with recipient access review (development; manual acceptance pending).

- [x] Files selection and reviewed Recycle Bin deletion for files/nonempty folders, partial outcomes and selected-descendant deduplication (development).
- [ ] Manual Files deletion acceptance: disposable file, nonempty folder, multi-select; verify restore in OneDrive.
- [x] User confirmed New folder creation works as expected (November 24).

- [ ] Files: Move selected files/folders to another own-drive folder, with destination review and conflict handling (polish; requested November 24).

- [ ] Manual Files sharing: email and existing chat, open originals as recipient, folder contents, existing edit access preservation.

- [ ] Manual Files sharing acceptance: send to a coworker by email and existing chat, verify recipient can open the original; verify a shared folder and existing edit access.

### Windows pilot feedback — November 24
- [ ] Shared calendars — prioritize discovery/design for daily-driver use. Start with viewing existing shared calendars, clear calendar/owner labels, visibility controls and a readable combined/separate agenda. Respect private/busy-only access. Keep reminders on the user's calendar initially; shared-calendar editing/RSVP requires a separate design. Inspect Graph support and document any new scope before seeking approval; do not broaden permissions automatically.
- [ ] Triage screenshot access using tester sender build/version and a newly sent screenshot. Recorded Windows alpha.2 (e02a507, Nov 20 13:02) predates attachment reference fix 92f6d9c (Nov 20 15:03); fix is sender-side and earlier messages are not rewritten. No new installer release authorized.
- [ ] Compare intranet-generated Outlook signature HTML with received rendering and TAUT outgoing signatures before attributing formatting issues. Saved signatures currently accept text/Markdown, not pasted rich Outlook HTML/tables/images. Obtain representative HTML sample and expected appearance.
- [ ] Spelling and grammar assistance (later): evaluate native/local spellcheck first; any remote text processing must be explicit and privacy-reviewed.
- [x] Received signature screenshot triaged: [2] follows the textual website link. Current sanitizer keeps numbered references for text links and hides references for approved image-only links. No blanket removal requested or applied.
- [x] User accepted persistent Files selection details panel.

- Mail safe senders: user reaffirmed explicit user-managed trust as a later roadmap item; do not automatically allow tenant-account images. External-image controls now allow individual HTTPS raster images per open email. Future work may cover reviewed redirect handling and persisted per-email approval.

- Shared calendars development November 25: mailbox-exposed calendar discovery, visibility switches, temporary Focus and context restoration implemented with existing scopes. Manual tenant discovery/acceptance next. Direct-owner calendar access and availability-only schedule discovery still require a separate permission/design decision; no Calendars.Read.Shared requested. See CALENDAR.md.

- Shared calendar expansion November 25: approved Calendars.Read.Shared added; explicit person Add calendar and joined-Teams calendar discovery implemented. Manual Gaskins/IT Admin/IT Development/Library Team acceptance pending after fresh sign-in. County Store/Dashboard and non-Teams group discovery deferred; no installer build.
