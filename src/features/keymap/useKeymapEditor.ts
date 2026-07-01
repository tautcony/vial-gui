import { useMemo, useState } from "react";

import type { KeycodeInfo, KeycodeRegistry } from "../../core/keycodes";
import { KeycodeDisplay, type KeymapOverride } from "../../core/keymaps";
import type { KleKey } from "../../core/layout/kleSerial";
import type { KeyboardKeySelection, KeyboardViewKey } from "../keyboard";
import type { KeycodeFilterPredicate, KeycodePickerSelection } from "../keycodes";
import {
  serializeVilLayoutPayload,
  validateVilLayoutPayload,
  type VilLayoutPayload,
} from "./layoutFiles";

export interface KeymapKeyboardService {
  setKey(layer: number, row: number, col: number, keycode: number): Promise<void>;
  setEncoder?(layer: number, index: number, direction: number, keycode: number): Promise<void>;
  setLayoutOptions?(value: number): Promise<void>;
}

export interface KeymapMatrixKey {
  id?: string;
  key: KleKey;
  kind?: "key";
  row: number;
  col: number;
  masked?: boolean;
}

export interface KeymapEncoderKey {
  id?: string;
  key: KleKey;
  kind: "encoder";
  index: number;
  direction: 0 | 1;
  masked?: boolean;
}

export type KeymapEditorKey = KeymapMatrixKey | KeymapEncoderKey;
export type KeymapLayerData = readonly (readonly number[])[];
export type KeymapEncoderLayerData = readonly (readonly number[])[];

export interface UseKeymapEditorOptions {
  service: KeymapKeyboardService;
  keys: readonly KeymapEditorKey[];
  keymap: readonly KeymapLayerData[];
  encoderLayout?: readonly KeymapEncoderLayerData[];
  layout?: unknown;
  layoutOptions?: number;
  uid?: string | number;
  registry: KeycodeRegistry;
  keymapOverride?: KeymapOverride;
  initialLayer?: number;
  initialZoom?: number;
}

export interface KeymapEditorMatrixTarget {
  id: string;
  kind: "key";
  index: number;
  row: number;
  col: number;
  masked: boolean;
}

export interface KeymapEditorEncoderTarget {
  id: string;
  kind: "encoder";
  index: number;
  encoderIndex: number;
  direction: 0 | 1;
  masked: boolean;
}

export type KeymapEditorTarget = KeymapEditorMatrixTarget | KeymapEditorEncoderTarget;

export interface UseKeymapEditorState {
  currentLayer: number;
  display: KeycodeDisplay;
  keycodeFilter: KeycodeFilterPredicate | undefined;
  keymap: readonly KeymapLayerData[];
  encoderLayout: readonly KeymapEncoderLayerData[];
  layoutOptions: number;
  keyboardKeys: readonly KeyboardViewKey[];
  layerCount: number;
  selectedKeyId: string | null;
  selectedMask: boolean;
  selectedTarget: KeymapEditorTarget | null;
  zoom: number;
  exportLayoutPayload: () => VilLayoutPayload;
  serializeLayoutPayload: () => string;
  restoreLayoutPayload: (payload: unknown) => Promise<void>;
  selectKey: (selection: KeyboardKeySelection) => void;
  selectKeycode: (selection: KeycodePickerSelection) => Promise<void>;
  selectLayer: (layer: number) => void;
  selectNext: () => void;
  setZoom: (zoom: number) => void;
}

function keyId(key: KeymapEditorKey, index: number): string {
  if (key.id) {
    return key.id;
  }
  return key.kind === "encoder"
    ? `encoder-${key.index}-${key.direction}-${index}`
    : `matrix-${key.row}-${key.col}-${index}`;
}

function cloneKeymap(keymap: readonly KeymapLayerData[]): number[][][] {
  return keymap.map((layer) => layer.map((row) => [...row]));
}

function cloneEncoderLayout(encoderLayout: readonly KeymapEncoderLayerData[] = []): number[][][] {
  return encoderLayout.map((layer) => layer.map((encoder) => [...encoder]));
}

function keycodeAt(keymap: readonly KeymapLayerData[], layer: number, row: number, col: number): number {
  return keymap[layer]?.[row]?.[col] ?? 0;
}

function encoderKeycodeAt(
  encoderLayout: readonly KeymapEncoderLayerData[],
  layer: number,
  index: number,
  direction: number,
): number {
  return encoderLayout[layer]?.[index]?.[direction] ?? 0;
}

function replaceKeycode(
  keymap: readonly KeymapLayerData[],
  layer: number,
  row: number,
  col: number,
  value: number,
): number[][][] {
  const next = cloneKeymap(keymap);
  next[layer] ??= [];
  next[layer]![row] ??= [];
  next[layer]![row]![col] = value;
  return next;
}

function replaceEncoderKeycode(
  encoderLayout: readonly KeymapEncoderLayerData[],
  layer: number,
  index: number,
  direction: number,
  value: number,
): number[][][] {
  const next = cloneEncoderLayout(encoderLayout);
  next[layer] ??= [];
  next[layer]![index] ??= [];
  next[layer]![index]![direction] = value;
  return next;
}

function clampZoom(value: number): number {
  return Math.min(3, Math.max(0.5, Math.round(value * 10) / 10));
}

function isBasicInnerKeycode(registry: KeycodeRegistry, qmkId: string, info: KeycodeInfo): boolean {
  const value = registry.deserialize(qmkId);
  return info.qmkId === qmkId && info.masked !== true && (value & 0xff00) === 0;
}

export function useKeymapEditor({
  service,
  keys,
  keymap: initialKeymap,
  encoderLayout: initialEncoderLayout = [],
  layout = null,
  layoutOptions: initialLayoutOptions = 0,
  uid,
  registry,
  keymapOverride,
  initialLayer = 0,
  initialZoom = 1,
}: UseKeymapEditorOptions): UseKeymapEditorState {
  const [currentLayer, setCurrentLayer] = useState(initialLayer);
  const [keymap, setKeymap] = useState<number[][][]>(() => cloneKeymap(initialKeymap));
  const [encoderLayout, setEncoderLayout] = useState<number[][][]>(() => cloneEncoderLayout(initialEncoderLayout));
  const [layoutOptions, setLayoutOptions] = useState(initialLayoutOptions);
  const [selectedTarget, setSelectedTarget] = useState<KeymapEditorTarget | null>(null);
  const [zoom, setZoomValue] = useState(() => clampZoom(initialZoom));
  const display = useMemo(() => new KeycodeDisplay(registry, keymapOverride), [registry, keymapOverride]);

  const targets = useMemo(
    () =>
      keys.map((key, index): KeymapEditorTarget =>
        key.kind === "encoder"
          ? {
              id: keyId(key, index),
              kind: "encoder",
              index,
              encoderIndex: key.index,
              direction: key.direction,
              masked: key.masked ?? false,
            }
          : {
              id: keyId(key, index),
              kind: "key",
              index,
              row: key.row,
              col: key.col,
              masked: key.masked ?? false,
            },
      ),
    [keys],
  );
  const visibleTargets = useMemo(() => targets.filter((target) => !keys[target.index]?.key.decal), [keys, targets]);

  const keyboardKeys = useMemo<KeyboardViewKey[]>(
    () =>
      keys.map((keyItem, index) => {
        const target = targets[index];
        if (!target) {
          throw new Error(`Missing keymap target for index ${index}`);
        }
        const keycode =
          target.kind === "encoder"
            ? encoderKeycodeAt(encoderLayout, currentLayer, target.encoderIndex, target.direction)
            : keycodeAt(keymap, currentLayer, target.row, target.col);
        return {
          id: target.id,
          key: keyItem.key,
          ...(keyItem.kind === "encoder" ? { kind: "encoder" as const, encoderDir: keyItem.direction } : {}),
          ...(keyItem.masked !== undefined ? { masked: keyItem.masked } : {}),
          keycode,
          registry,
          display,
        };
      }),
    [currentLayer, display, encoderLayout, keymap, keys, registry, targets],
  );

  const keycodeFilter = useMemo<KeycodeFilterPredicate | undefined>(
    () => (selectedTarget?.masked ? (qmkId, info) => isBasicInnerKeycode(registry, qmkId, info) : undefined),
    [registry, selectedTarget?.masked],
  );

  function selectLayer(layer: number): void {
    if (layer < 0 || layer >= keymap.length) {
      return;
    }
    setCurrentLayer(layer);
    setSelectedTarget(null);
  }

  function selectKey(selection: KeyboardKeySelection): void {
    const target = targets.find((candidate) => candidate.id === selection.keyId);
    if (!target) {
      setSelectedTarget(null);
      return;
    }
    setSelectedTarget({ ...target, masked: selection.masked });
  }

  function selectNext(): void {
    if (!selectedTarget || visibleTargets.length === 0) {
      return;
    }
    const currentIndex = visibleTargets.findIndex((target) => target.id === selectedTarget.id);
    const nextIndex = currentIndex === -1 ? 0 : (currentIndex + 1) % visibleTargets.length;
    const nextTarget = visibleTargets[nextIndex] ?? visibleTargets[0] ?? null;
    setSelectedTarget(nextTarget ? { ...nextTarget, masked: false } : null);
  }

  function selectedKeycode(target: KeymapEditorTarget): number {
    return target.kind === "encoder"
      ? encoderKeycodeAt(encoderLayout, currentLayer, target.encoderIndex, target.direction)
      : keycodeAt(keymap, currentLayer, target.row, target.col);
  }

  function resolveWriteValue(target: KeymapEditorTarget, value: number): number | null {
    if (!target.masked) {
      return value;
    }
    const currentQmkId = registry.serialize(selectedKeycode(target));
    if (!registry.isMask(currentQmkId)) {
      return null;
    }
    const outer = registry.findOuterKeycode(currentQmkId);
    if (!outer) {
      return null;
    }
    return registry.deserialize(outer.qmkId.replace("(kc)", `(${registry.serialize(value)})`));
  }

  async function selectKeycode(selection: KeycodePickerSelection): Promise<void> {
    if (!selectedTarget || selection.targetId !== selectedTarget.id) {
      return;
    }
    const value = resolveWriteValue(selectedTarget, selection.value);
    if (value === null) {
      return;
    }
    if (selectedTarget.kind === "encoder") {
      if (!service.setEncoder) {
        return;
      }
      await service.setEncoder(currentLayer, selectedTarget.encoderIndex, selectedTarget.direction, value);
      setEncoderLayout((previous) =>
        replaceEncoderKeycode(previous, currentLayer, selectedTarget.encoderIndex, selectedTarget.direction, value),
      );
    } else {
      await service.setKey(currentLayer, selectedTarget.row, selectedTarget.col, value);
      setKeymap((previous) => replaceKeycode(previous, currentLayer, selectedTarget.row, selectedTarget.col, value));
    }
    selectNext();
  }

  function setZoom(zoom: number): void {
    setZoomValue(clampZoom(zoom));
  }

  function exportLayoutPayload(): VilLayoutPayload {
    return {
      version: 1,
      ...(uid !== undefined ? { uid } : {}),
      layout,
      keymap: cloneKeymap(keymap),
      encoder_layout: cloneEncoderLayout(encoderLayout),
      layout_options: layoutOptions,
    };
  }

  function serializeLayoutPayload(): string {
    return serializeVilLayoutPayload(exportLayoutPayload());
  }

  async function restoreLayoutPayload(payload: unknown): Promise<void> {
    const next = validateVilLayoutPayload(payload);

    for (const [layer, rows] of next.keymap.entries()) {
      for (const [row, cols] of rows.entries()) {
        for (const [col, keycode] of cols.entries()) {
          await service.setKey(layer, row, col, keycode);
        }
      }
    }

    if (service.setEncoder) {
      for (const [layer, encoders] of next.encoder_layout.entries()) {
        for (const [index, directions] of encoders.entries()) {
          for (const [direction, keycode] of directions.entries()) {
            await service.setEncoder(layer, index, direction, keycode);
          }
        }
      }
    }

    if (service.setLayoutOptions) {
      await service.setLayoutOptions(next.layout_options);
    }

    setKeymap(cloneKeymap(next.keymap));
    setEncoderLayout(cloneEncoderLayout(next.encoder_layout));
    setLayoutOptions(next.layout_options);
    setSelectedTarget(null);
    setCurrentLayer((layer) => (layer < next.keymap.length ? layer : 0));
  }

  return {
    currentLayer,
    display,
    keycodeFilter,
    keymap,
    encoderLayout,
    layoutOptions,
    keyboardKeys,
    layerCount: keymap.length,
    selectedKeyId: selectedTarget?.id ?? null,
    selectedMask: selectedTarget?.masked ?? false,
    selectedTarget,
    zoom,
    exportLayoutPayload,
    serializeLayoutPayload,
    restoreLayoutPayload,
    selectKey,
    selectKeycode,
    selectLayer,
    selectNext,
    setZoom,
  };
}
