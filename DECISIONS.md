# Decisions

This index records current constraints confirmed from AGENTS.md and source; historical rationale remains in TAUT_HANDOFF.md and feature documents.

- Automated Microsoft 365 testing uses mocks. Real tenant mutations require explicit authorization for the particular test.
- Selecting recipients stays local and read-only. Create a chat only on explicit Send with nonempty text; retain context if creation succeeds and sending fails.
- Keep secrets in Rust or secure storage. Graph permission expansion requires a documented reason and user approval.
- Installer builds and releases are manual and require explicit agreement to that release. Development pushes may run ordinary CI.
- Profile presence controls reuse existing Rust Graph operations. Apply is explicit, uncertain requests are not repeated automatically, and refresh is required before another change.
- December 7, 2026: HANDOFF.md is the concise resumption checkpoint; PROJECT_STATUS.md tracks current verification; TODO.md remains the backlog. TAUT_HANDOFF.md remains historical context rather than being copied into each memory file.

- December 7, 2026: preserve a visible message and its offset when updating a timeline away from latest; sample at response application so user scrolling during network reads wins. Snap to Now uses an immediate jump and bottom-follow through later layout growth. Existing chat-open-to-latest behavior remains. User accepted the resulting behavior December 7; no per-chat saved reading position is introduced.

- December 7, 2026: divider selection suppression belongs to a Svelte action with active-pointer tracking and lifecycle cleanup. Check capture state during movement as a fallback for missing loss events observed in WebKit; retain existing keyboard resizing and width limits. User verified and accepted the fix.

- December 7, 2026: Mail thread order is a device-global local display preference, defaulting to oldest first. Keep canonical loaded history chronological and derive its displayed order; do not alter Graph queries or folder-list ordering. Navigation labels explicitly say newest loaded because conversation pages are partial and not guaranteed chronologically ordered by Graph. User verified and accepted the resulting behavior December 7.

- December 8, 2026: retain existing Mail importance semantics following user acceptance: conversation rows reflect the latest loaded message, and individual headers reflect their own message. Preserve Graph importance metadata without inferring urgency from subject text. Proposed visual refinements were not implemented.

- December 8, 2026: native desktop CI checks require the manual `desktop_checks` opt-in, so development pushes can run frontend/mock checks without compiling macOS or Windows. The existing CI workflow also accepts a separate manual `ios_build` opt-in for an unsigned ARM64 simulator artifact. Generate the Xcode project on the runner; defer device signing, secure-vault/OAuth adaptations and phone UI work until build findings are known. No desktop release dispatch, version increment or permission expansion is authorized by the iOS build task.

- December 8, 2026: prioritize an isolated iOS demo with fictional populated/empty/error scenarios before mobile OAuth and layout work. Share the existing mock IPC implementation with browser tests, without importing Playwright into the app. Separate app identity/container and compile-time demo feature; reject all native commands and omit native workers/plugins in demo builds. Normal production assets exclude demo code. Mock mutations are session-local; no account/tenant access or insecure credential fallback.

- Demo mode aliases the Tauri core module at build time rather than replacing native globals: Tauri defines invoke as read-only. Normal builds retain the original module. Browser smoke tests emulate a read-only native invoke and fail on external requests or browser errors.

- December 8, 2026: at phone widths (700 px or less), Chats uses separate list/conversation/details screens and bottom workspace navigation. Keep list and timeline mounted; hide/inert the inactive timeline without collapsing its geometry. Preserve drafts, list scroll and the saved desktop panel arrangement. VisualViewport height keeps the composer within the visible area; native keyboard acceptance remains separate.
- Phone chat and quoted-reply composition is plain text with explicit Send; Enter inserts a newline. Hide formatting/code and extra emoji controls without altering received formatted content or desktop formatting preferences. Other workspaces retain their existing layouts for the next mobile iteration.

- December 9, 2026: extend the approved phone Chats pattern to Mail and Calendar. Mail uses mailbox → conversation overview → individual message, with separate compose/media screens. Preserve list/conversation positions and local drafts; a late body response must not reposition a view after Back. Automatic read marking is limited to the individual message screen and remains opt-in. Returning to the mailbox releases the open-thread read-filter exception.
- Phone Mail composition omits formatting controls, retains signatures/attachments and keeps review-before-send; Review is available in the top bar. In-flight sends block the local Back control, and uncertain attempts retain the existing persisted recovery lock. Calendar uses agenda → event details, with dates/sources and meeting summary as separate screens; desktop panel behavior and API permissions remain unchanged.

- December 9, 2026: Mail recipient suggestions retain immediate account-scoped People cache matching, with New Chat's existing read-only directory command as a debounced fallback when there is no cached match. Do not require a prior People visit or persist search results as a complete directory roster. Explicit coworker lookup uses a modal to avoid composer layout shift. Selection only edits the local draft; existing review/send safeguards remain. This task targets desktop acceptance; iOS work/builds are deferred at the user's request.
