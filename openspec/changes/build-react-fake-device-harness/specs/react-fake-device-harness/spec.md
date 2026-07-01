## ADDED Requirements

### Requirement: CI-Safe Fake Device Harness

The React test suite SHALL include a fake HID and virtual keyboard harness that does not require physical hardware.

#### Scenario: Fake keyboard startup

- **WHEN** the React app starts with the fake harness
- **THEN** one Vial keyboard SHALL be enumerated and selected
- **AND** its title SHALL be visible through the app shell

#### Scenario: Fake keyboard supports editor flows

- **WHEN** an editor reads or writes keymap, macro, combo, tap dance, unlock, matrix, RGB, or QMK settings data
- **THEN** the fake keyboard SHALL return deterministic protocol-compatible responses

#### Scenario: Native behavior is separated

- **WHEN** a test requires HID permissions, OS dialogs, firmware flashing, filesystem cache, or privileged macro recording
- **THEN** it SHALL use native bridge smoke tests or stubs, not the ordinary CI fake-device path
