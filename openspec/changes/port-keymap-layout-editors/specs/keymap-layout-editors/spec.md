## ADDED Requirements

### Requirement: Keymap Editor Parity

The React Keymap editor SHALL preserve PyQt key editing behavior.

#### Scenario: Matrix key is changed

- **WHEN** a user selects a matrix key and chooses a keycode
- **THEN** the editor SHALL call the keyboard service with the current layer, row, column, and numeric keycode
- **AND** selection SHALL advance according to PyQt select-next behavior

#### Scenario: Layer is switched

- **WHEN** the user switches layers
- **THEN** displayed labels SHALL reflect keycodes for the selected layer

### Requirement: Layout Editor Parity

The React Layout editor SHALL preserve PyQt layout option behavior.

#### Scenario: Layout choices are changed

- **WHEN** a boolean or select layout choice changes
- **THEN** the preview SHALL update
- **AND** the packed option value SHALL match Python packing before writing to the keyboard service
