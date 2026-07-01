import { createKeycodeRegistry, type KeycodeRegistry } from "../core/keycodes";
import {
  createLayoutChoices,
  packLayoutOptions,
  type LayoutChoice,
  type LayoutChoiceDefinition
} from "../core/layout/options";
import {
  BUFFER_FETCH_CHUNK,
  CMD_VIA_LIGHTING_GET_VALUE,
  CMD_VIA_LIGHTING_SAVE,
  CMD_VIA_LIGHTING_SET_VALUE,
  CMD_VIA_MACRO_GET_BUFFER,
  CMD_VIA_MACRO_GET_BUFFER_SIZE,
  CMD_VIA_MACRO_GET_COUNT,
  CMD_VIA_MACRO_SET_BUFFER,
  DYNAMIC_VIAL_COMBO_GET,
  DYNAMIC_VIAL_COMBO_SET,
  DYNAMIC_VIAL_ALT_REPEAT_KEY_GET,
  DYNAMIC_VIAL_ALT_REPEAT_KEY_SET,
  DYNAMIC_VIAL_KEY_OVERRIDE_GET,
  DYNAMIC_VIAL_KEY_OVERRIDE_SET,
  DYNAMIC_VIAL_TAP_DANCE_GET,
  DYNAMIC_VIAL_TAP_DANCE_SET,
  QMK_BACKLIGHT_BRIGHTNESS,
  QMK_BACKLIGHT_EFFECT,
  QMK_RGBLIGHT_BRIGHTNESS,
  QMK_RGBLIGHT_COLOR,
  QMK_RGBLIGHT_EFFECT,
  QMK_RGBLIGHT_EFFECT_SPEED,
  VIALRGB_GET_MODE,
  VIALRGB_GET_SUPPORTED,
  VIALRGB_SET_MODE
} from "../core/protocol/constants";
import {
  buildDynamicEntryGetCommand,
  buildDynamicEntrySetCommand
} from "../core/protocol/dynamic";
import {
  parseAltRepeatKeyEntry,
  parseComboEntry,
  parseKeyOverrideEntry,
  parseTapDanceEntry,
  serializeAltRepeatKeyEntry,
  serializeComboEntry,
  serializeKeyOverrideEntry,
  serializeTapDanceEntry,
  type AltRepeatKeyEntry,
  type FiveKeycodeEntry,
  type KeyOverrideEntry
} from "../core/protocol/dynamicEntries";
import {
  buildGetUnlockStatusCommand,
  buildLockCommand,
  buildMatrixPollCommand,
  buildQmkSettingsGetCommand,
  buildQmkSettingsQueryCommand,
  buildQmkSettingsResetCommand,
  buildQmkSettingsSetCommand,
  buildSetEncoderCommand,
  buildSetKeycodeCommand,
  buildSetLayoutOptionsCommand,
  buildUnlockPollCommand,
  buildUnlockStartCommand
} from "../core/protocol/keyboard";
import type { HidDeviceConnection } from "../services";
import { FakeHidService, type VirtualKeyboard } from "./fakes";

type MutableFiveKeycodeEntry = [number, number, number, number, number];

export interface KeyPosition {
  readonly row: number;
  readonly col: number;
}

export interface RenderedKey {
  readonly row: number;
  readonly col: number;
  readonly keycode: number;
  readonly text: string;
}

export interface FakeVilSnapshot {
  readonly layout: unknown;
  readonly keymap: number[][][];
  readonly encoder_layout: number[][][];
  readonly layout_options: number;
}

export interface FakeEditorFlowOptions {
  readonly keyboard: VirtualKeyboard;
  readonly hid?: FakeHidService;
}

export class FakeEditorFlowDriver {
  readonly keyboard: VirtualKeyboard;
  readonly keycodes: KeycodeRegistry;
  readonly layerButtons: readonly string[];
  activeKey: KeyPosition | undefined;
  activeMask = false;
  currentLayer = 0;
  scale = 1;

  private readonly hid: FakeHidService;
  private connection: HidDeviceConnection | undefined;

  constructor(options: FakeEditorFlowOptions) {
    this.keyboard = options.keyboard;
    this.hid = options.hid ?? new FakeHidService(options.keyboard);
    this.keycodes = createKeycodeRegistry({
      protocol: 6,
      layers: this.keyboard.layers,
      macroCount: this.keyboard.macroCount,
      tapDanceCount: this.keyboard.tapDance.length
    });
    this.layerButtons = Array.from({ length: this.keyboard.layers }, (_, layer) => String(layer));
  }

  get activeKeyIndex(): number | undefined {
    if (this.activeKey === undefined) {
      return undefined;
    }
    return this.positionToIndex(this.activeKey);
  }

  get allKeycodesPickerVisible(): boolean {
    return this.activeKey !== undefined && !this.activeMask;
  }

  get basicOnlyPickerVisible(): boolean {
    return this.activeKey !== undefined && this.activeMask;
  }

  async open(): Promise<void> {
    const [device] = await this.hid.enumerate();
    if (device === undefined) {
      throw new Error("fake editor flow requires one fake HID device");
    }
    this.connection = await this.hid.open(device);
  }

  async close(): Promise<void> {
    await this.connection?.close();
    this.connection = undefined;
  }

  selectKey(row: number, col: number): void {
    this.requirePosition(row, col);
    this.activeKey = { row, col };
    this.activeMask = false;
  }

  selectMaskInner(row: number, col: number): void {
    this.selectKey(row, col);
    this.activeMask = true;
  }

  async chooseKey(qmkId: string): Promise<void> {
    if (this.activeKey === undefined) {
      throw new Error("cannot choose a keycode without an active key");
    }
    const keycode = this.keycodes.deserialize(qmkId, { reraise: true });
    const existing = this.keycodeAt(this.currentLayer, this.activeKey.row, this.activeKey.col);
    const nextKeycode = this.activeMask ? (existing & 0xff00) | (keycode & 0x00ff) : keycode;

    await this.setKeycode(this.currentLayer, this.activeKey.row, this.activeKey.col, nextKeycode);
    this.advanceSelection();
  }

  async chooseEncoderKey(layer: number, index: number, direction: number, qmkId: string): Promise<void> {
    const keycode = this.keycodes.deserialize(qmkId, { reraise: true });
    await this.setEncoderKeycode(layer, index, direction, keycode);
  }

  async setEncoderKeycode(layer: number, index: number, direction: number, keycode: number): Promise<void> {
    await this.exchange(buildSetEncoderCommand(layer, index, direction, keycode));
  }

  createLayoutChoices(
    definitions: readonly LayoutChoiceDefinition[],
    packedValue = this.keyboard.layoutOptions
  ): LayoutChoice[] {
    return createLayoutChoices(definitions, packedValue);
  }

  async writeLayoutChoices(choices: readonly LayoutChoice[]): Promise<number> {
    const packed = packLayoutOptions(choices);
    await this.setLayoutOptions(packed);
    return packed;
  }

  async setLayoutOptions(options: number): Promise<void> {
    await this.exchange(buildSetLayoutOptionsCommand(options));
  }

  exportFakeVilSnapshot(): FakeVilSnapshot {
    return {
      layout: this.definitionLayout(),
      keymap: cloneKeymap(this.keyboard.keymap),
      encoder_layout: cloneEncoderLayout(this.keyboard.encoders),
      layout_options: this.keyboard.layoutOptions
    };
  }

  restoreFakeVilSnapshot(snapshot: Pick<FakeVilSnapshot, "keymap" | "encoder_layout" | "layout_options">): void {
    this.replaceKeymap(snapshot.keymap);
    this.replaceEncoderLayout(snapshot.encoder_layout);
    this.keyboard.layoutOptions = snapshot.layout_options;
  }

  zoomIn(): number {
    this.scale = roundScale(this.scale + 0.1);
    return this.scale;
  }

  zoomOut(): number {
    this.scale = roundScale(this.scale - 0.1);
    return this.scale;
  }

  switchLayer(layer: number): void {
    if (!Number.isInteger(layer) || layer < 0 || layer >= this.keyboard.layers) {
      throw new RangeError(`invalid layer ${layer}`);
    }
    this.currentLayer = layer;
    this.activeKey = undefined;
    this.activeMask = false;
  }

  renderedKeys(): RenderedKey[] {
    const keys: RenderedKey[] = [];
    for (let row = 0; row < this.keyboard.rows; row += 1) {
      for (let col = 0; col < this.keyboard.cols; col += 1) {
        const keycode = this.keycodeAt(this.currentLayer, row, col);
        keys.push({ row, col, keycode, text: this.keyText(keycode) });
      }
    }
    return keys;
  }

  renderedKeyText(row: number, col: number): string {
    this.requirePosition(row, col);
    return this.keyText(this.keycodeAt(this.currentLayer, row, col));
  }

  createComboEditor(index: number): FakeComboFlowDriver {
    return new FakeComboFlowDriver(this, index);
  }

  createTapDanceEditor(index: number): FakeTapDanceFlowDriver {
    return new FakeTapDanceFlowDriver(this, index);
  }

  createMacroEditor(): FakeMacroFlowDriver {
    return new FakeMacroFlowDriver(this);
  }

  createKeyOverrideEditor(index: number): FakeKeyOverrideFlowDriver {
    return new FakeKeyOverrideFlowDriver(this, index);
  }

  createAltRepeatEditor(index: number): FakeAltRepeatFlowDriver {
    return new FakeAltRepeatFlowDriver(this, index);
  }

  createQmkSettingsEditor(): FakeQmkSettingsFlowDriver {
    return new FakeQmkSettingsFlowDriver(this);
  }

  createLightingEditor(): FakeLightingFlowDriver {
    return new FakeLightingFlowDriver(this);
  }

  createMatrixTester(): FakeMatrixTesterFlowDriver {
    return new FakeMatrixTesterFlowDriver(this);
  }

  keyText(keycode: number): string {
    return this.keycodes.serialize(keycode).replace("\n", " ");
  }

  async exchange(command: Uint8Array): Promise<Uint8Array> {
    if (this.connection === undefined) {
      throw new Error("fake editor flow driver is not open");
    }
    await this.connection.send(command);
    return this.connection.receive();
  }

  async setKeycode(layer: number, row: number, col: number, keycode: number): Promise<void> {
    await this.exchange(buildSetKeycodeCommand(layer, row, col, keycode));
  }

  private definitionLayout(): unknown {
    return (JSON.parse(this.keyboard.definitionJson) as { layouts?: { keymap?: unknown } }).layouts?.keymap;
  }

  private keycodeAt(layer: number, row: number, col: number): number {
    return this.keyboard.keymap[layer]?.[row]?.[col] ?? 0;
  }

  private replaceKeymap(keymap: readonly (readonly (readonly number[])[])[]): void {
    if (keymap.length !== this.keyboard.layers) {
      throw new RangeError(`snapshot keymap has ${keymap.length} layers, expected ${this.keyboard.layers}`);
    }
    for (let layer = 0; layer < this.keyboard.layers; layer += 1) {
      const rows = keymap[layer];
      if (rows?.length !== this.keyboard.rows) {
        throw new RangeError(`snapshot keymap layer ${layer} has invalid row count`);
      }
      for (let row = 0; row < this.keyboard.rows; row += 1) {
        const cols = rows[row];
        if (cols?.length !== this.keyboard.cols) {
          throw new RangeError(`snapshot keymap layer ${layer} row ${row} has invalid column count`);
        }
        for (let col = 0; col < this.keyboard.cols; col += 1) {
          this.keyboard.keymap[layer]![row]![col] = cols[col] ?? 0;
        }
      }
    }
  }

  private replaceEncoderLayout(encoderLayout: readonly (readonly (readonly number[])[])[]): void {
    if (encoderLayout.length !== this.keyboard.layers) {
      throw new RangeError(`snapshot encoder_layout has ${encoderLayout.length} layers, expected ${this.keyboard.layers}`);
    }
    for (let layer = 0; layer < this.keyboard.layers; layer += 1) {
      const encoders = encoderLayout[layer];
      if (encoders?.length !== this.keyboard.encoderCount) {
        throw new RangeError(`snapshot encoder_layout layer ${layer} has invalid encoder count`);
      }
      for (let index = 0; index < this.keyboard.encoderCount; index += 1) {
        const directions = encoders[index];
        if (directions?.length !== 2) {
          throw new RangeError(`snapshot encoder_layout layer ${layer} encoder ${index} must have two directions`);
        }
        this.keyboard.encoders[layer]![index]![0] = directions[0] ?? 0;
        this.keyboard.encoders[layer]![index]![1] = directions[1] ?? 0;
      }
    }
  }

  private advanceSelection(): void {
    if (this.activeKey === undefined) {
      return;
    }
    const next = this.positionToIndex(this.activeKey) + 1;
    this.activeKey = this.indexToPosition(next % (this.keyboard.rows * this.keyboard.cols));
    this.activeMask = false;
  }

  private positionToIndex(position: KeyPosition): number {
    return position.row * this.keyboard.cols + position.col;
  }

  private indexToPosition(index: number): KeyPosition {
    return {
      row: Math.floor(index / this.keyboard.cols),
      col: index % this.keyboard.cols
    };
  }

  private requirePosition(row: number, col: number): void {
    if (row < 0 || row >= this.keyboard.rows || col < 0 || col >= this.keyboard.cols) {
      throw new RangeError(`invalid key position ${row},${col}`);
    }
  }
}

export class FakeComboFlowDriver {
  readonly tabLabels: readonly string[];
  private selectedSlot: number | undefined;

  constructor(
    private readonly editor: FakeEditorFlowDriver,
    readonly index: number
  ) {
    this.requireIndex();
    this.tabLabels = Array.from({ length: this.editor.keyboard.combos.length }, (_, item) => String(item + 1));
  }

  get trayKeycodesVisible(): boolean {
    return this.selectedSlot !== undefined;
  }

  async read(): Promise<FiveKeycodeEntry> {
    const response = await this.editor.exchange(buildDynamicEntryGetCommand(DYNAMIC_VIAL_COMBO_GET, this.index));
    return parseComboEntry(response.slice(1));
  }

  async selectSlot(slot: number): Promise<void> {
    this.requireSlot(slot);
    this.selectedSlot = slot;
  }

  async chooseKey(qmkId: string): Promise<void> {
    if (this.selectedSlot === undefined) {
      throw new Error("cannot choose combo keycode without a selected combo slot");
    }
    const entry = mutableEntry(await this.read());
    entry[this.selectedSlot] = this.editor.keycodes.deserialize(qmkId, { reraise: true });
    await this.write(entry);
  }

  async chooseMaskInner(qmkId: string): Promise<void> {
    if (this.selectedSlot === undefined) {
      throw new Error("cannot choose combo mask inner keycode without a selected combo slot");
    }
    const entry = mutableEntry(await this.read());
    const current = entry[this.selectedSlot] ?? 0;
    entry[this.selectedSlot] =
      (current & 0xff00) | (this.editor.keycodes.deserialize(qmkId, { reraise: true }) & 0x00ff);
    await this.write(entry);
  }

  async renderedLabels(): Promise<string[]> {
    return (await this.read()).map((keycode) => this.editor.keyText(keycode));
  }

  private async write(entry: FiveKeycodeEntry): Promise<void> {
    await this.editor.exchange(
      buildDynamicEntrySetCommand(DYNAMIC_VIAL_COMBO_SET, this.index, serializeComboEntry(entry))
    );
  }

  private requireIndex(): void {
    if (this.editor.keyboard.combos[this.index] === undefined) {
      throw new RangeError(`combo index ${this.index} is out of range`);
    }
  }

  private requireSlot(slot: number): void {
    if (!Number.isInteger(slot) || slot < 0 || slot >= 5) {
      throw new RangeError(`combo slot ${slot} is out of range`);
    }
  }
}

export class FakeTapDanceFlowDriver {
  private saved: MutableFiveKeycodeEntry;
  private draft: MutableFiveKeycodeEntry;
  private selectedSlot: number | undefined;

  constructor(
    private readonly editor: FakeEditorFlowDriver,
    readonly index: number
  ) {
    const entry = this.editor.keyboard.tapDance[this.index];
    if (entry === undefined) {
      throw new RangeError(`tap dance index ${this.index} is out of range`);
    }
    this.saved = mutableEntry(entry);
    this.draft = mutableEntry(entry);
  }

  get trayKeycodesVisible(): boolean {
    return this.selectedSlot !== undefined;
  }

  get saveEnabled(): boolean {
    return !sameEntry(this.saved, this.draft);
  }

  get tabLabel(): string {
    return `${this.index}${this.saveEnabled ? "*" : ""}`;
  }

  get timeout(): number {
    return this.draft[4];
  }

  async selectSlot(slot: number): Promise<void> {
    if (!Number.isInteger(slot) || slot < 0 || slot >= 4) {
      throw new RangeError(`tap dance key slot ${slot} is out of range`);
    }
    this.selectedSlot = slot;
  }

  async chooseKey(qmkId: string): Promise<void> {
    if (this.selectedSlot === undefined) {
      throw new Error("cannot choose tap dance keycode without a selected key slot");
    }
    const entry = mutableEntry(await this.readDevice());
    entry[this.selectedSlot] = this.editor.keycodes.deserialize(qmkId, { reraise: true });
    await this.writeDevice(entry);
    this.saved = mutableEntry(entry);
    this.draft = mutableEntry(entry);
  }

  setTimeout(timeout: number): void {
    if (!Number.isInteger(timeout) || timeout < 0 || timeout > 0xffff) {
      throw new RangeError(`invalid tap dance timeout ${timeout}`);
    }
    this.draft = [this.draft[0], this.draft[1], this.draft[2], this.draft[3], timeout];
  }

  async save(): Promise<void> {
    await this.writeDevice(this.draft);
    this.saved = mutableEntry(this.draft);
  }

  revert(): void {
    this.draft = mutableEntry(this.saved);
  }

  async renderedLabels(): Promise<string[]> {
    const entry = await this.readDevice();
    return entry.slice(0, 4).map((keycode) => this.editor.keyText(keycode));
  }

  private async readDevice(): Promise<FiveKeycodeEntry> {
    const response = await this.editor.exchange(buildDynamicEntryGetCommand(DYNAMIC_VIAL_TAP_DANCE_GET, this.index));
    return parseTapDanceEntry(response.slice(1));
  }

  private async writeDevice(entry: FiveKeycodeEntry): Promise<void> {
    await this.editor.exchange(
      buildDynamicEntrySetCommand(DYNAMIC_VIAL_TAP_DANCE_SET, this.index, serializeTapDanceEntry(entry))
    );
  }
}

export class FakeMacroFlowDriver {
  constructor(private readonly editor: FakeEditorFlowDriver) {}

  async count(): Promise<number> {
    return (await this.editor.exchange(Uint8Array.of(CMD_VIA_MACRO_GET_COUNT)))[1] ?? 0;
  }

  async bufferSize(): Promise<number> {
    const response = await this.editor.exchange(Uint8Array.of(CMD_VIA_MACRO_GET_BUFFER_SIZE));
    return new DataView(response.buffer, response.byteOffset, response.byteLength).getUint16(1, false);
  }

  async readBuffer(offset: number, size: number): Promise<Uint8Array> {
    const response = await this.editor.exchange(bufferCommand(CMD_VIA_MACRO_GET_BUFFER, offset, size));
    return response.slice(4, 4 + size);
  }

  async writeBuffer(offset: number, payload: Uint8Array): Promise<void> {
    for (let written = 0; written < payload.length; written += BUFFER_FETCH_CHUNK) {
      const chunk = payload.slice(written, written + BUFFER_FETCH_CHUNK);
      await this.editor.exchange(bufferCommand(CMD_VIA_MACRO_SET_BUFFER, offset + written, chunk.length, chunk));
    }
  }
}

export class FakeKeyOverrideFlowDriver {
  constructor(
    private readonly editor: FakeEditorFlowDriver,
    readonly index: number
  ) {
    if (this.editor.keyboard.keyOverrides[this.index] === undefined) {
      throw new RangeError(`key override index ${this.index} is out of range`);
    }
  }

  async read(): Promise<KeyOverrideEntry> {
    const response = await this.editor.exchange(buildDynamicEntryGetCommand(DYNAMIC_VIAL_KEY_OVERRIDE_GET, this.index));
    return parseKeyOverrideEntry(response.slice(1));
  }

  async chooseTriggerKey(qmkId: string): Promise<void> {
    await this.update({ trigger: this.editor.keycodes.deserialize(qmkId, { reraise: true }) });
  }

  async chooseReplacementKey(qmkId: string): Promise<void> {
    await this.update({ replacement: this.editor.keycodes.deserialize(qmkId, { reraise: true }) });
  }

  async update(patch: Partial<KeyOverrideEntry>): Promise<KeyOverrideEntry> {
    const next = { ...(await this.read()), ...patch };
    await this.write(next);
    return next;
  }

  async write(entry: KeyOverrideEntry): Promise<void> {
    await this.editor.exchange(
      buildDynamicEntrySetCommand(DYNAMIC_VIAL_KEY_OVERRIDE_SET, this.index, serializeKeyOverrideEntry(entry))
    );
  }
}

export class FakeAltRepeatFlowDriver {
  constructor(
    private readonly editor: FakeEditorFlowDriver,
    readonly index: number
  ) {
    if (this.editor.keyboard.altRepeatKeys[this.index] === undefined) {
      throw new RangeError(`alt repeat key index ${this.index} is out of range`);
    }
  }

  async read(): Promise<AltRepeatKeyEntry> {
    const response = await this.editor.exchange(buildDynamicEntryGetCommand(DYNAMIC_VIAL_ALT_REPEAT_KEY_GET, this.index));
    return parseAltRepeatKeyEntry(response.slice(1));
  }

  async chooseKey(qmkId: string): Promise<void> {
    await this.update({ keycode: this.editor.keycodes.deserialize(qmkId, { reraise: true }) });
  }

  async chooseAltKey(qmkId: string): Promise<void> {
    await this.update({ altKeycode: this.editor.keycodes.deserialize(qmkId, { reraise: true }) });
  }

  async update(patch: Partial<AltRepeatKeyEntry>): Promise<AltRepeatKeyEntry> {
    const next = { ...(await this.read()), ...patch };
    await this.write(next);
    return next;
  }

  async write(entry: AltRepeatKeyEntry): Promise<void> {
    await this.editor.exchange(
      buildDynamicEntrySetCommand(DYNAMIC_VIAL_ALT_REPEAT_KEY_SET, this.index, serializeAltRepeatKeyEntry(entry))
    );
  }
}

export class FakeQmkSettingsFlowDriver {
  constructor(private readonly editor: FakeEditorFlowDriver) {}

  async querySupported(start = 0): Promise<number[]> {
    const response = await this.editor.exchange(buildQmkSettingsQueryCommand(start));
    const view = new DataView(response.buffer, response.byteOffset, response.byteLength);
    const ids: number[] = [];
    for (let offset = 0; offset + 1 < response.length; offset += 2) {
      const qsid = view.getUint16(offset, true);
      if (qsid === 0xffff) {
        break;
      }
      ids.push(qsid);
    }
    return ids;
  }

  async get(qsid: number): Promise<Uint8Array | undefined> {
    const response = await this.editor.exchange(buildQmkSettingsGetCommand(qsid));
    return response[0] === 0 ? response.slice(1) : undefined;
  }

  async set(qsid: number, payload: Uint8Array): Promise<void> {
    await this.editor.exchange(buildQmkSettingsSetCommand(qsid, payload));
  }

  async reset(): Promise<void> {
    await this.editor.exchange(buildQmkSettingsResetCommand());
  }
}

export class FakeLightingFlowDriver {
  constructor(private readonly editor: FakeEditorFlowDriver) {}

  async setRgbLightBrightness(value: number): Promise<void> {
    await this.setValue(QMK_RGBLIGHT_BRIGHTNESS, value);
  }

  async setRgbLightEffect(value: number): Promise<void> {
    await this.setValue(QMK_RGBLIGHT_EFFECT, value);
  }

  async setRgbLightEffectSpeed(value: number): Promise<void> {
    await this.setValue(QMK_RGBLIGHT_EFFECT_SPEED, value);
  }

  async setRgbLightColor(hue: number, saturation: number): Promise<void> {
    await this.setValue(QMK_RGBLIGHT_COLOR, hue, saturation);
  }

  async setBacklightBrightness(value: number): Promise<void> {
    await this.setValue(QMK_BACKLIGHT_BRIGHTNESS, value);
  }

  async setBacklightEffect(value: number): Promise<void> {
    await this.setValue(QMK_BACKLIGHT_EFFECT, value);
  }

  async getValue(valueId: number): Promise<Uint8Array> {
    return this.editor.exchange(Uint8Array.of(CMD_VIA_LIGHTING_GET_VALUE, valueId));
  }

  async supportedVialRgbEffects(start = 0): Promise<number[]> {
    const response = await this.editor.exchange(lightingUint16Command(CMD_VIA_LIGHTING_GET_VALUE, VIALRGB_GET_SUPPORTED, start));
    const view = new DataView(response.buffer, response.byteOffset, response.byteLength);
    const effects: number[] = [];
    for (let offset = 2; offset + 1 < response.length; offset += 2) {
      const effect = view.getUint16(offset, true);
      if (effect === 0xffff) {
        break;
      }
      effects.push(effect);
    }
    return effects;
  }

  async setVialRgbMode(mode: number, speed: number, hsv: readonly [number, number, number]): Promise<void> {
    const bytes = lightingUint16Command(CMD_VIA_LIGHTING_SET_VALUE, VIALRGB_SET_MODE, mode, 8);
    bytes[4] = speed;
    bytes[5] = hsv[0];
    bytes[6] = hsv[1];
    bytes[7] = hsv[2];
    await this.editor.exchange(bytes);
  }

  async getVialRgbMode(): Promise<{ mode: number; speed: number; hsv: [number, number, number] }> {
    const response = await this.getValue(VIALRGB_GET_MODE);
    const view = new DataView(response.buffer, response.byteOffset, response.byteLength);
    return {
      mode: view.getUint16(2, true),
      speed: response[4] ?? 0,
      hsv: [response[5] ?? 0, response[6] ?? 0, response[7] ?? 0]
    };
  }

  async save(): Promise<void> {
    await this.editor.exchange(Uint8Array.of(CMD_VIA_LIGHTING_SAVE));
  }

  private async setValue(valueId: number, first: number, second = 0): Promise<void> {
    await this.editor.exchange(Uint8Array.of(CMD_VIA_LIGHTING_SET_VALUE, valueId, first, second));
  }
}

export class FakeMatrixTesterFlowDriver {
  constructor(private readonly editor: FakeEditorFlowDriver) {}

  async unlockStatus(): Promise<{ unlocked: boolean; inProgress: boolean; keys: KeyPosition[] }> {
    const response = await this.editor.exchange(buildGetUnlockStatusCommand());
    const keys: KeyPosition[] = [];
    for (let offset = 2; offset + 1 < response.length; offset += 2) {
      const row = response[offset] ?? 0xff;
      const col = response[offset + 1] ?? 0xff;
      if (row !== 0xff || col !== 0xff) {
        keys.push({ row, col });
      }
    }
    return {
      unlocked: response[0] !== 0,
      inProgress: response[1] !== 0,
      keys
    };
  }

  async startUnlock(): Promise<void> {
    await this.editor.exchange(buildUnlockStartCommand());
  }

  async pollUnlock(): Promise<{ unlocked: boolean; inProgress: boolean }> {
    const response = await this.editor.exchange(buildUnlockPollCommand());
    return {
      unlocked: response[0] !== 0,
      inProgress: response[1] !== 0
    };
  }

  async lock(): Promise<void> {
    await this.editor.exchange(buildLockCommand());
  }

  setMatrixState(bytes: Uint8Array): void {
    this.editor.keyboard.setMatrixState(bytes);
  }

  async pollRows(): Promise<boolean[][]> {
    const response = await this.editor.exchange(buildMatrixPollCommand());
    const rowWidth = Math.ceil(this.editor.keyboard.cols / 8);
    return Array.from({ length: this.editor.keyboard.rows }, (_, row) =>
      Array.from({ length: this.editor.keyboard.cols }, (_, col) => {
        const value = response[row * rowWidth + Math.floor(col / 8)] ?? 0;
        return ((value >> (col % 8)) & 1) === 1;
      })
    );
  }
}

export async function withFakeEditorFlowDriver<T>(
  options: FakeEditorFlowOptions,
  run: (driver: FakeEditorFlowDriver) => Promise<T>
): Promise<T> {
  const driver = new FakeEditorFlowDriver(options);
  await driver.open();
  try {
    return await run(driver);
  } finally {
    await driver.close();
  }
}

function roundScale(value: number): number {
  return Math.round(value * 1000) / 1000;
}

function sameEntry(left: FiveKeycodeEntry, right: FiveKeycodeEntry): boolean {
  return left.every((value, index) => value === right[index]);
}

function mutableEntry(entry: FiveKeycodeEntry): MutableFiveKeycodeEntry {
  return [entry[0], entry[1], entry[2], entry[3], entry[4]];
}

function bufferCommand(command: number, offset: number, size: number, payload?: Uint8Array): Uint8Array {
  const bytes = new Uint8Array(4 + (payload?.length ?? 0));
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  view.setUint8(0, command);
  view.setUint16(1, offset, false);
  view.setUint8(3, size);
  if (payload !== undefined) {
    bytes.set(payload, 4);
  }
  return bytes;
}

function lightingUint16Command(command: number, valueId: number, value: number, length = 4): Uint8Array {
  const bytes = new Uint8Array(length);
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  view.setUint8(0, command);
  view.setUint8(1, valueId);
  view.setUint16(2, value, true);
  return bytes;
}

function cloneKeymap(keymap: readonly (readonly (readonly number[])[])[]): number[][][] {
  return keymap.map((layer) => layer.map((row) => [...row]));
}

function cloneEncoderLayout(encoders: readonly (readonly (readonly number[])[])[]): number[][][] {
  return encoders.map((layer) => layer.map((encoder) => [...encoder]));
}
