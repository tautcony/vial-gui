import type { ChangeEvent, ReactElement } from "react";
import { useEffect, useMemo, useState } from "react";

import { decodeAnyKeycode } from "../../core/anyKeycode";
import type { KeycodeRegistry } from "../../core/keycodes";

export interface AnyKeycodeDialogAcceptPayload {
  expression: string;
  value: number;
  qmkId: string;
}

export interface AnyKeycodeDialogProps {
  registry: KeycodeRegistry;
  open: boolean;
  initialValue?: string;
  onAccept: (payload: AnyKeycodeDialogAcceptPayload) => void;
  onClose: () => void;
}

interface ValidationState {
  status: "empty" | "invalid" | "valid";
  message: string;
  value: number | null;
  qmkId: string | null;
}

function validateExpression(expression: string, registry: KeycodeRegistry): ValidationState {
  const trimmed = expression.trim();
  if (trimmed.length === 0) {
    return {
      status: "empty",
      message: "输入表达式",
      value: null,
      qmkId: null,
    };
  }

  try {
    const value = decodeAnyKeycode(trimmed, registry);
    return {
      status: "valid",
      message: "表达式有效",
      value,
      qmkId: registry.serialize(value),
    };
  } catch (error) {
    return {
      status: "invalid",
      message: error instanceof Error ? error.message : "表达式无效",
      value: null,
      qmkId: null,
    };
  }
}

export function AnyKeycodeDialog({
  registry,
  open,
  initialValue = "",
  onAccept,
  onClose,
}: AnyKeycodeDialogProps): ReactElement | null {
  const [expression, setExpression] = useState(initialValue);

  useEffect(() => {
    if (open) {
      setExpression(initialValue);
    }
  }, [initialValue, open]);

  const validation = useMemo(() => validateExpression(expression, registry), [expression, registry]);
  const canAccept = validation.status === "valid" && validation.value !== null && validation.qmkId !== null;

  function accept(): void {
    if (!canAccept || validation.value === null || validation.qmkId === null) {
      return;
    }
    onAccept({
      expression: expression.trim(),
      value: validation.value,
      qmkId: validation.qmkId,
    });
  }

  function updateExpression(event: ChangeEvent<HTMLInputElement>): void {
    setExpression((event.currentTarget as unknown as { value: string }).value);
  }

  if (!open) {
    return null;
  }

  return (
    <div
      className="any-keycode-dialog"
      role="dialog"
      aria-modal="true"
      aria-labelledby="any-keycode-dialog-title"
      data-testid="any-keycode-dialog"
      data-state={validation.status}
    >
      <h2 id="any-keycode-dialog-title">Any keycode</h2>
      <label htmlFor="any-keycode-dialog-expression">Expression</label>
      <input
        id="any-keycode-dialog-expression"
        type="text"
        value={expression}
        aria-invalid={validation.status === "invalid"}
        aria-describedby="any-keycode-dialog-status"
        onChange={updateExpression}
      />
      <div id="any-keycode-dialog-status" role="status" data-testid="any-keycode-dialog-status">
        {validation.message}
      </div>
      {validation.status === "valid" && validation.value !== null && validation.qmkId !== null ? (
        <dl data-testid="any-keycode-dialog-computed">
          <dt>Value</dt>
          <dd data-testid="any-keycode-dialog-value">{validation.value}</dd>
          <dt>QMK</dt>
          <dd data-testid="any-keycode-dialog-qmk-id">{validation.qmkId}</dd>
        </dl>
      ) : null}
      <button type="button" onClick={onClose}>
        Cancel
      </button>
      <button type="button" disabled={!canAccept} onClick={accept}>
        OK
      </button>
    </div>
  );
}
