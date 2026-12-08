# iOS build checkpoint

The existing CI workflow has a manual `ios_build` input. Dispatch `ci.yml` on the development branch with `ios_build=true` and `desktop_checks=false`. Pushes run frontend/mocked checks only; native desktop checks now require explicit manual opt-in. Desktop installer workflows must not be dispatched or triggered with release tags for this task.

The iOS job installs Xcode project tools, initializes the Tauri project from source, and builds an unsigned ARM64 simulator app. Generated Xcode files are ignored locally. It uploads a zipped `.app` and SHA-256 checksum; this artifact is for an Apple Silicon iOS Simulator, not installation on an iPhone. No release or App Store upload is performed. The macOS runner hosts the iOS toolchain; it does not build the macOS app.

First-build scope is compile/package discovery. Existing mobile entry point is present. Device signing/provisioning, mobile-safe OAuth browser callback, iOS secure token persistence, responsive phone layout, desktop reminder windows and native file actions still require compatibility review and acceptance. Unsupported platforms currently fail secure-vault operations rather than storing tokens in plaintext. No Graph scopes or authentication semantics are changed by the build setup. Automated tests must remain mocked.

The existing prerelease app version is retained; Tauri normalizes its Apple marketing version and the iOS build version is explicitly 6. Local initialization was blocked by missing Homebrew device tooling; runner initialization is the authoritative first build attempt.

First runner attempt (48121544512) reached Rust compilation and failed on desktop-only window APIs. Mobile builds now omit unminimize, runtime window icons and floating reminder-window presentation; desktop behavior is retained. Frontend suite contains 988 mocked cases and exceeded the former 15-minute budget; budget raised to 45 minutes. Individual test failures seen before cancellation are investigated separately rather than treated as a successful suite.

## First successful simulator build

[Run 48133606380](https://github.com/jonellwood/taut-desktop/actions/runs/48133606380), source `7f0c847`, completed the iOS job successfully. [Simulator artifact](https://github.com/jonellwood/taut-desktop/actions/runs/48133606380/artifacts/16199613570) contains a zipped app and SHA-256 checksum. Downloaded ZIP integrity and checksum match were verified; Info.plist identifies iPhoneSimulator, `app.taut.desktop`, version 1.4.4/build 6. This verifies compilation/packaging only; simulator launch and functional acceptance remain untested. Desktop Rust job was skipped. Full mocked browser CI was still running at this checkpoint.
