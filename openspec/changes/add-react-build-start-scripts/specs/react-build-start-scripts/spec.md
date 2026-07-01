## ADDED Requirements

### Requirement: React app dev startup

The project SHALL provide an npm script that starts the React migration app in a browser development server.

#### Scenario: Start dev server

- **WHEN** a developer runs `npm run dev`
- **THEN** the command SHALL start a Vite development server for the React renderer
- **AND** the app SHALL mount the React shell without requiring a desktop native bridge.

### Requirement: React app production build

The project SHALL provide an npm script that builds a production renderer bundle.

#### Scenario: Build production assets

- **WHEN** a developer runs `npm run build`
- **THEN** TypeScript validation SHALL run
- **AND** Vite SHALL emit production assets into a build output directory.

### Requirement: Preview built app

The project SHALL provide npm scripts for serving the built renderer locally.

#### Scenario: Preview production assets

- **WHEN** a developer runs `npm run preview` or `npm run start`
- **THEN** Vite SHALL serve the production build output locally.

### Requirement: Browser reduced-capability startup

The browser startup path SHALL make reduced native capability explicit in implementation and documentation.

#### Scenario: No desktop bridge is available

- **WHEN** the renderer starts through the browser dev server
- **THEN** it SHALL use browser-safe test/fake services or no-op native services
- **AND** it SHALL NOT claim support for real HID, firmware flashing, bootloader handoff, privileged macro recording, OS dialogs, or native cache/download behavior.
