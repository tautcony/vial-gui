export interface BooleanLayoutChoice {
  type: "boolean";
  label: string;
  choice: boolean;
}

export interface SelectLayoutChoice {
  type: "select";
  label: string;
  options: readonly string[];
  choice: number;
}

export type LayoutChoice = BooleanLayoutChoice | SelectLayoutChoice;

export type LayoutChoiceDefinition =
  | string
  | readonly [label: string, ...options: string[]];

export function bitLength(value: number): number {
  if (!Number.isInteger(value) || value < 0) {
    throw new RangeError("bitLength requires a non-negative integer");
  }
  return value === 0 ? 0 : value.toString(2).length;
}

export function createLayoutChoices(
  definitions: readonly LayoutChoiceDefinition[],
  packedValue = 0
): LayoutChoice[] {
  const choices = definitions.map((definition): LayoutChoice => {
    if (typeof definition === "string") {
      return { type: "boolean", label: definition, choice: false };
    }

    const [label, ...options] = definition;
    return { type: "select", label, options, choice: 0 };
  });

  unpackLayoutOptions(choices, packedValue);
  return choices;
}

export function packLayoutChoice(choice: LayoutChoice): string {
  if (choice.type === "boolean") {
    return String(Number(choice.choice));
  }

  const width = bitLength(choice.options.length - 1);
  const value = choice.choice.toString(2);
  return "0".repeat(width - value.length) + value;
}

export function packLayoutOptions(choices: readonly LayoutChoice[]): number {
  if (choices.length === 0) {
    return 0;
  }

  return Number.parseInt(choices.map((choice) => packLayoutChoice(choice)).join(""), 2);
}

export function unpackLayoutOptions(choices: LayoutChoice[], value: number): void {
  let bits = "0".repeat(100) + value.toString(2);

  for (let i = choices.length - 1; i >= 0; i -= 1) {
    const choice = choices[i];
    if (!choice) {
      continue;
    }

    const size = packLayoutChoice(choice).length;
    const packed = bits.slice(-size);
    bits = bits.slice(0, -size);

    if (choice.type === "boolean") {
      choice.choice = Boolean(Number.parseInt(packed || "0", 2));
    } else {
      choice.choice = Number.parseInt(packed || "0", 2);
    }
  }
}

export function getLayoutChoiceValue(choice: LayoutChoice): number {
  return Number.parseInt(packLayoutChoice(choice) || "0", 2);
}
