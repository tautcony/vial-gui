import type { MouseEvent, ReactElement, ReactNode } from "react";
import { useMemo, useState } from "react";

import {
  buildKeyboardGeometry,
  hitTestKeyboard,
  type HitTestResult,
  type KeyboardGeometry,
  type KeyboardGeometryInput,
  type KeyGeometry,
  type Point
} from "./geometry";
import {
  resolveKeyboardKeyDisplay,
  type KeyboardKeyDisplayInfo,
  type KeyboardKeyDisplayInput
} from "./display";

export interface KeyboardViewKey extends KeyboardGeometryInput, KeyboardKeyDisplayInput {
  label?: ReactNode;
  maskLabel?: ReactNode;
  displayInfo?: KeyboardKeyDisplayInfo;
  tooltip?: string;
}

export interface KeyboardKeySelection {
  key: KeyGeometry;
  keyId: string;
  index: number;
  masked: boolean;
}

type KeyStateInput = ReadonlySet<string> | readonly string[];

interface ElementWithBounds {
  getBoundingClientRect(): {
    left: number;
    top: number;
  };
}

export interface KeyboardViewProps {
  keys: readonly KeyboardViewKey[];
  zoom?: number;
  selectedKeyId?: string | null;
  selectedKeys?: KeyStateInput;
  activeKeys?: KeyStateInput;
  pressedKeys?: KeyStateInput;
  onKeys?: KeyStateInput;
  disabledKeys?: KeyStateInput;
  maskedKeys?: KeyStateInput;
  tooltips?: Readonly<Record<string, string>> | ((key: KeyGeometry) => string | undefined);
  onKeySelect?: (selection: KeyboardKeySelection) => void;
}

function hasState(input: KeyStateInput | undefined, keyId: string): boolean {
  if (!input) {
    return false;
  }
  if (input instanceof Set) {
    return input.has(keyId);
  }
  if ("includes" in input) {
    return input.includes(keyId);
  }
  return input.has(keyId);
}

function keyPolygonPoints(points: readonly Point[]): string {
  return points.map((point) => `${point.x},${point.y}`).join(" ");
}

function eventPoint(event: MouseEvent<SVGSVGElement>): Point {
  const bounds = (event.currentTarget as unknown as ElementWithBounds).getBoundingClientRect();
  return {
    x: event.clientX - bounds.left,
    y: event.clientY - bounds.top
  };
}

function resolveHit(geometry: KeyboardGeometry, event: MouseEvent<SVGSVGElement>): HitTestResult | null {
  return hitTestKeyboard(geometry, eventPoint(event));
}

function resolveTooltip(
  key: KeyGeometry,
  source: KeyboardViewKey | undefined,
  tooltips: KeyboardViewProps["tooltips"]
): string | undefined {
  if (typeof tooltips === "function") {
    return tooltips(key);
  }
  return tooltips?.[key.id] ?? source?.tooltip ?? resolveDisplay(source)?.tooltip;
}

function resolveDisplay(source: KeyboardViewKey | undefined): KeyboardKeyDisplayInfo | undefined {
  if (!source) {
    return undefined;
  }
  return source.displayInfo ?? resolveKeyboardKeyDisplay(source);
}

function defaultLabel(key: KeyGeometry, source: KeyboardViewKey | undefined): ReactNode {
  return source?.label ?? resolveDisplay(source)?.outerLabel ?? key.source.labels.find((label): label is string => Boolean(label)) ?? key.id;
}

function defaultMaskLabel(source: KeyboardViewKey | undefined): ReactNode {
  return source?.maskLabel ?? resolveDisplay(source)?.innerLabel;
}

function isOverridden(source: KeyboardViewKey | undefined): boolean {
  return resolveDisplay(source)?.overridden ?? false;
}

export function KeyboardView({
  keys,
  zoom = 1,
  selectedKeyId = null,
  selectedKeys,
  activeKeys,
  pressedKeys,
  onKeys,
  disabledKeys,
  maskedKeys,
  tooltips,
  onKeySelect
}: KeyboardViewProps): ReactElement {
  const geometryInputs = useMemo(
    () =>
      keys.map((key) => ({
        ...key,
        masked: key.masked || hasState(maskedKeys, key.id ?? "")
      })),
    [keys, maskedKeys]
  );
  const geometry = useMemo(() => buildKeyboardGeometry(geometryInputs, { zoom }), [geometryInputs, zoom]);
  const [tooltip, setTooltip] = useState<{ keyId: string; text: string } | null>(null);

  function clearTooltip(): void {
    setTooltip(null);
  }

  function showTooltip(event: MouseEvent<SVGSVGElement>): void {
    const hit = resolveHit(geometry, event);
    if (!hit) {
      clearTooltip();
      return;
    }
    const source = keys[hit.key.index];
    const text = resolveTooltip(hit.key, source, tooltips);
    setTooltip(text ? { keyId: hit.key.id, text } : null);
  }

  function selectKey(event: MouseEvent<SVGSVGElement>): void {
    const hit = resolveHit(geometry, event);
    if (!hit || hasState(disabledKeys, hit.key.id)) {
      return;
    }
    onKeySelect?.({
      key: hit.key,
      keyId: hit.key.id,
      index: hit.key.index,
      masked: hit.masked
    });
  }

  return (
    <div
      className="keyboard-view"
      data-testid="keyboard-view"
      style={{ width: `${geometry.width}px`, height: `${geometry.height}px` }}
    >
      <svg
        role="grid"
        aria-label="Keyboard"
        className="keyboard-view__viewport"
        data-testid="keyboard-viewport"
        width={geometry.width}
        height={geometry.height}
        viewBox={`0 0 ${geometry.width} ${geometry.height}`}
        onClick={selectKey}
        onMouseMove={showTooltip}
        onMouseLeave={clearTooltip}
      >
        <g transform={`scale(${zoom})`}>
          {geometry.keys.map((key) => {
            const source = keys[key.index];
            const selected = selectedKeyId === key.id || hasState(selectedKeys, key.id);
            const active = hasState(activeKeys, key.id);
            const pressed = hasState(pressedKeys, key.id);
            const on = hasState(onKeys, key.id);
            const disabled = hasState(disabledKeys, key.id);
            const masked = key.masked;
            const maskLabel = masked ? defaultMaskLabel(source) : undefined;
            const overridden = isOverridden(source);

            return (
              <g
                key={key.id}
                role="gridcell"
                aria-label={key.id}
                aria-disabled={disabled || undefined}
                className="keyboard-view__key"
                data-testid={`keyboard-key-${key.id}`}
                data-key-id={key.id}
                data-selected={selected ? "true" : "false"}
                data-active={active ? "true" : "false"}
                data-pressed={pressed ? "true" : "false"}
                data-on={on ? "true" : "false"}
                data-disabled={disabled ? "true" : "false"}
                data-masked={masked ? "true" : "false"}
                data-kind={key.kind}
                data-overridden={overridden ? "true" : "false"}
              >
                {key.unionPolygon.map((polygon, polygonIndex) => (
                  <polygon
                    key={polygonIndex}
                    className="keyboard-view__key-shape"
                    points={keyPolygonPoints(polygon)}
                  />
                ))}
                {masked ? (
                  <polygon
                    className="keyboard-view__key-mask"
                    data-testid={`keyboard-key-${key.id}-mask`}
                    points={keyPolygonPoints(key.maskPolygon)}
                  />
                ) : null}
                <text
                  className="keyboard-view__key-label"
                  data-testid={`keyboard-key-${key.id}-label`}
                  x={key.textRect.x + key.textRect.width / 2}
                  y={key.textRect.y + key.textRect.height / 2}
                  textAnchor="middle"
                  dominantBaseline="middle"
                >
                  {defaultLabel(key, source)}
                </text>
                {masked ? (
                  <text
                    className="keyboard-view__key-mask-label"
                    data-testid={`keyboard-key-${key.id}-mask-label`}
                    x={key.maskRect.x + key.maskRect.width / 2}
                    y={key.maskRect.y + key.maskRect.height / 2}
                    textAnchor="middle"
                    dominantBaseline="middle"
                  >
                    {maskLabel}
                  </text>
                ) : null}
              </g>
            );
          })}
        </g>
      </svg>
      {tooltip ? (
        <div role="tooltip" data-testid="keyboard-tooltip" data-key-id={tooltip.keyId}>
          {tooltip.text}
        </div>
      ) : null}
    </div>
  );
}
