import type { ReactElement } from "react";
import { useEffect, useState } from "react";

import type { KeycodeRegistry } from "../../core/keycodes";
import type { KeymapOverride } from "../../core/keymaps";
import { KeyboardView } from "../keyboard";
import { KeycodePicker } from "../keycodes";
import type { VilLayoutPayload } from "./layoutFiles";
import {
  useKeymapEditor,
  type KeymapEditorKey,
  type KeymapEncoderLayerData,
  type KeymapKeyboardService,
  type KeymapLayerData,
} from "./useKeymapEditor";

export interface KeymapEditorProps {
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
  onSaveLayout?: (payload: VilLayoutPayload, serialized: string) => void;
  restoreLayoutPayload?: VilLayoutPayload;
}

export function KeymapEditor({
  service,
  keys,
  keymap,
  encoderLayout,
  layout,
  layoutOptions,
  uid,
  registry,
  keymapOverride,
  initialLayer,
  initialZoom,
  onSaveLayout,
  restoreLayoutPayload,
}: KeymapEditorProps): ReactElement {
  const editor = useKeymapEditor({
    service,
    keys,
    keymap,
    registry,
    ...(encoderLayout !== undefined ? { encoderLayout } : {}),
    ...(layout !== undefined ? { layout } : {}),
    ...(layoutOptions !== undefined ? { layoutOptions } : {}),
    ...(uid !== undefined ? { uid } : {}),
    ...(keymapOverride !== undefined ? { keymapOverride } : {}),
    ...(initialLayer !== undefined ? { initialLayer } : {}),
    ...(initialZoom !== undefined ? { initialZoom } : {}),
  });
  const [pickerOpen, setPickerOpen] = useState(false);

  useEffect(() => {
    setPickerOpen(editor.selectedKeyId !== null);
  }, [editor.selectedKeyId]);

  useEffect(() => {
    if (restoreLayoutPayload === undefined) {
      return;
    }
    void editor.restoreLayoutPayload(restoreLayoutPayload);
  }, [restoreLayoutPayload]);

  function saveLayout(): void {
    onSaveLayout?.(editor.exportLayoutPayload(), editor.serializeLayoutPayload());
  }

  return (
    <section className="keymap-editor" data-testid="keymap-editor">
      <div className="keymap-editor__layers" role="group" aria-label="Layers">
        {Array.from({ length: editor.layerCount }, (_, layer) => (
          <button
            key={layer}
            type="button"
            data-testid={`keymap-layer-${layer}`}
            aria-pressed={editor.currentLayer === layer}
            onClick={() => editor.selectLayer(layer)}
          >
            Layer {layer}
          </button>
        ))}
      </div>

      <div className="keymap-editor__toolbar" role="group" aria-label="Zoom">
        <button
          type="button"
          data-testid="keymap-zoom-out"
          onClick={() => editor.setZoom(editor.zoom - 0.1)}
        >
          -
        </button>
        <output data-testid="keymap-zoom">{editor.zoom.toFixed(1)}</output>
        <button
          type="button"
          data-testid="keymap-zoom-in"
          onClick={() => editor.setZoom(editor.zoom + 0.1)}
        >
          +
        </button>
        {onSaveLayout ? (
          <button type="button" data-testid="keymap-save-layout" onClick={saveLayout}>
            Save layout
          </button>
        ) : null}
      </div>

      <KeyboardView
        keys={editor.keyboardKeys}
        zoom={editor.zoom}
        selectedKeyId={editor.selectedKeyId}
        {...(editor.selectedMask && editor.selectedKeyId ? { maskedKeys: [editor.selectedKeyId] } : {})}
        onKeySelect={editor.selectKey}
      />

      <KeycodePicker
        registry={registry}
        display={editor.display}
        open={pickerOpen}
        targetId={editor.selectedKeyId}
        {...(editor.keycodeFilter ? { filter: editor.keycodeFilter } : {})}
        onOpenChange={setPickerOpen}
        onSelect={editor.selectKeycode}
      />
    </section>
  );
}
