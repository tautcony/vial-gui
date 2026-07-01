## Tasks

- [x] Regenerate `docs/react-migration/feature-inventory.json` from the migration skill inventory script.
- [x] Inspect PyQt usage, class/function anchors, and legacy tests under `src/main/python/test`.
- [x] Run the legacy test baseline and record pass/fail results in `docs/react-migration/migration-plan.md`.
- [x] Create `docs/react-migration/migration-plan.md` with runtime strategy and OpenSpec implementation queue.
- [x] Create `docs/react-migration/migration-matrix.md` covering all required feature domains.
- [x] Configure OpenSpec project context and rules in `openspec/config.yaml`.
- [x] Create staged OpenSpec changes for each migration batch.
- [x] Run migration matrix validation. It reports 26 valid rows and 26 incomplete rows, returning nonzero because implementation has not started.
- [x] Run `openspec validate --all --strict`.
