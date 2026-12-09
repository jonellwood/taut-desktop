# Mail and unified discovery

## First release: optional, read-only Mail preview

Add an optional Mail destination using the existing Microsoft 365 sign-in. It shows Inbox and Sent mail, paginated message summaries, a conversation reader, explicit attachment viewing/downloading, and mailbox search. Keep source labels. Mail access begins only after opening Mail; existing chat use remains functional without mailbox consent. Selecting a message does not mark it read or change Microsoft 365 data in this first release.

Reuse TAUT themes, layout conventions, safe link handling and Rust-only token storage. Email bodies must be safely parsed/sanitized; no executable HTML, remote images, tracking pixels or automatic attachment downloads. Prefer a readable text representation initially with a clear fallback for unsupported content. Handle paging, stale responses, account changes, large attachments, permission failures, throttling and retries without wiping the current selection. Show whether history/search is partial. Search covers the signed-in user's own mailbox, not shared/delegated mailboxes.

## Permission proposal — approved 2026-11-05

Add only Microsoft Graph **delegated `Mail.Read`** for this release. This permits reading the signed-in user's email, including bodies and attachments, and mailbox search. `Mail.ReadBasic` is insufficient because it excludes bodies and attachments. This is sensitive mailbox access even though TAUT will only fetch content on explicit Mail use.

No application permissions, Mail.ReadWrite, Mail.Send, shared-mailbox permissions or mailbox-settings permissions are requested. Adding the scope to TAUT requires explicit user approval under AGENTS.md, Entra delegated permission/admin consent as applicable, and a fresh sign-in. Existing saved sessions lacking the scope should show a reconnect explanation without disrupting chats. The user explicitly approved delegated Mail.Read on 2026-11-05.

## Later milestones, separately scoped

1. Unified search across mail and chats/channels using distinct providers, source badges, sender/date filters and honest coverage labels. Teams server search API availability/permissions must be verified separately; current Teams search documentation uses beta examples. Do not claim current loaded-history search covers all tenant history.
2. Unified file discovery: retain source message IDs and links; email file attachments and OneDrive/SharePoint references are different storage models. Do not upload or copy files just to index them or merge unrelated files by filename.
3. Mail composing/replies and chat-to-mail/mail-to-chat drafts: explicit recipients, source attribution and quote/attachment review before Send. Mail.ReadWrite is needed for mailbox draft/read-state/organization changes; Mail.Send is separate for sending. Require a new documented scope proposal and approval before implementing those permissions. No automatic cross-posting.

## Validation

Mock Graph/IPC only. Verify no mailbox or Teams mutations on navigation, search, reading or attachment fetch. Unit tests for validated IDs, pagination routes, query encoding and permission guards; browser tests for navigation, selection, safe content, empty/error states, paging/search, account transitions, themes and retained chat drafts. Never launch the real signed-in app in automated tests.

## Microsoft references

- https://learn.microsoft.com/en-us/graph/api/user-list-messages?view=graph-rest-1.0
- https://learn.microsoft.com/en-us/graph/search-concept-messages
- https://learn.microsoft.com/en-us/graph/permissions-reference#mailread
- https://learn.microsoft.com/en-us/graph/api/message-update?view=graph-rest-1.0
- https://learn.microsoft.com/en-us/graph/api/user-sendmail?view=graph-rest-1.0

## Implementation notes — 2026-11-05

- Mail.Read added after explicit approval. Refresh-token exchanges omit new scope requests, retaining their original grant; interactive sign-in is the path to new consent.
- First version uses GET `/me/messages?$search=…` for mailbox search and GET per-folder lists/conversation filters/details/attachment collections. Native code restricts continuation hosts, paths and query predicates. Search is the mailbox provider only; it does not yet merge chat/channel results.
- Conversations show 25 summaries per page and expand bodies individually. The reader requests Graph text bodies and safely extracts text from an inert template if Graph supplies HTML anyway. Long previews are bounded and identified; remote images/active content are not rendered.
- Metadata is separate from attachment contents. Explicit Preview supports raster images and text; explicit Save uses a native macOS save dialog, preserves bytes, and never executes the file. File previews/downloads are limited to 10 MB; reference/item attachments and unsupported presentations can be opened in Outlook. Save dialog cancellation is reported without repeating the action.
- Mail fetches begin only upon entering Mail. This version refreshes on request. Selecting messages does not change isRead; sending, mailbox organization, mailbox drafts and automatic mail notifications are not implemented.
- Session/account changes destroy the reader and discard its in-memory content; stale requests cannot populate the new workspace. Existing chat drafts are preserved when moving between destinations.

Automated validation: 143 Rust tests, 72 Node tests and all 400 Chromium/WebKit browser tests passed; production build and UI TypeScript check passed with the three existing App.svelte accessibility warnings. Mail screenshots reviewed in the browser. Native save-dialog and tenant behavior await the user's manual test; no real Microsoft 365 mutations or native app launch during automated checks.

## Unified discovery first pass
The workspace toolbar now opens Search chats and mail, also available through the Command Palette. Explicit search combines local loaded chat message text, attachment names and conversation names with the Mail.Read mailbox search provider. Results are source-labeled; mailbox paging and errors are independent of chat results. Hidden and pending chats and deleted/system messages are excluded. Chats are limited to 100 loaded-history matches, not server-wide Teams history; channels and sender/date filters remain future work. No new scopes, search persistence, attachment downloads or mailbox writes. Opening a chat result does not mark it read.

## Rendered HTML email — 2026-11-09
Graph reads now request HTML bodies using the existing Mail.Read permission. MailBody defaults to HTML for HTML messages with a per-message Plain text toggle; the default is now configurable in Preferences → Mail. Text messages keep the existing view. The renderer parses an inert template, reconstructs an allowlisted HTML tree (tables, headings, lists, quotes, code, emphasis), strips active elements and resource attributes, bounds size/depth/node count, and copies only bounded semantic attributes and a small fixed set of safe formatting values. Sender fonts and arbitrary sizing are discarded. Valid literal inline/legacy text, background and border colors are preserved; resource URLs, CSS variables and arbitrary CSS remain blocked.

Sanitized output is displayed in a sandboxed srcdoc iframe with no sandbox allowances, no scripts and a restrictive CSP (default-src none, no base/form destinations). No changes to application CSP or native capabilities. Remote/data/CID images remain placeholders; inline files can be previewed/saved through existing explicit attachment controls. Numbered HTTP(S) links appear in a separate list with their full destination and require review plus explicit Open link before the existing native opener runs. Email does not navigate the frame. Formatted messages scroll within their bounded frame. Plain text remains available for unsupported presentation; native WKWebView validation is still manual.

References: https://learn.microsoft.com/en-us/graph/api/message-get?view=graph-rest-1.0 and https://developer.mozilla.org/en-US/docs/Web/HTML/Reference/Elements/iframe

## Approved and implemented Mail away replies — 2026-11-09

Add delegated `Mail.Send` so the existing opt-in away period can also reply to newly received internal coworker email while TAUT runs. Microsoft Graph's message reply API requires Mail.Send: https://learn.microsoft.com/en-us/graph/api/message-reply?view=graph-rest-1.0 . This permission permits sending mail as the signed-in user; no Mail.ReadWrite, shared-mailbox or application permission is proposed. The user explicitly approved delegated Mail.Send on 2026-11-09; it is now in requested OAuth scopes. Entra consent and a fresh sign-in are required before enabling the Mail destination.

Mail will be a separate, off-by-default destination in Away replies, using the same message/schedule and durable once-per-coworker ledger across enabled destinations. Only newly observed Inbox mail addressed directly to the signed-in user, from a resolved internal user, qualifies. Skip automated/list/notification messages and suppression headers, self-mail, historical catch-up and ambiguous senders; never reply-all. Reserve durably before sending and never retry an uncertain send. This does not configure Exchange/Outlook automatic replies and works only while TAUT is running. Automated checks use mocked requests exclusively.

Mail monitoring shares the existing 30-second native worker and reads at most the newest 50 Inbox summaries per cycle, then only recent qualifying details. It does not replay missed mail after startup, sleep or a monitoring error. Directory resolution must match a non-guest internal user and exact mailbox/UPN address; aliases that cannot be resolved safely are skipped. A validated original Internet message ID keeps replies associated with the source. MIME replies use UTF-8/base64, single-recipient addressing, encoded/folded subjects, Auto-Submitted: auto-replied and X-Auto-Response-Suppress: All. HTTP 202 is recorded as accepted, not proof of delivery. Existing ledger/storage/rate limits and account/generation guards apply to Mail too. Outlook automatic replies are independent; avoid enabling both responders for the same purpose.

Reading controls now show a filled accent on the selected HTML/Plain text option. Preferences → Mail saves the default locally, separately from any message's temporary override. This requires no Graph permission.

### Mail readability and thread clarity
Expanded mail checks attachment metadata (including inline-only files) and displays controls only for available files. Preview/Save remain explicit; opening mail does not fetch attachment bytes or remote images. Inbox/Sent filter the conversation list; opening a thread includes both directions, labeled using the signed-in mail/UPN addresses. Unknown account identity is left unlabeled.

HTML colors are checked against their inherited/composited background. Readable sender colors remain; low-contrast text receives a black/white fallback plus progressive CSS `contrast-color()` support. Nested white backgrounds retain dark ink. This improves readability without claiming exact Outlook rendering; images and active content remain blocked.

## New Mail composer — 2026-11-09

New email provides To/Cc/Bcc, explicit coworker lookup or manually entered addresses, subject, the existing formatting/preview controls, and a recipient review before Send. Plain text remains available. Formatted code uses portable pre/code HTML for mail. Email attachments, reply/forward and cross-source bridges remain follow-up work.

Drafts are automatically saved locally under an account-specific `taut.mail.drafts.v1.<account>` key and survive navigation/restarts; Save & close returns to reading. Up to 20 drafts and 2 MB of serialized local storage are supported. These contain message content, not credentials; they are not Outlook drafts or synchronized to another device. Explicit discard asks for confirmation. Storage failure is surfaced and stops sending if the pre-send marker cannot be persisted.

The existing approved delegated Mail.Send authorizes POST /me/sendMail; no scope changes. Native validation checks recipients/duplicates, subject, body size/type and account identity; identity verification and send use one captured token. A per-attempt native reservation and a persisted local uncertain marker prevent double invocation/restart retries. Only explicit Review & send → Send email calls Graph. A 202 response is labeled accepted for sending, never proof of delivery; saveToSentItems is true. Other outcomes preserve a locked draft and require checking Outlook plus explicit acknowledgement before a new attempt. Mailbox-synced drafts would require separate Mail.ReadWrite approval.

Automated tests use mocked IPC/HTTP callbacks exclusively, covering validation, acceptance, uncertainty, local persistence, navigation/restart, account isolation and consent gating. Native tenant sending remains user-tested.

## Conversation media pane — 2026-11-09

Mail now uses the right details panel for participants, the loaded conversation's date range, and Files/Images/Links. Entire conversation is the default scope; Selected email explicitly filters to the last opened email. Source buttons open the original email. The global panel button reflects availability while reading and is disabled while composing.

Opening the pane collects readable bodies and attachment metadata from up to 25 loaded messages per pass; Collect more continues, and existing history controls load older messages. Attachment paging remains explicit. Binary files are downloaded only through Preview or Save. Inline images are excluded by default and available through Include inline images; TAUT does not guess which images are signatures. Images are grouped only after explicit previews establish equal SHA-256 hashes, with every source retained. Existing image preview/save and mailbox read state are preserved. No new permissions are requested.

## Reply, Reply all and Forward — 2026-11-09

Expanded messages offer Reply, Reply all and Forward. Each action reopens its existing local draft for that source message, with editable recipients/subject/body and collapsible plain-text original context. Reply-To takes precedence over From; replies to your own sent message start with its To recipients. Reply all deduplicates To/Cc and removes your known profile addresses. Bcc is never copied from a source. Forward starts without recipients. Original context is escaped independently of new formatting, included in the outgoing body and counted toward the size limit. A nonempty new message is required.

Only Review & send → Send email invokes Graph, using `/me/messages/{encoded-id}/reply`, `/replyAll` or `/forward` with reviewed message properties. No server draft is created and no Mail.ReadWrite permission is needed. Existing account binding, attempt reservation, durable uncertain marker, explicit acknowledgement and accepted-not-delivered wording apply. Graph forward includes original attachments; recipients see this warning in both composing and review. Reply does not reattach originals. Drafts are local to this Mac. Attachment editing and signatures were added in the November 10 pass below. Live thread association and forward attachment fidelity require manual tenant validation; automated tests use mocks.

## November 10: local file composition, signatures and chat bridge

Selecting email files, dropping files, or pasting a raster image stays local. Metadata is stored with the per-account draft; file bytes are copied to account/draft-scoped IndexedDB. Up to five nonempty files, totaling 2 MiB, are supported in this pass. Inline PNG/JPEG/GIF/WebP images insert visible `[image:identifier]` placement lines; removing an image removes its marker. Moving a marker into a code block or deleting it prevents sending. Review lists names, sizes and inline/attachment status. Native validation independently verifies identifiers, decoded byte sizes, MIME types, total request size and CID placement. Explicit Send includes Graph fileAttachment objects under the existing delegated Mail.Send permission. No OneDrive upload or server draft is used. Large upload sessions remain deferred.

Missing local file copies stop sending before a send-attempt reservation. Failed/uncertain sends retain the local draft and copies; accepted sends and explicit draft discard remove the copies. Original files are never changed. Browser storage clearing removes local drafts/files; these are not Outlook-synced drafts. Live attachment and inline sending were user-validated November 10; automated tests use mocks.

Signature defaults live in Settings → Mail. The composer keeps only a per-draft Include signature switch. Save formatted text and independent defaults for new emails, replies and forwards per account. Applying a signature makes a per-draft copy, separate from message text; changing saved defaults does not rewrite existing drafts. Preview and final review show it, and a draft can omit it. Defaults initially apply to new mail only, with an empty signature. No new scope.

Respond by email on a chat message creates an editable local Mail draft quoting that message and loaded replies, with sender/time attribution. The To field resolves the message sender from known membership or a read-only profile lookup; unresolved addresses remain blank. File names are noted but bytes are not copied; attach deliberately and review before sending. Selection performs no Microsoft 365 write.

Next: per-image approval for received inline images (remembered per account/message/image, HTML inline versus plain-text modal), then Mail read-state controls. Mark read/unread and timed read updates require separately approved Mail.ReadWrite; this change does not request it. Sender-wide trust and remote image loading remain separate decisions.

Chat email references appear in the composer body area and in the outgoing HTML body above the reply under “In reference to”, with an indented, left-bordered HTML quote. Sender addresses come from the message user ID and known chat membership or a read-only profile lookup; recipients remain editable. No email is sent until review and explicit Send.

Self-addressed mail (your known profile mail or UPN in To) requires an additional confirmation before any send attempt. “Don’t ask again on this Mac” persists per account. Cancel preserves the draft. Draft discard uses a centered native modal with Cancel focused and focus restored without scrolling; no animation is used. Quoted references use explicit HTML line breaks for email-client portability.

Review & send now opens a centered confirmation dialog with Keep editing focused. The confirmation footer stays visible while lengthy review details scroll within the dialog. Escape returns to the unchanged draft. Verified 40 mocked Mail composer browser cases (Chromium/WebKit), including a small viewport, plus 85 Node tests, UI TypeScript and production build. Build retains three existing App accessibility warnings. No real Microsoft 365 writes.

### Cached recipient suggestions and quieter review
To/Cc/Bcc suggest up to five matching names/email addresses from the current account’s People cache after two characters. Keyboard arrows/Enter or pointer selection replaces the current comma/semicolon-delimited address fragment; Escape dismisses suggestions. When the cache has no matching recipient, typing now performs the same read-only directory search used by New Chat after a 300 ms debounce. Cache matches remain immediate and avoid a lookup. The cache is reread on recipient focus; stale requests are ignored after editing, dismissal, blur, account changes or unmounting. Search progress, no-match and unavailable states overlay the composer and preserve manual address entry. Explicit Find a coworker opens a modal with a To/Cc/Bcc destination, bounded results, Escape/Close and focus restoration; neither suggestions nor the modal moves composer fields. This desktop refinement was implemented and user-verified/accepted December 9, 2026. Review shows only Signature included/not included; the outgoing signature is unchanged. Multiple named signatures with separate action defaults are on TODO.md.
Validation: 70 mocked Mail/People/formatting browser tests passed in Chromium and WebKit, plus 85 Node tests, UI TypeScript and production build (three existing App accessibility warnings). No automated Microsoft 365 writes or new scopes.


## Mail read-state permission approval — November 10, 2026

The user explicitly approved delegated `Mail.ReadWrite` and confirmed that it was added in Entra with tenant admin consent. The documented purpose is explicit Mark read / Mark unread and an optional mark-read-after-viewing delay with focus/visibility guards and server reconciliation. This delegated scope broadly permits reading and changing the signed-in user's mail; approval here does not expand the implementation queue to deletion, organization or mailbox-synced drafts. No application permissions are proposed. Requested OAuth scope changes and read-state implementation are now included; a fresh interactive sign-in will be needed when that scope is added to TAUT. Automated validation must use mocked Graph requests and must never change real mailbox state. Received inline image approval remains next in the queue.

## Received image approval and read state — November 10, 2026

Preview of a matching inline CID attachment renders it inside HTML email and remembers that approval per account/message/attachment. Plain-text Preview remains a modal. Block again revokes approval; approved images are re-fetched on reopening (up to ten per attachment page). Remote images remain blocked, and this grants no sender-wide trust. Only approval flags are persisted, not image bytes.

The approved delegated Mail.ReadWrite scope is now requested. A fresh interactive sign-in is required. Explicit Mark read / Mark unread controls and a right-click menu change individual messages or the loaded messages in a sidebar conversation. Rust verifies account identity, patches only isRead, then reads it back before confirming UI state; ambiguous writes are never retried. Settings → Mail offers Off (default), 3, 5 or 10 seconds. The timer requires the open message, visible marker, focused document and no overlay; manual unread holds until reopening. Deletion and mailbox-synced drafts remain deferred. No real mailbox changes are made in automated validation.


### Manual acceptance and importance indicators — November 10, 2026
The user confirmed individual received-image approval, linked signature images, and image display sizing. The sanitizer preserves bounded literal dimensions and omits numbered markers beside rendered image-only links; destinations remain available for review in Email links. Remote images stay blocked.

Mark read / Mark unread was user-validated across TAUT, Outlook web and Outlook native. Outlook-originated read changes appear on returning to Mail or explicit refresh; this behavior is accepted. Actual Graph importance metadata is now selected for list, conversation and message reads; high importance appears on the latest loaded message row and the relevant message header, never inferred from the subject. See Microsoft's message resource documentation for the low/normal/high enum: https://learn.microsoft.com/en-us/graph/api/resources/message?view=graph-rest-1.0.

## Individual email deletion

Requested by the user after Calendar testing: explicit **Move to Deleted Items** on an expanded email, or the context menu when it represents one loaded email. Uses existing delegated Mail.ReadWrite; no scope expansion. Confirmation explains that only this email moves and restoration is available in Outlook. The backend verifies the signed-in account and makes one POST move with destinationId=deleteditems, requiring 201 plus the returned ID. It never retries a write. A local per-account/message attempt marker prevents repeating uncertain operations across restarts; check Outlook if unconfirmed. Conversations and mailbox search exclude Deleted Items by parentFolderId so subsequent reads do not resurrect moved messages. Permanent deletion, bulk conversation deletion, restoration controls and folder organization remain deferred.


## Inbox unread badge and quiet refresh — November 19, 2026

The Mail rail icon displays the server's unreadItemCount for the signed-in user's Inbox (including invitation items). It is independent of partial loaded message pages and the current Mail search/folder. Other folders and subfolders are excluded. Zero hides the badge, while the Mail sidebar shows the full count; display values over 99 use 99+ with the full count in the accessible label/tooltip.

The user authorized background Inbox metadata checks from other workspaces. With existing Mail.Read consent, one account-bound Rust token snapshot verifies /me identity and reads /me/mailFolders/inbox?$select=unreadItemCount. No new permissions, unread-filter scans, message bodies or attachment reads are needed for the counter. No Mail consent means no folder/count requests. Counts are memory-only, account-scoped and cleared on sign-out; late results cannot populate another account.

Checks run about once per minute while TAUT is visible and online, also after explicit read/unread/move/send and manual Mail refresh. Failures keep a visibly stale last-known count and exponentially back off up to five minutes; an unavailable count is never presented as zero. Hidden/offline sessions pause and resume on return. There are no sounds, notifications or live announcements.

When Mail is open, successful checks also refresh the latest page of its current folder/search and the open conversation's summary page. New summaries merge with loaded history, preserve pagination and selection, and anchor list/body scrolling. Cached bodies/images and writing drafts are not replaced; automatic refresh is skipped during composition, preview, reads/writes and pending loads. New conversation items remain collapsed and are not automatically indexed for media. Older paginated summaries are retained, not claimed fully synchronized; manual Refresh replaces the current list page.

Fresh summary isRead values reconcile loaded bodies without replacing their content. An external Outlook mark-unread on an already read open message pauses optional automatic read marking until reopening, so quiet sync does not immediately undo it. These background operations are read-only; existing explicit read-state controls remain separate.

Reference: https://learn.microsoft.com/en-us/graph/api/resources/mailfolder?view=graph-rest-1.0 (unreadItemCount includes all item types in the folder).

## Signature generator compatibility — November 24

The user tested the replacement intranet generator in Outlook: compose, sent/received with images blocked, and received after enabling images looked correct. This is the user's tested Outlook environment, not a cross-version Windows certification. Updated generator is a standalone ignored artifact under release-artifacts/signature-generator/signature-vue.js; it has not changed the intranet production server automatically.

Received HTML now preserves bounded literal padding/margins, common local font stacks and sizes, line height, vertical alignment, table widths/collapse/spacing and presentation roles. Link wrappers retain safe display layout; approved CID images retain declared sizing/display. Resource styles, positioning, hidden content styles and excessive dimensions are not imported. Existing sandbox/CSP, reviewed numbered links and explicit CID-image approval remain intact. Hosted external images in the supplied signature stay blocked; they are not CID attachment previews. Rich outgoing signature paste/import remains future work.

An anonymized copy of the accepted signature markup covers layout, blocked remote resources, approved inline sizing and rejected unsafe CSS in Chromium/WebKit mocks. No live mailbox mutations or installer build.

### External received images and conversation alignment — November 24
Hosted HTTPS images now have a separate External images disclosure showing image labels and source domains. Each explicit Load for this email retrieves one image without Microsoft credentials, cookies, referrer or proxy; no automatic loading or tenant/sender trust. Approval is in memory in that open message reader, with Block again; it is not a safe-sender entry. Local/private/special destination addresses, nonstandard ports, redirects, unsupported formats and downloads over 5 MiB are refused. DNS answers are validated and pinned for the request. The sandboxed iframe still only displays validated raster data URLs; no remote URL is placed in its document. HTTP-only images remain blocked. Safe senders remain roadmap work.

Conversation cards now offset sent messages left and received messages right, with mirrored received headers. Body text and sender HTML alignment are preserved for readability, including tables/signatures. Sender direction uses existing verified account addresses; unknown direction remains neutral. No mailbox writes or permission changes.

Intranet image follow-up: my.berkeleycountysc.gov resolves to an RFC1918 private address on the user's network, and an unauthenticated logo probe returned HTTP 200/image/png. Loader now distinguishes intranet approval from failures: a second explicit Load this intranet image action authorizes only that selected URL/request. No host allowlist or sender trust is saved. Loopback, link-local and other special destinations remain blocked even with approval; DNS remains pinned and redirects disabled. Known native failures now show their specific safe reason. Email links and External images share the same bordered disclosure styling.


### November 30 — Signature inclusion feedback
Reproduced a reply composer checkbox remaining checked when the saved signature was empty; review and actual mail content omitted it. A whitespace-only saved signature also produced inconsistent inclusion claims. The checkbox handler now rejects unavailable/blank signature text with explicit Settings → Mail guidance and restores the unchecked state. Checkbox, preview and review use the same trimmed-content predicate as mailContent. The signature checkbox also stays inline with its label. Existing valid signature snapshots remain in local drafts and send before original reply context; no Outlook signature import or sender data change is introduced. Automated tests use mocked sends only; queued for the next agreed installer release.

### December 1 — Pinned email conversations
Pin/Unpin is available on each sidebar row and in the right-click menu. Pinned conversations appear above Recent within the current folder/search and loaded pages, without duplicate rows. Pins use Graph conversation identity (message identity fallback when absent), remain attached to newer replies, and persist per signed-in account on this device. They do not synchronize with Outlook or fetch additional pinned content outside the current result set. Maximum 500; storage failures are visible and do not claim a saved change. Pinning does not mark mail read, change selection, send or modify Microsoft 365 data.

### December 1 — Mail read-state filters
Added All / Unread / Read above the Mail list. Filters apply to loaded messages within the current folder/search; Load more stays available and empty states disclose this scope. Unread includes conversations with any loaded unread message; Read requires every loaded message explicitly read. Pinned and Recent sections share the filter. The open conversation remains visible after read-state changes until leaving it or explicitly changing filters; manual and automatic read marking covered. Filter is session-local, defaults to All, and makes no additional Graph calls. No permissions/native changes or installer build. Production frontend build/UI types passed; 64 existing Mail/pinning browser checks and six final filter checks passed in Chromium/WebKit using mocks. Visually inspected WebKit rendering.

### December 1 — Allowed image senders and plain-text links
Added explicit exact-address image trust, per account on this device, managed in Settings → Mail or through a confirmed Always allow images from this sender action under External images. Opening HTML mail from an allowed address sequentially fetches up to the existing 40 discovered public raster images through the existing unauthenticated bounded native loader, always with allowIntranet=false. Plain-text preference remains independent. Removing trust revokes automatically loaded bytes in open readers; individual Block again remains available. No automatic tenant/domain trust, Outlook junk-rule sync, identity verification claim, new scopes or native policy relaxation. Private intranet images still require individual explicit approval. Storage errors are surfaced.
Plain-text HTML conversion now retains numbered anchor references and exposes the same reviewed Email links list in either presentation. No active links or remote resources are inserted into plain text. Production build/UI type check, 74 initial mocked Mail/browser checks and 16 final sender/external-image checks passed across Chromium/WebKit; WebKit approval screenshot visually inspected. No real Microsoft 365 mutations or installer dispatch. Manual acceptance pending.

### December 1 — Inline sender trust and approved intranet hosts
User approved combining allowed senders with exact approved private image hosts and reported missing trust controls for Jerri’s attached signature. Moved sender controls above the body, independent of hosted-image discovery. Allowed senders now automatically load supported attached CID images in HTML view (bounded to 40 metadata-matched images); revocation clears automatic inline images. Existing manual per-image approvals remain separate.
Added per-account/device exact hostname list in Settings → Mail, plus an explicit host approval action after an intranet image refusal. Automatic private-network permission requires BOTH exact sender trust and exact hostname approval; no wildcard/subdomain matching. Existing native DNS pinning, no redirects/credentials, size/type bounds and localhost/link-local/special-range refusals remain. Host removal invalidates pending automatic fetches and clears automatic hosted images. No new native commands/scopes or installer build. Mocked Mail/browser regressions cover inline-only signatures, persistence/revocation, host+sender gating and return to public-only requests after host removal.

## Embedded PDF preview — December 1 development
Mail attachments marked application/pdf now offer Preview in both the message and conversation details. A reusable PdfPreview displays one page at a time, previous/next navigation, fit width, 50–300% zoom, extracted page text and Save original through the existing native save flow. Loading is explicit, bounded by the existing 10 MB attachment loader; malformed/password-protected files show an explanation and keep Save original available. Close/Escape returns keyboard focus to the source control. Theme/accent follow TAUT; page paper stays white.
PDF.js 6.5.438 and its worker are bundled locally and the parser is lazy loaded. Only canvas/text output is displayed: no PDF annotations, links, scripting, forms, XFA or embedded-file actions. No CDN, OAuth exposure, new Graph scope or M365 write. CSP explicitly permits same-origin workers; no blob/eval/remote-worker allowance. Canvas pixel allocation is bounded; renderer/task cleanup runs on close. This first pass uses system fonts/path rendering without external font/CMap assets; unusual PDFs can require the original PDF app for complete fidelity. Chat/Files integration remains a follow-up using their existing access boundaries. Native Mac/Windows acceptance pending; no installer build.

Sender image approval now uses the existing native HTML confirmation dialog rather than a second inline button. It names the exact address, prominently explains image-open tracking and identity limits, and states device/account scope and intranet requirements. Cancel is initially focused; Cancel/Escape leaves images blocked and restores focus to the originating button. Trust changes only after the explicit Allow sender images action.


## Unified discovery filters and Calendar — December 1
Unified search includes a result-type selector (Everything, Chats, Mail, Files, Calendar), person/sender text and inclusive local From/Through dates, applied on Search. Clear filters reruns the applied query. Mail matches sender names/addresses; chat matches recorded sender names (You for own messages, direct-chat name fallback only); OneDrive matches owner, with dates interpreted as modified dates. Filters narrow provider results; filtered searches scan up to five pages per action until finding a match, with further pagination explicit and coverage copy does not claim a complete filtered mailbox or tenant history.

Calendar uses the existing read-only primary and source-calendar range endpoints with a maximum 31-day range. By default it searches today plus the next 30 days; From-only searches forward, Through-only searches backward. Subject, description preview, location, organizer and attendee names/addresses are searched locally over returned event pages; person filters match organizer/attendees. Overlapping multi-day events remain eligible. Calendar results open existing Calendar details through the existing read route, without RSVP writes. Search discovers mailbox/shared calendars, Team calendars and people added in TAUT, independently of My view visibility. Each result carries its source calendar; source failures and continuation pages are shown explicitly. Shared results refresh through their source and remain view-only. Channel messages remain excluded. Provider failures are independent. No new Graph permission, server search API or indexing download was added. Person filters normalize punctuation, so email-style names also match display names. Empty results report how many keyword matches were checked and whether more remain.

The dialog now bounds itself to the viewport with fixed header/query/filter controls and one independently scrolling results region, including short-window layouts. No installer release triggered.

Filter-only search accepts an empty phrase or lone `*` when a person or date filter is supplied. Mail searches the whole mailbox (excluding Deleted Items), with bounded paging and explicit Load more. Chats and Calendar also support filter-only search; Files and Channels currently require a phrase. Recent searches retain these filters. In Chats, Conversation with narrows known conversations by participant and includes messages from both sides.

## Complete message reading — December 2 development

Shortened HTML previews now offer Read complete message in TAUT. Long plain-text previews offer the same action. This explicit reader uses the full body already returned by Graph, extracts readable text with iterative inert-DOM traversal (including link destinations), and displays 100,000 characters at a time with Show more message until the end. It preserves deeply nested text while dropping active/resource elements; images remain in the separately approved HTML preview. Back to preview restores the original presentation. This is complete text reading, not unlimited HTML rendering. No new permissions, requests or Microsoft writes.

## Email attachment discovery — December 2 development

Unified search now includes Email attachments, also shown with Everything and Mail. Search lists messages with attachments and matches filenames locally, avoiding tenant-dependent attachment keyword queries and filter/sort combinations. Person/date filters apply to the source email. Results name the file, sender, date and subject, and offer Open email, supported Preview and Save through existing access checks. Inline/signature images are excluded. Search fetches metadata only, one mailbox page and up to ten attachment pages per action, with explicit continuation and retry. Provider indexing and bounded paging mean this is not a claim of exhaustive results; OneDrive/SharePoint reference discovery remains separate. No new permission or Microsoft writes.

Validation: 17 Rust mail tests and all 40 mocked discovery browser checks plus two bounded-continuation checks passed across Chromium/WebKit; frontend build and UI TypeScript passed. Manual acceptance pending. No installer release.

### Continue in chat
An expanded email offers **Continue in chat**. Choose a coworker (or a group) using the local New Conversation flow. Existing draft text stays unchanged, with a separate subject card to preview or remove the shared email context. Explicit Send with nonempty reply text shares a bounded plain-text snapshot (up to 6,000 body characters). TAUT renders it as a compact card opening in the right details panel; Teams shows readable text. Images and attachments are not included. No chat is created or message sent before Send.

After Microsoft confirms a sent message ID, the source email shows **Continued in chat** beside its actions, outside collapsed Message details, with recipient, timestamp and **View chat message**. This opens the exact message, subject to current access. The sender can use **Open source email in TAUT** from the shared card panel. Recipients see the shared snapshot; no mailbox access or raw Outlook URL is shared. Associations contain IDs and display metadata only, are capped at 200, and are saved per account on this device. They do not set Outlook's replied state. Failed or abandoned sends do not create associations; a created chat ID is retained for explicit retry if sending fails. Storage failure reports that delivery succeeded but the connection could not be saved.

### Rich signature paste (December 3)
Settings → Mail accepts clipboard HTML in Saved signature, preserving sanitized table layouts, formatting, links and hosted HTTPS images. The protected preview blocks image downloads. Editing the plain text removes its rich HTML; existing text-only signatures remain compatible. Optional Reply and forward signature provides a shorter alternative while the existing Include/Omit defaults and per-draft checkbox still apply. Drafts snapshot the selected signature, so changing settings does not rewrite existing drafts. Embedded CID, local and data images are not imported and need hosted versions. Manual Outlook round-trip validation remains pending.

## December 7 — conversation reading order

Settings → Mail → Thread order saves Oldest to newest (default) or Newest to oldest globally on this device, across accounts. This is a local display preference; it does not change folder-list ordering or Graph queries. Loaded conversation messages are sorted by timestamp with deterministic ID ties; missing/invalid dates sort before dated messages chronologically.

Opening a conversation brings the selected email into view. A persistent toolbar shows the order and offers Jump to newest loaded and Collapse all. Newest refers only to loaded history; the existing partial-history notice and explicit Load more conversation history remain. Paging, quiet refresh and order changes preserve a visible message where scroll bounds permit. Expanded bodies retain their state when reordered. Automated tests use mocked IPC only. User verified and accepted the feature December 7, 2026; the verification platform was not specified.

### High Importance acceptance — December 8, 2026

User verified and accepted the existing list and header indicators. The list indicator represents the latest loaded message, while each header represents its own message. Sender importance metadata remains unchanged. Closeout reran the focused Rust selection test and mocked importance checks in Chromium/WebKit successfully; no implementation changes or real Microsoft 365 mutations.

## December 8, 2026 — Mail header cleanup

Removed the Open in Outlook button from the email conversation header. Mail reading, attachment links and Calendar’s separate Outlook action retain their existing behavior. User verified and accepted the removal December 8; task complete.
