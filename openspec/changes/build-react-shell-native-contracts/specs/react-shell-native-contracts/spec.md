## ADDED Requirements

### Requirement: React Application Shell

The React application SHALL provide user-visible shell behavior equivalent to the PyQt main window.

#### Scenario: Device lifecycle is visible

- **WHEN** devices are refreshed
- **THEN** the app SHALL show selectable devices, loading/no-device states, and tabs valid for the selected keyboard

#### Scenario: Menus preserve actions

- **WHEN** the user opens File, Security, Keyboard Layout, Theme, or About actions
- **THEN** each PyQt action SHALL exist in React or have a documented replacement in the migration matrix

### Requirement: Native Bridge Contracts

The React code SHALL access desktop-only capabilities through typed service interfaces.

#### Scenario: Desktop-only function is used

- **WHEN** code needs HID, OS dialogs, firmware flashing, filesystem/cache, downloads, bootloader, or macro recording
- **THEN** it SHALL call a native bridge service rather than directly using browser or Node globals from React components
