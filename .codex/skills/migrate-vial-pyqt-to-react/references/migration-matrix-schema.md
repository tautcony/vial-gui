# Migration Matrix Schema

Store the matrix at `docs/react-migration/migration-matrix.md`.

Use this table format:

```markdown
| ID | Domain | Source | Symbol | Behavior | Data/Protocol | React Target | Test | Status | Notes |
|---|---|---|---|---|---|---|---|---|---|
| keymap-001 | Keymap | src/main/python/editor/keymap_editor.py | KeymapEditor.set_key_matrix | Set selected matrix key and advance selection | Writes layer,row,col keycode through keyboard.set_key | src/features/keymap/KeymapEditor.tsx; src/services/keyboardApi.ts | tests/keymap-editor.spec.ts | tested | |
```

## Required Fields

- `ID`: stable kebab-case identifier with numeric suffix.
- `Domain`: one of the feature domains or a more specific subdomain.
- `Source`: source file path relative to repo root.
- `Symbol`: class, function, method, constant, menu action, or UI behavior.
- `Behavior`: user-visible or observable behavior.
- `Data/Protocol`: binary format, persistence, device call, file format, or `none`.
- `React Target`: target file(s), component(s), hook(s), service(s), or `blocked`.
- `Test`: test file or explicit exception such as `manual-real-device`.
- `Status`: `pending`, `in_progress`, `ported`, `tested`, or `blocked`.
- `Notes`: blockers, scope decisions, browser limitations, native bridge requirements.

## Status Rules

- `pending`: identified but not started.
- `in_progress`: source has been read and target work started.
- `ported`: implementation exists but parity test is missing or failing.
- `tested`: tests pass or a documented manual gate has been performed.
- `blocked`: cannot proceed without a dependency, hardware, user decision, or external tool.

`ported` is not done. Only `tested` rows count as complete.

## Matrix Hygiene

- Do not delete rows for unsupported behavior. Mark them `blocked` or document a replacement.
- Split rows when one source symbol has independently testable behaviors.
- Prefer many small rows over broad rows like "port keymap editor".
- Keep IDs stable across refactors so progress can be audited.
