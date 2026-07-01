export type QmkSettingsFieldType = "boolean" | "integer";

export interface QmkSettingsField {
  readonly type: QmkSettingsFieldType;
  readonly title: string;
  readonly qsid: number;
  readonly width: number;
  readonly bit?: number;
  readonly min?: number;
  readonly max?: number;
}

export interface QmkSettingsTab {
  readonly name: string;
  readonly fields: readonly QmkSettingsField[];
}

export interface QmkSettingsSchema {
  readonly tabs: readonly QmkSettingsTab[];
}

export type QmkSettingsFieldValues = ReadonlyMap<QmkSettingsField, number>;
export type QmkSettingsValueMap = ReadonlyMap<number, number>;

interface RawQmkSettingsSchema {
  readonly tabs?: readonly RawQmkSettingsTab[];
}

interface RawQmkSettingsTab {
  readonly name?: unknown;
  readonly fields?: readonly RawQmkSettingsField[];
}

interface RawQmkSettingsField {
  readonly type?: unknown;
  readonly title?: unknown;
  readonly qsid?: unknown;
  readonly width?: unknown;
  readonly bit?: unknown;
  readonly min?: unknown;
  readonly max?: unknown;
}

export function parseQmkSettingsSchema(source: unknown): QmkSettingsSchema {
  const raw = source as RawQmkSettingsSchema;
  const tabs = Array.isArray(raw.tabs) ? raw.tabs : [];
  return {
    tabs: tabs
      .map((tab) => ({
        name: typeof tab.name === "string" ? tab.name : "",
        fields: (Array.isArray(tab.fields) ? tab.fields : []).flatMap(parseField),
      }))
      .filter((tab) => tab.name.length > 0),
  };
}

export function groupQmkSettingsFieldsByQsid(schema: QmkSettingsSchema): Map<number, QmkSettingsField[]> {
  const groups = new Map<number, QmkSettingsField[]>();
  for (const tab of schema.tabs) {
    for (const field of tab.fields) {
      const fields = groups.get(field.qsid) ?? [];
      fields.push(field);
      groups.set(field.qsid, fields);
    }
  }
  return groups;
}

export function filterQmkSettingsSchema(
  schema: QmkSettingsSchema,
  supportedQsids: ReadonlySet<number>,
): QmkSettingsSchema {
  return {
    tabs: schema.tabs.flatMap((tab) => {
      const fields = tab.fields.filter((field) => supportedQsids.has(field.qsid));
      return fields.length > 0 ? [{ name: tab.name, fields }] : [];
    }),
  };
}

export function supportedKnownQsids(schema: QmkSettingsSchema, supportedQsids: ReadonlySet<number>): number[] {
  return [...groupQmkSettingsFieldsByQsid(schema).keys()].filter((qsid) => supportedQsids.has(qsid));
}

export function serializeQmkSettingsValue(
  qsid: number,
  value: number,
  fieldsByQsid: ReadonlyMap<number, readonly QmkSettingsField[]>,
): Uint8Array {
  const fields = requireQsidFields(qsid, fieldsByQsid);
  const width = qsidWidth(fields);
  const bytes = new Uint8Array(width);
  let next = normalizeInteger(value);
  for (let offset = 0; offset < width; offset += 1) {
    bytes[offset] = next & 0xff;
    next = Math.floor(next / 0x100);
  }
  return bytes;
}

export function deserializeQmkSettingsValue(
  qsid: number,
  data: Uint8Array,
  fieldsByQsid: ReadonlyMap<number, readonly QmkSettingsField[]>,
): number {
  const fields = requireQsidFields(qsid, fieldsByQsid);
  const width = qsidWidth(fields);
  let value = 0;
  for (let offset = Math.min(width, data.length) - 1; offset >= 0; offset -= 1) {
    value = value * 0x100 + (data[offset] ?? 0);
  }
  return value;
}

export function fieldValueFromQsidValue(field: QmkSettingsField, qsidValue: number): number {
  if (field.type === "boolean") {
    return (qsidValue & (1 << (field.bit ?? 0))) === 0 ? 0 : 1;
  }
  return qsidValue;
}

export function prepareQmkSettingsValues(fieldValues: QmkSettingsFieldValues): Map<number, number> {
  const qsidValues = new Map<number, number>();
  for (const [field, value] of fieldValues) {
    if (field.type === "boolean") {
      const bitValue = value ? 1 << (field.bit ?? 0) : 0;
      qsidValues.set(field.qsid, (qsidValues.get(field.qsid) ?? 0) | bitValue);
    } else {
      qsidValues.set(field.qsid, clampFieldValue(field, value));
    }
  }
  return qsidValues;
}

export function qmkSettingsValuesEqual(left: QmkSettingsValueMap, right: QmkSettingsValueMap): boolean {
  if (left.size !== right.size) {
    return false;
  }
  for (const [qsid, value] of left) {
    if (right.get(qsid) !== value) {
      return false;
    }
  }
  return true;
}

export function qmkSettingsDirtyQsids(current: QmkSettingsValueMap, saved: QmkSettingsValueMap): Set<number> {
  const dirty = new Set<number>();
  for (const [qsid, value] of current) {
    if (saved.get(qsid) !== value) {
      dirty.add(qsid);
    }
  }
  return dirty;
}

export function clampFieldValue(field: QmkSettingsField, value: number): number {
  if (!Number.isFinite(value)) {
    return 0;
  }
  const min = field.min ?? 0;
  const max = field.max ?? 2 ** (field.width * 8) - 1;
  return Math.max(min, Math.min(max, Math.floor(value)));
}

function parseField(field: RawQmkSettingsField): QmkSettingsField[] {
  if ((field.type !== "boolean" && field.type !== "integer") || typeof field.title !== "string") {
    return [];
  }
  if (!isInteger(field.qsid, 0, 0xffff)) {
    return [];
  }
  const width = isInteger(field.width, 1, 8) ? field.width : 1;
  if (field.type === "integer" && (!isInteger(field.min, 0, Number.MAX_SAFE_INTEGER) || !isInteger(field.max, 0, Number.MAX_SAFE_INTEGER))) {
    return [];
  }
  if (field.type === "boolean" && field.bit !== undefined && !isInteger(field.bit, 0, width * 8 - 1)) {
    return [];
  }
  const qsid = field.qsid;
  const title = field.title;
  return [
    field.type === "boolean"
      ? {
          type: "boolean",
          title,
          qsid,
          width,
          ...(typeof field.bit === "number" ? { bit: field.bit } : {}),
        }
      : {
          type: "integer",
          title,
          qsid,
          width,
          min: field.min as number,
          max: field.max as number,
        },
  ];
}

function requireQsidFields(
  qsid: number,
  fieldsByQsid: ReadonlyMap<number, readonly QmkSettingsField[]>,
): readonly QmkSettingsField[] {
  const fields = fieldsByQsid.get(qsid);
  if (fields === undefined || fields.length === 0) {
    throw new RangeError(`unknown QMK settings qsid ${qsid}`);
  }
  return fields;
}

function qsidWidth(fields: readonly QmkSettingsField[]): number {
  const first = fields[0];
  if (first === undefined) {
    return 1;
  }
  if (first.type === "integer" && fields.length !== 1) {
    throw new RangeError(`integer QMK settings qsid ${first.qsid} must have one field`);
  }
  return first.width;
}

function normalizeInteger(value: number): number {
  return Number.isFinite(value) ? Math.max(0, Math.floor(value)) : 0;
}

function isInteger(value: unknown, min: number, max: number): value is number {
  return Number.isInteger(value) && (value as number) >= min && (value as number) <= max;
}
