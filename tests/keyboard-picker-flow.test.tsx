// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { useMemo, useState } from "react";

import { createKey, type KleKey } from "../src/core/layout/kleSerial";
import { createKeycodeRegistry, type KeycodeInfo, type KeycodeRegistry } from "../src/core/keycodes";
import { germanKeymap, KeycodeDisplay } from "../src/core/keymaps";
import { KeyboardView, type KeyboardKeySelection, type KeyboardViewKey } from "../src/features/keyboard";
import {
  AnyKeycodeDialog,
  KeycodePicker,
  type AnyKeycodeDialogAcceptPayload,
  type KeycodePickerSelection,
} from "../src/features/keycodes";

interface ElementWithAttributeAndBounds {
  getAttribute(name: string): string | null;
  getBoundingClientRect(): unknown;
}

interface FlowHarnessProps {
  keys?: readonly KeyboardViewKey[];
  registry?: KeycodeRegistry;
  display?: KeycodeDisplay;
  zoom?: number;
  filterForSelection?: (selection: KeyboardKeySelection | null) => (qmkId: string, info: KeycodeInfo) => boolean;
  onPickerSelect?: (selection: KeycodePickerSelection) => void;
  onAnyAccept?: (payload: AnyKeycodeDialogAcceptPayload) => void;
}

function key(overrides: Partial<KleKey> = {}): KleKey {
  return { ...createKey(), ...overrides };
}

function registry(): KeycodeRegistry {
  return createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16, tapDanceCount: 0 });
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

function FlowHarness({
  keys,
  registry: keycodes = registry(),
  display,
  zoom,
  filterForSelection,
  onPickerSelect,
  onAnyAccept,
}: FlowHarnessProps) {
  const [selected, setSelected] = useState<KeyboardKeySelection | null>(null);
  const [dialogOpen, setDialogOpen] = useState(false);
  const viewKeys = useMemo(
    () =>
      keys ?? [
        ...(display
          ? [
              { id: "target-a", key: key(), qmkId: "KC_A", registry: keycodes, display },
              { id: "target-y", key: key({ x: 1.25 }), qmkId: "KC_Y", registry: keycodes, display },
            ]
          : [
              { id: "target-a", key: key(), qmkId: "KC_A", registry: keycodes },
              { id: "target-y", key: key({ x: 1.25 }), qmkId: "KC_Y", registry: keycodes },
            ]),
      ],
    [display, keycodes, keys]
  );
  const filter = filterForSelection?.(selected);
  const pickerProps = {
    registry: keycodes,
    ...(display ? { display } : {}),
    ...(filter ? { filter } : {}),
    ...(onPickerSelect ? { onSelect: onPickerSelect } : {}),
    targetId: selected?.keyId ?? null,
  };
  const keyboardProps = {
    keys: viewKeys,
    ...(zoom !== undefined ? { zoom } : {}),
    selectedKeyId: selected?.keyId ?? null,
    onKeySelect: setSelected,
  };

  function acceptAny(payload: AnyKeycodeDialogAcceptPayload): void {
    onAnyAccept?.(payload);
    setDialogOpen(false);
  }

  return (
    <>
      <KeyboardView {...keyboardProps} />
      <KeycodePicker {...pickerProps} />
      <button type="button" onClick={() => setDialogOpen(true)}>
        Any
      </button>
      <AnyKeycodeDialog registry={keycodes} open={dialogOpen} onAccept={acceptAny} onClose={() => setDialogOpen(false)} />
    </>
  );
}

describe("Keyboard picker user flows", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("selects a keyboard target and assigns the picked keycode to the same target", () => {
    const keycodes = registry();
    const onPickerSelect = vi.fn<(selection: KeycodePickerSelection) => void>();
    render(
      <FlowHarness
        registry={keycodes}
        keys={[{ id: "key-1", key: key(), qmkId: "KC_NO", registry: keycodes }]}
        filterForSelection={() => (qmkId) => qmkId === "KC_B"}
        onPickerSelect={onPickerSelect}
      />
    );
    setViewportBounds(10, 20);

    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 16, clientY: 26 });
    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));
    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_B"));

    expect(onPickerSelect).toHaveBeenCalledWith({
      targetId: "key-1",
      qmkId: "KC_B",
      value: keycodes.resolve("KC_B"),
    });
  });

  it("limits masked inner editing to basic inner keycodes and selects KC_A", () => {
    const keycodes = registry();
    const onPickerSelect = vi.fn<(selection: KeycodePickerSelection) => void>();
    render(
      <FlowHarness
        registry={keycodes}
        keys={[{ id: "masked", key: key({ width: 2, height: 2, width2: 2, height2: 2 }), masked: true, qmkId: "LSFT(KC_B)", registry: keycodes }]}
        filterForSelection={(selection) => (qmkId, info) =>
          selection?.masked === true && info.qmkId === qmkId && /^KC_[A-Z]$/.test(qmkId)}
        onPickerSelect={onPickerSelect}
      />
    );
    setViewportBounds();

    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 8, clientY: 9 });
    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));

    expect(screen.getByRole("tab", { name: "Basic" })).toBeInTheDocument();
    expect(screen.getByTestId("keycode-picker-key-KC_A")).toBeInTheDocument();
    expect(screen.getByTestId("keycode-picker-key-KC_B")).toBeInTheDocument();
    expect(screen.queryByTestId("keycode-picker-key-KC_ENTER")).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Layers" })).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_A"));

    expect(onPickerSelect).toHaveBeenCalledWith({
      targetId: "masked",
      qmkId: "KC_A",
      value: keycodes.resolve("KC_A"),
    });
  });

  it("uses German override labels for keyboard keys and picker buttons", () => {
    const keycodes = registry();
    const display = new KeycodeDisplay(keycodes, germanKeymap);
    render(
      <FlowHarness
        registry={keycodes}
        display={display}
        keys={[{ id: "de-y", key: key(), qmkId: "KC_Y", registry: keycodes, display }]}
        filterForSelection={() => (qmkId) => qmkId === "KC_Y"}
      />
    );

    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));
    expect(screen.getByTestId("keyboard-key-de-y-label")).toHaveTextContent("Z");
    expect(screen.getByTestId("keyboard-key-de-y")).toHaveAttribute("data-overridden", "true");
    expect(screen.getByTestId("keycode-picker-key-KC_Y")).toHaveTextContent("Z");
  });

  it("hides disallowed keycodes and empty tabs after the keyboard selection applies a picker filter", () => {
    const keycodes = registry();
    render(
      <FlowHarness
        registry={keycodes}
        keys={[{ id: "basic-only", key: key(), qmkId: "KC_NO", registry: keycodes }]}
        filterForSelection={(selection) => (qmkId) => selection?.keyId === "basic-only" && qmkId === "KC_A"}
      />
    );
    setViewportBounds();

    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 6, clientY: 6 });
    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));

    expect(screen.getByTestId("keycode-picker-key-KC_A")).toBeInTheDocument();
    expect(screen.queryByTestId("keycode-picker-key-KC_B")).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Layers" })).not.toBeInTheDocument();
    expect(screen.queryByRole("tab", { name: "Macro" })).not.toBeInTheDocument();
  });

  it("keeps zoomed keyboard hit testing aligned with picker target selection", () => {
    const keycodes = registry();
    const onPickerSelect = vi.fn<(selection: KeycodePickerSelection) => void>();
    render(
      <FlowHarness
        registry={keycodes}
        zoom={2}
        keys={[
          { id: "zoomed", key: key(), qmkId: "KC_A", registry: keycodes },
        ]}
        filterForSelection={() => (qmkId) => qmkId === "KC_A"}
        onPickerSelect={onPickerSelect}
      />
    );
    setViewportBounds();

    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 10, clientY: 10 });
    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));
    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_A"));

    expect(onPickerSelect).toHaveBeenCalledWith({
      targetId: "zoomed",
      qmkId: "KC_A",
      value: keycodes.resolve("KC_A"),
    });
  });

  it("accepts a valid any-keycode expression in the same keyboard picker flow", () => {
    const keycodes = registry();
    const onAnyAccept = vi.fn<(payload: AnyKeycodeDialogAcceptPayload) => void>();
    render(<FlowHarness registry={keycodes} onAnyAccept={onAnyAccept} />);
    setViewportBounds();

    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 6, clientY: 6 });
    fireEvent.click(screen.getByRole("button", { name: "Any" }));
    fireEvent.change(screen.getByLabelText("Expression"), { target: { value: "LSFT(KC_A)" } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(onAnyAccept).toHaveBeenCalledWith({
      expression: "LSFT(KC_A)",
      qmkId: "LSFT(KC_A)",
      value: keycodes.resolve("QK_LSFT") | keycodes.resolve("KC_A"),
    });
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });
});
