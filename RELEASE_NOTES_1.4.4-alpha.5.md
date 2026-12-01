# TAUT 1.4.4-alpha.5

A little more room to work. This internal alpha brings the latest Mail, Calendar and PDF improvements to Windows x64, Windows ARM64 and Apple Silicon Mac testers.

## Highlights

- **What’s new:** a feature showcase appears once after connecting on a new release. Reopen it from Settings → What’s new.
- **Shared calendars:** combine calendars in My view or temporarily Focus on one without losing your context. Use Cards or Agenda, and navigate dates with the month calendar. Team calendar access failures stay beside their source, with details and retry; a short agenda notice explains incomplete coverage.
- **Mail:** pin conversations, filter read/unread, collapse message details, and find links in plain text. Your selected HTML/plain-text view stays put when a message becomes read.
- **Image choices:** allow images from exact sender addresses, and explicitly approve intranet image hosts when needed. Manage both in Settings → Mail. Wildcards are rejected. Sender approval is not identity verification or an Outlook junk-mail rule.
- **PDF previews:** read PDFs in Mail, chat and OneDrive Files, with page navigation, zoom, extracted text and Save original. Chat PDF shared-file access was manually verified after reconnecting with the updated permissions.
- **Finishing touches:** manually including a saved signature in replies works consistently, Calendar cards use space more efficiently, and the navigation logo follows your accent.

OneDrive browsing/search, uploads, folders, multi-selection, reviewed deletion/sharing, reminders with Full size/Compact layouts, and reminder previews remain available from earlier alpha work.

## Before rollout

Administrators: ensure the TAUT app registration has Microsoft Graph **delegated** Files.Read.All and Calendars.Read.Shared, with tenant consent where required. Existing scopes remain unchanged. Files.Read.All allows reading files the signed-in user can already access; it does not add shared-file write permissions. These scopes were explicitly approved for shared PDF previews and calendars.

Testers may need to sign out and back in to receive the new grants. If Microsoft shows “Need admin approval,” contact your administrator. Some Team calendars still return HTTP 403; listing a joined Team does not confirm access to its group calendar.

## Install or update

- **Windows:** fully quit TAUT and run the installer matching your PC (x64 for Intel/AMD; ARM64 for Windows on ARM). The app identifier and current-user NSIS install mode are unchanged, supporting an in-place update. Uninstalling first is normally unnecessary; native upgrade confirmation remains a tester check.
- **Mac:** fully quit TAUT and replace TAUT in Applications with the Apple Silicon build. This candidate is ad-hoc signed and not notarized, as before. Follow your organization’s policy for first launch.
- Existing preferences and local drafts use the same app identity. No automatic updater is included.

## Pilot limitations

PDF previews are explicit and bounded (Mail attachments: existing 10 MB limit; chat/Files: 10 MiB). Password-protected or unusual PDFs may need the original app. Calendar sources other than the primary calendar remain view-only in TAUT. Safe-image lists are local to this account/device, not synchronized with Outlook.

Please report feedback through Settings → Feedback. Review the GitHub issue draft before submitting and omit private messages, documents, access tokens and credentials.
