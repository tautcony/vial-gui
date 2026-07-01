import type { ReactElement } from "react";

import type { MacroAction } from "../../core/macro";
import type { MacroRecorderStartOptions } from "../../services/native";
import {
  useMacrosEditor,
  type MacrosEditorService,
} from "./useMacrosEditor";

export interface MacrosEditorProps {
  service: MacrosEditorService;
  vialProtocol: number;
  chunkSize?: number;
  recorderOptions?: MacroRecorderStartOptions;
}

function actionLabel(action: MacroAction): string {
  switch (action.tag) {
    case "text":
      return "Text";
    case "delay":
      return "Delay";
    case "tap":
      return "Tap";
    case "down":
      return "Down";
    case "up":
      return "Up";
  }
}

export function MacrosEditor({ service, vialProtocol, chunkSize, recorderOptions }: MacrosEditorProps): ReactElement {
  const editor = useMacrosEditor({
    service,
    vialProtocol,
    ...(chunkSize !== undefined ? { chunkSize } : {}),
    ...(recorderOptions !== undefined ? { recorderOptions } : {}),
  });

  if (editor.loading) {
    return <section aria-label="Macros editor">Loading macros...</section>;
  }

  return (
    <section aria-label="Macros editor" data-testid="macros-editor">
      {editor.error ? <p role="alert">{editor.error}</p> : null}

      <div role="tablist" aria-label="Macros">
        {Array.from({ length: editor.macroCount }, (_, index) => (
          <button
            key={index}
            type="button"
            role="tab"
            aria-selected={editor.selectedIndex === index}
            onClick={() => editor.selectMacro(index)}
          >
            Macro {index + 1}
            {editor.dirtyTabs[index] ? "*" : ""}
          </button>
        ))}
      </div>

      <output data-testid="macro-memory">
        {editor.memoryUsed}/{editor.bufferSize} bytes
      </output>
      {editor.memoryOverflow ? <p role="alert">Macro memory overflow</p> : null}

      <div data-testid="macro-actions">
        {editor.actions.length === 0 ? <p>No actions</p> : null}
        {editor.actions.map((action, index) => (
          <div key={`${action.tag}-${index}`} data-testid={`macro-action-${index}`}>
            <span>{actionLabel(action)}</span>
            {action.tag === "text" ? (
              <input
                aria-label={`Action ${index + 1} text`}
                value={action.text}
                onChange={(event) => {
                  const target = event.currentTarget as unknown as { value: string };
                  editor.updateTextAction(index, target.value);
                }}
              />
            ) : null}
            {action.tag === "delay" ? (
              <input
                aria-label={`Action ${index + 1} delay`}
                type="number"
                min={0}
                value={action.delay}
                onChange={(event) => {
                  const target = event.currentTarget as unknown as { value: string };
                  editor.updateDelayAction(index, Number(target.value));
                }}
              />
            ) : null}
            {action.tag === "tap" || action.tag === "down" || action.tag === "up" ? (
              <span>{action.sequence.join(" ")}</span>
            ) : null}
          </div>
        ))}
      </div>

      <div>
        <button type="button" onClick={() => editor.addTextAction("Text")}>
          Add text
        </button>
        <button type="button" onClick={() => editor.addDelayAction(100)}>
          Add delay
        </button>
      </div>

      <div>
        <button type="button" onClick={() => void editor.save()} disabled={editor.saveDisabled}>
          Save
        </button>
        <button type="button" onClick={editor.revert} disabled={!editor.dirty}>
          Revert
        </button>
      </div>

      <div>
        <button type="button" onClick={() => void editor.startRecorder()} disabled={editor.recorderRunning}>
          Start recorder
        </button>
        <button type="button" onClick={() => void editor.stopRecorder()} disabled={!editor.recorderRunning}>
          Stop recorder
        </button>
      </div>
    </section>
  );
}
