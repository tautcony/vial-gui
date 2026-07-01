import type { ReactElement } from "react";

import type { KeycodeRegistry } from "../../core/keycodes";
import { KeycodeDisplay } from "../../core/keymaps";
import { KeycodePicker, type KeycodePickerSelection } from "../keycodes";
import { useCombosEditor, type CombosEditorService } from "./useCombosEditor";

export interface CombosEditorProps {
  service: CombosEditorService;
  registry: KeycodeRegistry;
  display?: KeycodeDisplay;
}

function lineBreakLabel(label: string): string {
  return label.replace(/\n/g, " ");
}

export function CombosEditor({ service, registry, display = new KeycodeDisplay(registry) }: CombosEditorProps): ReactElement {
  const editor = useCombosEditor({ service, registry });

  if (editor.loading) {
    return <section aria-label="Combos editor">Loading combos...</section>;
  }

  if (editor.unavailable) {
    return (
      <section aria-label="Combos editor" data-testid="combos-editor">
        <p>Combos are unavailable.</p>
      </section>
    );
  }

  function slotTarget(slot: number, masked: boolean): string {
    return `combo-${editor.selectedIndex}-slot-${slot}${masked ? "-mask" : ""}`;
  }

  async function selectKeycode(selection: KeycodePickerSelection): Promise<void> {
    await editor.setKeycode(editor.selectedSlot, selection.value, editor.selectedMask);
  }

  return (
    <section aria-label="Combos editor" data-testid="combos-editor">
      {editor.error ? <p role="alert">{editor.error}</p> : null}

      <div role="tablist" aria-label="Combo entries">
        {editor.tabs.map((tab) => (
          <button
            key={tab.index}
            type="button"
            role="tab"
            aria-selected={editor.selectedIndex === tab.index}
            onClick={() => editor.selectEntry(tab.index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      <div data-testid="combo-slots">
        {editor.slots.map((slot) => {
          const qmkId = registry.serialize(slot.keycode);
          const maskLabel = display.getMaskLabel(qmkId);
          return (
            <div key={slot.index} data-testid={`combo-slot-${slot.index}`}>
              <button
                type="button"
                data-testid={`combo-slot-${slot.index}-key`}
                data-selected={slot.selected ? "true" : "false"}
                onClick={() => editor.selectSlot(slot.index)}
              >
                <span>{slot.label}</span>
                <strong>{lineBreakLabel(display.getLabel(qmkId))}</strong>
              </button>
              {slot.masked ? (
                <button
                  type="button"
                  data-testid={`combo-slot-${slot.index}-mask`}
                  data-selected={slot.selectedMask ? "true" : "false"}
                  aria-label={`${slot.label} masked inner`}
                  onClick={() => editor.selectSlot(slot.index, true)}
                >
                  {lineBreakLabel(maskLabel)}
                </button>
              ) : null}
            </div>
          );
        })}
      </div>

      <KeycodePicker
        registry={registry}
        display={display}
        targetId={slotTarget(editor.selectedSlot, editor.selectedMask)}
        {...(editor.keycodeFilter ? { filter: editor.keycodeFilter } : {})}
        onSelect={(selection) => void selectKeycode(selection)}
      />
    </section>
  );
}
