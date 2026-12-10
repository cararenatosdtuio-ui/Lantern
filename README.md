# LANTERN

**CREATE YOUR OWN WORLD.**

LANTERN is an independent game discovery, creation, and community platform targeting **Web, Android, and iOS**.

> Status: active prototype foundation. This repository contains working application/API foundations and initial persistent backend routes. It is not yet a production-ready Roblox-scale game platform.

## Product areas

- Discover and search public worlds.
- User accounts and creator profiles.
- Friends and world message history.
- World drafts, editing metadata, and publishing state.
- Avatar preset/color editor, creator marketplace, LC purchases, inventory, community comments, player search and friend requests are connected to the shared account APIs.
- LANTERN Studio is also a separate Expo app project (`apps/studio`) for Web, Android, and iOS, with its own app name, URL scheme, package/bundle identifiers, launcher iconography, and build profiles. It reuses the shared Studio editor and LANTERN account/project APIs. The main LANTERN app retains a Studio entry point.
- Published scenes can be explored in a basic web 3D preview with keyboard movement/jump and in a touch-operated mobile preview; this is not yet a general-purpose multiplayer scripting runtime.
- **Payments: Korean won bank transfer only.** LANTERN COIN (LC) wallet and ledger APIs are implemented; automatic bank-deposit reconciliation and PG checkout are not enabled.

## Technology

- Expo, React Native, Expo Router, TypeScript, Expo Web.
- Node.js, Express, PostgreSQL.
- JWT sessions, bcrypt password hashing, Zod input validation, Helmet security headers and rate limiting.

## Repository structure

```
apps/app/                 Main LANTERN Web / Android / iOS client
apps/studio/              Standalone LANTERN Studio app (Web / Android / iOS)
apps/api/                 Express API
apps/api/migrations/      PostgreSQL schema migrations
packages/shared/          Shared TypeScript contracts
docs/                     Payment policy and delivery roadmap
docker-compose.yml        Local PostgreSQL service
```

## Local setup

Requirements: Node.js 20+, npm 10+, Docker Desktop (for local PostgreSQL).

1. Install packages: `npm install`
2. Start PostgreSQL: `docker compose up -d postgres`
3. Copy `apps/api/.env.example` to `apps/api/.env`, set strong random secrets, and set bank account details only in the private deployment environment.
4. Start API: `npm run api`
5. Start app: `npm run web`
6. Start standalone Studio: `npm run studio` (or `npm run studio:web`, `npm run studio:android`, `npm run studio:ios`).

Android development requires Android Studio/Android SDK. Native iOS builds require macOS and Xcode.

## API overview

- `GET /health`
- `GET /api/v1/platform`
- `GET /api/v1/games`, `GET /api/v1/games/:id`
- `POST /api/v1/auth/register`, `POST /api/v1/auth/login`
- `GET/PATCH /api/v1/me`
- `GET /api/v1/users/search?q=...`, `GET /api/v1/friends`, friend request, accept and decline endpoints
- `GET/POST /api/v1/worlds`, edit and publish endpoints
- `GET/POST /api/v1/worlds/:id/messages`
- `POST/GET /api/v1/payments/orders` (bank transfer only)
- `GET /api/v1/wallet`, `GET /api/v1/wallet/transactions`
- `POST/GET /api/v1/wallet/topups` (bank-transfer top-up orders)
- `POST /api/v1/wallet/spend` (server-side atomic LC debit)
- `POST /api/v1/admin/wallet/topups/:id/confirm` (manual deposit verification, automatic LC credit)

See [docs/PAYMENTS.md](docs/PAYMENTS.md) and [docs/ROADMAP.md](docs/ROADMAP.md).

## Safe incremental development

All changes are committed as new Git commits on the existing `main` branch. Earlier commits remain in Git history; updates replace the current file version but do not erase its previous committed versions. Do not force-push or rewrite history.

## Brand

- Name: **LANTERN**
- Visual direction: premium dark UI with violet highlights.
- Symbol direction: minimal magical lantern with flame/star details; no Roblox-like tilted square.
- Tagline: **CREATE YOUR OWN WORLD.**

## Important production gates

The current code is not a complete production release. The 3D player is a basic scene preview, not a general-purpose engine. Multiplayer orchestration, full Studio gizmos/terrain/assets, executable game scripting and sandboxing, real-time presence, production moderation/admin dashboard, file upload/CDN security, payment reconciliation, privacy/security reviews, app signing and store approvals remain to be implemented and tested. Never treat demo worlds or pending bank transfers as production features.

## Client builds

- Web: deployed from `apps/app` to Render static hosting.
- Windows: Electron desktop wrapper. Run the `LANTERN Windows desktop build` GitHub Action, or push a `desktop-v0.2.0` tag to build and publish a Windows installer.
- Android/iOS main app: Expo EAS profiles are defined in `apps/app/eas.json`.
- Standalone Studio: separate Expo project at `apps/studio`, with EAS profiles in `apps/studio/eas.json`. Native signed builds and store releases require an EAS project, signing credentials, and store developer accounts.
- The Windows wrapper currently loads the hosted web client; it is not yet a standalone native 3D game runtime.
