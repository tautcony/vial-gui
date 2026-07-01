## Why

The React app needs a shell and native-service boundary before editor UI can be ported safely. `main_window.py` mixes menus, settings, device lifecycle, tab visibility, file actions, security, and dialogs that must be represented explicitly.

## What Changes

- Build React app shell, state model, menus, dialogs, settings persistence, device selector, and tab lifecycle.
- Define native bridge contracts for HID, file dialogs, cache/filesystem, downloads, firmware flashing, macro recording, and app lifecycle.
- Add user-flow tests for visible menu/action parity from `main_window.py`.

## Capabilities

### New Capabilities

- `react-shell-native-contracts`: React shell and native bridge contract layer for full desktop parity.

### Modified Capabilities

- None.

## Impact

- Source anchors: `main.py`, `webmain.py`, `main_window.py`, `autorefresh`, `unlocker.py`, `about_keyboard.py`, `themes.py`.
- React targets: `src/app/**`, `src/features/device/**`, `src/features/security/**`, `src/features/about/**`, `src/services/nativeBridge.ts`.
