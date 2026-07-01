# Native Runtime Decision

## Decision

Use **React renderer + desktop native bridge** for full parity. For the desktop shell, **Electron is the recommended host** for this repo.

Browser-only React is a **reduced capability mode** only.

## Why Electron

Electron fits the current repo shape with the least friction:

- The codebase is already organized around TypeScript services for HID, dialogs, cache/download, firmware flashing, bootloader, and macro recording.
- The required behaviors depend on OS-level subprocess, filesystem, dialog, and device access, which are direct fits for Electron main-process services.
- Packaging is straightforward for a desktop utility that already expects platform-specific native behavior and real-device smoke coverage.
- The work can stay in TypeScript end to end without introducing a second native language/runtime just to reach the bridge.

## Comparison

| Criterion | Electron | Tauri | Browser-only / other shell |
|---|---|---|---|
| HID / raw report support | Strong fit through native bridge code and mature desktop packaging. | Possible, but depends on Rust-side native work and plugin/runtime maturity for this device-heavy app. | Not sufficient for full HID/raw report parity. |
| Firmware flashing subprocess / file / device access | Strong fit for file picker, subprocess runner, logs, progress, and bootloader handoff. | Possible, but more bridge code spans Rust + TS and needs extra packaging care. | Not sufficient for flashing and bootloader flows. |
| OS dialogs / cache / filesystem / download | Strong fit; desktop APIs align with the current service contract shape. | Possible, but adds a Rust bridge layer for routine shell services. | Browser storage is not an equivalent cache/filesystem model. |
| Windows/Linux macro recorder privilege / global hook | Stronger fit for privileged desktop integration and platform-specific helpers. | Weaker fit; global hooks and privilege elevation push well beyond a browser model. | Not available for privileged recording. |
| Bootloader / reboot / restore flows | Strong fit with direct device and helper-process orchestration. | Possible, but again depends on extra native code and packaging of helpers. | Not available for parity bootloader restore flows. |
| Packaging / release implications | Heavier app size, but predictable for a feature-rich desktop utility. | Smaller distribution footprint, but higher integration risk for this repo’s native surface. | Lowest packaging cost, but not a parity target. |

## Recommendation Details

1. Keep the renderer in React/TypeScript.
2. Put all privileged behavior behind a desktop native bridge.
3. Use Electron as the initial desktop shell because it best matches the repo’s current TypeScript service boundaries and release needs.
4. Treat browser-only as a separate reduced-capability mode with explicit omissions for HID, flashing, macro recorder, bootloader, and local cache/download behavior.

## Related OpenSpec Work

This decision supports the contract and implementation work in Tasks 4-13:

- Task 4: HID bridge
- Task 5: autorefresh/device lifecycle
- Task 6: OS file dialogs and cache/filesystem services
- Task 7: VIA definition download and cache behavior
- Task 8: firmware flashing bridge
- Task 9: Windows/Linux macro recorder bridge
- Task 10: native bridge smoke tests
- Task 11: manual real-device smoke checklist
- Task 12: native matrix row updates and browser-only limitation docs
- Task 13: native smoke and matrix validation

See the change design and the migration matrix for the linked contracts and test gates.
