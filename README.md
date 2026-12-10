# LANTERN

**CREATE YOUR OWN WORLD.**

LANTERN is an independent game discovery, creation, and community platform targeting Web, Android, and iOS.

> Status: active prototype foundation. This repository contains working application/API foundations and initial persistent backend routes. It is not yet a production-ready Roblox-scale game platform.

## Product areas

- Discover and search public worlds.
- User accounts and creator profiles.
- Friends and world message history.
- World drafts, editing metadata, and publishing state.
- Avatar preset/color editor, creator marketplace, LC purchases, inventory, community comments, player search and friend requests are connected to the shared account APIs.
- **LANTERN Studio is a separate installable app project** in apps/studio. Its beta build targets are Windows desktop and Android; it has its own app identity, icon, local desktop shell, and native Android package. It reuses the shared Studio editor and LANTERN account/project APIs. It is not a browser-based Studio product.
- Published scenes can be explored in a basic web 3D preview with keyboard movement/jump and in a touch-operated mobile preview; this is not yet a general-purpose multiplayer scripting runtime.
- **Payments: Korean won bank transfer only.** LANTERN COIN (LC) wallet and ledger APIs are implemented; automatic bank-deposit reconciliation and PG checkout are not enabled.

## Technology

- Expo, React Native, Expo Router, TypeScript, Expo Web for packaged desktop UI.
- Node.js, Express, PostgreSQL.
- JWT sessions, bcrypt password hashing, Zod input validation, Helmet security headers and rate limiting.

## Repository structure

    apps/app/                 Main LANTERN Web / Android / iOS client
    apps/studio/              Standalone LANTERN Studio Android app and desktop UI
    apps/studio/desktop/      Windows Electron application wrapper
    apps/api/                 Express API
    apps/api/migrations/      PostgreSQL schema migrations
    packages/shared/          Shared TypeScript contracts
    docs/                     Payment policy and delivery roadmap

## Local setup

Requirements: Node.js 20+, npm 10+, Docker Desktop (for local PostgreSQL).

1. Install packages: npm install
2. Start PostgreSQL: docker compose up -d postgres
3. Copy apps/api/.env.example to apps/api/.env, set strong random secrets, and set bank account details only in the private deployment environment.
4. Start API: npm run api
5. Start main app: npm run web
6. Start Studio development server: npm run studio

Android Studio / Android SDK is required for local Android builds. Native iOS builds require macOS and Xcode.

## API overview

- GET /health
- GET /api/v1/platform
- GET /api/v1/games, GET /api/v1/games/:id
- POST /api/v1/auth/register, POST /api/v1/auth/login
- GET/PATCH /api/v1/me
- GET /api/v1/users/search?q=..., GET /api/v1/friends, friend request, accept and decline endpoints
- GET/POST /api/v1/worlds, edit and publish endpoints
- GET/POST /api/v1/worlds/:id/messages
- POST/GET /api/v1/payments/orders (bank transfer only)
- GET /api/v1/wallet, GET /api/v1/wallet/transactions
- POST/GET /api/v1/wallet/topups (bank-transfer top-up orders)
- POST /api/v1/wallet/spend (server-side atomic LC debit)
- POST /api/v1/admin/wallet/topups/:id/confirm (manual deposit verification, automatic LC credit)

See docs/PAYMENTS.md and docs/ROADMAP.md.

## Safe incremental development

All changes are committed as new Git commits on the existing main branch. Earlier commits remain in Git history; updates replace the current file version but do not erase its previous committed versions. Do not force-push or rewrite history.

## Brand

- Name: **LANTERN**
- Visual direction: premium dark UI with violet highlights.
- Symbol direction: minimal magical lantern with flame/star details; no Roblox-like tilted square.
- Tagline: **CREATE YOUR OWN WORLD.**

## Important production gates

The current code is not a complete production release. The 3D player is a basic scene preview, not a general-purpose engine. Multiplayer orchestration, full Studio gizmos/terrain/assets, executable game scripting and sandboxing, real-time presence, production moderation/admin dashboard, file upload/CDN security, payment reconciliation, privacy/security reviews, app signing and store approvals remain to be implemented and tested. Never treat demo worlds or pending bank transfers as production features.

## Client builds

- Main LANTERN web app: deployed from apps/app to Render static hosting.
- LANTERN Studio Windows: GitHub Actions builds a standalone x64 Electron/NSIS installer that runs the bundled app files locally and proxies API calls from the desktop process.
- LANTERN Studio Android: GitHub Actions builds an installable debug APK. A release/store build requires private signing credentials.
- Main LANTERN Android/iOS: Expo EAS profiles are defined in apps/app/eas.json.
- Studio iOS and signed store releases are future build targets; they are not included in the current beta installer workflow.
