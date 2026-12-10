# Development handoff

Updated December 10, 2026. Current source and Git state are authoritative.

## Current objective

Build and install the validated phone People/Mail refinements as TAUT Demo in the iOS Simulator, as requested. Preserve local data and keep desktop builds disabled.

## Changes completed / files modified

- `src/phone.css`: compact People header; scoped field margins fix inherited chat-search inset; equal full-width directory controls with 44 px heights. Mail title/filter toggle, single New email | Inbox / Sent row, compact count/refresh and collapsible filter panel. Existing desktop layouts retained.
- `src/lib/MailWorkspace.svelte`: phone Search & filters toggle (closed initially), preserved search/read state, active-context label, Done/Escape/focus restoration. Local drafts remain in the list. Desktop panel remains expanded; no Graph/Rust/send semantics changed.
- `tests/ui/phone-workspaces.spec.ts`: header/alignment/toolbar/list-space checks; retained search/filter state and focus restoration; existing phone read-filter test opens the new panel.
- `IOS.md`, `DECISIONS.md`, `PROJECT_STATUS.md`, `HANDOFF.md`: behavior and current development checkpoint. Previous simulator-install documentation changes were already uncommitted and are preserved.

## Tests performed / results

Normal/demo frontend builds, UI TypeScript, 130 Node tests and all eight isolated demo smoke checks pass. Existing Svelte/chunk warnings remain. All 186 focused Chromium/WebKit phone/People/Mail/filter/composer cases pass (`/tmp/taut-phone-density-regression.log`). Geometry checks require Mail rows to occupy over 60% of the mailbox with filters closed; header/alignment and focus/state checks pass in both engines. Chromium and WebKit screenshots visually reviewed. Automated browser checks mock IPC and block external requests. No real Microsoft 365 interactions or native builds.

## Unresolved issues

These refinements are not in the installed simulator demo yet. Current installed **TAUT Demo** is source `8295852`, run `48556021330`, artifact `16410123677`; it has populated sample data and no Microsoft connection. Native touch/keyboard acceptance of new controls remains pending. Full remote frontend failures from the previous notification work remain a separate investigation; do not infer full CI success from focused checks.

## Exact next steps

User requested simulator installation. Publish the validated source to the existing development branch, dispatch an iOS demo build and install its verified artifact; record run/artifact and native verification results. No desktop build, release, tag or version increment. If a new simulator build is requested, use **ios_demo=true**, **ios_build=true**, **desktop_checks=false**, install only **app.taut.demo**, and preserve local data. Documentation/source changes are prepared for the required build commit.

## Assumptions requiring confirmation

None for the phone layout changes. User feedback concerns the workspace introduction/header in People; profile-card navigation remains existing behavior. Physical-device/O365 authentication and push remain out of scope.
