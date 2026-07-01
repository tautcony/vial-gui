import type { ChangeEvent, ReactElement } from "react";

import type { KeycodeRegistry } from "../../core/keycodes";
import { KeycodeDisplay } from "../../core/keymaps";
import type { KeyOverrideOptions } from "../../core/protocol/dynamicEntries";
import { KeycodePicker, type KeycodePickerSelection } from "../keycodes";
import {
  keyOverrideOptionFields,
  useKeyOverridesEditor,
  type KeyOverrideNumericField,
  type KeyOverridesEditorService,
} from "./useKeyOverridesEditor";

export interface KeyOverridesEditorProps {
  service: KeyOverridesEditorService;
  registry: KeycodeRegistry;
  display?: KeycodeDisplay;
}

const NUMERIC_FIELDS: readonly { field: KeyOverrideNumericField; label: string; max: number }[] = [
  { field: "layers", label: "Layers mask", max: 0xffff },
  { field: "triggerMods", label: "Trigger mods", max: 0xff },
  { field: "negativeModMask", label: "Negative mod mask", max: 0xff },
  { field: "suppressedMods", label: "Suppressed mods", max: 0xff },
];

const OPTION_LABELS: Record<keyof KeyOverrideOptions, string> = {
  activationTriggerDown: "Activation trigger down",
  activationRequiredModDown: "Activation required mod down",
  activationNegativeModUp: "Activation negative mod up",
  oneMod: "One mod",
  noReregisterTrigger: "No reregister trigger",
  noUnregisterOnOtherKeyDown: "No unregister on other key down",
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

export function KeyOverridesEditor({
  service,
  registry,
  display = new KeycodeDisplay(registry),
}: KeyOverridesEditorProps): ReactElement {
  const editor = useKeyOverridesEditor({ service });

  if (editor.loading) {
    return <section aria-label="Key Overrides editor">Loading key overrides...</section>;
  }

  if (editor.unavailable) {
    return (
      <section aria-label="Key Overrides editor" data-testid="key-overrides-editor">
        <p>Key overrides are unavailable.</p>
      </section>
    );
  }

  const entry = editor.selectedEntry;

  async function selectKeycode(selection: KeycodePickerSelection): Promise<void> {
    await editor.setKeycode(editor.selectedKeyField, selection.value);
  }

  return (
    <section aria-label="Key Overrides editor" data-testid="key-overrides-editor">
      {editor.error ? <p role="alert">{editor.error}</p> : null}

      <div role="tablist" aria-label="Key override entries">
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
          <div data-testid="key-override-key-slots">
            {editor.keySlots.map((slot) => {
              const qmkId = registry.serialize(slot.keycode);
              return (
                <button
                  key={slot.field}
                  type="button"
                  data-testid={`key-override-${slot.field}-key`}
                  data-selected={slot.selected ? "true" : "false"}
                  onClick={() => editor.selectKeyField(slot.field)}
                >
                  <span>{slot.label}</span>
                  <strong>{lineBreakLabel(display.getLabel(qmkId))}</strong>
                </button>
              );
            })}
          </div>

          <div data-testid="key-override-numeric-fields">
            {NUMERIC_FIELDS.map(({ field, label, max }) => (
              <label key={field}>
                <span>{label}</span>
                <input
                  type="number"
                  min={0}
                  max={max}
                  value={entry[field]}
                  data-testid={`key-override-${field}`}
                  onChange={(event) => void editor.setNumericField(field, parseNumericInput(event))}
                />
              </label>
            ))}
          </div>

          <fieldset data-testid="key-override-options">
            <legend>Options</legend>
            {keyOverrideOptionFields.map((field) => (
              <label key={field}>
                <input
                  type="checkbox"
                  checked={(entry.options as KeyOverrideOptions)[field]}
                  data-testid={`key-override-option-${field}`}
                  onChange={(event) => void editor.setOption(field, parseCheckedInput(event))}
                />
                <span>{OPTION_LABELS[field]}</span>
              </label>
            ))}
          </fieldset>

          <output data-testid="key-override-packed-options">{editor.packedOptions}</output>

          <KeycodePicker
            registry={registry}
            display={display}
            targetId={`key-override-${editor.selectedIndex}-${editor.selectedKeyField}`}
            onSelect={(selection) => void selectKeycode(selection)}
          />
        </>
      ) : null}
    </section>
  );
}
