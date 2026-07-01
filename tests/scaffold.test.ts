import { describe, expect, it } from "vitest";

describe("Vitest scaffold", () => {
  it("runs pure TypeScript tests in the Node environment", () => {
    expect("document" in globalThis).toBe(false);
  });
});
