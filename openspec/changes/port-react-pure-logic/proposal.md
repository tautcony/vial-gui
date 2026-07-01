## Why

Protocol constants, keycode databases, macro serialization, keymaps, KLE parsing, and layout packing are shared foundations for every React editor. Porting them first reduces UI risk and gives stable parity tests before device or component work.

## What Changes

- Add TypeScript pure modules for constants, protocol serializers, keycodes, keymaps, any-keycode parsing, KLE parsing, macro model/serialization, dynamic entry serializers, and layout option packing.
- Add Vitest parity tests equivalent to meaningful assertions in `test_keycode.py`, `test_keyboard.py`, and `test_macro.py`.
- Update the migration matrix rows from `pending` to `tested` only after tests pass.

## Capabilities

### New Capabilities

- `react-pure-logic`: TypeScript pure logic preserving Python data formats and protocol behavior.

### Modified Capabilities

- None.

## Impact

- Source anchors: `src/main/python/protocol`, `src/main/python/keycodes`, `src/main/python/keymap`, `src/main/python/keymaps.py`, `src/main/python/any_keycode.py`, `src/main/python/kle_serial.py`, `src/main/python/macro`, `src/main/python/editor/layout_editor.py`.
- React targets: `src/core/**` and `tests/**`.
- Validation: Vitest plus migration matrix checker.
