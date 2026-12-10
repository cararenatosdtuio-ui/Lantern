# LANTERN

**CREATE YOUR OWN WORLD.**

LANTERN is an independent cross-platform game discovery, creation, and social platform. The initial codebase targets **Web, Android, and iOS** from a TypeScript monorepo.

> Current status: foundation prototype. Sample worlds are demonstration content; production accounts, multiplayer, payments, creator payouts, and the 3D editor/runtime are not live yet.

## Product areas

- **Discover** — browse and search community-created worlds.
- **Play** — open a world details page and prepare a game session.
- **Avatar** — planned shared 3D identity and inventory.
- **Studio** — planned visual editor and scripting tools.
- **Community** — planned profiles, friends, groups, and messaging.
- **Marketplace** — planned creator items and asset catalog.

## Stack

- Expo + React Native + Expo Router + TypeScript for the shared client.
- Expo Web for browser delivery.
- Node.js + Express for the API foundation.
- Shared TypeScript contracts in `packages/shared`.
- PostgreSQL is the planned production data store; local prototype data is intentionally in-memory.

## Repository layout

```
apps/
  mobile/       Expo app for web, Android, and iOS
  api/          Node.js API
packages/
  shared/       Shared contracts and product metadata
```

## Local development

Requirements: Node.js 20+, npm 10+.

```bash
npm install
cp .env.example apps/api/.env
npm run web
```

Other client targets:

```bash
npm run android
npm run ios
```

Start the API in another terminal:

```bash
npm run api
```

The iOS simulator and native iOS builds require macOS and Xcode. Android builds require Android Studio/Android SDK.

## API

- `GET /health`
- `GET /api/v1/platform`
- `GET /api/v1/games`
- `GET /api/v1/games/:id`

## Build principles

1. Keep identity, world metadata, inventory, and social data behind server APIs.
2. Share product logic and TypeScript contracts across clients.
3. Use platform-specific native modules only where web/mobile capabilities differ.
4. Never present mock data, fake auth, or placeholder purchases as production functionality.
5. Add moderation, privacy controls, rate limits, audit logs, and security reviews before public launch.

## Brand

- Name: **LANTERN**
- Symbol: minimal violet magical lantern with a flame and star details.
- Theme: premium dark, near-black surfaces, violet highlights.
- Tagline: **CREATE YOUR OWN WORLD.**

## Roadmap

- [x] Cross-platform Expo foundation
- [x] Responsive discovery prototype
- [x] API health and sample world endpoints
- [ ] Secure registration and login
- [ ] PostgreSQL persistence and migrations
- [ ] Profiles, friends, presence, and messaging
- [ ] Creator publishing and asset storage
- [ ] Avatar and inventory
- [ ] Multiplayer session orchestration
- [ ] Studio editor and game runtime
- [ ] Marketplace, wallet ledger, payments, and creator payouts
- [ ] Production observability, moderation, privacy, and release review
