## Overview

Each editor should be a thin React surface over pure data models and protocol services. Dirty state, save/revert, immediate writes, polling, and generated forms must match the Python editor behavior.

## Editor Plan

- Macros: tabs, action rows, memory usage, dirty markers, recording bridge integration, serialization, save/revert.
- Tap Dance: entry key widgets, timeout changes, dirty state, save/revert.
- Combos: entry key widgets and immediate write behavior.
- Key Overrides: trigger/replacement key, layers, mods, negative mods, options, enable state.
- Alt Repeat Key: last key, alt key, allowed mods, options, enable state.
- QMK Settings: generated settings UI from `qmk_settings.json`, supported QSIDs, read/write/reset.
- RGB: QMK rgblight, backlight, VialRGB effects, brightness, speed, color, save.
- Matrix Tester: activate/deactivate polling and pressed matrix display.

## Test Plan

- Protocol unit tests for entry serialization and command calls.
- Fake-device user-flow tests for one full flow per editor.
- Polling tests use fake timers.
- Macro recorder native behavior remains stubbed here and completed in `port-native-integrations`.
