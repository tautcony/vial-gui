## Overview

This batch ports behavior with no React component dependency. Modules must be deterministic, typed, and independent of DOM/native APIs. Protocol transport is injected later by the fake-device and native-bridge batches.

## Module Plan

- `src/core/protocol/constants.ts`: VIA/Vial command constants and feature flags.
- `src/core/protocol/keyboard.ts`: command packing helpers and keyboard state serializers.
- `src/core/protocol/dynamicEntries.ts`: combo, tap dance, key override, and alt repeat entry formats.
- `src/core/keycodes/*`: keycode data, v5/v6 protocol maps, labels, aliases, masks, recorder aliases.
- `src/core/anyKeycode.ts`: expression helpers mirroring `any_keycode.py`.
- `src/core/keymaps/*`: locale display maps and override lookup.
- `src/core/layout/kleSerial.ts`: KLE parse/serialize.
- `src/core/layout/options.ts`: boolean/select layout option packing.
- `src/core/macro/*`: macro actions, optimizer, v1/v2 serialization, save/restore.

## Test Plan

- Port `test_keycode.py` into keycode protocol serialization tests.
- Port `test_macro.py` into macro optimizer and serialization tests.
- Port non-transport assertions from `test_keyboard.py`, including layout save/restore and encoder keymap packing.
- Add golden fixtures where Python behavior is compact enough to preserve exact bytes.

## Constraints

- Do not import React from pure modules.
- Do not depend on real HID or browser APIs.
- Keep binary encoding explicit and tested.
