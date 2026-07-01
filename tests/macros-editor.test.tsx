// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { delay, down, macrosSerialize, tap, text, up } from "../src/core/macro";
import { MacrosEditor, serializeMacrosForDevice, type MacrosEditorService } from "../src/features/macros";
import type { MacroRecorderEvent, MacroRecorderListener, MacroRecorderStartOptions } from "../src/services/native";

interface MockMacroService extends MacrosEditorService {
  count: ReturnType<typeof vi.fn>;
  bufferSize: ReturnType<typeof vi.fn>;
  readBuffer: ReturnType<typeof vi.fn>;
  writeBuffer: ReturnType<typeof vi.fn>;
  recorder: {
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
  };
}

function macroService(buffer: Uint8Array, macroCount = 3, recorderEvents: MacroRecorderEvent[] = []): MockMacroService {
  const stop = vi.fn().mockResolvedValue(undefined);
  return {
    count: vi.fn().mockResolvedValue(macroCount),
    bufferSize: vi.fn().mockResolvedValue(buffer.length),
    readBuffer: vi.fn(async (offset: number, size: number) => buffer.slice(offset, offset + size)),
    writeBuffer: vi.fn().mockResolvedValue(undefined),
    recorder: {
      start: vi.fn(async (listener: MacroRecorderListener) => {
        recorderEvents.forEach((event) => listener(event));
        return {
          isRecording: true,
          platform: "linux",
          privileged: true,
          stop,
        };
      }),
      stop,
    },
  };
}

function padded(serialized: Uint8Array, size = 64): Uint8Array {
  const buffer = new Uint8Array(size);
  buffer.set(serialized);
  return buffer;
}

describe("MacrosEditor", () => {
  afterEach(() => {
    cleanup();
  });

  it("loads and deserializes the initial buffer, then renders tabs, actions, and memory used", async () => {
    const keyboard = macroService(padded(macrosSerialize([[text("A")], [delay(42)], []], 3, 2)));

    render(<MacrosEditor service={keyboard} vialProtocol={2} chunkSize={16} />);

    expect(await screen.findByRole("tab", { name: "Macro 1" })).toBeInTheDocument();
    expect(screen.getByRole("tab", { name: "Macro 2" })).toBeInTheDocument();
    expect(screen.getByLabelText("Action 1 text")).toHaveValue("A");
    expect(screen.getByTestId("macro-memory")).toHaveTextContent("8/64 bytes");

    fireEvent.click(screen.getByRole("tab", { name: "Macro 2" }));
    expect(screen.getByLabelText("Action 1 delay")).toHaveValue(42);
  });

  it("marks the active tab dirty and enables save when an action is edited", async () => {
    const keyboard = macroService(padded(macrosSerialize([[text("A")], [], []], 3, 2)));

    render(<MacrosEditor service={keyboard} vialProtocol={2} />);

    const save = await screen.findByRole("button", { name: "Save" });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText("Action 1 text"), { target: { value: "B" } });

    expect(screen.getByRole("tab", { name: "Macro 1*" })).toBeInTheDocument();
    expect(save).toBeEnabled();
  });

  it("disables save when serialized macros exceed device memory", async () => {
    const keyboard = macroService(padded(macrosSerialize([[text("A")]], 1, 2), 4), 1);

    render(<MacrosEditor service={keyboard} vialProtocol={2} />);

    await screen.findByLabelText("Action 1 text");
    fireEvent.change(screen.getByLabelText("Action 1 text"), { target: { value: "ABCDE" } });

    expect(screen.getByRole("alert")).toHaveTextContent("Macro memory overflow");
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("saves serialized macro memory and clears dirty markers", async () => {
    const keyboard = macroService(padded(macrosSerialize([[text("A")], [], []], 3, 2), 16));

    render(<MacrosEditor service={keyboard} vialProtocol={2} />);

    await screen.findByLabelText("Action 1 text");
    fireEvent.change(screen.getByLabelText("Action 1 text"), { target: { value: "B" } });
    fireEvent.click(screen.getByRole("button", { name: "Save" }));

    const expected = serializeMacrosForDevice([[text("B")], [], []], 3, 16, 2);
    await waitFor(() => expect(keyboard.writeBuffer).toHaveBeenCalledWith(0, expected));
    await waitFor(() => expect(screen.getByRole("button", { name: "Save" })).toBeDisabled());
    expect(screen.getByRole("tab", { name: "Macro 1" })).toBeInTheDocument();
  });

  it("reverts local edits to the last loaded device state", async () => {
    const keyboard = macroService(padded(macrosSerialize([[text("A")], [], []], 3, 2)));

    render(<MacrosEditor service={keyboard} vialProtocol={2} />);

    const input = await screen.findByLabelText("Action 1 text");
    fireEvent.change(input, { target: { value: "B" } });
    expect(screen.getByLabelText("Action 1 text")).toHaveValue("B");

    fireEvent.click(screen.getByRole("button", { name: "Revert" }));

    expect(screen.getByLabelText("Action 1 text")).toHaveValue("A");
    expect(screen.getByRole("button", { name: "Save" })).toBeDisabled();
  });

  it("invokes recorder stub start and stop callbacks", async () => {
    const keyboard = macroService(padded(macrosSerialize([[]], 1, 2)), 1);

    render(<MacrosEditor service={keyboard} vialProtocol={2} recorderOptions={{ platform: "linux", requirePrivilege: true }} />);

    await screen.findByRole("tab", { name: "Macro 1" });
    fireEvent.click(screen.getByRole("button", { name: "Start recorder" }));
    await waitFor(() => expect(keyboard.recorder.start).toHaveBeenCalledOnce());
    expect(keyboard.recorder.start).toHaveBeenCalledWith(expect.any(Function), {
      platform: "linux",
      requirePrivilege: true,
    } satisfies MacroRecorderStartOptions);

    fireEvent.click(screen.getByRole("button", { name: "Stop recorder" }));
    await waitFor(() => expect(keyboard.recorder.stop).toHaveBeenCalledOnce());
  });

  it("maps macro recorder text, press, release, and tap events into macro actions", async () => {
    const keyboard = macroService(padded(macrosSerialize([[]], 1, 2)), 1, [
      { type: "text", text: "hi", timestampMs: 1 },
      { type: "press", keycode: 4, nativeCode: "a", timestampMs: 2 },
      { type: "release", keycode: 4, nativeCode: "a", timestampMs: 3 },
      { type: "tap", keycode: 5, nativeCode: "b", timestampMs: 4 },
    ]);

    render(<MacrosEditor service={keyboard} vialProtocol={2} />);

    await screen.findByRole("tab", { name: "Macro 1" });
    fireEvent.click(screen.getByRole("button", { name: "Start recorder" }));
    await waitFor(() => expect(screen.getByRole("button", { name: "Start recorder" })).toBeDisabled());
    fireEvent.click(screen.getByRole("button", { name: "Stop recorder" }));

    await waitFor(() => expect(screen.getByText("Text")).toBeInTheDocument());
    expect(screen.getByLabelText("Action 1 text")).toHaveValue("hi");
    expect(screen.getByTestId("macro-action-1")).toHaveTextContent("Down");
    expect(screen.getByTestId("macro-action-1")).toHaveTextContent("KC_A");
    expect(screen.getByTestId("macro-action-2")).toHaveTextContent("Up");
    expect(screen.getByTestId("macro-action-2")).toHaveTextContent("KC_A");
    expect(screen.getByTestId("macro-action-3")).toHaveTextContent("Tap");
    expect(screen.getByTestId("macro-action-3")).toHaveTextContent("KC_B");
  });

  it("documents browser-only recorder limitation when no native recorder service is present", async () => {
    const keyboard: MacrosEditorService = {
      count: vi.fn().mockResolvedValue(1),
      bufferSize: vi.fn().mockResolvedValue(16),
      readBuffer: vi.fn(async () => new Uint8Array(16)),
      writeBuffer: vi.fn().mockResolvedValue(undefined),
    };

    render(<MacrosEditor service={keyboard} vialProtocol={2} />);

    await screen.findByRole("tab", { name: "Macro 1" });
    fireEvent.click(screen.getByRole("button", { name: "Start recorder" }));

    expect(await screen.findByRole("alert")).toHaveTextContent("Macro recorder is unavailable in browser-only mode.");
  });
});
