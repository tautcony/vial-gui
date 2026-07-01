## ADDED Requirements

### Requirement: Migration Ledger

The project SHALL maintain a React migration matrix that links each required PyQt behavior to source files, symbols, user-visible behavior, data/protocol behavior, React targets, tests, status, and notes.

#### Scenario: Matrix row contains required audit fields

- **WHEN** a migration behavior is identified
- **THEN** the matrix row SHALL include ID, Domain, Source, Symbol, Behavior, Data/Protocol, React Target, Test, Status, and Notes
- **AND** Status SHALL be one of `pending`, `in_progress`, `ported`, `tested`, or `blocked`

#### Scenario: Behavior is not deleted when unsupported

- **WHEN** a PyQt behavior is unsupported by a browser-only or partial React target
- **THEN** the matrix row SHALL remain present
- **AND** the Notes field SHALL document the limitation, native requirement, or replacement

### Requirement: OpenSpec Implementation Gate

The project SHALL require an OpenSpec change before implementing each migration batch.

#### Scenario: Starting a migration task

- **WHEN** implementation work begins for a migration batch
- **THEN** the worker SHALL use the corresponding `openspec/changes/<change>` artifacts
- **AND** SHALL follow the `tasks.md` checklist for that change

### Requirement: Parity Status Discipline

The project SHALL not mark behavior as complete without test evidence or an explicit documented exception.

#### Scenario: Marking a row tested

- **WHEN** a matrix row status is changed to `tested`
- **THEN** the Test field SHALL identify an automated test or documented manual hardware gate
- **AND** the relevant OpenSpec task SHALL have run matrix validation
