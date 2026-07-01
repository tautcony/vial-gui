## Why

The React migration project currently has tests and type-checking, but no runnable web entrypoint or build/start scripts. This blocks developers from launching the migrated shell locally and from producing a production renderer bundle.

## What Changes

- Add a Vite-based React renderer entrypoint for local development, production build, and static preview.
- Add npm scripts for `dev`, `build`, `start`, and `preview` while preserving existing test and type-check scripts.
- Add minimal browser-safe runtime wiring so the app can start without a desktop native bridge.
- Add validation that the scripts type-check, build, and keep existing native/fake tests passing.

## Capabilities

### New Capabilities

- `react-build-start-scripts`: Defines the required scripts and browser renderer entrypoint for starting and building the React migration app.

### Modified Capabilities

- None.

## Impact

- Affected source areas: `package.json`, TypeScript/Vite config, web entry HTML, React renderer bootstrap, and startup styling.
- PyQt anchors: `src/main/python/main.py` and `src/main/python/webmain.py` remain the legacy startup references; this change only adds the React renderer startup path.
- Dependencies: adds Vite and its React plugin for development/build tooling.
- Native bridge implication: full desktop parity still requires the previously documented native bridge; this web start path runs in reduced browser capability mode.
