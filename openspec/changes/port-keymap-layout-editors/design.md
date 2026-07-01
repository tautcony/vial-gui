## Overview

The Keymap editor coordinates selected key state, current layer, keyboard renderer events, keycode picker output, and protocol write services. The Layout editor owns option choice state and preview updates. Shared binary and packing behavior should come from pure modules.

## Keymap Design

- Hook: `useKeymapEditor` for selected key, layer, matrix/encoder write dispatch, select-next, save/restore state.
- Component: `KeymapEditor.tsx` for renderer, layer buttons, zoom controls, and picker tray integration.
- Service: keyboard API injected from fake/native device service.

## Layout Design

- Pure option packing in `src/core/layout/options.ts`.
- Component choice controls for boolean and select options.
- Preview updates by recomputing effective layout keys.

## Test Plan

- Fake-device tests for selecting a matrix key and writing expected numeric code.
- Masked key editing only accepts basic inner keycodes.
- Layer switching redraws labels and writes per-layer keycodes.
- Encoder writes are covered separately from matrix writes.
- Layout option packing matches Python and writes to device.
