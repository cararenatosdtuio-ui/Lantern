# Studio package pipeline

The native build workflow is .github/workflows/lantern-studio-build.yml.

It runs on changes under apps/studio and can also be started manually from GitHub Actions. The Android job creates the Android project from the Expo app configuration and builds a debug APK. The Windows job exports the Studio UI into the desktop bundle, packages it in Electron, and creates an NSIS setup executable. The publish job attaches both outputs to a versioned beta release.

The Windows app serves its bundled UI from a loopback-only local server. Its server-side proxy forwards authenticated API requests to the LANTERN API; the user does not need to open the Studio in a web browser.

The Android APK is debug-signed for beta installation. Production store publication still needs a private release signing key and store setup.
