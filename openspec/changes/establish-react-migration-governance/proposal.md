## Why

The PyQt-to-React migration spans device protocols, platform-native behavior, and many editor surfaces. Without a source-to-target ledger and OpenSpec-gated batches, implementation can easily drift from existing Vial behavior.

## What Changes

- Add a React migration plan and migration matrix under `docs/react-migration`.
- Regenerate and keep `feature-inventory.json` as the source inventory baseline.
- Record the legacy test baseline and known Windows GUI-test blocker.
- Configure OpenSpec project context and rules so every implementation batch starts from an OpenSpec change.
- Create the initial OpenSpec backlog for pure logic, fake devices, shell/native contracts, renderer/picker, editors, protocol-backed editors, and native integrations.

## Capabilities

### New Capabilities

- `react-migration-governance`: Audited migration ledger, runtime strategy, OpenSpec-backed implementation workflow, and parity gates.

### Modified Capabilities

- None.

## Impact

- Documentation: `docs/react-migration/feature-inventory.json`, `docs/react-migration/migration-plan.md`, `docs/react-migration/migration-matrix.md`.
- OpenSpec: `openspec/config.yaml` and staged changes under `openspec/changes`.
- Validation: `.codex/skills/migrate-vial-pyqt-to-react/scripts/check_migration_matrix.py` and `openspec validate --all --strict`.
