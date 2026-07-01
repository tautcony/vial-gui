## ADDED Requirements

### Requirement: Native Bridge Full Parity

The React migration SHALL provide native desktop implementations for capabilities that cannot be fully handled by browser-only React.

#### Scenario: HID device is opened

- **WHEN** a Vial keyboard or bootloader is selected
- **THEN** the native bridge SHALL enumerate, open, send, receive, and close HID reports compatible with the Python implementation

#### Scenario: Firmware is flashed

- **WHEN** the user selects firmware and starts flashing
- **THEN** the native bridge SHALL report logs, progress, completion, and errors
- **AND** SHALL preserve optional keymap restore behavior where supported

#### Scenario: Real device smoke test is performed

- **WHEN** native parity is claimed
- **THEN** a smoke test checklist SHALL cover connect, read keymap, change key, save layout, restore layout, lock/unlock, and reboot-to-bootloader

#### Scenario: Browser-only mode omits behavior

- **WHEN** a native capability is unavailable in browser-only mode
- **THEN** the limitation SHALL be documented outside the full desktop parity path and linked from the migration matrix
