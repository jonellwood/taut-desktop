# Architecture

Current source is authoritative. See README.md for setup and feature documents for detailed behavior.

- Tauri 2 hosts a Svelte 5 frontend (`src/App.svelte`, `src/lib`) and Rust backend (`src-tauri/src`). Frontend commands use Tauri IPC; Rust owns Microsoft Graph transport and authentication.
- OAuth uses the system browser, PKCE and a loopback callback. Tokens remain in Rust and secure credential storage, never Svelte, URLs or logs.
- Rust feature modules cover chat/history, Mail, Calendar, Files, presence and membership. Mocked transport and the browser Tauri fixture allow tests without real Microsoft 365 mutations.
- Draft selection and recipient selection are local. Chat creation and sending are distinct operations; failures after chat creation must preserve retry context.
- ProfileStatus is a modal wrapper around OwnStatus. Opening it does not set presence. Explicit Apply invokes the existing Rust presence command; uncertain outcomes block further changes until refresh.
- My Desk stores personal notes and copied file bytes locally in IndexedDB, independently of Microsoft sign-in.

Validation: `npm run build`, `npm run check:ui`, Node tests, mocked Playwright Chromium/WebKit tests and Rust checks as appropriate to the changed layer. Installer workflows are manual only.

- Phone-width navigation is local Svelte state, separate from saved desktop panels. Mail preserves its list/conversation and per-message presentation context across drill-down screens and gates automatic read marking to the visible message. Calendar preserves the agenda behind on-demand event/date/source/summary screens. Both reuse existing Rust commands and reviewed mutation flows; demo mode retains its native/network isolation.
