import type { ChangeEvent, ReactElement } from "react";

import type { QmkSettingsField } from "../../core/qmkSettings";
import { useQmkSettingsEditor, type QmkSettingsEditorService } from "./useQmkSettingsEditor";

export interface QmkSettingsEditorProps {
  service: QmkSettingsEditorService;
  schema: unknown;
}

function numericValue(event: ChangeEvent<HTMLInputElement>): number {
  return Number((event.currentTarget as unknown as { value: string }).value);
}

function checkedValue(event: ChangeEvent<HTMLInputElement>): boolean {
  return (event.currentTarget as unknown as { checked: boolean }).checked;
}

function fieldTestId(field: QmkSettingsField): string {
  return `qmk-setting-${field.qsid}-${field.title.replace(/[^a-z0-9]+/gi, "-").replace(/^-|-$/g, "")}`;
}

export function QmkSettingsEditor({ service, schema }: QmkSettingsEditorProps): ReactElement {
  const editor = useQmkSettingsEditor({ service, schema });

  if (editor.loading) {
    return <section aria-label="QMK Settings editor">Loading QMK settings...</section>;
  }

  if (editor.unavailable) {
    return (
      <section aria-label="QMK Settings editor" data-testid="qmk-settings-editor">
        <p>QMK settings are unavailable.</p>
      </section>
    );
  }

  return (
    <section aria-label="QMK Settings editor" data-testid="qmk-settings-editor">
      {editor.error ? <p role="alert">{editor.error}</p> : null}

      <div role="tablist" aria-label="QMK settings tabs">
        {editor.tabs.map((tab) => (
          <button
            key={tab.index}
            type="button"
            role="tab"
            aria-selected={editor.selectedTabIndex === tab.index}
            onClick={() => editor.selectTab(tab.index)}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {editor.selectedTab ? (
        <div role="tabpanel" aria-label={editor.selectedTab.name}>
          {editor.selectedTab.fields.map((field) => {
            const value = editor.fieldValues.get(field) ?? 0;
            return (
              <label key={`${field.qsid}-${field.title}`}>
                <span>{field.title}</span>
                {field.type === "boolean" ? (
                  <input
                    type="checkbox"
                    checked={value !== 0}
                    data-testid={fieldTestId(field)}
                    onChange={(event) => editor.setFieldValue(field, checkedValue(event))}
                  />
                ) : (
                  <input
                    type="number"
                    min={field.min}
                    max={field.max}
                    value={value}
                    data-testid={fieldTestId(field)}
                    onChange={(event) => editor.setFieldValue(field, numericValue(event))}
                  />
                )}
              </label>
            );
          })}
        </div>
      ) : null}

      <div>
        <button type="button" onClick={() => void editor.save()} disabled={editor.saveDisabled}>
          Save
        </button>
        <button type="button" onClick={() => void editor.undo()} disabled={!editor.dirty || editor.saving}>
          Undo
        </button>
        <button type="button" onClick={() => void editor.reset()} disabled={editor.saving}>
          Reset
        </button>
      </div>
    </section>
  );
}
