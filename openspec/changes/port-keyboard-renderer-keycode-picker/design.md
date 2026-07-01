## Overview

Keyboard rendering should be split into pure geometry calculations and React components. Keycode selection should consume pure keycode/keymap modules and emit selected numeric keycodes without embedding protocol logic.

## Components

- `geometry.ts`: key bounds, rotations, split/mask paths, encoder geometry, hit testing.
- `KeyboardView.tsx`: visible keyboard, active/on/pressed states, scale control integration.
- `KeycodePicker.tsx`: tabs, alternatives, filtered key lists, tray behavior.
- `AnyKeycodeDialog.tsx`: expression entry, computed value, OK enablement.
- Locale relabeling hook using keymap override state.

## Test Plan

- Geometry unit tests for rotated, split, masked, and encoder keys.
- Component tests for click selection, tooltip display, active/pressed/on state, and scale.
- Picker tests for filters, masked-key inner filtering, alternatives, locale labels, and any-keycode validation.

## Constraints

- No direct HID or persistence calls from renderer or picker components.
- Text labels must remain readable inside stable key/button bounds.
