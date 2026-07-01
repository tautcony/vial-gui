## Overview

The harness mirrors the legacy fake keyboard and mock HID device while using TypeScript service interfaces. It must model enough state to drive startup, key changes, layer switching, combos, tap dance, macros, layout save/restore, unlock, and QMK settings.

## Components

- `FakeHidTransport`: enumerate/open/close/read/write behavior.
- `VirtualKeyboard`: keyboard definition compression/decompression, keymap buffer, macro buffer, dynamic entries, matrix state, unlock state.
- `FakeNativeBridge`: file dialogs/cache/download stubs for shell tests.
- Test helpers to start the React app with one fake Vial keyboard.

## Test Plan

- Startup selects the fake keyboard and displays its title.
- About Keyboard text includes manufacturer, product, VID, PID, VIA protocol, Vial protocol, UID, macro and dynamic feature information.
- Keymap selection, key writes, layer switching, combos, tap dance save/revert, and zoom can run without hardware.

## Constraints

- No physical HID dependency in ordinary tests.
- Native bridge smoke tests remain separate from CI-safe fake tests.
