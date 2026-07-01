import { describe, expect, it } from "vitest";
import { createBrowserServices } from "../src/app/browserServices";

describe("browser startup services", () => {
  it("provide reduced-capability browser-safe services for Vite startup", async () => {
    const services = createBrowserServices();
    const devices = await services.hid.enumerate();

    expect(devices).toHaveLength(1);
    expect(devices[0]?.transport).toBe("fake");
    await expect(services.hid.open(devices[0]?.path ?? "")).rejects.toThrow("Browser-only mode");

    await services.native.cache.setText("via-definitions", "{}");
    await expect(services.native.cache.getText("via-definitions")).resolves.toBe("{}");
    await expect(services.native.downloads.download({ url: "https://example.test/via.json" })).rejects.toThrow(
      "Browser-only mode"
    );
  });
});
