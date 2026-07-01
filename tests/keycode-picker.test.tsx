// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createKeycodeRegistry } from "../src/core/keycodes";
import { germanKeymap, KeycodeDisplay } from "../src/core/keymaps";
import { KeycodePicker, type KeycodePickerSelection } from "../src/features/keycodes";

describe("KeycodePicker", () => {
  afterEach(() => {
    cleanup();
  });

  it("renders tabs and hides tabs made empty by filters", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    render(<KeycodePicker registry={registry} defaultOpen filter={(qmkId) => qmkId === "KC_A"} />);

    expect(screen.getByRole("tab", { name: "Basic" })).toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Layers" })).not.toBeInTheDocument();
    expect(screen.getByTestId("keycode-picker-key-KC_A")).toBeInTheDocument();
  });

  it("calls onSelect with qmk id, value, and target id", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    const onSelect = vi.fn<(selection: KeycodePickerSelection) => void>();
    render(<KeycodePicker registry={registry} defaultOpen targetId="key-1" filter={(qmkId) => qmkId === "KC_A"} onSelect={onSelect} />);

    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_A"));

    expect(onSelect).toHaveBeenCalledWith({ qmkId: "KC_A", value: registry.resolve("KC_A"), targetId: "key-1" });
  });

  it("closes the tray when the target changes and reports the old close", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    const onOpenChange = vi.fn<(open: boolean) => void>();
    const { rerender } = render(
      <KeycodePicker registry={registry} defaultOpen targetId="key-1" onOpenChange={onOpenChange} />
    );

    expect(screen.getByTestId("keycode-picker-tray")).toBeInTheDocument();

    rerender(<KeycodePicker registry={registry} targetId="key-2" onOpenChange={onOpenChange} />);

    expect(screen.queryByTestId("keycode-picker-tray")).not.toBeInTheDocument();
    expect(onOpenChange).toHaveBeenLastCalledWith(false);
  });

  it("supports controlled tray open and close callbacks", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    const onOpenChange = vi.fn<(open: boolean) => void>();
    render(<KeycodePicker registry={registry} open={false} onOpenChange={onOpenChange} />);

    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));

    expect(onOpenChange).toHaveBeenCalledWith(true);
    expect(screen.queryByTestId("keycode-picker-tray")).not.toBeInTheDocument();
  });

  it("renders locale override labels through KeycodeDisplay", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    const display = new KeycodeDisplay(registry, germanKeymap);
    render(<KeycodePicker registry={registry} display={display} defaultOpen filter={(qmkId) => qmkId === "KC_Y"} />);

    expect(screen.getByTestId("keycode-picker-key-KC_Y")).toHaveTextContent("Z");
  });

  it("renders aliases as alternatives on the primary button", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16 });
    render(<KeycodePicker registry={registry} defaultOpen filter={(qmkId) => qmkId === "KC_ESCAPE"} />);

    expect(screen.getByTestId("keycode-picker-key-KC_ESCAPE")).toBeInTheDocument();
    expect(screen.queryByTestId("keycode-picker-key-KC_ESC")).not.toBeInTheDocument();
    expect(screen.getByTestId("keycode-picker-key-KC_ESCAPE-alternatives")).toHaveTextContent("KC_ESC");
  });
});
