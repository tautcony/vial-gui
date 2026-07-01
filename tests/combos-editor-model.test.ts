import { describe, expect, it, vi } from "vitest";

import { createKeycodeRegistry } from "../src/core/keycodes";
import type { FiveKeycodeEntry } from "../src/core/protocol/dynamicEntries";
import {
  comboEntryWithKeycode,
  comboEntryWithMaskedInner,
  comboTabLabels,
  isBasicInnerKeycode,
  loadCombosEditorState,
  type CombosEditorService,
} from "../src/features/combos";

function service(entries: readonly FiveKeycodeEntry[]): CombosEditorService {
  return {
    count: vi.fn().mockResolvedValue(entries.length),
    readEntry: vi.fn(async (index: number) => entries[index]!),
    writeEntry: vi.fn().mockResolvedValue(undefined),
  };
}

describe("combos editor model", () => {
  it("loads all combo entries from the service", async () => {
    const keyboard = service([
      [4, 5, 6, 7, 8],
      [8, 9, 10, 11, 12],
    ]);

    const loaded = await loadCombosEditorState(keyboard);

    expect(loaded.entryCount).toBe(2);
    expect(loaded.entries).toEqual([
      [4, 5, 6, 7, 8],
      [8, 9, 10, 11, 12],
    ]);
    expect(keyboard.readEntry).toHaveBeenCalledWith(0);
    expect(keyboard.readEntry).toHaveBeenCalledWith(1);
  });

  it("labels combo tabs from one", () => {
    expect(
      comboTabLabels([
        [4, 5, 6, 7, 8],
        [8, 9, 10, 11, 12],
      ]),
    ).toEqual([
      { index: 0, label: "1" },
      { index: 1, label: "2" },
    ]);
  });

  it("updates normal slots and masked inner slots", () => {
    expect(comboEntryWithKeycode([4, 5, 6, 7, 8], 4, 29)).toEqual([4, 5, 6, 7, 29]);
    expect(comboEntryWithMaskedInner([4, 5, 6, 0x0204, 8], 3, 0x0007)).toEqual([4, 5, 6, 0x0207, 8]);
  });

  it("limits masked inner picker options to basic keycodes", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16, tapDanceCount: 2 });

    expect(isBasicInnerKeycode(registry, "KC_A", registry.findByQmkId("KC_A")!)).toBe(true);
    expect(isBasicInnerKeycode(registry, "LSFT(kc)", registry.findByQmkId("LSFT(kc)")!)).toBe(false);
    expect(isBasicInnerKeycode(registry, "MO(1)", registry.findByQmkId("MO(1)")!)).toBe(false);
  });
});
