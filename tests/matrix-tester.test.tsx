// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

import { createKey } from "../src/core/layout/kleSerial";
import { MatrixTester, type MatrixTesterKey, type MatrixTesterService } from "../src/features/matrixTester";

interface MockMatrixTesterService extends MatrixTesterService {
  getUnlockStatus: ReturnType<typeof vi.fn>;
  startUnlock: ReturnType<typeof vi.fn>;
  pollUnlock: ReturnType<typeof vi.fn>;
  pollMatrix: ReturnType<typeof vi.fn>;
}

function keys(): MatrixTesterKey[] {
  return [
    { id: "k00", key: createKey(), row: 0, col: 0 },
    { id: "k01", key: { ...createKey(), x: 1 }, row: 0, col: 1 },
    { id: "k10", key: { ...createKey(), y: 1 }, row: 1, col: 0 },
    { id: "k11", key: { ...createKey(), x: 1, y: 1 }, row: 1, col: 1 }
  ];
}

function service(overrides: Partial<MockMatrixTesterService> = {}): MockMatrixTesterService {
  return {
    getUnlockStatus: vi.fn(async () => ({ unlocked: true })),
    startUnlock: vi.fn(async () => undefined),
    pollUnlock: vi.fn(async () => ({ unlocked: true })),
    pollMatrix: vi.fn(async () => Uint8Array.of(0, 0, 0, 0)),
    ...overrides
  };
}

async function flush(): Promise<void> {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
}

describe("MatrixTester", () => {
  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("starts polling on activation and stops on deactivation", async () => {
    vi.useFakeTimers();
    const keyboard = service();

    render(<MatrixTester service={keyboard} keys={keys()} rows={2} cols={2} pollIntervalMs={20} />);

    await act(async () => {
      fireEvent.click(screen.getByTestId("matrix-activate"));
    });
    await flush();
    expect(keyboard.pollMatrix).toHaveBeenCalledTimes(1);

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20);
    });
    expect(keyboard.pollMatrix).toHaveBeenCalledTimes(2);

    fireEvent.click(screen.getByTestId("matrix-deactivate"));
    await act(async () => {
      await vi.advanceTimersByTimeAsync(80);
    });
    expect(keyboard.pollMatrix).toHaveBeenCalledTimes(2);
  });

  it("shows unlock controls while locked and suppresses pressed display", async () => {
    vi.useFakeTimers();
    const keyboard = service({
      getUnlockStatus: vi.fn(async () => ({ unlocked: false })),
      pollMatrix: vi.fn(async () => Uint8Array.of(0, 0, 0b00000001, 0b00000001))
    });

    render(<MatrixTester service={keyboard} keys={keys()} rows={2} cols={2} pollIntervalMs={20} />);

    await act(async () => {
      fireEvent.click(screen.getByTestId("matrix-activate"));
    });
    await flush();

    expect(screen.getByText("Unlock the keyboard before testing:")).toBeInTheDocument();
    expect(screen.getByTestId("matrix-unlock")).toBeInTheDocument();
    expect(keyboard.pollMatrix).not.toHaveBeenCalled();
    expect(screen.getByTestId("keyboard-key-k00")).toHaveAttribute("data-pressed", "false");
  });

  it("runs unlock flow when unlock is clicked", async () => {
    const keyboard = service({
      getUnlockStatus: vi.fn(async () => ({ unlocked: false })),
      pollUnlock: vi.fn(async () => ({ unlocked: true }))
    });

    render(<MatrixTester service={keyboard} keys={keys()} rows={2} cols={2} />);

    fireEvent.click(screen.getByTestId("matrix-unlock"));

    await waitFor(() => expect(keyboard.startUnlock).toHaveBeenCalledOnce());
    expect(keyboard.pollUnlock).toHaveBeenCalledOnce();
  });

  it("marks current pressed keys and latches on keys until reset", async () => {
    vi.useFakeTimers();
    const keyboard = service({
      pollMatrix: vi
        .fn()
        .mockResolvedValueOnce(Uint8Array.of(0, 0, 0b00000001, 0b00000000))
        .mockResolvedValue(Uint8Array.of(0, 0, 0b00000010, 0b00000000))
    });

    render(<MatrixTester service={keyboard} keys={keys()} rows={2} cols={2} pollIntervalMs={20} />);

    await act(async () => {
      fireEvent.click(screen.getByTestId("matrix-activate"));
    });
    await flush();
    expect(screen.getByTestId("keyboard-key-k00")).toHaveAttribute("data-pressed", "true");
    expect(screen.getByTestId("keyboard-key-k00")).toHaveAttribute("data-on", "true");

    await act(async () => {
      await vi.advanceTimersByTimeAsync(20);
    });

    expect(screen.getByTestId("keyboard-key-k00")).toHaveAttribute("data-pressed", "false");
    expect(screen.getByTestId("keyboard-key-k00")).toHaveAttribute("data-on", "true");
    expect(screen.getByTestId("keyboard-key-k01")).toHaveAttribute("data-pressed", "true");
    expect(screen.getByTestId("keyboard-key-k01")).toHaveAttribute("data-on", "true");

    fireEvent.click(screen.getByTestId("matrix-reset"));
    expect(screen.getByTestId("keyboard-key-k00")).toHaveAttribute("data-pressed", "false");
    expect(screen.getByTestId("keyboard-key-k00")).toHaveAttribute("data-on", "false");
    expect(screen.getByTestId("keyboard-key-k01")).toHaveAttribute("data-on", "false");
  });

  it("stops active polling and exposes an error when polling fails", async () => {
    vi.useFakeTimers();
    const keyboard = service({
      pollMatrix: vi.fn(async () => {
        throw new Error("matrix unavailable");
      })
    });

    render(<MatrixTester service={keyboard} keys={keys()} rows={2} cols={2} pollIntervalMs={20} />);

    await act(async () => {
      fireEvent.click(screen.getByTestId("matrix-activate"));
    });
    await flush();

    expect(screen.getByRole("alert")).toHaveTextContent("matrix unavailable");
    expect(screen.getByTestId("matrix-activate")).not.toBeDisabled();
    expect(screen.getByTestId("matrix-deactivate")).toBeDisabled();

    await act(async () => {
      await vi.advanceTimersByTimeAsync(80);
    });
    expect(keyboard.pollMatrix).toHaveBeenCalledTimes(1);
  });

  it("renders unavailable state for invalid matrix tester", () => {
    const keyboard = service();

    render(<MatrixTester service={keyboard} keys={keys()} rows={2} cols={2} valid={false} />);

    expect(screen.getByText("Matrix tester is unavailable.")).toBeInTheDocument();
    expect(keyboard.getUnlockStatus).not.toHaveBeenCalled();
  });
});
