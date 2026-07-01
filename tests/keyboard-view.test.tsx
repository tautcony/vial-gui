// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createKey, type KleKey } from "../src/core/layout/kleSerial";
import { createKeycodeRegistry } from "../src/core/keycodes";
import { germanKeymap, KeycodeDisplay } from "../src/core/keymaps";
import { KeyboardView, type KeyboardKeySelection, type KeyboardViewKey } from "../src/features/keyboard";

interface ElementWithAttributeAndBounds {
  getAttribute(name: string): string | null;
  getBoundingClientRect(): unknown;
}

function key(overrides: Partial<KleKey> = {}): KleKey {
  return { ...createKey(), ...overrides };
}

function setViewportBounds(left = 0, top = 0): void {
  const viewport = screen.getByTestId("keyboard-viewport") as unknown as ElementWithAttributeAndBounds;
  const width = Number(viewport.getAttribute("width"));
  const height = Number(viewport.getAttribute("height"));
  vi.spyOn(viewport, "getBoundingClientRect").mockReturnValue({
    x: left,
    y: top,
    left,
    top,
    right: left + width,
    bottom: top + height,
    width,
    height,
    toJSON: () => ({})
  });
}

describe("KeyboardView", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders with stable geometry dimensions independent of labels and state", () => {
    const keys: KeyboardViewKey[] = [{ id: "a", key: key(), label: "A" }];
    const { rerender } = render(<KeyboardView keys={keys} />);

    expect(screen.getByTestId("keyboard-view")).toHaveStyle({ width: "17px", height: "17px" });
    expect(screen.getByTestId("keyboard-viewport")).toHaveAttribute("width", "17");
    expect(screen.getByTestId("keyboard-viewport")).toHaveAttribute("height", "17");

    rerender(<KeyboardView keys={[{ ...keys[0]!, label: "A very long label" }]} selectedKeys={["a"]} pressedKeys={["a"]} />);

    expect(screen.getByTestId("keyboard-view")).toHaveStyle({ width: "17px", height: "17px" });
    expect(screen.getByTestId("keyboard-viewport")).toHaveAttribute("width", "17");
    expect(screen.getByTestId("keyboard-viewport")).toHaveAttribute("height", "17");
  });

  it("selects the key found by keyboard geometry hit testing", () => {
    const onKeySelect = vi.fn<(selection: KeyboardKeySelection) => void>();
    render(<KeyboardView keys={[{ id: "esc", key: key() }]} onKeySelect={onKeySelect} />);
    setViewportBounds(10, 20);

    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 16, clientY: 26 });

    expect(onKeySelect).toHaveBeenCalledWith(
      expect.objectContaining({ keyId: "esc", index: 0, masked: false })
    );
  });

  it("reports masked inner selections from geometry hit testing", () => {
    const onKeySelect = vi.fn<(selection: KeyboardKeySelection) => void>();
    render(
      <KeyboardView
        keys={[{ id: "masked", key: key({ width: 2, height: 2, width2: 2, height2: 2 }), masked: true }]}
        onKeySelect={onKeySelect}
      />
    );
    setViewportBounds();

    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 8, clientY: 9 });

    expect(onKeySelect).toHaveBeenCalledWith(expect.objectContaining({ keyId: "masked", masked: true }));
  });

  it("reflects selected, pressed, on, disabled, active, and masked states in attributes", () => {
    render(
      <KeyboardView
        keys={[
          { id: "a", key: key() },
          { id: "b", key: key({ x: 1.5 }) }
        ]}
        selectedKeys={["a"]}
        pressedKeys={["a"]}
        onKeys={["a"]}
        disabledKeys={["b"]}
        activeKeys={["b"]}
        maskedKeys={["b"]}
      />
    );

    expect(screen.getByTestId("keyboard-key-a")).toHaveAttribute("data-selected", "true");
    expect(screen.getByTestId("keyboard-key-a")).toHaveAttribute("data-pressed", "true");
    expect(screen.getByTestId("keyboard-key-a")).toHaveAttribute("data-on", "true");
    expect(screen.getByTestId("keyboard-key-b")).toHaveAttribute("data-disabled", "true");
    expect(screen.getByTestId("keyboard-key-b")).toHaveAttribute("data-active", "true");
    expect(screen.getByTestId("keyboard-key-b")).toHaveAttribute("data-masked", "true");
  });

  it("shows tooltips over keys and hides them when leaving or hovering empty space", () => {
    render(<KeyboardView keys={[{ id: "esc", key: key(), tooltip: "Escape key" }]} />);
    setViewportBounds();

    fireEvent.mouseMove(screen.getByTestId("keyboard-viewport"), { clientX: 6, clientY: 6 });
    expect(screen.getByRole("tooltip")).toHaveTextContent("Escape key");

    fireEvent.mouseMove(screen.getByTestId("keyboard-viewport"), { clientX: 1, clientY: 1 });
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();

    fireEvent.mouseMove(screen.getByTestId("keyboard-viewport"), { clientX: 6, clientY: 6 });
    expect(screen.getByRole("tooltip")).toHaveTextContent("Escape key");

    fireEvent.mouseLeave(screen.getByTestId("keyboard-viewport"));
    expect(screen.queryByRole("tooltip")).not.toBeInTheDocument();
  });

  it("renders labels from qmk ids and registry tooltips", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    render(<KeyboardView keys={[{ id: "esc", key: key(), qmkId: "KC_ESCAPE", registry }]} />);
    setViewportBounds();

    expect(screen.getByTestId("keyboard-key-esc-label")).toHaveTextContent("Esc");

    fireEvent.mouseMove(screen.getByTestId("keyboard-viewport"), { clientX: 6, clientY: 6 });
    expect(screen.getByRole("tooltip")).toHaveTextContent("KC_ESCAPE");
  });

  it("renders masked outer and inner display labels", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    render(<KeyboardView keys={[{ id: "masked", key: key(), masked: true, qmkId: "LSFT(KC_A)", registry }]} />);

    expect(screen.getByTestId("keyboard-key-masked-label")).toHaveTextContent("LSft (kc)");
    expect(screen.getByTestId("keyboard-key-masked-mask-label")).toHaveTextContent("A");
  });

  it("renders German QWERTZ overrides and marks overridden keys", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    const display = new KeycodeDisplay(registry, germanKeymap);
    render(<KeyboardView keys={[{ id: "y", key: key(), qmkId: "KC_Y", registry, display }]} />);

    expect(screen.getByTestId("keyboard-key-y-label")).toHaveTextContent("Z");
    expect(screen.getByTestId("keyboard-key-y")).toHaveAttribute("data-overridden", "true");
  });

  it("renders encoder labels and kind attributes", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    render(<KeyboardView keys={[{ id: "enc0", key: key(), kind: "encoder", qmkId: "KC_B", registry }]} />);

    expect(screen.getByTestId("keyboard-key-enc0")).toHaveAttribute("data-kind", "encoder");
    expect(screen.getByTestId("keyboard-key-enc0-label")).toHaveTextContent("B");
  });

  it("uses zoomed view dimensions and hit testing coordinates", () => {
    const onKeySelect = vi.fn<(selection: KeyboardKeySelection) => void>();
    render(<KeyboardView keys={[{ id: "scaled", key: key() }]} zoom={2} onKeySelect={onKeySelect} />);
    setViewportBounds();

    expect(screen.getByTestId("keyboard-view")).toHaveStyle({ width: "24px", height: "24px" });
    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 12, clientY: 12 });
    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 4, clientY: 4 });

    expect(onKeySelect).toHaveBeenCalledTimes(1);
    expect(onKeySelect).toHaveBeenCalledWith(expect.objectContaining({ keyId: "scaled", masked: false }));
  });
});
