# Codex instructions for TAUT Desktop

Read `TAUT_HANDOFF.md` before modifying the project. Treat current repository source as the authority and the handoff as historical context.

Priorities: safety of real Microsoft Teams interactions, correct Rust/Graph operations, Svelte 5 UI behavior, macOS compatibility, and keeping the current features functional.

**Never create a chat, send a message, upload a file, or otherwise mutate real Microsoft 365 data during automated testing.** Use mocked Graph HTTP calls, unless the user explicitly authorizes a particular real-world test.

Selecting a person in New Conversation must be read-only and local. Delay Graph chat creation until explicit Send with nonempty text, and surface failure states. Do not confuse creating a chat with sending a normal message. Handle possible partial success if chat creation succeeds but the message send fails.

Keep OAuth tokens and secrets only in Rust or secure storage; do not expose them to Svelte/URLs/logs. Do not broaden Graph permissions without a documented reason and user approval. Before editing, inspect the actual files, `git status`, and existing tests. Make small changes, check/build where possible, report clearly what was verified.


Installer/release policy: installer builds are manual only. Do not dispatch an installer/release workflow or publish a release until the user explicitly agrees to that release. Pushes may run ordinary CI checks/tests, but must not automatically produce new installers. Queue development changes for the next agreed release.

Context and Session Management

Treat repository documentation as persistent project memory.

Update PROJECT_STATUS.md when significant features are completed.

Record important architectural decisions in DECISIONS.md.

Update HANDOFF.md at meaningful development checkpoints.

Keep documentation concise and avoid duplicating information.

Avoid unnecessary full-repository scans.

Limit terminal output to relevant information.

Do not repeatedly investigate completed tasks.

Verify current code and Git state rather than relying solely on historical conversation context.

At the end of every meaningful development task or debugging checkpoint, update HANDOFF.md with:

Current objective.

Changes completed.

Files modified.

Tests performed and their results.

Unresolved issues.

Exact next steps.

Assumptions requiring user confirmation.

Keep HANDOFF.md focused on the current task rather than maintaining a cumulative development history. Move completed work into PROJECT_STATUS.md.

Documentation must accurately reflect the current repository state and distinguish verified facts from assumptions.

## Task Closeout Protocol

When the user says "Close out this task":

1. Review the completed implementation and relevant Git changes.
2. Run appropriate validation checks.
3. Update relevant project documentation.
4. Record significant technical decisions.
5. Update HANDOFF.md to reflect the current state.
6. Commit only changes associated with the completed task.
7. Report the commit hash, validation results and any outstanding concerns.

Do not push, increment the application version, build installers or begin unrelated work unless explicitly requested.