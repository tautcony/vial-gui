// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createKey, type KleKey } from "../src/core/layout/kleSerial";
import { createKeycodeRegistry, type KeycodeRegistry } from "../src/core/keycodes";
import { germanKeymap } from "../src/core/keymaps";
import {
  KeymapEditor,
  type KeymapEditorKey,
  type KeymapEncoderLayerData,
  type KeymapKeyboardService,
  type KeymapLayerData,
} from "../src/features/keymap";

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
    toJSON: () => ({}),
  });
}

interface RenderEditorOptions {
  service?: KeymapKeyboardService;
  keys?: readonly KeymapEditorKey[];
  keymap?: readonly KeymapLayerData[];
  encoderLayout?: readonly KeymapEncoderLayerData[];
  layout?: unknown;
  layoutOptions?: number;
  uid?: string | number;
  keymapOverride?: typeof germanKeymap;
  initialZoom?: number;
  registry?: KeycodeRegistry;
  onSaveLayout?: Parameters<typeof KeymapEditor>[0]["onSaveLayout"];
  restoreLayoutPayload?: Parameters<typeof KeymapEditor>[0]["restoreLayoutPayload"];
}

function renderEditor({
  service = { setKey: vi.fn().mockResolvedValue(undefined) },
  keys,
  keymap,
  encoderLayout,
  layout,
  layoutOptions,
  uid,
  keymapOverride,
  initialZoom,
  registry = createKeycodeRegistry({ protocol: 6, layers: 2, macroCount: 16 }),
  onSaveLayout,
  restoreLayoutPayload,
}: RenderEditorOptions = {}) {
  const editorKeys: readonly KeymapEditorKey[] = keys ?? [
    { id: "k00", key: key(), row: 0, col: 0 },
    { id: "k01", key: key({ x: 1.25 }), row: 0, col: 1 },
  ];
  const editorKeymap = keymap ?? [
    [[registry.resolve("KC_A"), registry.resolve("KC_C")]],
    [[registry.resolve("KC_D"), registry.resolve("KC_E")]],
  ];

  render(
    <KeymapEditor
      service={service}
      keys={editorKeys}
      keymap={editorKeymap}
      registry={registry}
      {...(encoderLayout !== undefined ? { encoderLayout } : {})}
      {...(layout !== undefined ? { layout } : {})}
      {...(layoutOptions !== undefined ? { layoutOptions } : {})}
      {...(uid !== undefined ? { uid } : {})}
      {...(keymapOverride !== undefined ? { keymapOverride } : {})}
      {...(initialZoom !== undefined ? { initialZoom } : {})}
      {...(onSaveLayout !== undefined ? { onSaveLayout } : {})}
      {...(restoreLayoutPayload !== undefined ? { restoreLayoutPayload } : {})}
    />,
  );
  return { registry, service };
}

describe("KeymapEditor", () => {
  afterEach(() => {
    cleanup();
    vi.restoreAllMocks();
  });

  it("renders initial layer labels and switches displayed layer labels", () => {
    renderEditor();

    expect(screen.getByTestId("keymap-layer-0")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("keyboard-key-k00-label")).toHaveTextContent("A");
    expect(screen.getByTestId("keyboard-key-k01-label")).toHaveTextContent("C");

    fireEvent.click(screen.getByTestId("keymap-layer-1"));

    expect(screen.getByTestId("keymap-layer-1")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("keyboard-key-k00-label")).toHaveTextContent("D");
    expect(screen.getByTestId("keyboard-key-k01-label")).toHaveTextContent("E");
  });

  it("selects a matrix key, writes picked keycode, updates display, and selects next key", async () => {
    const service: KeymapKeyboardService = { setKey: vi.fn().mockResolvedValue(undefined) };
    const { registry } = renderEditor({ service });
    setViewportBounds();

    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 6, clientY: 6 });

    expect(screen.getByTestId("keyboard-key-k00")).toHaveAttribute("data-selected", "true");
    expect(screen.getByTestId("keycode-picker")).toHaveAttribute("data-open", "true");

    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_B"));

    await waitFor(() => {
      expect(service.setKey).toHaveBeenCalledWith(0, 0, 0, registry.resolve("KC_B"));
    });
    await waitFor(() => {
      expect(screen.getByTestId("keyboard-key-k00-label")).toHaveTextContent("B");
    });
    expect(screen.getByTestId("keyboard-key-k00")).toHaveAttribute("data-selected", "false");
    expect(screen.getByTestId("keyboard-key-k01")).toHaveAttribute("data-selected", "true");
  });

  it("does not write picker selections without an active keyboard target", () => {
    const service: KeymapKeyboardService = { setKey: vi.fn().mockResolvedValue(undefined) };
    renderEditor({ service });

    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));
    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_B"));

    expect(service.setKey).not.toHaveBeenCalled();
    expect(screen.getByTestId("keyboard-key-k00-label")).toHaveTextContent("A");
  });

  it("writes encoder keycodes through setEncoder and updates the local encoder label", async () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 2, macroCount: 16 });
    const service: KeymapKeyboardService = {
      setKey: vi.fn().mockResolvedValue(undefined),
      setEncoder: vi.fn().mockResolvedValue(undefined),
    };
    renderEditor({
      registry,
      service,
      keys: [{ id: "enc0-cw", key: key(), kind: "encoder", index: 0, direction: 1 }],
      keymap: [[[registry.resolve("KC_NO")]], [[registry.resolve("KC_NO")]]],
      encoderLayout: [
        [[registry.resolve("KC_A"), registry.resolve("KC_C")]],
        [[registry.resolve("KC_D"), registry.resolve("KC_E")]],
      ],
    });
    setViewportBounds();

    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 6, clientY: 6 });
    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_B"));

    await waitFor(() => {
      expect(service.setEncoder).toHaveBeenCalledWith(0, 0, 1, registry.resolve("KC_B"));
    });
    expect(service.setKey).not.toHaveBeenCalled();
    await waitFor(() => {
      expect(screen.getByTestId("keyboard-key-enc0-cw-label")).toHaveTextContent("B");
    });
  });

  it("preserves the masked outer wrapper when editing an inner basic keycode", async () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 2, macroCount: 16 });
    const service: KeymapKeyboardService = { setKey: vi.fn().mockResolvedValue(undefined) };
    renderEditor({
      registry,
      service,
      keys: [{ id: "masked", key: key({ width: 2, height: 2, width2: 2, height2: 2 }), row: 0, col: 0, masked: true }],
      keymap: [[[registry.resolve("QK_LSFT") | registry.resolve("KC_B")]]],
    });
    setViewportBounds();

    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 8, clientY: 9 });

    expect(screen.getByTestId("keycode-picker-key-KC_A")).toBeInTheDocument();
    expect(screen.queryByTestId("keycode-picker-key-LSFT(kc)")).not.toBeInTheDocument();
    expect(screen.queryByTestId("keycode-picker-key-MO(0)")).not.toBeInTheDocument();

    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_A"));

    const expected = registry.resolve("QK_LSFT") | registry.resolve("KC_A");
    await waitFor(() => {
      expect(service.setKey).toHaveBeenCalledWith(0, 0, 0, expected);
    });
    await waitFor(() => {
      expect(screen.getByTestId("keyboard-key-masked-label")).toHaveTextContent("LSft (kc)");
    });
    expect(screen.getByTestId("keyboard-key-masked-mask-label")).toHaveTextContent("A");
    expect(screen.getByTestId("keyboard-key-masked")).toHaveAttribute("data-selected", "true");
    expect(screen.getByTestId("keyboard-key-masked")).toHaveAttribute("data-masked", "true");
  });

  it("does not write masked inner edits when the current keycode is not a masked wrapper", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 2, macroCount: 16 });
    const service: KeymapKeyboardService = { setKey: vi.fn().mockResolvedValue(undefined) };
    renderEditor({
      registry,
      service,
      keys: [{ id: "plain-masked", key: key({ width: 2, height: 2, width2: 2, height2: 2 }), row: 0, col: 0, masked: true }],
      keymap: [[[registry.resolve("KC_B")]]],
    });
    setViewportBounds();

    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 8, clientY: 9 });
    fireEvent.click(screen.getByTestId("keycode-picker-key-KC_A"));

    expect(service.setKey).not.toHaveBeenCalled();
    expect(screen.getByTestId("keyboard-key-plain-masked-mask-label")).toHaveTextContent("");
  });

  it("switches layers, updates labels, and clears selection and mask mode", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 2, macroCount: 16 });
    renderEditor({
      registry,
      keys: [{ id: "masked", key: key({ width: 2, height: 2, width2: 2, height2: 2 }), row: 0, col: 0, masked: true }],
      keymap: [
        [[registry.resolve("QK_LSFT") | registry.resolve("KC_A")]],
        [[registry.resolve("KC_E")]],
      ],
    });
    setViewportBounds();

    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 8, clientY: 9 });
    expect(screen.getByTestId("keyboard-key-masked")).toHaveAttribute("data-selected", "true");

    fireEvent.click(screen.getByTestId("keymap-layer-1"));

    expect(screen.getByTestId("keymap-layer-1")).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByTestId("keyboard-key-masked")).toHaveAttribute("data-selected", "false");
    expect(screen.getByTestId("keyboard-key-masked-mask-label")).toHaveTextContent("");
    expect(screen.getByTestId("keycode-picker")).toHaveAttribute("data-open", "false");
    expect(screen.getByTestId("keyboard-key-masked-label")).toHaveTextContent("E");
  });

  it("steps and clamps zoom while preserving zoomed keyboard selection", () => {
    renderEditor();

    fireEvent.click(screen.getByTestId("keymap-zoom-in"));
    expect(screen.getByTestId("keymap-zoom")).toHaveTextContent("1.1");
    expect(screen.getByTestId("keyboard-viewport")).toHaveAttribute("width", "22");

    for (let i = 0; i < 10; i += 1) {
      fireEvent.click(screen.getByTestId("keymap-zoom-out"));
    }
    expect(screen.getByTestId("keymap-zoom")).toHaveTextContent("0.5");

    for (let i = 0; i < 40; i += 1) {
      fireEvent.click(screen.getByTestId("keymap-zoom-in"));
    }
    expect(screen.getByTestId("keymap-zoom")).toHaveTextContent("3.0");

    setViewportBounds();
    fireEvent.click(screen.getByTestId("keyboard-viewport"), { clientX: 18, clientY: 18 });

    expect(screen.getByTestId("keyboard-key-k00")).toHaveAttribute("data-selected", "true");
  });

  it("applies German keymap override labels to keyboard keys and picker entries", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 2, macroCount: 16 });
    renderEditor({
      registry,
      keymap: [[[registry.resolve("KC_Y")]]],
      keys: [{ id: "de-y", key: key(), row: 0, col: 0 }],
      keymapOverride: germanKeymap,
    });

    fireEvent.click(screen.getByTestId("keycode-picker-toggle"));

    expect(screen.getByTestId("keyboard-key-de-y-label")).toHaveTextContent("Z");
    expect(screen.getByTestId("keyboard-key-de-y")).toHaveAttribute("data-overridden", "true");
    expect(screen.getByTestId("keycode-picker-key-KC_Y")).toHaveTextContent("Z");
  });

  it("returns the current .vil payload through the save callback without file IO", () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 2, macroCount: 16 });
    const onSaveLayout = vi.fn();

    renderEditor({
      registry,
      uid: 1234,
      layout: [["0,0"]],
      layoutOptions: 7,
      encoderLayout: [[[registry.resolve("KC_D"), registry.resolve("KC_E")]]],
      onSaveLayout,
    });

    fireEvent.click(screen.getByTestId("keymap-save-layout"));

    expect(onSaveLayout).toHaveBeenCalledTimes(1);
    const [payload, serialized] = onSaveLayout.mock.calls[0]!;
    expect(payload).toMatchObject({
      version: 1,
      uid: 1234,
      layout: [["0,0"]],
      keymap: [
        [[registry.resolve("KC_A"), registry.resolve("KC_C")]],
        [[registry.resolve("KC_D"), registry.resolve("KC_E")]],
      ],
      encoder_layout: [[[registry.resolve("KC_D"), registry.resolve("KC_E")]]],
      layout_options: 7,
    });
    expect(JSON.parse(serialized)).toEqual(payload);
  });

  it("restores .vil keymap, encoders, and layout options through the service and updates labels", async () => {
    const registry = createKeycodeRegistry({ protocol: 6, layers: 2, macroCount: 16 });
    const service: KeymapKeyboardService = {
      setKey: vi.fn().mockResolvedValue(undefined),
      setEncoder: vi.fn().mockResolvedValue(undefined),
      setLayoutOptions: vi.fn().mockResolvedValue(undefined),
    };

    renderEditor({
      registry,
      service,
      keys: [
        { id: "k00", key: key(), row: 0, col: 0 },
        { id: "enc0-cw", key: key({ x: 1.25 }), kind: "encoder", index: 0, direction: 0 },
      ],
      keymap: [
        [[registry.resolve("KC_A")]],
        [[registry.resolve("KC_C")]],
      ],
      encoderLayout: [[[registry.resolve("KC_D"), registry.resolve("KC_E")]]],
      layoutOptions: 0,
      restoreLayoutPayload: {
        version: 1,
        layout: [["0,0"]],
        keymap: [
          [[registry.resolve("KC_B")]],
          [[registry.resolve("KC_E")]],
        ],
        encoder_layout: [[[registry.resolve("KC_C"), registry.resolve("KC_D")]]],
        layout_options: 9,
      },
    });

    await waitFor(() => {
      expect(service.setKey).toHaveBeenCalledWith(0, 0, 0, registry.resolve("KC_B"));
    });
    expect(service.setKey).toHaveBeenCalledWith(1, 0, 0, registry.resolve("KC_E"));
    expect(service.setEncoder).toHaveBeenCalledWith(0, 0, 0, registry.resolve("KC_C"));
    expect(service.setEncoder).toHaveBeenCalledWith(0, 0, 1, registry.resolve("KC_D"));
    expect(service.setLayoutOptions).toHaveBeenCalledWith(9);
    await waitFor(() => {
      expect(screen.getByTestId("keyboard-key-k00-label")).toHaveTextContent("B");
    });
    expect(screen.getByTestId("keyboard-key-enc0-cw-label")).toHaveTextContent("C");
  });
});
