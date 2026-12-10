# LANTERN Studio

LANTERN Studio is a separate installable application. The intended beta targets are Windows desktop and Android; a normal browser tab is not the product.

## Automated builds

GitHub Actions builds the Windows installer and Android debug APK when Studio sources change on the main branch. It also supports manual workflow runs. Successful builds are attached to a versioned GitHub prerelease.

- Windows: x64 NSIS installer named LANTERN Studio.
- Android: installable debug APK for package com.lantern.studio.

## Local development

Install workspace dependencies from the repository root, then start the Expo development server:

    npm install
    npm run studio

Android local build:

    npm run assets:icons --workspace @lantern/studio
    npm run prebuild:android --workspace @lantern/studio
    cd apps/studio/android
    ./gradlew assembleDebug

Windows installer build (run on Windows):

    npm install
    npm run assets:icons --workspace @lantern/studio
    EXPO_PUBLIC_API_URL=/_proxy npm run export:web --workspace @lantern/studio
    npm install --prefix apps/studio/desktop
    npm run make:icon --prefix apps/studio/desktop
    npm run dist:win --prefix apps/studio/desktop

## Current beta scope

The app has its own launcher, account sign-in, world list, project creation, scene object editing, save revisions, and publish flows backed by the LANTERN API. The current viewport is a basic scene-layout prototype, not a finished Roblox-scale 3D engine. Native 3D manipulation, scripting sandbox, terrain, asset importing, multiplayer testing, and signed production releases remain future work.
