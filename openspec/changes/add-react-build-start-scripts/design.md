## Overview

Use Vite as the minimal build and dev server for the React renderer. The current TypeScript/React code already has Vitest and React dependencies, so Vite is the smallest addition that supplies local dev, production build, and static preview without introducing desktop packaging.

## Entrypoint

The renderer will start from `src/main.tsx` and mount `AppShell` into `index.html`. The bootstrap must use the browser-safe fake/native services already present in the repo so `npm run dev` works even when no Electron/native bridge exists.

Browser-only startup remains reduced capability:

- no real HID enumeration/opening
- no firmware flashing or bootloader handoff
- no privileged macro recorder
- no OS-native dialogs or filesystem/cache/download helpers

Those limits are already documented by the native integration change and must not be hidden by the dev script.

## Scripts

- `dev`: start the Vite dev server.
- `build`: run TypeScript checking and Vite production build.
- `start`: alias to `preview` for a built app.
- `preview`: serve the built app locally.
- Existing `test`, `test:watch`, and `type-check` scripts remain.

## Validation

- `npm install` or equivalent must update the lockfile for new Vite dependencies.
- `npm run type-check`
- `npm run build`
- targeted startup/build tests where present
- OpenSpec and migration matrix validation
