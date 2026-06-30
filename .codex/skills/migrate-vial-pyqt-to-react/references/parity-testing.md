# Parity Testing

## Test Layers

Use four layers of tests:

1. Pure unit tests for logic ported from Python.
2. Protocol tests against fake HID/device implementations.
3. React component and user-flow tests.
4. Manual or automated real-device smoke tests.

## Fake Device Harness

Recreate the behavior in `src/main/python/test/test_gui.py`:

- fake HID enumeration returning one Vial keyboard
- virtual keyboard definition compressed as Vial expects
- layer/keymap buffer reads and writes
- macro count, macro buffer size, macro buffer reads and writes
- dynamic entries for combos and tap dance
- unlock status
- QMK settings response

Use the fake harness for CI-safe tests. Do not require physical hardware for ordinary parity tests.

## Golden Behaviors

At minimum, port these assertions:

- startup selects the fake keyboard and displays its title
- About Keyboard text includes manufacturer, product, VID, PID, VIA protocol, Vial protocol, UID, macro info, dynamic feature info
- clicking a matrix key selects it
- choosing a keycode writes the expected numeric code
- masked keycode editing only allows basic inner keycodes
- key editing advances to the next key
- layer switching redraws per-layer key labels
- zoom plus/minus changes keyboard scale
- combos load, edit, and write five keycodes
- tap dance loads, edits, marks dirty, saves, and reverts
- macro serialization preserves existing macro test behavior
- layout option packing matches the Python implementation

## Native Bridge Tests

Separate native bridge tests from CI-safe tests. Cover:

- HID permissions and device open/close
- firmware updater command execution or flashing library calls
- OS file dialogs
- cache directory behavior
- privileged macro recording on Linux and Windows

When hardware is required, write a manual test checklist and link it from the migration matrix.
