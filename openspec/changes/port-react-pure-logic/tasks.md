## Tasks

- [x] Read all matrix rows tagged `protocol-001`, `protocol-002`, `keycodes-001`, `keymap-001`, `kle-001`, `macro-001`, and `layout-editor-001`.
- [x] Read the corresponding PyQt/Python source and legacy tests before implementation.
- [x] Scaffold the React/TypeScript test runner if it does not already exist.
- [x] Port protocol constants and command packing helpers with Vitest coverage.
- [x] Port keycode v5/v6 data, aliases, labels, masks, and any-keycode expression parsing with parity tests.
- [x] Port locale keymap display overrides with tests for representative layouts and fallback behavior.
- [x] Port KLE serialization/deserialization with golden tests.
- [x] Port layout option boolean/select packing and reverse-bit behavior with tests.
- [x] Port macro action model, optimizer, v1/v2 serialization, save/restore, and two-byte keycode behavior with tests.
- [x] Update `docs/react-migration/migration-matrix.md` statuses and test paths for all completed rows.
- [x] Run relevant Vitest tests.
- [x] Run `.codex/skills/migrate-vial-pyqt-to-react/scripts/check_migration_matrix.py docs/react-migration/migration-matrix.md`.
