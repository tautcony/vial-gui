// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { LightingEditor, type LightingEditorService } from "../src/features/lighting";

interface MockLightingService extends LightingEditorService {
  getQmkRgblightBrightness: ReturnType<typeof vi.fn>;
  getQmkRgblightEffect: ReturnType<typeof vi.fn>;
  getQmkRgblightEffectSpeed: ReturnType<typeof vi.fn>;
  getQmkRgblightColor: ReturnType<typeof vi.fn>;
  setQmkRgblightBrightness: ReturnType<typeof vi.fn>;
  setQmkRgblightEffect: ReturnType<typeof vi.fn>;
  setQmkRgblightEffectSpeed: ReturnType<typeof vi.fn>;
  setQmkRgblightColor: ReturnType<typeof vi.fn>;
  getQmkBacklightBrightness: ReturnType<typeof vi.fn>;
  getQmkBacklightEffect: ReturnType<typeof vi.fn>;
  setQmkBacklightBrightness: ReturnType<typeof vi.fn>;
  setQmkBacklightEffect: ReturnType<typeof vi.fn>;
  getVialRgbInfo: ReturnType<typeof vi.fn>;
  getVialRgbSupportedEffects: ReturnType<typeof vi.fn>;
  getVialRgbMode: ReturnType<typeof vi.fn>;
  setVialRgbMode: ReturnType<typeof vi.fn>;
  save: ReturnType<typeof vi.fn>;
}

function service(): MockLightingService {
  return {
    getQmkRgblightBrightness: vi.fn(async () => 100),
    getQmkRgblightEffect: vi.fn(async () => 1),
    getQmkRgblightEffectSpeed: vi.fn(async () => 40),
    getQmkRgblightColor: vi.fn(async () => [10, 20] as const),
    setQmkRgblightBrightness: vi.fn(async () => undefined),
    setQmkRgblightEffect: vi.fn(async () => undefined),
    setQmkRgblightEffectSpeed: vi.fn(async () => undefined),
    setQmkRgblightColor: vi.fn(async () => undefined),
    getQmkBacklightBrightness: vi.fn(async () => 80),
    getQmkBacklightEffect: vi.fn(async () => 0),
    setQmkBacklightBrightness: vi.fn(async () => undefined),
    setQmkBacklightEffect: vi.fn(async () => undefined),
    getVialRgbInfo: vi.fn(async () => ({ protocolVersion: 1, maximumBrightness: 128 })),
    getVialRgbSupportedEffects: vi.fn(async () => [2, 6, 2, 999]),
    getVialRgbMode: vi.fn(async () => ({ mode: 2, speed: 50, hsv: [30, 60, 90] as const })),
    setVialRgbMode: vi.fn(async () => undefined),
    save: vi.fn(async () => undefined)
  };
}

describe("LightingEditor", () => {
  afterEach(() => {
    cleanup();
  });

  it("loads enabled QMK rgblight controls and writes brightness, effect, speed, and color immediately", async () => {
    const keyboard = service();

    render(<LightingEditor service={keyboard} capabilities={{ qmkRgblight: true }} />);

    expect(await screen.findByRole("group", { name: "QMK RGBLight" })).toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "QMK Backlight" })).not.toBeInTheDocument();
    expect(screen.queryByRole("group", { name: "VialRGB" })).not.toBeInTheDocument();

    fireEvent.change(screen.getByTestId("qmk-rgblight-brightness"), { target: { value: "201" } });
    await waitFor(() => expect(keyboard.setQmkRgblightBrightness).toHaveBeenCalledWith(201));

    fireEvent.change(screen.getByTestId("qmk-rgblight-effect"), { target: { value: "6" } });
    await waitFor(() => expect(keyboard.setQmkRgblightEffect).toHaveBeenCalledWith(6));
    expect(screen.queryByTestId("qmk-rgblight-hue")).not.toBeInTheDocument();

    fireEvent.change(screen.getByTestId("qmk-rgblight-effect"), { target: { value: "1" } });
    await waitFor(() => expect(screen.getByTestId("qmk-rgblight-hue")).toBeInTheDocument());

    fireEvent.change(screen.getByTestId("qmk-rgblight-speed"), { target: { value: "77" } });
    await waitFor(() => expect(keyboard.setQmkRgblightEffectSpeed).toHaveBeenCalledWith(77));

    fireEvent.change(screen.getByTestId("qmk-rgblight-hue"), { target: { value: "11" } });
    await waitFor(() => expect(keyboard.setQmkRgblightColor).toHaveBeenCalledWith(11, 20));

    fireEvent.change(screen.getByTestId("qmk-rgblight-saturation"), { target: { value: "22" } });
    await waitFor(() => expect(keyboard.setQmkRgblightColor).toHaveBeenCalledWith(11, 22));
  });

  it("loads enabled QMK backlight controls and writes brightness and effect immediately", async () => {
    const keyboard = service();

    render(<LightingEditor service={keyboard} capabilities={{ qmkBacklight: true }} />);

    expect(await screen.findByRole("group", { name: "QMK Backlight" })).toBeInTheDocument();
    fireEvent.change(screen.getByTestId("qmk-backlight-brightness"), { target: { value: "123" } });
    await waitFor(() => expect(keyboard.setQmkBacklightBrightness).toHaveBeenCalledWith(123));

    fireEvent.click(screen.getByTestId("qmk-backlight-effect"));
    await waitFor(() => expect(keyboard.setQmkBacklightEffect).toHaveBeenCalledWith(1));
  });

  it("filters VialRGB supported effects and writes mode, speed, hsv, and save", async () => {
    const keyboard = service();

    render(<LightingEditor service={keyboard} capabilities={{ vialRgb: true }} />);

    const vialRgb = await screen.findByRole("group", { name: "VialRGB" });
    const effect = screen.getByTestId("vial-rgb-effect");
    expect(within(effect).getByRole("option", { name: "Solid Color" })).toBeInTheDocument();
    expect(within(effect).getByRole("option", { name: "Breathing" })).toBeInTheDocument();
    expect(within(effect).getByRole("option", { name: "Effect 999" })).toBeInTheDocument();
    expect(within(effect).getAllByRole("option")).toHaveLength(3);
    expect(vialRgb).toBeInTheDocument();

    fireEvent.change(effect, { target: { value: "6" } });
    await waitFor(() => expect(keyboard.setVialRgbMode).toHaveBeenCalledWith(6, 50, [30, 60, 90]));

    fireEvent.change(screen.getByTestId("vial-rgb-speed"), { target: { value: "99" } });
    await waitFor(() => expect(keyboard.setVialRgbMode).toHaveBeenCalledWith(6, 99, [30, 60, 90]));

    fireEvent.change(screen.getByTestId("vial-rgb-hue"), { target: { value: "33" } });
    await waitFor(() => expect(keyboard.setVialRgbMode).toHaveBeenCalledWith(6, 99, [33, 60, 90]));

    fireEvent.change(screen.getByTestId("vial-rgb-saturation"), { target: { value: "44" } });
    await waitFor(() => expect(keyboard.setVialRgbMode).toHaveBeenCalledWith(6, 99, [33, 44, 90]));

    fireEvent.change(screen.getByTestId("vial-rgb-value"), { target: { value: "55" } });
    await waitFor(() => expect(keyboard.setVialRgbMode).toHaveBeenCalledWith(6, 99, [33, 44, 55]));

    fireEvent.click(screen.getByRole("button", { name: "Save" }));
    await waitFor(() => expect(keyboard.save).toHaveBeenCalledOnce());
  });

  it("renders unavailable state and does not load when no lighting capability is enabled", async () => {
    const keyboard = service();

    render(<LightingEditor service={keyboard} capabilities={{}} />);

    expect(await screen.findByText("Lighting controls are unavailable.")).toBeInTheDocument();
    expect(keyboard.getQmkRgblightBrightness).not.toHaveBeenCalled();
    expect(keyboard.getQmkBacklightBrightness).not.toHaveBeenCalled();
    expect(keyboard.getVialRgbInfo).not.toHaveBeenCalled();
  });
});
