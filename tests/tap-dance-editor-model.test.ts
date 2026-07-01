import { describe, expect, it, vi } from "vitest";

import type { FiveKeycodeEntry } from "../src/core/protocol/dynamicEntries";
import {
  loadTapDanceEditorState,
  tapDanceDirtyTabs,
  tapDanceEntryWithKeycode,
  tapDanceEntryWithTimeout,
  tapDanceTabLabels,
  type TapDanceEditorService,
} from "../src/features/tapDance";

function service(entries: readonly FiveKeycodeEntry[]): TapDanceEditorService {
  return {
    count: vi.fn().mockResolvedValue(entries.length),
    readEntry: vi.fn(async (index: number) => entries[index]!),
    writeEntry: vi.fn().mockResolvedValue(undefined),
  };
}

describe("tap dance editor model", () => {
  it("loads all tap dance entries from the service", async () => {
    const keyboard = service([
      [4, 5, 6, 7, 200],
      [8, 9, 10, 11, 300],
    ]);

    const loaded = await loadTapDanceEditorState(keyboard);

    expect(loaded.entryCount).toBe(2);
    expect(loaded.entries).toEqual([
      [4, 5, 6, 7, 200],
      [8, 9, 10, 11, 300],
    ]);
    expect(keyboard.readEntry).toHaveBeenCalledWith(0);
    expect(keyboard.readEntry).toHaveBeenCalledWith(1);
  });

  it("tracks dirty state only from timeout differences", () => {
    const saved: FiveKeycodeEntry[] = [
      [4, 5, 6, 7, 200],
      [8, 9, 10, 11, 300],
    ];
    const edited: FiveKeycodeEntry[] = [
      [4, 5, 6, 7, 201],
      [8, 99, 10, 11, 300],
    ];

    expect(tapDanceDirtyTabs(edited, saved)).toEqual([true, false]);
    expect(tapDanceTabLabels(edited, saved)).toEqual([
      { index: 0, label: "0*", dirty: true },
      { index: 1, label: "1", dirty: false },
    ]);
  });

  it("updates key slots and clamps timeout drafts", () => {
    expect(tapDanceEntryWithKeycode([4, 5, 6, 7, 200], 2, 29)).toEqual([4, 5, 29, 7, 200]);
    expect(tapDanceEntryWithTimeout([4, 5, 6, 7, 200], 10001)).toEqual([4, 5, 6, 7, 10000]);
    expect(tapDanceEntryWithTimeout([4, 5, 6, 7, 200], -1)).toEqual([4, 5, 6, 7, 0]);
  });
});
