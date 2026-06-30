---
name: migrate-vial-pyqt-to-react
description: Migrate the vial-gui PyQt desktop application to a React/TypeScript application while preserving all current behavior. Use when analyzing vial-gui source modules, generating feature inventories and migration matrices, porting PyQt UI/editor/protocol behavior to React, choosing a desktop/native bridge for HID and OS integrations, or enforcing parity tests before marking migrated features complete.
---

# Migrate Vial PyQt To React

## Prime Directive

Preserve behavior before redesigning structure. Do not start by writing React UI. First build and maintain a complete migration ledger that ties every source feature to a React target and a parity test.

Every migrated item must have:

- source file and symbol
- user-visible behavior
- data, protocol, or persistence behavior
- React target module, component, hook, or service
- test coverage
- status: `pending`, `in_progress`, `ported`, `tested`, or `blocked`

Do not mark anything complete without a parity test or a documented exception.

## Required First Pass

1. Scan the repository with `rg --files`, PyQt searches, class/function searches, and imports.
2. Run `scripts/inventory_pyqt.py` from this skill to create `docs/react-migration/feature-inventory.json`.
3. Create or update `docs/react-migration/migration-matrix.md` using `references/migration-matrix-schema.md`.
4. Inspect or run legacy tests under `src/main/python/test`.
5. Identify runtime requirements before choosing browser-only React, Electron, Tauri, or another shell.

Default assumption for full parity: React is the renderer; HID access, firmware flashing, OS dialogs, privileged macro recording, bootloader operations, and cache/file-system behavior require a native bridge. Browser-only React is a reduced capability mode unless the user explicitly accepts missing desktop features.

## Functional Coverage

Read `references/vial-feature-domains.md` during inventory and before each migration batch. The matrix must cover every domain listed there.

Important source anchors:

- `src/main/python/main.py` and `src/main/python/webmain.py`: app startup and exception handling.
- `src/main/python/main_window.py`: app shell, menus, tabs, device lifecycle, layout load/save, theme, security, VIA JSON.
- `src/main/python/autorefresh/`: device discovery and refresh lifecycle.
- `src/main/python/vial_device.py`, `src/main/python/hidproxy.py`, `src/main/python/protocol/`: HID and protocol contracts.
- `src/main/python/editor/`: each tab/editor surface.
- `src/main/python/widgets/keyboard_widget.py`, `src/main/python/widgets/key_widget.py`, `src/main/python/tabbed_keycodes.py`: keyboard rendering and keycode selection.
- `src/main/python/keycodes/`, `src/main/python/keymap/`, `src/main/python/any_keycode.py`: keycode database, locale overrides, expression parsing.
- `src/main/python/macro/`: macro model, serialization, optimization, recording UI.
- `src/main/python/test/`: legacy behavior and fake keyboard harness.

## Migration Order

1. Port pure logic first: constants, protocol constants, keycodes, keymaps, KLE parsing, macro serialization, layout option packing.
2. Build a fake HID/device test harness equivalent to `src/main/python/test/test_gui.py`.
3. Build React app shell, state model, menus, dialogs, settings persistence, and native bridge contracts.
4. Build keyboard renderer and keycode picker.
5. Port Keymap and Layout editors.
6. Port protocol-backed editors: Macros, Tap Dance, Combos, Key Overrides, Alt Repeat Key, QMK Settings, RGB, Matrix Tester.
7. Port native integrations: HID bridge, firmware updater, macro recorder, OS file dialogs, cache, download.
8. Add Playwright UI parity tests and protocol-level Vitest tests.
9. Keep PyQt paths until the migration matrix has no untested required features.

## Work Loop

For each batch:

1. Pick a small set of `pending` rows with shared dependencies.
2. Read the source files for those rows.
3. Port behavior into the React app using the existing architecture.
4. Add or update tests before changing status to `tested`.
5. Run the relevant tests.
6. Update `docs/react-migration/migration-matrix.md`.
7. Run `scripts/check_migration_matrix.py`.
8. Record blockers and explicit scope decisions in the matrix, not only in chat.

## React Architecture Guidance

Use TypeScript for behavior that was previously represented by Python classes. Prefer:

- pure modules for keycodes, keymaps, binary serialization, layout packing, and protocol constants
- service interfaces for HID/native bridge operations
- React components for visible UI only
- hooks for editor state and lifecycle
- reducers or a small store for shared keyboard/device state
- test doubles for all native bridge operations

Keep protocol and serialization logic out of React components.

## Testing Gate

Read `references/parity-testing.md` before designing tests.

Minimum gates:

- Pure logic tests pass for keycodes, keymap display, layout packing, macro serialization, protocol packing/unpacking.
- Fake keyboard tests cover startup, device selection, key changes, layer switching, combos, tap dance, macro save/revert, and layout load/save.
- UI tests cover the visible tab/menu/action parity from `main_window.py`.
- Native bridge smoke tests are separated from CI-safe fake tests.

## Done Criteria

The migration is complete only when:

- `scripts/check_migration_matrix.py docs/react-migration/migration-matrix.md` reports no missing required fields and no remaining `pending`, `in_progress`, or `ported` rows for required behavior.
- Every visible tab, menu, dialog, and action in `main_window.py` exists in React or has a documented replacement.
- Every editor has fake-device tests and at least one user-flow test.
- Real-device smoke tests cover connect, read keymap, change key, save layout, restore layout, lock/unlock, and reboot-to-bootloader.
- Unsupported browser-only limitations are documented separately from full desktop parity.
