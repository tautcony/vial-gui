import { describe, expect, it } from "vitest";

import { createFakeNativeBridge } from "../../src/test/nativeBridge";

describe("shell/native bridge smoke", () => {
  it("starts the macro recorder stub without entering fake-device coverage", async () => {
    const native = createFakeNativeBridge();

    const events: unknown[] = [];
    const session = await native.macroRecorder.start((event) => events.push(event));
    await session.stop();
    await native.macroRecorder.stop();

    expect(session.isRecording).toBe(true);
    expect(events).toEqual([
      expect.objectContaining({
        type: "text",
        text: "",
        timestampMs: 0
      })
    ]);
  });
});
