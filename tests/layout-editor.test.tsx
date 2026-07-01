// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import {
  createLayoutChoices,
  packLayoutOptions,
  type LayoutChoice,
  type LayoutChoiceDefinition,
} from "../src/core/layout/options";
import { LayoutEditor, type LayoutEditorService } from "../src/features/layout";

function service(): LayoutEditorService & { setLayoutOptions: ReturnType<typeof vi.fn> } {
  return {
    setLayoutOptions: vi.fn().mockResolvedValue(undefined),
  };
}

function packed(definitions: readonly LayoutChoiceDefinition[], configure: (choices: LayoutChoice[]) => void): number {
  const choices = createLayoutChoices(definitions);
  configure(choices);
  return packLayoutOptions(choices);
}

describe("LayoutEditor", () => {
  afterEach(() => {
    cleanup();
  });

  it("unpacks the initial packed value into controls", () => {
    const definitions = ["Split backspace", ["Bottom row", "ANSI", "Tsangan", "WKL"], "ISO Enter"] as const;
    render(<LayoutEditor definitions={definitions} initialPackedValue={Number.parseInt("011", 2)} service={service()} />);

    expect(screen.getByLabelText("Split backspace")).not.toBeChecked();
    expect(screen.getByLabelText("Bottom row")).toHaveValue("1");
    expect(screen.getByLabelText("ISO Enter")).toBeChecked();
    expect(screen.getByTestId("layout-packed-value")).toHaveTextContent("3");
  });

  it("writes core-packed value and updates preview when a boolean changes", async () => {
    const definitions = ["Split backspace", ["Bottom row", "ANSI", "Tsangan", "WKL"]] as const;
    const keyboard = service();
    const onPreviewChange = vi.fn();
    render(
      <LayoutEditor
        definitions={definitions}
        service={keyboard}
        onPreviewChange={onPreviewChange}
        renderPreview={({ choices, packedValue }) => `${choices[0]?.label}:${packedValue}`}
      />,
    );

    fireEvent.click(screen.getByLabelText("Split backspace"));

    const expected = packed(definitions, (choices) => {
      choices[0]!.choice = true;
    });
    await waitFor(() => expect(keyboard.setLayoutOptions).toHaveBeenCalledWith(expected));
    expect(onPreviewChange).toHaveBeenCalledWith(
      [
        { type: "boolean", label: "Split backspace", choice: true },
        { type: "select", label: "Bottom row", options: ["ANSI", "Tsangan", "WKL"], choice: 0 },
      ],
      expected,
    );
    expect(screen.getByTestId("layout-preview")).toHaveTextContent(`Split backspace:${expected}`);
  });

  it("writes core-packed reverse-bit value when a select changes", async () => {
    const definitions = ["Split backspace", ["Bottom row", "ANSI", "Tsangan", "WKL"], "ISO Enter"] as const;
    const keyboard = service();
    render(<LayoutEditor definitions={definitions} service={keyboard} />);

    fireEvent.change(screen.getByLabelText("Bottom row"), { target: { value: "2" } });

    const expected = packed(definitions, (choices) => {
      choices[1]!.choice = 2;
    });
    expect(expected).toBe(Number.parseInt("100", 2));
    await waitFor(() => expect(keyboard.setLayoutOptions).toHaveBeenCalledWith(expected));
    expect(screen.getByTestId("layout-packed-value")).toHaveTextContent(String(expected));
  });

  it("keeps service call order across consecutive choice changes", async () => {
    const definitions = ["Split backspace", ["Bottom row", "ANSI", "Tsangan", "WKL"], "ISO Enter"] as const;
    const keyboard = service();
    render(<LayoutEditor definitions={definitions} service={keyboard} />);

    fireEvent.click(screen.getByLabelText("Split backspace"));
    fireEvent.change(screen.getByLabelText("Bottom row"), { target: { value: "2" } });
    fireEvent.click(screen.getByLabelText("ISO Enter"));

    const first = packed(definitions, (choices) => {
      choices[0]!.choice = true;
    });
    const second = packed(definitions, (choices) => {
      choices[0]!.choice = true;
      choices[1]!.choice = 2;
    });
    const third = packed(definitions, (choices) => {
      choices[0]!.choice = true;
      choices[1]!.choice = 2;
      choices[2]!.choice = true;
    });

    await waitFor(() => expect(keyboard.setLayoutOptions).toHaveBeenCalledTimes(3));
    expect(keyboard.setLayoutOptions.mock.calls.map(([value]) => value)).toEqual([first, second, third]);
  });
});
