import { useMemo, useState } from "react";

import {
  createLayoutChoices,
  packLayoutOptions,
  type LayoutChoice,
  type LayoutChoiceDefinition,
} from "../../core/layout/options";

export interface LayoutEditorService {
  setLayoutOptions(value: number): Promise<void>;
}

export interface UseLayoutEditorOptions {
  definitions: readonly LayoutChoiceDefinition[];
  initialPackedValue?: number;
  service: LayoutEditorService;
  onPreviewChange?: (choices: readonly LayoutChoice[], packedValue: number) => void;
}

export interface UseLayoutEditorState {
  choices: readonly LayoutChoice[];
  packedValue: number;
  setBooleanChoice: (index: number, value: boolean) => Promise<void>;
  setSelectChoice: (index: number, value: number) => Promise<void>;
}

function cloneChoice(choice: LayoutChoice): LayoutChoice {
  if (choice.type === "boolean") {
    return { ...choice };
  }

  return { ...choice, options: [...choice.options] };
}

function cloneChoices(choices: readonly LayoutChoice[]): LayoutChoice[] {
  return choices.map(cloneChoice);
}

function replaceChoiceValue(
  choices: readonly LayoutChoice[],
  index: number,
  value: boolean | number,
): LayoutChoice[] {
  return choices.map((choice, choiceIndex) => {
    const next = cloneChoice(choice);
    if (choiceIndex !== index) {
      return next;
    }

    if (next.type === "boolean") {
      next.choice = Boolean(value);
    } else {
      next.choice = Number(value);
    }
    return next;
  });
}

export function useLayoutEditor({
  definitions,
  initialPackedValue = 0,
  service,
  onPreviewChange,
}: UseLayoutEditorOptions): UseLayoutEditorState {
  const initialChoices = useMemo(
    () => createLayoutChoices(definitions, initialPackedValue),
    [definitions, initialPackedValue],
  );
  const [choices, setChoices] = useState<LayoutChoice[]>(() => cloneChoices(initialChoices));
  const [packedValue, setPackedValue] = useState(() => packLayoutOptions(initialChoices));

  async function applyChoice(index: number, value: boolean | number): Promise<void> {
    const nextChoices = replaceChoiceValue(choices, index, value);
    const nextPackedValue = packLayoutOptions(nextChoices);

    setChoices(nextChoices);
    setPackedValue(nextPackedValue);
    onPreviewChange?.(cloneChoices(nextChoices), nextPackedValue);
    await service.setLayoutOptions(nextPackedValue);
  }

  async function setBooleanChoice(index: number, value: boolean): Promise<void> {
    if (choices[index]?.type !== "boolean") {
      return;
    }
    await applyChoice(index, value);
  }

  async function setSelectChoice(index: number, value: number): Promise<void> {
    const choice = choices[index];
    if (choice?.type !== "select" || value < 0 || value >= choice.options.length) {
      return;
    }
    await applyChoice(index, value);
  }

  return {
    choices,
    packedValue,
    setBooleanChoice,
    setSelectChoice,
  };
}
