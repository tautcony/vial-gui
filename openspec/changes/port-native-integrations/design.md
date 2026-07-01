## Overview

Native integrations implement the service interfaces defined by the shell change. The renderer stays React/TypeScript; privileged and OS-specific behavior stays outside components.

## Integration Areas

- HID enumeration/open/send/receive/close for Vial keyboard, bootloader, and dummy devices.
- Platform autorefresh/device-change lifecycle.
- OS file dialogs for layout JSON, VIA JSON, dummy JSON, and firmware files.
- Cache directory and VIA definitions download.
- Firmware flashing with progress, log, completion, error, retries, and optional keymap restore.
- Windows and Linux macro recorder behavior.
- Reboot to bootloader and real-device restore flows.

## Test Plan

- CI fake tests remain separate from native bridge tests.
- Native smoke tests cover service startup and stubs without hardware where possible.
- Manual real-device checklist covers connect, read keymap, change key, save layout, restore layout, lock/unlock, and reboot-to-bootloader.

## Decision Point

Before implementation, compare Electron, Tauri, and any existing packaging constraints against HID library support, firmware flashing execution, cross-platform macro recorder requirements, and release packaging.

Decision recorded in `docs/react-migration/native-runtime-decision.md`: React renderer + desktop native bridge, with Electron as the recommended desktop host and browser-only mode treated as reduced capability.

Task 4-13 should follow the native contracts, smoke tests, and manual checklist already defined in this change.
