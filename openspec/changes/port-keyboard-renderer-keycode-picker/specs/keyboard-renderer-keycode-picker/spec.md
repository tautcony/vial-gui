## ADDED Requirements

### Requirement: Keyboard Renderer Parity

The React keyboard renderer SHALL preserve PyQt keyboard geometry and interaction behavior.

#### Scenario: Key geometry is rendered

- **WHEN** a keyboard definition includes normal, rotated, split, masked, or encoder keys
- **THEN** the renderer SHALL display and hit-test the keys according to the Python geometry behavior

#### Scenario: Key states are displayed

- **WHEN** a key is active, pressed, on, disabled, or masked
- **THEN** the renderer SHALL visibly reflect that state without changing layout dimensions

### Requirement: Keycode Picker Parity

The React keycode picker SHALL preserve tabbed keycode selection and any-keycode behavior.

#### Scenario: Keycode filters are applied

- **WHEN** an editor restricts available keycodes
- **THEN** the picker SHALL show only keycodes accepted by the active filter

#### Scenario: Any-keycode input is validated

- **WHEN** the user enters an any-keycode expression
- **THEN** the dialog SHALL show the computed value and only allow acceptance when the expression decodes successfully
