## Overview

This change establishes migration control artifacts before any React UI is implemented. The matrix is the audit ledger. OpenSpec changes are the execution units. Tests and matrix validation are required gates.

## Decisions

- Use full desktop parity as the default target: React renderer plus native bridge.
- Treat browser-only React as reduced capability until explicitly scoped.
- Keep implementation rows small enough to bind a PyQt symbol to a React target and test.
- Use `pending`, `in_progress`, `ported`, `tested`, and `blocked` status exactly as defined by the migration skill.
- Store blockers and scope decisions in the matrix, not only in chat.

## Baseline Evidence

- Inventory command: `python .codex\skills\migrate-vial-pyqt-to-react\scripts\inventory_pyqt.py`.
- Legacy test command: `.venv\Scripts\python.exe -m pytest src\main\python\test`.
- Test result on 2026-06-30: 19 passed and 7 failed.
- GUI failures are all `ModuleNotFoundError: No module named 'hidraw'` from `src/main/python/test/test_gui.py`.

## Follow-on Changes

- `port-react-pure-logic`
- `build-react-fake-device-harness`
- `build-react-shell-native-contracts`
- `port-keyboard-renderer-keycode-picker`
- `port-keymap-layout-editors`
- `port-protocol-backed-editors`
- `port-native-integrations`

## Risks

- Native bridge selection affects HID, firmware flashing, file dialogs, macro recording, downloads/cache, and packaging.
- GUI parity tests depend on a fake-device harness before most UI work can be safely validated.
- Existing PyQt GUI tests do not currently run on this Windows environment without a `hidraw` compatibility path.
