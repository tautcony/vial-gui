import { describe, expect, it, vi } from "vitest";

import { packKeyOverrideOptions, type KeyOverrideEntry, type KeyOverrideOptions } from "../src/core/protocol/dynamicEntries";
import {
  keyOverrideEntryWithKeycode,
  keyOverrideEntryWithNumericField,
  keyOverrideEntryWithOption,
  keyOverrideTabLabels,
  loadKeyOverridesEditorState,
  normalizeKeyOverrideEntry,
  type KeyOverridesEditorService,
} from "../src/features/keyOverrides";

function entry(overrides: Partial<KeyOverrideEntry> = {}): KeyOverrideEntry {
  return {
    trigger: 4,
    replacement: 5,
    layers: 1,
    triggerMods: 2,
    negativeModMask: 3,
    suppressedMods: 4,
    options: 0x80,
    ...overrides,
  };
}

function service(entries: readonly KeyOverrideEntry[]): KeyOverridesEditorService {
  return {
    count: vi.fn().mockResolvedValue(entries.length),
    readEntry: vi.fn(async (index: number) => entries[index]!),
    writeEntry: vi.fn().mockResolvedValue(undefined),
  };
}

describe("key overrides editor model", () => {
  it("loads and normalizes key override entries from the service", async () => {
    const keyboard = service([entry({ options: 0x95 }), entry({ trigger: 6, replacement: 7 })]);

    const loaded = await loadKeyOverridesEditorState(keyboard);

    expect(loaded.entryCount).toBe(2);
    expect(loaded.entries[0]?.options).toMatchObject({
      activationTriggerDown: true,
      activationNegativeModUp: true,
      noReregisterTrigger: true,
      enabled: true,
    });
    expect(keyboard.readEntry).toHaveBeenCalledWith(0);
    expect(keyboard.readEntry).toHaveBeenCalledWith(1);
  });

  it("labels key override tabs from one", () => {
    expect(keyOverrideTabLabels([entry(), entry()])).toEqual([
      { index: 0, label: "1" },
      { index: 1, label: "2" },
    ]);
  });

  it("updates key, numeric, and option fields without duplicating option bit positions", () => {
    const base = normalizeKeyOverrideEntry(entry({ options: 0x80 }));

    expect(keyOverrideEntryWithKeycode(base, "trigger", 29)).toMatchObject({ trigger: 29, replacement: 5 });
    expect(keyOverrideEntryWithNumericField(base, "layers", 0x1ffff)).toMatchObject({ layers: 0xffff });
    expect(keyOverrideEntryWithNumericField(base, "triggerMods", 0x1ff)).toMatchObject({ triggerMods: 0xff });

    const updated = keyOverrideEntryWithOption(base, "activationNegativeModUp", true);
    expect(packKeyOverrideOptions(updated.options as KeyOverrideOptions)).toBe(0x84);
  });
});
