## Why

Macros, Tap Dance, Combos, Key Overrides, Alt Repeat Key, QMK Settings, RGB, and Matrix Tester all depend on protocol-backed state. They should be migrated after protocol services, renderer/picker, shell, and fake-device harness are stable.

## What Changes

- Port each protocol-backed editor into React components/hooks using protocol service interfaces.
- Add serializers and tests for editor-specific dynamic entries where not already covered.
- Add fake-device user-flow tests and at least one meaningful user-flow per editor.

## Capabilities

### New Capabilities

- `protocol-backed-editors`: React editors backed by Vial/VIA protocol services.

### Modified Capabilities

- None.

## Impact

- Source anchors: `editor/macro_recorder.py`, `macro/*.py`, `editor/tap_dance.py`, `editor/combos.py`, `editor/key_override.py`, `editor/alt_repeat_key.py`, `editor/qmk_settings.py`, `editor/rgb_configurator.py`, `editor/matrix_test.py`, and matching `protocol/*.py`.
- React targets: `src/features/macros/**`, `src/features/tapDance/**`, `src/features/combos/**`, `src/features/keyOverrides/**`, `src/features/altRepeat/**`, `src/features/qmkSettings/**`, `src/features/lighting/**`, `src/features/matrixTester/**`.
