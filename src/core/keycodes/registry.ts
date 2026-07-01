import { decodeAnyKeycode } from "../anyKeycode";
import { baseKeycodeDefinitions, buildDynamicDefinitions, type KeycodeDefinition } from "./definitions";
import { getVersionData, type KeycodeProtocol } from "./versions";

export interface KeycodeInfo extends KeycodeDefinition {
  alias: readonly string[];
}

export interface KeyboardKeycodeOptions {
  protocol: KeycodeProtocol;
  layers?: number;
  macroCount?: number;
  tapDanceCount?: number;
}

export class KeycodeRegistry {
  readonly protocol: KeycodeProtocol;
  readonly qmkIdToKeycode = new Map<string, KeycodeInfo>();
  readonly keycodesMap = new Map<string, KeycodeInfo>();
  readonly rawcodesMap = new Map<number, KeycodeInfo>();
  readonly maskedKeycodes = new Set<string>();
  readonly recorderAliasToKeycode = new Map<string, KeycodeInfo>();

  private readonly kc: Readonly<Record<string, number>>;
  private readonly maskedRawCodes: ReadonlySet<number>;

  constructor(options: KeyboardKeycodeOptions) {
    this.protocol = options.protocol;
    const version = getVersionData(options.protocol);
    this.kc = version.kc;
    this.maskedRawCodes = version.masked;

    const definitions = [
      ...baseKeycodeDefinitions,
      ...buildDynamicDefinitions({
        layers: options.layers ?? 4,
        macroCount: options.macroCount ?? 16,
        tapDanceCount: options.tapDanceCount ?? 0,
      }),
    ];
    for (const definition of definitions) {
      this.add(definition);
    }
    this.rebuildRawcodes();
  }

  resolve(qmkConstant: string): number {
    const value = this.kc[qmkConstant];
    if (value === undefined) {
      throw new Error(`unable to resolve qmk_id=${qmkConstant}`);
    }
    return value;
  }

  serialize(code: number): string {
    const unsigned = code & 0xffff;
    if (!this.maskedRawCodes.has(unsigned & 0xff00)) {
      const keycode = this.rawcodesMap.get(unsigned);
      return keycode?.qmkId ?? `0x${unsigned.toString(16)}`;
    }

    const outer = this.rawcodesMap.get(unsigned & 0xff00);
    const inner = this.rawcodesMap.get(unsigned & 0x00ff);
    if (outer && inner) {
      return outer.qmkId.replace("kc", inner.qmkId);
    }
    return `0x${unsigned.toString(16)}`;
  }

  deserialize(value: string | number, options: { reraise?: boolean } = {}): number {
    if (typeof value === "number") {
      return value;
    }
    const direct = this.qmkIdToKeycode.get(value);
    if (direct) {
      return this.resolve(direct.qmkId);
    }
    try {
      return decodeAnyKeycode(value, this);
    } catch (error) {
      if (options.reraise) {
        throw error;
      }
      return 0;
    }
  }

  normalize(code: string): string {
    return this.serialize(this.deserialize(code));
  }

  isMask(qmkId: string): boolean {
    const open = qmkId.indexOf("(");
    return open !== -1 && this.maskedKeycodes.has(qmkId.slice(0, open));
  }

  find(qmkId: string): KeycodeInfo | undefined {
    const id = qmkId === "kc" ? "KC_NO" : qmkId;
    return this.keycodesMap.get(id);
  }

  findByQmkId(qmkId: string): KeycodeInfo | undefined {
    return this.qmkIdToKeycode.get(qmkId);
  }

  findOuterKeycode(qmkId: string): KeycodeInfo | undefined {
    return this.find(this.isMask(qmkId) ? qmkId.slice(0, qmkId.indexOf("(")) : qmkId);
  }

  findInnerKeycode(qmkId: string): KeycodeInfo | undefined {
    if (!this.isMask(qmkId)) {
      return this.find(qmkId);
    }
    return this.find(qmkId.slice(qmkId.indexOf("(") + 1, -1));
  }

  label(qmkId: string): string {
    return this.findOuterKeycode(qmkId)?.label ?? qmkId;
  }

  tooltip(qmkId: string): string | undefined {
    const keycode = this.findOuterKeycode(qmkId);
    if (!keycode) {
      return undefined;
    }
    return keycode.tooltip ? `${keycode.qmkId}: ${keycode.tooltip}` : keycode.qmkId;
  }

  findByRecorderAlias(alias: string): KeycodeInfo | undefined {
    return this.recorderAliasToKeycode.get(alias);
  }

  private add(definition: KeycodeDefinition): void {
    const info: KeycodeInfo = {
      ...definition,
      alias: [definition.qmkId, ...(definition.alias ?? [])],
    };
    this.qmkIdToKeycode.set(info.qmkId, info);
    this.keycodesMap.set(info.qmkId.replace("(kc)", ""), info);
    for (const alias of info.alias) {
      this.qmkIdToKeycode.set(alias, info);
    }
    for (const alias of info.recorderAlias ?? []) {
      if (this.recorderAliasToKeycode.has(alias)) {
        throw new Error(`Misconfigured: two keycodes claim the same alias ${alias}`);
      }
      this.recorderAliasToKeycode.set(alias, info);
    }
    if (info.masked) {
      this.maskedKeycodes.add(info.qmkId.replace("(kc)", ""));
    }
  }

  private rebuildRawcodes(): void {
    this.rawcodesMap.clear();
    for (const keycode of new Set(this.keycodesMap.values())) {
      this.rawcodesMap.set(this.deserialize(keycode.qmkId), keycode);
    }
  }
}

export function createKeycodeRegistry(options: KeyboardKeycodeOptions): KeycodeRegistry {
  return new KeycodeRegistry(options);
}
