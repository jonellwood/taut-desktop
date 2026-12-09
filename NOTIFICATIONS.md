# Notifications

Settings → Notifications has independent **Message notifications** and **Email notifications** switches: either, both, or neither. Both default off. Existing saved message preferences are retained; email notifications remain off until enabled. Calendar reminders retain their separate Calendar setting. OS notification permissions and Focus still control actual banner delivery.

Rust polls read-only Graph metadata roughly every 30 seconds while TAUT runs. Chats compare the latest 50 chat previews; Mail checks the newest 50 Inbox messages, including when TAUT is focused. Startup and enabling establish quiet baselines. No initial unread backlog is announced. Messages exclude own/hidden/read/system/deleted activity, edits and reactions; a focused chat showing its latest messages stays quiet. Emails require a new received ID/time, unread state and no draft flag. Read/unread changes, repeated snapshots and older mail moved into Inbox stay quiet. Polling is bounded: high-volume intervals can exceed snapshot coverage. No new Graph permissions are requested; Mail uses existing Mail.Read consent.

Message banners are generic unless conversation names are explicitly enabled. Email banners always stay generic: no subject, sender, preview or body. Preferences store three nonsecret booleans in the application configuration directory (`enabled` remains the message-only compatibility field, plus `mailEnabled` and `showNames`). Tokens stay in Rust/secure storage. Bounded click destinations remain in memory and are invalidated on sign-out/account change. Preference revisions reject stale in-flight deliveries independently of authentication/session generations.

A native banner tap requests main-window restore/show/focus on the main thread, including test banners and stale destinations. Valid session-bound targets also signal the frontend directly; focus and periodic pending-target consumption provide fallbacks. Chats open their conversation; emails load the specific message through the existing read-only Mail command and open its reader, including the individual-message phone screen. Unavailable content produces a visible error. Navigation waits during tracked chat/Mail operations and preserves saved drafts. Normal opt-in Mail automatic-read behavior still applies once the message is visible.

TAUT must remain running and the machine awake. This is polling, not remote push, a background daemon, or iOS suspended-app delivery. Quitting stops alerts. Development banners may use Terminal's identity; bundled builds use TAUT's identity. Dispatch acknowledges a request, not OS delivery, and no sound is explicitly requested. Already delivered macOS notification history is not removed on sign-out; stale taps can focus the app but cannot open another account's content.

## Validation

Rust policy tests inject metadata and read-only request closures; browser tests mock IPC/events and block external requests. They cover preference migration/independence/failures, baseline/dedup/account guards, focused click routing, missing messages, phone routing, late responses after sign-out and draft preservation. No automated test displays real OS banners or contacts Microsoft 365.

Manual acceptance remains required on installed native builds:

1. Try message-only, email-only, both and neither; restart to verify persistence.
2. Click a test banner with TAUT minimized/backgrounded and already focused; confirm activation.
3. With TAUT running, receive a new chat and Inbox email. Click each banner; verify destination and retained drafts. Confirm viewed chats, edits/reactions, startup history and read toggles stay quiet.
4. Sign out or switch accounts before clicking an old banner; confirm focus without stale-account navigation.
5. Verify bundled-app identity, OS permission/Focus behavior and native click callbacks separately. iOS simulator compilation alone does not verify notification delivery or physical-device/background behavior.
