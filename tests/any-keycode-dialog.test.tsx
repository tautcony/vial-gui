// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createKeycodeRegistry } from "../src/core/keycodes";
import { AnyKeycodeDialog, type AnyKeycodeDialogAcceptPayload } from "../src/features/keycodes";

function registry() {
  return createKeycodeRegistry({ protocol: 6, layers: 4, macroCount: 16, tapDanceCount: 0 });
}

describe("AnyKeycodeDialog", () => {
  afterEach(() => {
    cleanup();
  });

  it("does not render while closed", () => {
    render(<AnyKeycodeDialog registry={registry()} open={false} onAccept={vi.fn()} onClose={vi.fn()} />);

    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  it("disables OK and shows an input prompt for empty input", () => {
    render(<AnyKeycodeDialog registry={registry()} open onAccept={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByRole("status")).toHaveTextContent("输入表达式");
    expect(screen.getByRole("button", { name: "OK" })).toBeDisabled();
    expect(screen.getByTestId("any-keycode-dialog")).toHaveAttribute("data-state", "empty");
  });

  it("disables OK and marks invalid expressions as errors", () => {
    render(<AnyKeycodeDialog registry={registry()} open onAccept={vi.fn()} onClose={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Expression"), { target: { value: "KC_A + KC_B" } });

    expect(screen.getByLabelText("Expression")).toHaveAttribute("aria-invalid", "true");
    expect(screen.getByRole("button", { name: "OK" })).toBeDisabled();
    expect(screen.getByTestId("any-keycode-dialog")).toHaveAttribute("data-state", "invalid");
    expect(screen.getByRole("status")).toHaveTextContent("unexpected token +");
  });

  it("enables OK and displays computed value and serialized qmk id for valid input", () => {
    const keycodes = registry();
    render(<AnyKeycodeDialog registry={keycodes} open onAccept={vi.fn()} onClose={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Expression"), { target: { value: "LSFT(KC_A)" } });

    expect(screen.getByRole("button", { name: "OK" })).toBeEnabled();
    expect(screen.getByTestId("any-keycode-dialog")).toHaveAttribute("data-state", "valid");
    expect(screen.getByTestId("any-keycode-dialog-value")).toHaveTextContent(String(keycodes.resolve("QK_LSFT") | 0x04));
    expect(screen.getByTestId("any-keycode-dialog-qmk-id")).toHaveTextContent("LSFT(KC_A)");
  });

  it("accepts with trimmed expression, computed value, and registry serialization", () => {
    const keycodes = registry();
    const onAccept = vi.fn<(payload: AnyKeycodeDialogAcceptPayload) => void>();
    render(<AnyKeycodeDialog registry={keycodes} open onAccept={onAccept} onClose={vi.fn()} />);

    fireEvent.change(screen.getByLabelText("Expression"), { target: { value: "  LSFT(KC_A)  " } });
    fireEvent.click(screen.getByRole("button", { name: "OK" }));

    expect(onAccept).toHaveBeenCalledWith({
      expression: "LSFT(KC_A)",
      value: keycodes.resolve("QK_LSFT") | 0x04,
      qmkId: "LSFT(KC_A)",
    });
  });

  it("uses initialValue when opened", () => {
    const keycodes = registry();
    const { rerender } = render(
      <AnyKeycodeDialog registry={keycodes} open={false} initialValue="KC_A" onAccept={vi.fn()} onClose={vi.fn()} />
    );

    rerender(<AnyKeycodeDialog registry={keycodes} open initialValue="LSFT(KC_A)" onAccept={vi.fn()} onClose={vi.fn()} />);

    expect(screen.getByLabelText("Expression")).toHaveValue("LSFT(KC_A)");
    expect(screen.getByRole("button", { name: "OK" })).toBeEnabled();
    expect(screen.getByTestId("any-keycode-dialog-qmk-id")).toHaveTextContent("LSFT(KC_A)");
  });
});
