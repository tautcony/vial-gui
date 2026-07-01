import { useEffect, useMemo, useState } from "react";

import type { Hsv, VialRgbInfo, VialRgbMode } from "../../core/protocol/lighting";

export interface LightingEditorCapabilities {
  readonly qmkRgblight?: boolean;
  readonly qmkBacklight?: boolean;
  readonly vialRgb?: boolean;
}

export interface QmkRgblightState {
  readonly brightness: number;
  readonly effect: number;
  readonly speed: number;
  readonly color: readonly [number, number];
}

export interface QmkBacklightState {
  readonly brightness: number;
  readonly effect: number;
}

export interface VialRgbState extends VialRgbMode {
  readonly info: VialRgbInfo;
  readonly supportedEffects: readonly number[];
}

export interface LightingEditorService {
  getQmkRgblightBrightness(): Promise<number>;
  getQmkRgblightEffect(): Promise<number>;
  getQmkRgblightEffectSpeed(): Promise<number>;
  getQmkRgblightColor(): Promise<readonly [number, number]>;
  setQmkRgblightBrightness(value: number): Promise<void>;
  setQmkRgblightEffect(value: number): Promise<void>;
  setQmkRgblightEffectSpeed(value: number): Promise<void>;
  setQmkRgblightColor(hue: number, saturation: number): Promise<void>;
  getQmkBacklightBrightness(): Promise<number>;
  getQmkBacklightEffect(): Promise<number>;
  setQmkBacklightBrightness(value: number): Promise<void>;
  setQmkBacklightEffect(value: number): Promise<void>;
  getVialRgbInfo(): Promise<VialRgbInfo>;
  getVialRgbSupportedEffects(): Promise<number[]>;
  getVialRgbMode(): Promise<VialRgbMode>;
  setVialRgbMode(mode: number, speed: number, hsv: Hsv): Promise<void>;
  save(): Promise<void>;
}

export interface LoadedLightingEditorState {
  readonly qmkRgblight: QmkRgblightState | null;
  readonly qmkBacklight: QmkBacklightState | null;
  readonly vialRgb: VialRgbState | null;
}

export interface UseLightingEditorOptions {
  readonly service: LightingEditorService;
  readonly capabilities: LightingEditorCapabilities;
}

export interface UseLightingEditorState extends LoadedLightingEditorState {
  readonly loading: boolean;
  readonly saving: boolean;
  readonly error: string | null;
  readonly unavailable: boolean;
  setQmkRgblightBrightness(value: number): Promise<void>;
  setQmkRgblightEffect(value: number): Promise<void>;
  setQmkRgblightEffectSpeed(value: number): Promise<void>;
  setQmkRgblightColor(hue: number, saturation: number): Promise<void>;
  setQmkBacklightBrightness(value: number): Promise<void>;
  setQmkBacklightEffect(value: number): Promise<void>;
  setVialRgbMode(mode: number): Promise<void>;
  setVialRgbSpeed(speed: number): Promise<void>;
  setVialRgbHsv(hsv: Hsv): Promise<void>;
  save(): Promise<void>;
}

function clampByte(value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  return Math.min(255, Math.max(0, Math.round(value)));
}

function hasAnyCapability(capabilities: LightingEditorCapabilities): boolean {
  return capabilities.qmkRgblight === true || capabilities.qmkBacklight === true || capabilities.vialRgb === true;
}

export async function loadLightingEditorState(
  service: LightingEditorService,
  capabilities: LightingEditorCapabilities
): Promise<LoadedLightingEditorState> {
  const [qmkRgblight, qmkBacklight, vialRgb] = await Promise.all([
    capabilities.qmkRgblight === true
      ? Promise.all([
          service.getQmkRgblightBrightness(),
          service.getQmkRgblightEffect(),
          service.getQmkRgblightEffectSpeed(),
          service.getQmkRgblightColor()
        ]).then(([brightness, effect, speed, color]) => ({ brightness, effect, speed, color }))
      : Promise.resolve(null),
    capabilities.qmkBacklight === true
      ? Promise.all([service.getQmkBacklightBrightness(), service.getQmkBacklightEffect()]).then(
          ([brightness, effect]) => ({ brightness, effect })
        )
      : Promise.resolve(null),
    capabilities.vialRgb === true
      ? Promise.all([service.getVialRgbInfo(), service.getVialRgbSupportedEffects(), service.getVialRgbMode()]).then(
          ([info, supportedEffects, mode]) => ({
            ...mode,
            info,
            supportedEffects: supportedEffects.filter((effect, index, values) => values.indexOf(effect) === index)
          })
        )
      : Promise.resolve(null)
  ]);

  return { qmkRgblight, qmkBacklight, vialRgb };
}

export function useLightingEditor({ service, capabilities }: UseLightingEditorOptions): UseLightingEditorState {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [qmkRgblight, setQmkRgblight] = useState<QmkRgblightState | null>(null);
  const [qmkBacklight, setQmkBacklight] = useState<QmkBacklightState | null>(null);
  const [vialRgb, setVialRgb] = useState<VialRgbState | null>(null);

  const unavailable = useMemo(() => !hasAnyCapability(capabilities), [capabilities]);

  useEffect(() => {
    let cancelled = false;

    async function loadInitial(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        if (!hasAnyCapability(capabilities)) {
          setQmkRgblight(null);
          setQmkBacklight(null);
          setVialRgb(null);
          return;
        }
        const loaded = await loadLightingEditorState(service, capabilities);
        if (cancelled) {
          return;
        }
        setQmkRgblight(loaded.qmkRgblight);
        setQmkBacklight(loaded.qmkBacklight);
        setVialRgb(loaded.vialRgb);
      } catch (caught) {
        if (!cancelled) {
          setError(caught instanceof Error ? caught.message : String(caught));
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    void loadInitial();
    return () => {
      cancelled = true;
    };
  }, [service, capabilities]);

  async function write(action: () => Promise<void>): Promise<void> {
    setError(null);
    try {
      await action();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    }
  }

  async function setQmkRgblightBrightness(value: number): Promise<void> {
    const next = clampByte(value);
    await write(async () => {
      await service.setQmkRgblightBrightness(next);
      setQmkRgblight((current) => (current === null ? current : { ...current, brightness: next }));
    });
  }

  async function setQmkRgblightEffect(value: number): Promise<void> {
    const next = clampByte(value);
    await write(async () => {
      await service.setQmkRgblightEffect(next);
      setQmkRgblight((current) => (current === null ? current : { ...current, effect: next }));
    });
  }

  async function setQmkRgblightEffectSpeed(value: number): Promise<void> {
    const next = clampByte(value);
    await write(async () => {
      await service.setQmkRgblightEffectSpeed(next);
      setQmkRgblight((current) => (current === null ? current : { ...current, speed: next }));
    });
  }

  async function setQmkRgblightColor(hue: number, saturation: number): Promise<void> {
    const color = [clampByte(hue), clampByte(saturation)] as const;
    await write(async () => {
      await service.setQmkRgblightColor(color[0], color[1]);
      setQmkRgblight((current) => (current === null ? current : { ...current, color }));
    });
  }

  async function setQmkBacklightBrightness(value: number): Promise<void> {
    const next = clampByte(value);
    await write(async () => {
      await service.setQmkBacklightBrightness(next);
      setQmkBacklight((current) => (current === null ? current : { ...current, brightness: next }));
    });
  }

  async function setQmkBacklightEffect(value: number): Promise<void> {
    const next = clampByte(value);
    await write(async () => {
      await service.setQmkBacklightEffect(next);
      setQmkBacklight((current) => (current === null ? current : { ...current, effect: next }));
    });
  }

  async function writeVialRgb(next: Pick<VialRgbState, "mode" | "speed" | "hsv">): Promise<void> {
    await write(async () => {
      await service.setVialRgbMode(next.mode, next.speed, next.hsv);
      setVialRgb((current) => (current === null ? current : { ...current, ...next }));
    });
  }

  async function setVialRgbMode(mode: number): Promise<void> {
    if (vialRgb === null) {
      return;
    }
    await writeVialRgb({ mode, speed: vialRgb.speed, hsv: vialRgb.hsv });
  }

  async function setVialRgbSpeed(speed: number): Promise<void> {
    if (vialRgb === null) {
      return;
    }
    await writeVialRgb({ mode: vialRgb.mode, speed: clampByte(speed), hsv: vialRgb.hsv });
  }

  async function setVialRgbHsv(hsv: Hsv): Promise<void> {
    if (vialRgb === null) {
      return;
    }
    const nextHsv = [clampByte(hsv[0]), clampByte(hsv[1]), clampByte(hsv[2])] as const;
    await writeVialRgb({ mode: vialRgb.mode, speed: vialRgb.speed, hsv: nextHsv });
  }

  async function save(): Promise<void> {
    if (unavailable || saving) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await service.save();
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setSaving(false);
    }
  }

  return {
    loading,
    saving,
    error,
    unavailable,
    qmkRgblight,
    qmkBacklight,
    vialRgb,
    setQmkRgblightBrightness,
    setQmkRgblightEffect,
    setQmkRgblightEffectSpeed,
    setQmkRgblightColor,
    setQmkBacklightBrightness,
    setQmkBacklightEffect,
    setVialRgbMode,
    setVialRgbSpeed,
    setVialRgbHsv,
    save
  };
}
