## Why

Full Vial parity depends on native capabilities that a browser renderer alone cannot provide. These integrations should be implemented after React contracts and fake-device tests define the expected behavior.

## What Changes

- Implement desktop native bridge for HID, firmware flashing, OS dialogs, cache/filesystem, downloads, macro recording, bootloader, and app lifecycle.
- Add native smoke tests and manual real-device checklist.
- Document browser-only limitations separately from full desktop parity.

## Capabilities

### New Capabilities

- `native-integrations`: Native desktop bridge implementations and hardware smoke gates for full React parity.

### Modified Capabilities

- None.

## Impact

- Source anchors: `hidproxy.py`, `vial_device.py`, `autorefresh`, `editor/firmware_flasher.py`, `macro/macro_recorder_windows.py`, `macro/macro_recorder_linux.py`, `linux_keystroke_recorder.py`, `main_window.py` file/network/cache actions.
- React/native targets: desktop bridge package or shell-specific integration selected by `build-react-shell-native-contracts`.
