## Why

Keymap and Layout are core Vial workflows. They combine renderer, picker, protocol writes, layout option packing, and file load/save behavior, so they should be ported after pure logic and fake-device foundations are in place.

## What Changes

- Port Keymap editor behavior including layers, matrix keys, encoders, masked editing, select-next, zoom, and keymap override relabeling.
- Port Layout editor behavior including boolean/select choices, reverse bit packing, preview updates, and layout option writes.
- Add fake-device and pure tests for key writes, layer switching, layout load/save/restore, and option packing.

## Capabilities

### New Capabilities

- `keymap-layout-editors`: React Keymap and Layout editors with parity tests.

### Modified Capabilities

- None.

## Impact

- Source anchors: `editor/keymap_editor.py`, `editor/layout_editor.py`, `widgets/keyboard_widget.py`, `main_window.py` layout file actions.
- React targets: `src/features/keymap/**`, `src/features/layout/**`.
