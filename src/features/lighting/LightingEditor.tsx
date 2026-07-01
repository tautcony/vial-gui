import type { ChangeEvent, ReactElement } from "react";

import { useLightingEditor, type LightingEditorCapabilities, type LightingEditorService } from "./useLightingEditor";

export interface LightingEditorProps {
  readonly service: LightingEditorService;
  readonly capabilities: LightingEditorCapabilities;
}

interface EffectOption {
  readonly id: number;
  readonly name: string;
  readonly colorPicker: boolean;
}

const QMK_RGBLIGHT_EFFECTS: readonly EffectOption[] = [
  { id: 0, name: "All Off", colorPicker: false },
  { id: 1, name: "Solid Color", colorPicker: true },
  { id: 2, name: "Breathing 1", colorPicker: true },
  { id: 3, name: "Breathing 2", colorPicker: true },
  { id: 4, name: "Breathing 3", colorPicker: true },
  { id: 5, name: "Breathing 4", colorPicker: true },
  { id: 6, name: "Rainbow Mood 1", colorPicker: false },
  { id: 7, name: "Rainbow Mood 2", colorPicker: false },
  { id: 8, name: "Rainbow Mood 3", colorPicker: false },
  { id: 9, name: "Rainbow Swirl 1", colorPicker: false },
  { id: 10, name: "Rainbow Swirl 2", colorPicker: false },
  { id: 11, name: "Rainbow Swirl 3", colorPicker: false },
  { id: 12, name: "Rainbow Swirl 4", colorPicker: false },
  { id: 13, name: "Rainbow Swirl 5", colorPicker: false },
  { id: 14, name: "Rainbow Swirl 6", colorPicker: false },
  { id: 15, name: "Snake 1", colorPicker: true },
  { id: 16, name: "Snake 2", colorPicker: true },
  { id: 17, name: "Snake 3", colorPicker: true },
  { id: 18, name: "Snake 4", colorPicker: true },
  { id: 19, name: "Snake 5", colorPicker: true },
  { id: 20, name: "Snake 6", colorPicker: true },
  { id: 21, name: "Knight 1", colorPicker: true },
  { id: 22, name: "Knight 2", colorPicker: true },
  { id: 23, name: "Knight 3", colorPicker: true },
  { id: 24, name: "Christmas", colorPicker: true },
  { id: 25, name: "Gradient 1", colorPicker: true },
  { id: 26, name: "Gradient 2", colorPicker: true },
  { id: 27, name: "Gradient 3", colorPicker: true },
  { id: 28, name: "Gradient 4", colorPicker: true },
  { id: 29, name: "Gradient 5", colorPicker: true },
  { id: 30, name: "Gradient 6", colorPicker: true },
  { id: 31, name: "Gradient 7", colorPicker: true },
  { id: 32, name: "Gradient 8", colorPicker: true },
  { id: 33, name: "Gradient 9", colorPicker: true },
  { id: 34, name: "Gradient 10", colorPicker: true },
  { id: 35, name: "RGB Test", colorPicker: true },
  { id: 36, name: "Alternating", colorPicker: true }
];

const VIALRGB_EFFECT_NAMES = new Map<number, string>([
  [0, "Disable"],
  [1, "Direct Control"],
  [2, "Solid Color"],
  [3, "Alphas Mods"],
  [4, "Gradient Up Down"],
  [5, "Gradient Left Right"],
  [6, "Breathing"],
  [7, "Band Sat"],
  [8, "Band Val"],
  [9, "Band Pinwheel Sat"],
  [10, "Band Pinwheel Val"],
  [11, "Band Spiral Sat"],
  [12, "Band Spiral Val"],
  [13, "Cycle All"],
  [14, "Cycle Left Right"],
  [15, "Cycle Up Down"],
  [16, "Rainbow Moving Chevron"],
  [17, "Cycle Out In"],
  [18, "Cycle Out In Dual"],
  [19, "Cycle Pinwheel"],
  [20, "Cycle Spiral"],
  [21, "Dual Beacon"],
  [22, "Rainbow Beacon"],
  [23, "Rainbow Pinwheels"],
  [24, "Raindrops"],
  [25, "Jellybean Raindrops"],
  [26, "Hue Breathing"],
  [27, "Hue Pendulum"],
  [28, "Hue Wave"],
  [29, "Typing Heatmap"],
  [30, "Digital Rain"],
  [31, "Solid Reactive Simple"],
  [32, "Solid Reactive"],
  [33, "Solid Reactive Wide"],
  [34, "Solid Reactive Multiwide"],
  [35, "Solid Reactive Cross"],
  [36, "Solid Reactive Multicross"],
  [37, "Solid Reactive Nexus"],
  [38, "Solid Reactive Multinexus"],
  [39, "Splash"],
  [40, "Multisplash"],
  [41, "Solid Splash"],
  [42, "Solid Multisplash"],
  [43, "Pixel Rain"],
  [44, "Pixel Fractal"]
]);

function numericValue(event: ChangeEvent<HTMLInputElement | HTMLSelectElement>): number {
  return Number((event.currentTarget as unknown as { value: string }).value);
}

function checkedEffect(event: ChangeEvent<HTMLInputElement>): number {
  return (event.currentTarget as unknown as { checked: boolean }).checked ? 1 : 0;
}

function qmkEffect(id: number): EffectOption {
  return QMK_RGBLIGHT_EFFECTS.find((effect) => effect.id === id) ?? { id, name: `Effect ${id}`, colorPicker: true };
}

export function LightingEditor({ service, capabilities }: LightingEditorProps): ReactElement {
  const editor = useLightingEditor({ service, capabilities });

  if (editor.loading) {
    return <section aria-label="Lighting editor">Loading lighting...</section>;
  }

  if (editor.unavailable) {
    return (
      <section aria-label="Lighting editor" data-testid="lighting-editor">
        <p>Lighting controls are unavailable.</p>
      </section>
    );
  }

  const rgblightEffect = editor.qmkRgblight === null ? null : qmkEffect(editor.qmkRgblight.effect);
  const vialRgbEffects =
    editor.vialRgb?.supportedEffects.map((effect) => ({
      id: effect,
      name: VIALRGB_EFFECT_NAMES.get(effect) ?? `Effect ${effect}`
    })) ?? [];

  return (
    <section aria-label="Lighting editor" data-testid="lighting-editor">
      {editor.error ? <p role="alert">{editor.error}</p> : null}

      {editor.qmkRgblight ? (
        <fieldset>
          <legend>QMK RGBLight</legend>
          <label>
            <span>Underglow Effect</span>
            <select
              value={editor.qmkRgblight.effect}
              data-testid="qmk-rgblight-effect"
              onChange={(event) => void editor.setQmkRgblightEffect(numericValue(event))}
            >
              {QMK_RGBLIGHT_EFFECTS.map((effect) => (
                <option key={effect.id} value={effect.id}>
                  {effect.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>Underglow Brightness</span>
            <input
              type="range"
              min={0}
              max={255}
              value={editor.qmkRgblight.brightness}
              data-testid="qmk-rgblight-brightness"
              onChange={(event) => void editor.setQmkRgblightBrightness(numericValue(event))}
            />
          </label>
          <label>
            <span>Underglow Speed</span>
            <input
              type="range"
              min={0}
              max={255}
              value={editor.qmkRgblight.speed}
              data-testid="qmk-rgblight-speed"
              onChange={(event) => void editor.setQmkRgblightEffectSpeed(numericValue(event))}
            />
          </label>
          {rgblightEffect?.colorPicker ? (
            <div aria-label="Underglow Color">
              <label>
                <span>Hue</span>
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={editor.qmkRgblight.color[0]}
                  data-testid="qmk-rgblight-hue"
                  onChange={(event) =>
                    void editor.setQmkRgblightColor(numericValue(event), editor.qmkRgblight?.color[1] ?? 0)
                  }
                />
              </label>
              <label>
                <span>Saturation</span>
                <input
                  type="number"
                  min={0}
                  max={255}
                  value={editor.qmkRgblight.color[1]}
                  data-testid="qmk-rgblight-saturation"
                  onChange={(event) =>
                    void editor.setQmkRgblightColor(editor.qmkRgblight?.color[0] ?? 0, numericValue(event))
                  }
                />
              </label>
            </div>
          ) : null}
        </fieldset>
      ) : null}

      {editor.qmkBacklight ? (
        <fieldset>
          <legend>QMK Backlight</legend>
          <label>
            <span>Backlight Brightness</span>
            <input
              type="range"
              min={0}
              max={255}
              value={editor.qmkBacklight.brightness}
              data-testid="qmk-backlight-brightness"
              onChange={(event) => void editor.setQmkBacklightBrightness(numericValue(event))}
            />
          </label>
          <label>
            <span>Backlight Breathing</span>
            <input
              type="checkbox"
              checked={editor.qmkBacklight.effect === 1}
              data-testid="qmk-backlight-effect"
              onChange={(event) => void editor.setQmkBacklightEffect(checkedEffect(event))}
            />
          </label>
        </fieldset>
      ) : null}

      {editor.vialRgb ? (
        <fieldset>
          <legend>VialRGB</legend>
          <label>
            <span>RGB Effect</span>
            <select
              value={editor.vialRgb.mode}
              data-testid="vial-rgb-effect"
              onChange={(event) => void editor.setVialRgbMode(numericValue(event))}
            >
              {vialRgbEffects.map((effect) => (
                <option key={effect.id} value={effect.id}>
                  {effect.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            <span>RGB Speed</span>
            <input
              type="range"
              min={0}
              max={255}
              value={editor.vialRgb.speed}
              data-testid="vial-rgb-speed"
              onChange={(event) => void editor.setVialRgbSpeed(numericValue(event))}
            />
          </label>
          <label>
            <span>RGB Brightness</span>
            <input
              type="range"
              min={0}
              max={editor.vialRgb.info.maximumBrightness}
              value={editor.vialRgb.hsv[2]}
              data-testid="vial-rgb-value"
              onChange={(event) =>
                void editor.setVialRgbHsv([editor.vialRgb?.hsv[0] ?? 0, editor.vialRgb?.hsv[1] ?? 0, numericValue(event)])
              }
            />
          </label>
          <div aria-label="RGB Color">
            <label>
              <span>Hue</span>
              <input
                type="number"
                min={0}
                max={255}
                value={editor.vialRgb.hsv[0]}
                data-testid="vial-rgb-hue"
                onChange={(event) =>
                  void editor.setVialRgbHsv([numericValue(event), editor.vialRgb?.hsv[1] ?? 0, editor.vialRgb?.hsv[2] ?? 0])
                }
              />
            </label>
            <label>
              <span>Saturation</span>
              <input
                type="number"
                min={0}
                max={255}
                value={editor.vialRgb.hsv[1]}
                data-testid="vial-rgb-saturation"
                onChange={(event) =>
                  void editor.setVialRgbHsv([editor.vialRgb?.hsv[0] ?? 0, numericValue(event), editor.vialRgb?.hsv[2] ?? 0])
                }
              />
            </label>
          </div>
        </fieldset>
      ) : null}

      <button type="button" onClick={() => void editor.save()} disabled={editor.saving}>
        Save
      </button>
    </section>
  );
}
