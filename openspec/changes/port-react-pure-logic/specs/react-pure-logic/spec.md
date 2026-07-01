## ADDED Requirements

### Requirement: Pure TypeScript Logic Parity

The React migration SHALL provide pure TypeScript modules for Python behavior that does not require UI or native I/O.

#### Scenario: Protocol constants are ported

- **WHEN** a protocol command or feature flag from `src/main/python/protocol/constants.py` is used
- **THEN** the TypeScript constant SHALL match the Python numeric value
- **AND** tests SHALL cover representative command packing and unpacking

#### Scenario: Macro serialization is ported

- **WHEN** a macro action list is serialized or deserialized
- **THEN** the TypeScript output SHALL match the Python v1/v2 macro byte behavior
- **AND** save/restore and optimizer behavior SHALL preserve the legacy assertions

#### Scenario: Layout option packing is ported

- **WHEN** layout choices are packed or unpacked
- **THEN** boolean and select choices SHALL preserve Python bit positions and reverse packing behavior

#### Scenario: Keycode display data is ported

- **WHEN** a keycode is resolved, labeled, masked, serialized, or displayed with a locale override
- **THEN** the TypeScript result SHALL match the corresponding Python behavior for supported protocol versions
