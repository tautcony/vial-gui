## Why

The keyboard canvas and keycode picker are shared by most editors. They must preserve geometry, masked key behavior, locale display, hit testing, and key selection before editor-specific work can be trusted.

## What Changes

- Port keyboard geometry/rendering and key/encoder widgets to React.
- Port keycode tray tabs, filters, alternatives, any-keycode dialog, and locale relabeling.
- Add component and user-flow tests for selection, masked editing, tooltips, labels, zoom, and layout updates.

## Capabilities

### New Capabilities

- `keyboard-renderer-keycode-picker`: React keyboard renderer and keycode selection surfaces.

### Modified Capabilities

- None.

## Impact

- Source anchors: `widgets/keyboard_widget.py`, `widgets/key_widget.py`, `widgets/display_keyboard.py`, `tabbed_keycodes.py`, `any_keycode_dialog.py`, `util.py`.
- React targets: `src/features/keyboard/**`, `src/features/keycodes/**`.
