# Vial Feature Domains

Use this as the minimum coverage checklist. Add rows when source analysis finds more behavior.

## Application Shell

- Startup paths: desktop `main.py`, web/Emscripten `webmain.py`, `--linux-recorder`.
- Exception display and logging.
- Main window size, position, maximized state.
- Device selector, refresh button, no-device message, Linux udev hint.
- Tab visibility based on editor `valid()` behavior.
- Theme menu and restart warning.
- Keyboard layout menu and persisted keymap override.
- About Vial and About Keyboard dialogs.

## File And Network Actions

- Load saved `.vil` layout.
- Save current `.vil` layout.
- Sideload VIA JSON.
- Download VIA definitions and cache `via_keyboards.json`.
- Load dummy JSON.

## Device And Protocol

- HID enumeration and opening.
- Vial keyboard, bootloader, dummy keyboard devices.
- Autorefresh thread behavior per platform.
- VIA protocol version.
- Vial keyboard id, definition download/decompression, unlock status, unlock keys.
- Layer count, keymap buffer read/write, encoder read/write.
- Macro count, buffer size, buffer read/write.
- Dynamic entries: tap dance, combos, key override, alt repeat key, feature flags.
- QMK settings query/read/write.
- RGB/backlight/VialRGB operations.
- Reboot to bootloader.

## Editors

- Keymap: layers, matrix keys, encoders, masked keycodes, select-next behavior, zoom, keycode tray, any-keycode dialog.
- Layout: boolean/select choices, reverse bit packing, preview update, layout option write.
- Macros: tabs, memory use, dirty markers, save/revert, recording, macro optimization, serialization.
- Lighting: QMK rgblight, QMK backlight, Vial RGB, effect lists, speed/brightness/color controls.
- Tap Dance: per-entry key widgets, timeout dirty state, save/revert.
- Combos: per-entry key widgets and immediate write.
- Key Overrides: trigger/replacement key, layers, mods, negative mods, options, enable state.
- Alt Repeat Key: last key, alt key, allowed mods, options, enable state.
- QMK Settings: generated settings UI from `qmk_settings.json`, boolean/integer options.
- Matrix Tester: activate/deactivate polling, pressed matrix display.
- Firmware Updater: bootloader detection, file selection, flashing flow, errors.

## Shared UI And Data

- Keyboard rendering geometry, rotated keys, split/masked keys, encoders, tooltip, active/pressed/on states.
- Keycode display names, aliases, masked outer/inner keycode handling.
- Keycode tabs and filters.
- Locale keymap overrides.
- Any-keycode expression evaluation.
- KLE serialization/deserialization.
- Theme colors and disabled/active states.

## Tests To Preserve

- `test_keycode.py`
- `test_keyboard.py`
- `test_macro.py`
- `test_gui.py`

Create TypeScript equivalents or documented replacements for every meaningful assertion.
