## Why

React UI parity depends on repeatable fake-device tests. The current PyQt GUI tests encode critical user flows, but they fail on this Windows environment because `hidraw` is missing.

## What Changes

- Build a CI-safe fake HID transport and virtual keyboard equivalent to `src/main/python/test/test_gui.py`.
- Provide fake responses for keyboard definition, keymap buffers, macros, dynamic entries, unlock state, and QMK settings.
- Use the harness for React component and protocol user-flow tests without physical hardware.

## Capabilities

### New Capabilities

- `react-fake-device-harness`: Fake HID/device test infrastructure for React parity tests.

### Modified Capabilities

- None.

## Impact

- Source anchors: `src/main/python/test/test_gui.py`, `src/main/python/test/test_keyboard.py`, `src/main/python/protocol`.
- React targets: `src/test/fakes/**`, protocol service interfaces, and test setup.
