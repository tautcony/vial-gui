## Overview

The shell coordinates device lifecycle and exposes editor slots. It must not contain protocol serialization details. Native functions are hidden behind typed service interfaces with fake implementations for tests and real implementations later.

## State Model

- Device list, selected device, loading/error states.
- Keyboard metadata, feature flags, layer count, layout definition.
- Editor validity and tab visibility.
- Settings: window geometry, theme, keymap override.
- Lock/unlock/security state.

## Native Bridge Contract

- HID enumerate/open/send/receive/close.
- File open/save dialogs.
- Cache path read/write and VIA definition downloads.
- Firmware flashing and progress callbacks.
- Macro recorder start/stop and keystroke events.
- Reboot/bootloader operations.

## Test Plan

- Menu parity for File, Security, Keyboard Layout, Theme, and About actions.
- Device selector and refresh behavior.
- No-device and Linux udev hint behavior where applicable.
- Theme persistence and restart warning.
- About dialogs and security action flows using fake services.
