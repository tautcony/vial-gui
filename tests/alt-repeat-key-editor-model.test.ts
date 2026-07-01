import { describe, expect, it, vi } from "vitest";

import {
  packAltRepeatKeyOptions,
  type AltRepeatKeyEntry,
  type AltRepeatKeyOptions,
} from "../src/core/protocol/dynamicEntries";
import {
  altRepeatKeyEntryWithAllowedMods,
  altRepeatKeyEntryWithKeycode,
  altRepeatKeyEntryWithOption,
  altRepeatKeyTabLabels,
  loadAltRepeatKeyEditorState,
  normalizeAltRepeatKeyEntry,
  type AltRepeatKeyEditorService,
} from "../src/features/altRepeat";

function entry(overrides: Partial<AltRepeatKeyEntry> = {}): AltRepeatKeyEntry {
  return {
    keycode: 4,
    altKeycode: 5,
    allowedMods: 1,
    options: 0x08,
    ...overrides,
  };
}

function service(entries: readonly AltRepeatKeyEntry[]): AltRepeatKeyEditorService {
  return {
    count: vi.fn().mockResolvedValue(entries.length),
    readEntry: vi.fn(async (index: number) => entries[index]!),
    writeEntry: vi.fn().mockResolvedValue(undefined),
  };
}

describe("alt repeat key editor model", () => {
  it("loads and normalizes alt repeat key entries from the service", async () => {
    const keyboard = service([entry({ options: 0x0d }), entry({ keycode: 6, altKeycode: 7 })]);

    const loaded = await loadAltRepeatKeyEditorState(keyboard);

    expect(loaded.entryCount).toBe(2);
    expect(loaded.entries[0]?.options).toMatchObject({
      defaultToThisAltKey: true,
      bidirectional: false,
      ignoreModHandedness: true,
      enabled: true,
    });
    expect(keyboard.readEntry).toHaveBeenCalledWith(0);
    expect(keyboard.readEntry).toHaveBeenCalledWith(1);
  });

  it("labels alt repeat tabs from one", () => {
    expect(altRepeatKeyTabLabels([entry(), entry()])).toEqual([
      { index: 0, label: "1" },
      { index: 1, label: "2" },
    ]);
  });

  it("updates key, allowed mods, and option fields without duplicating option bit positions", () => {
    const base = normalizeAltRepeatKeyEntry(entry({ options: 0x08 }));

    expect(altRepeatKeyEntryWithKeycode(base, "keycode", 29)).toMatchObject({ keycode: 29, altKeycode: 5 });
    expect(altRepeatKeyEntryWithKeycode(base, "altKeycode", 6)).toMatchObject({ keycode: 4, altKeycode: 6 });
    expect(altRepeatKeyEntryWithAllowedMods(base, 0x1ff)).toMatchObject({ allowedMods: 0xff });

    const updated = altRepeatKeyEntryWithOption(base, "ignoreModHandedness", true);
    expect(packAltRepeatKeyOptions(updated.options as AltRepeatKeyOptions)).toBe(0x0c);
  });
});
