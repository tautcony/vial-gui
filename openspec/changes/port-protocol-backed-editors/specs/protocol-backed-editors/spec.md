## ADDED Requirements

### Requirement: Protocol-Backed Editor Parity

Each protocol-backed React editor SHALL preserve the corresponding PyQt editor behavior and protocol data format.

#### Scenario: Editor loads device data

- **WHEN** an editor is valid for the selected keyboard
- **THEN** it SHALL load current device data through protocol services before rendering editable state

#### Scenario: Editor writes data

- **WHEN** the user changes or saves editor data
- **THEN** the editor SHALL call the same logical protocol operation as the Python implementation
- **AND** fake-device tests SHALL assert the written data

#### Scenario: Editor is unavailable

- **WHEN** firmware feature flags or protocol versions do not support an editor
- **THEN** the editor tab SHALL be hidden or disabled according to PyQt `valid()` behavior
