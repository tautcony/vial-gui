import type { ReactElement, ReactNode } from "react";

import type { LayoutChoice, LayoutChoiceDefinition } from "../../core/layout/options";
import {
  useLayoutEditor,
  type LayoutEditorService,
} from "./useLayoutEditor";

export interface LayoutPreviewRenderState {
  choices: readonly LayoutChoice[];
  packedValue: number;
}

export interface LayoutEditorProps {
  definitions: readonly LayoutChoiceDefinition[];
  initialPackedValue?: number;
  service: LayoutEditorService;
  onPreviewChange?: (choices: readonly LayoutChoice[], packedValue: number) => void;
  renderPreview?: (state: LayoutPreviewRenderState) => ReactNode;
}

export function LayoutEditor({
  definitions,
  initialPackedValue,
  service,
  onPreviewChange,
  renderPreview,
}: LayoutEditorProps): ReactElement {
  const editor = useLayoutEditor({
    definitions,
    service,
    ...(initialPackedValue !== undefined ? { initialPackedValue } : {}),
    ...(onPreviewChange !== undefined ? { onPreviewChange } : {}),
  });

  return (
    <section className="layout-editor" data-testid="layout-editor">
      <div className="layout-editor__choices">
        {editor.choices.map((choice, index) => (
          <label key={`${choice.label}-${index}`} className="layout-editor__choice">
            <span>{choice.label}</span>
            {choice.type === "boolean" ? (
              <input
                type="checkbox"
                data-testid={`layout-choice-${index}`}
                checked={choice.choice}
                onChange={(event) => {
                  const target = event.currentTarget as unknown as { checked: boolean };
                  void editor.setBooleanChoice(index, target.checked);
                }}
              />
            ) : (
              <select
                data-testid={`layout-choice-${index}`}
                value={choice.choice}
                onChange={(event) => {
                  const target = event.currentTarget as unknown as { value: string };
                  void editor.setSelectChoice(index, Number(target.value));
                }}
              >
                {choice.options.map((option, optionIndex) => (
                  <option key={`${option}-${optionIndex}`} value={optionIndex}>
                    {option}
                  </option>
                ))}
              </select>
            )}
          </label>
        ))}
      </div>

      <output data-testid="layout-packed-value">{editor.packedValue}</output>
      {renderPreview ? (
        <div data-testid="layout-preview">
          {renderPreview({ choices: editor.choices, packedValue: editor.packedValue })}
        </div>
      ) : null}
    </section>
  );
}
