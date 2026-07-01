import type { ReactElement } from "react";

import { KeyboardView } from "../keyboard";
import {
  useMatrixTester,
  type MatrixTesterKey,
  type MatrixTesterService
} from "./useMatrixTester";

export interface MatrixTesterProps {
  readonly service: MatrixTesterService;
  readonly keys: readonly MatrixTesterKey[];
  readonly rows: number;
  readonly cols: number;
  readonly valid?: boolean;
  readonly pollIntervalMs?: number;
}

export function MatrixTester({
  service,
  keys,
  rows,
  cols,
  valid = true,
  pollIntervalMs
}: MatrixTesterProps): ReactElement {
  const tester = useMatrixTester({
    service,
    keys,
    rows,
    cols,
    valid,
    ...(pollIntervalMs !== undefined ? { pollIntervalMs } : {})
  });

  if (tester.unavailable) {
    return (
      <section aria-label="Matrix tester" data-testid="matrix-tester">
        <p>Matrix tester is unavailable.</p>
      </section>
    );
  }

  return (
    <section aria-label="Matrix tester" data-testid="matrix-tester">
      {tester.error ? <p role="alert">{tester.error}</p> : null}

      <KeyboardView
        keys={tester.keyboardKeys}
        pressedKeys={tester.pressedKeys}
        onKeys={tester.onKeys}
        disabledKeys={tester.keyboardKeys.map((key) => key.id ?? "")}
      />

      <div role="group" aria-label="Matrix tester controls">
        <button
          type="button"
          data-testid="matrix-activate"
          disabled={tester.active}
          onClick={tester.activate}
        >
          Activate
        </button>
        <button
          type="button"
          data-testid="matrix-deactivate"
          disabled={!tester.active}
          onClick={tester.deactivate}
        >
          Deactivate
        </button>
        {!tester.unlocked ? (
          <>
            <span>Unlock the keyboard before testing:</span>
            <button
              type="button"
              data-testid="matrix-unlock"
              disabled={tester.unlocking}
              onClick={() => void tester.unlock()}
            >
              Unlock
            </button>
          </>
        ) : null}
        <button type="button" data-testid="matrix-reset" onClick={tester.reset}>
          Reset
        </button>
      </div>
    </section>
  );
}
