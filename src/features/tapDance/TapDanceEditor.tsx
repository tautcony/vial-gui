import type { ReactElement } from "react";

import type { KeycodeRegistry } from "../../core/keycodes";
import { KeycodeDisplay } from "../../core/keymaps";
import { KeycodePicker, type KeycodePickerSelection } from "../keycodes";
import { useTapDanceEditor, type TapDanceEditorService } from "./useTapDanceEditor";

export interface TapDanceEditorProps {
  service: TapDanceEditorService;
  registry: KeycodeRegistry;
  display?: KeycodeDisplay;
}

export function TapDanceEditor({ service, registry, display = new KeycodeDisplay(registry) }: TapDanceEditorProps): ReactElement {
  const editor = useTapDanceEditor({ service });

  if (editor.loading) {
    return <section aria-label="Tap Dance editor">Loading tap dance...</section>;
  }

  if (editor.unavailable) {
    return (
      <section aria-label="Tap Dance editor" data-testid="tap-dance-editor">
        <p>Tap Dance is unavailable.</p>
      </section>
    );
  }

  function slotTarget(slot: number): string {
    return `tap-dance-${editor.selectedIndex}-slot-${slot}`;
  }

  async function selectKeycode(selection: KeycodePickerSelection): Promise<void> {
    await editor.setKeycode(editor.selectedSlot, selection.value);
  }

  return (
    <section aria-label="Tap Dance editor" data-testid="tap-dance-editor">
      {editor.error ? <p role="alert">{editor.error}</p> : null}

      <div role="tablist" aria-label="Tap Dance entries">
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

      <div data-testid="tap-dance-slots">
        {editor.slots.map((slot) => {
          const qmkId = registry.serialize(slot.keycode);
          return (
            <button
              key={slot.index}
              type="button"
              data-testid={`tap-dance-slot-${slot.index}`}
              data-selected={slot.selected ? "true" : "false"}
              onClick={() => editor.selectSlot(slot.index)}
            >
              <span>{slot.label}</span>
              <strong>{display.getLabel(qmkId)}</strong>
            </button>
          );
        })}
      </div>

      <label>
        Tapping term (ms)
        <input
          aria-label="Tapping term (ms)"
          type="number"
          min={0}
          max={10000}
          value={editor.selectedEntry?.[4] ?? 0}
          onChange={(event) => {
            const target = event.currentTarget as unknown as { value: string };
            editor.setTimeout(Number(target.value));
          }}
        />
      </label>

      <p>Use TD({editor.selectedIndex}) to set up this action in the keymap.</p>

      <div>
        <button type="button" onClick={() => void editor.save()} disabled={editor.saveDisabled}>
          Save
        </button>
        <button type="button" onClick={editor.revert} disabled={!editor.dirty || editor.saving}>
          Revert
        </button>
      </div>

      <KeycodePicker
        registry={registry}
        display={display}
        targetId={slotTarget(editor.selectedSlot)}
        onSelect={(selection) => void selectKeycode(selection)}
      />
    </section>
  );
}
