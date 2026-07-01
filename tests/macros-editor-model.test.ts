import { describe, expect, it, vi } from "vitest";

import { delay, macrosSerialize, text } from "../src/core/macro";
import {
  loadMacrosEditorState,
  macroDirtyTabs,
  macroMemoryUsed,
  serializeMacrosForDevice,
  type MacrosEditorService,
} from "../src/features/macros";

function service(buffer: Uint8Array, macroCount = 2): MacrosEditorService {
  return {
    count: vi.fn().mockResolvedValue(macroCount),
    bufferSize: vi.fn().mockResolvedValue(buffer.length),
    readBuffer: vi.fn(async (offset: number, size: number) => buffer.slice(offset, offset + size)),
    writeBuffer: vi.fn().mockResolvedValue(undefined),
  };
}

describe("macros editor model", () => {
  it("loads macro metadata and deserializes macro memory in chunks", async () => {
    const serialized = macrosSerialize([[text("A")], [delay(5)]], 2, 2);
    const buffer = new Uint8Array(16);
    buffer.set(serialized);
    const keyboard = service(buffer);

    const loaded = await loadMacrosEditorState(keyboard, 2, 4);

    expect(loaded.macroCount).toBe(2);
    expect(loaded.bufferSize).toBe(16);
    expect(loaded.macros).toEqual([[text("A")], [delay(5)]]);
    expect(keyboard.readBuffer).toHaveBeenCalledTimes(4);
  });

  it("computes dirty tabs and padded serialized device payloads", () => {
    const saved = [[text("A")], []];
    const edited = [[text("B")], []];

    expect(macroDirtyTabs(edited, saved)).toEqual([true, false]);
    expect(macroMemoryUsed(edited, 2, 2)).toBe(macrosSerialize(edited, 2, 2).length);

    const payload = serializeMacrosForDevice(edited, 2, 10, 2);
    expect(payload).toHaveLength(10);
    expect([...payload.slice(0, 3)]).toEqual([...macrosSerialize(edited, 2, 2)]);
    expect([...payload.slice(3)]).toEqual([0, 0, 0, 0, 0, 0, 0]);
  });
});
