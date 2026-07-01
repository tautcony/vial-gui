import { useEffect, useMemo, useState } from "react";

import {
  clampFieldValue,
  deserializeQmkSettingsValue,
  fieldValueFromQsidValue,
  filterQmkSettingsSchema,
  groupQmkSettingsFieldsByQsid,
  parseQmkSettingsSchema,
  prepareQmkSettingsValues,
  qmkSettingsDirtyQsids,
  qmkSettingsValuesEqual,
  serializeQmkSettingsValue,
  supportedKnownQsids,
  type QmkSettingsField,
  type QmkSettingsSchema,
  type QmkSettingsTab,
} from "../../core/qmkSettings";

export interface QmkSettingsEditorService {
  querySupported(start: number): Promise<number[]>;
  get(qsid: number): Promise<Uint8Array | undefined>;
  set(qsid: number, payload: Uint8Array): Promise<void>;
  reset(): Promise<void>;
}

export interface UseQmkSettingsEditorOptions {
  service: QmkSettingsEditorService;
  schema: unknown;
}

export interface QmkSettingsEditorTab {
  readonly index: number;
  readonly name: string;
  readonly label: string;
  readonly fields: readonly QmkSettingsField[];
  readonly dirty: boolean;
}

export interface LoadedQmkSettingsEditorState {
  readonly supportedQsids: ReadonlySet<number>;
  readonly schema: QmkSettingsSchema;
  readonly savedValues: ReadonlyMap<number, number>;
  readonly fieldValues: ReadonlyMap<QmkSettingsField, number>;
}

export interface UseQmkSettingsEditorState {
  loading: boolean;
  saving: boolean;
  error: string | null;
  selectedTabIndex: number;
  tabs: readonly QmkSettingsEditorTab[];
  selectedTab: QmkSettingsEditorTab | null;
  fieldValues: ReadonlyMap<QmkSettingsField, number>;
  savedValues: ReadonlyMap<number, number>;
  preparedValues: ReadonlyMap<number, number>;
  dirty: boolean;
  unavailable: boolean;
  saveDisabled: boolean;
  selectTab(index: number): void;
  setFieldValue(field: QmkSettingsField, value: number | boolean): void;
  save(): Promise<void>;
  undo(): Promise<void>;
  reset(): Promise<void>;
}

export async function queryAllSupportedQmkSettings(service: Pick<QmkSettingsEditorService, "querySupported">): Promise<Set<number>> {
  const supported = new Set<number>();
  let start = 0;
  for (;;) {
    const chunk = await service.querySupported(start);
    if (chunk.length === 0) {
      break;
    }
    for (const qsid of chunk) {
      supported.add(qsid);
    }
    const next = Math.max(...chunk);
    if (next <= start) {
      break;
    }
    start = next;
  }
  return supported;
}

export async function loadQmkSettingsEditorState(
  service: Pick<QmkSettingsEditorService, "querySupported" | "get">,
  schemaSource: unknown,
): Promise<LoadedQmkSettingsEditorState> {
  const schema = parseQmkSettingsSchema(schemaSource);
  const fieldsByQsid = groupQmkSettingsFieldsByQsid(schema);
  const supportedQsids = await queryAllSupportedQmkSettings(service);
  const visibleSchema = filterQmkSettingsSchema(schema, supportedQsids);
  const savedValues = new Map<number, number>();

  await Promise.all(
    supportedKnownQsids(schema, supportedQsids).map(async (qsid) => {
      const payload = await service.get(qsid);
      if (payload !== undefined) {
        savedValues.set(qsid, deserializeQmkSettingsValue(qsid, payload, fieldsByQsid));
      }
    }),
  );

  const fieldValues = new Map<QmkSettingsField, number>();
  for (const tab of visibleSchema.tabs) {
    for (const field of tab.fields) {
      fieldValues.set(field, fieldValueFromQsidValue(field, savedValues.get(field.qsid) ?? 0));
    }
  }

  return {
    supportedQsids,
    schema: visibleSchema,
    savedValues,
    fieldValues,
  };
}

export function qmkSettingsEditorTabs(
  tabs: readonly QmkSettingsTab[],
  dirtyQsids: ReadonlySet<number>,
): QmkSettingsEditorTab[] {
  return tabs.map((tab, index) => {
    const dirty = tab.fields.some((field) => dirtyQsids.has(field.qsid));
    return {
      index,
      name: tab.name,
      label: `${tab.name}${dirty ? "*" : ""}`,
      fields: tab.fields,
      dirty,
    };
  });
}

function cloneFieldValues(values: ReadonlyMap<QmkSettingsField, number>): Map<QmkSettingsField, number> {
  return new Map(values);
}

function cloneQsidValues(values: ReadonlyMap<number, number>): Map<number, number> {
  return new Map(values);
}

function fieldValuesFromSaved(schema: QmkSettingsSchema, savedValues: ReadonlyMap<number, number>): Map<QmkSettingsField, number> {
  const fieldValues = new Map<QmkSettingsField, number>();
  for (const tab of schema.tabs) {
    for (const field of tab.fields) {
      fieldValues.set(field, fieldValueFromQsidValue(field, savedValues.get(field.qsid) ?? 0));
    }
  }
  return fieldValues;
}

export function useQmkSettingsEditor({ service, schema: schemaSource }: UseQmkSettingsEditorOptions): UseQmkSettingsEditorState {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [schema, setSchema] = useState<QmkSettingsSchema>({ tabs: [] });
  const [savedValues, setSavedValues] = useState<Map<number, number>>(new Map());
  const [fieldValues, setFieldValues] = useState<Map<QmkSettingsField, number>>(new Map());
  const [selectedTabIndex, setSelectedTabIndex] = useState(0);

  async function load(): Promise<void> {
    setLoading(true);
    setError(null);
    try {
      const loaded = await loadQmkSettingsEditorState(service, schemaSource);
      setSchema(loaded.schema);
      setSavedValues(cloneQsidValues(loaded.savedValues));
      setFieldValues(cloneFieldValues(loaded.fieldValues));
      setSelectedTabIndex(0);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    let cancelled = false;

    async function loadInitial(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const loaded = await loadQmkSettingsEditorState(service, schemaSource);
        if (cancelled) {
          return;
        }
        setSchema(loaded.schema);
        setSavedValues(cloneQsidValues(loaded.savedValues));
        setFieldValues(cloneFieldValues(loaded.fieldValues));
        setSelectedTabIndex(0);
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
  }, [service, schemaSource]);

  const fieldsByQsid = useMemo(() => groupQmkSettingsFieldsByQsid(schema), [schema]);
  const preparedValues = useMemo(() => prepareQmkSettingsValues(fieldValues), [fieldValues]);
  const dirtyQsids = useMemo(() => qmkSettingsDirtyQsids(preparedValues, savedValues), [preparedValues, savedValues]);
  const tabs = useMemo(() => qmkSettingsEditorTabs(schema.tabs, dirtyQsids), [schema, dirtyQsids]);
  const selectedTab = tabs[selectedTabIndex] ?? null;
  const dirty = !qmkSettingsValuesEqual(preparedValues, savedValues);
  const unavailable = !loading && tabs.length === 0;
  const saveDisabled = loading || saving || unavailable || !dirty;

  function selectTab(index: number): void {
    if (index >= 0 && index < tabs.length) {
      setSelectedTabIndex(index);
    }
  }

  function setFieldValue(field: QmkSettingsField, value: number | boolean): void {
    setFieldValues((previous) => {
      if (!previous.has(field)) {
        return cloneFieldValues(previous);
      }
      const next = cloneFieldValues(previous);
      next.set(field, field.type === "boolean" ? (value ? 1 : 0) : clampFieldValue(field, Number(value)));
      return next;
    });
  }

  async function save(): Promise<void> {
    if (saveDisabled) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await Promise.all(
        [...preparedValues.entries()].map(([qsid, value]) =>
          service.set(qsid, serializeQmkSettingsValue(qsid, value, fieldsByQsid)),
        ),
      );
      setSavedValues(cloneQsidValues(preparedValues));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setSaving(false);
    }
  }

  async function undo(): Promise<void> {
    if (loading || saving) {
      return;
    }
    setFieldValues(fieldValuesFromSaved(schema, savedValues));
  }

  async function reset(): Promise<void> {
    if (loading || saving) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await service.reset();
      await load();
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
    selectedTabIndex,
    tabs,
    selectedTab,
    fieldValues,
    savedValues,
    preparedValues,
    dirty,
    unavailable,
    saveDisabled,
    selectTab,
    setFieldValue,
    save,
    undo,
    reset,
  };
}
