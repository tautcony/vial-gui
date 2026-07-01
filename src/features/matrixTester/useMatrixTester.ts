import { useCallback, useEffect, useMemo, useRef, useState } from "react";

import type { KleKey } from "../../core/layout/kleSerial";
import type { KeyboardViewKey } from "../keyboard";

export interface MatrixTesterUnlockStatus {
  readonly unlocked: boolean;
  readonly inProgress?: boolean;
}

export interface MatrixTesterService {
  getUnlockStatus(): Promise<MatrixTesterUnlockStatus>;
  startUnlock?(): Promise<void>;
  pollUnlock?(): Promise<MatrixTesterUnlockStatus>;
  pollMatrix(): Promise<Uint8Array | number[][]>;
}

export interface MatrixTesterKey {
  readonly id?: string;
  readonly key: KleKey;
  readonly row: number | null;
  readonly col: number | null;
  readonly label?: string;
}

export interface UseMatrixTesterOptions {
  readonly service: MatrixTesterService;
  readonly keys: readonly MatrixTesterKey[];
  readonly rows: number;
  readonly cols: number;
  readonly valid?: boolean;
  readonly pollIntervalMs?: number;
}

export interface UseMatrixTesterState {
  readonly active: boolean;
  readonly unavailable: boolean;
  readonly unlocked: boolean;
  readonly unlocking: boolean;
  readonly error: string | null;
  readonly keyboardKeys: readonly KeyboardViewKey[];
  readonly pressedKeys: readonly string[];
  readonly onKeys: readonly string[];
  activate(): void;
  deactivate(): void;
  unlock(): Promise<void>;
  reset(): void;
}

interface MatrixTesterTarget {
  readonly id: string;
  readonly row: number | null;
  readonly col: number | null;
}

export function matrixTesterKeyId(key: MatrixTesterKey, index: number): string {
  if (key.id) {
    return key.id;
  }
  return key.row === null || key.col === null ? `matrix-decal-${index}` : `matrix-${key.row}-${key.col}-${index}`;
}

export function decodeMatrixPollRows(data: Uint8Array | number[][], rows: number, cols: number): boolean[][] {
  if (Array.isArray(data)) {
    return Array.from({ length: rows }, (_, row) =>
      Array.from({ length: cols }, (_, col) => Boolean(data[row]?.[col]))
    );
  }

  const rowSize = Math.ceil(cols / 8);
  return Array.from({ length: rows }, (_, row) =>
    Array.from({ length: cols }, (_, col) => {
      const rowDataStart = 2 + row * rowSize;
      const byteOffset = rowDataStart + (rowSize - 1 - Math.floor(col / 8));
      const value = data[byteOffset] ?? 0;
      return ((value >> (col % 8)) & 1) === 1;
    })
  );
}

function errorMessage(caught: unknown): string {
  return caught instanceof Error ? caught.message : String(caught);
}

function idsForPressedRows(targets: readonly MatrixTesterTarget[], rows: readonly (readonly boolean[])[]): string[] {
  return targets
    .filter((target) => target.row !== null && target.col !== null && rows[target.row]?.[target.col] === true)
    .map((target) => target.id);
}

export function useMatrixTester({
  service,
  keys,
  rows,
  cols,
  valid = true,
  pollIntervalMs = 20
}: UseMatrixTesterOptions): UseMatrixTesterState {
  const [active, setActive] = useState(false);
  const [unlocked, setUnlocked] = useState(false);
  const [unlocking, setUnlocking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pressedKeys, setPressedKeys] = useState<string[]>([]);
  const [onKeys, setOnKeys] = useState<string[]>([]);
  const pollingRef = useRef(false);

  const targets = useMemo<MatrixTesterTarget[]>(
    () =>
      keys.map((key, index) => ({
        id: matrixTesterKeyId(key, index),
        row: key.row,
        col: key.col
      })),
    [keys]
  );

  const keyboardKeys = useMemo<KeyboardViewKey[]>(
    () =>
      keys.map((key, index) => ({
        id: targets[index]?.id ?? matrixTesterKeyId(key, index),
        key: key.key,
        ...(key.label !== undefined ? { label: key.label } : {})
      })),
    [keys, targets]
  );

  const stopWithError = useCallback((caught: unknown): void => {
    setError(errorMessage(caught));
    setActive(false);
  }, []);

  const pollOnce = useCallback(async (): Promise<void> => {
    if (!valid) {
      setActive(false);
      return;
    }

    const status = await service.getUnlockStatus();
    setUnlocked(status.unlocked);
    setUnlocking(status.inProgress === true);

    if (!status.unlocked) {
      setPressedKeys([]);
      return;
    }

    const rowsState = decodeMatrixPollRows(await service.pollMatrix(), rows, cols);
    const pressed = idsForPressedRows(targets, rowsState);
    setPressedKeys(pressed);
    setOnKeys((previous) => [...new Set([...previous, ...pressed])]);
  }, [cols, rows, service, targets, valid]);

  useEffect(() => {
    if (!active || !valid) {
      pollingRef.current = false;
      return;
    }

    pollingRef.current = true;
    let cancelled = false;
    let timeout: ReturnType<typeof setTimeout> | undefined;

    async function pollLoop(): Promise<void> {
      if (cancelled || !pollingRef.current) {
        return;
      }
      try {
        await pollOnce();
      } catch (caught) {
        pollingRef.current = false;
        if (!cancelled) {
          stopWithError(caught);
        }
        return;
      }
      if (!cancelled && pollingRef.current) {
        timeout = setTimeout(() => void pollLoop(), pollIntervalMs);
      }
    }

    void pollLoop();
    return () => {
      cancelled = true;
      pollingRef.current = false;
      if (timeout !== undefined) {
        clearTimeout(timeout);
      }
    };
  }, [active, pollIntervalMs, pollOnce, stopWithError, valid]);

  function activate(): void {
    if (!valid) {
      return;
    }
    setError(null);
    setActive(true);
  }

  function deactivate(): void {
    setActive(false);
    setPressedKeys([]);
  }

  async function unlock(): Promise<void> {
    if (!valid) {
      return;
    }
    setError(null);
    setUnlocking(true);
    try {
      await service.startUnlock?.();
      const status = service.pollUnlock ? await service.pollUnlock() : await service.getUnlockStatus();
      setUnlocked(status.unlocked);
      setUnlocking(status.inProgress === true);
    } catch (caught) {
      stopWithError(caught);
      setUnlocking(false);
    }
  }

  function reset(): void {
    setPressedKeys([]);
    setOnKeys([]);
  }

  return {
    active,
    unavailable: !valid,
    unlocked,
    unlocking,
    error,
    keyboardKeys,
    pressedKeys,
    onKeys,
    activate,
    deactivate,
    unlock,
    reset
  };
}
