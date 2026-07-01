import type { ChangeEvent, ReactElement } from "react";

import type { KeycodeRegistry } from "../../core/keycodes";
import { KeycodeDisplay } from "../../core/keymaps";
import type { AltRepeatKeyOptions } from "../../core/protocol/dynamicEntries";
import { KeycodePicker, type KeycodePickerSelection } from "../keycodes";
import {
  altRepeatKeyOptionFields,
  useAltRepeatKeyEditor,
  type AltRepeatKeyEditorService,
} from "./useAltRepeatKeyEditor";

export interface AltRepeatKeyEditorProps {
  service: AltRepeatKeyEditorService;
  registry: KeycodeRegistry;
  display?: KeycodeDisplay;
}

const OPTION_LABELS: Record<keyof AltRepeatKeyOptions, string> = {
  defaultToThisAltKey: "Default to this alt key",
  bidirectional: "Bidirectional",
  ignoreModHandedness: "Ignore mod handedness",
  enabled: "Enabled",
};

function lineBreakLabel(label: string): string {
  return label.replace(/\n/g, " ");
}

function parseNumericInput(event: ChangeEvent<HTMLInputElement>): number {
  return Number((event.currentTarget as unknown as { value: string }).value);
}

function parseCheckedInput(event: ChangeEvent<HTMLInputElement>): boolean {
  return (event.currentTarget as unknown as { checked: boolean }).checked;
}

export function AltRepeatKeyEditor({
  service,
  registry,
  display = new KeycodeDisplay(registry),
}: AltRepeatKeyEditorProps): ReactElement {
  const editor = useAltRepeatKeyEditor({ service });

  if (editor.loading) {
    return <section aria-label="Alt Repeat Key editor">Loading alt repeat keys...</section>;
  }

  if (editor.unavailable) {
    return (
      <section aria-label="Alt Repeat Key editor" data-testid="alt-repeat-key-editor">
        <p>Alt repeat keys are unavailable.</p>
      </section>
    );
  }

  const entry = editor.selectedEntry;

  async function selectKeycode(selection: KeycodePickerSelection): Promise<void> {
    await editor.setKeycode(editor.selectedKeyField, selection.value);
  }

  return (
    <section aria-label="Alt Repeat Key editor" data-testid="alt-repeat-key-editor">
      {editor.error ? <p role="alert">{editor.error}</p> : null}

      <div role="tablist" aria-label="Alt repeat key entries">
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

      {entry ? (
        <>
          <div data-testid="alt-repeat-key-slots">
            {editor.keySlots.map((slot) => {
              const qmkId = registry.serialize(slot.keycode);
              return (
                <button
                  key={slot.field}
                  type="button"
                  data-testid={`alt-repeat-${slot.field}-key`}
                  data-selected={slot.selected ? "true" : "false"}
                  onClick={() => editor.selectKeyField(slot.field)}
                >
                  <span>{slot.label}</span>
                  <strong>{lineBreakLabel(display.getLabel(qmkId))}</strong>
                </button>
              );
            })}
          </div>

          <label>
            <span>Allowed mods</span>
            <input
              type="number"
              min={0}
              max={0xff}
              value={entry.allowedMods}
              data-testid="alt-repeat-allowedMods"
              onChange={(event) => void editor.setAllowedMods(parseNumericInput(event))}
            />
          </label>

          <fieldset data-testid="alt-repeat-options">
            <legend>Options</legend>
            {altRepeatKeyOptionFields.map((field) => (
              <label key={field}>
                <input
                  type="checkbox"
                  checked={(entry.options as AltRepeatKeyOptions)[field]}
                  data-testid={`alt-repeat-option-${field}`}
                  onChange={(event) => void editor.setOption(field, parseCheckedInput(event))}
                />
                <span>{OPTION_LABELS[field]}</span>
              </label>
            ))}
          </fieldset>

          <output data-testid="alt-repeat-packed-options">{editor.packedOptions}</output>

          <KeycodePicker
            registry={registry}
            display={display}
            targetId={`alt-repeat-${editor.selectedIndex}-${editor.selectedKeyField}`}
            onSelect={(selection) => void selectKeycode(selection)}
          />
        </>
      ) : null}
    </section>
  );
}
