import { useEffect, useMemo, useState } from "react";

import {
  packAltRepeatKeyOptions,
  unpackAltRepeatKeyOptions,
  type AltRepeatKeyEntry,
  type AltRepeatKeyOptions,
} from "../../core/protocol/dynamicEntries";

export type AltRepeatKeyField = "keycode" | "altKeycode";

export interface AltRepeatKeyEditorService {
  count(): Promise<number>;
  readEntry(index: number): Promise<AltRepeatKeyEntry>;
  writeEntry(index: number, entry: AltRepeatKeyEntry): Promise<void>;
}

export interface UseAltRepeatKeyEditorOptions {
  service: AltRepeatKeyEditorService;
}

export interface AltRepeatKeyTab {
  index: number;
  label: string;
}

export interface AltRepeatKeySlot {
  field: AltRepeatKeyField;
  label: string;
  keycode: number;
  selected: boolean;
}

export interface LoadedAltRepeatKeyEditorState {
  readonly entryCount: number;
  readonly entries: readonly AltRepeatKeyEntry[];
}

export interface UseAltRepeatKeyEditorState {
  loading: boolean;
  writing: boolean;
  error: string | null;
  entryCount: number;
  selectedIndex: number;
  selectedKeyField: AltRepeatKeyField;
  selectedEntry: AltRepeatKeyEntry | null;
  packedOptions: number;
  tabs: readonly AltRepeatKeyTab[];
  keySlots: readonly AltRepeatKeySlot[];
  unavailable: boolean;
  selectEntry(index: number): void;
  selectKeyField(field: AltRepeatKeyField): void;
  setKeycode(field: AltRepeatKeyField, keycode: number): Promise<void>;
  setAllowedMods(value: number): Promise<void>;
  setOption(field: keyof AltRepeatKeyOptions, value: boolean): Promise<void>;
}

export const altRepeatKeyOptionFields = [
  "defaultToThisAltKey",
  "bidirectional",
  "ignoreModHandedness",
  "enabled",
] as const satisfies readonly (keyof AltRepeatKeyOptions)[];

const KEY_SLOTS: readonly { field: AltRepeatKeyField; label: string }[] = [
  { field: "keycode", label: "Key" },
  { field: "altKeycode", label: "Alt key" },
];

function normalizedOptions(options: AltRepeatKeyEntry["options"]): AltRepeatKeyOptions {
  return typeof options === "number" ? unpackAltRepeatKeyOptions(options) : { ...options };
}

export function normalizeAltRepeatKeyEntry(entry: AltRepeatKeyEntry): AltRepeatKeyEntry {
  return {
    keycode: entry.keycode,
    altKeycode: entry.altKeycode,
    allowedMods: entry.allowedMods,
    options: normalizedOptions(entry.options),
  };
}

export function cloneAltRepeatKeyEntry(entry: AltRepeatKeyEntry): AltRepeatKeyEntry {
  return normalizeAltRepeatKeyEntry(entry);
}

export function cloneAltRepeatKeyEntries(entries: readonly AltRepeatKeyEntry[]): AltRepeatKeyEntry[] {
  return entries.map(cloneAltRepeatKeyEntry);
}

export function altRepeatKeyTabLabels(entries: readonly AltRepeatKeyEntry[]): AltRepeatKeyTab[] {
  return entries.map((_, index) => ({
    index,
    label: String(index + 1),
  }));
}

export function altRepeatKeyEntryWithKeycode(
  entry: AltRepeatKeyEntry,
  field: AltRepeatKeyField,
  keycode: number,
): AltRepeatKeyEntry {
  return {
    ...cloneAltRepeatKeyEntry(entry),
    [field]: keycode,
  };
}

export function altRepeatKeyEntryWithAllowedMods(entry: AltRepeatKeyEntry, value: number): AltRepeatKeyEntry {
  const nextValue = Number.isFinite(value) ? Math.max(0, Math.min(0xff, Math.floor(value))) : entry.allowedMods;
  return {
    ...cloneAltRepeatKeyEntry(entry),
    allowedMods: nextValue,
  };
}

export function altRepeatKeyEntryWithOption(
  entry: AltRepeatKeyEntry,
  field: keyof AltRepeatKeyOptions,
  value: boolean,
): AltRepeatKeyEntry {
  return {
    ...cloneAltRepeatKeyEntry(entry),
    options: {
      ...normalizedOptions(entry.options),
      [field]: value,
    },
  };
}

export async function loadAltRepeatKeyEditorState(
  service: Pick<AltRepeatKeyEditorService, "count" | "readEntry">,
): Promise<LoadedAltRepeatKeyEditorState> {
  const entryCount = await service.count();
  const entries = await Promise.all(Array.from({ length: entryCount }, (_, index) => service.readEntry(index)));
  return {
    entryCount,
    entries: cloneAltRepeatKeyEntries(entries),
  };
}

function replaceEntry(
  entries: readonly AltRepeatKeyEntry[],
  index: number,
  entry: AltRepeatKeyEntry,
): AltRepeatKeyEntry[] {
  return entries.map((candidate, candidateIndex) =>
    candidateIndex === index ? cloneAltRepeatKeyEntry(entry) : cloneAltRepeatKeyEntry(candidate),
  );
}

export function useAltRepeatKeyEditor({ service }: UseAltRepeatKeyEditorOptions): UseAltRepeatKeyEditorState {
  const [loading, setLoading] = useState(true);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entryCount, setEntryCount] = useState(0);
  const [entries, setEntries] = useState<AltRepeatKeyEntry[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedKeyField, setSelectedKeyField] = useState<AltRepeatKeyField>("keycode");

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const loaded = await loadAltRepeatKeyEditorState(service);
        if (cancelled) {
          return;
        }
        setEntryCount(loaded.entryCount);
        setEntries(cloneAltRepeatKeyEntries(loaded.entries));
        setSelectedIndex(0);
        setSelectedKeyField("keycode");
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

    void load();
    return () => {
      cancelled = true;
    };
  }, [service]);

  const tabs = useMemo(() => altRepeatKeyTabLabels(entries), [entries]);
  const selectedEntry = entries[selectedIndex] ? cloneAltRepeatKeyEntry(entries[selectedIndex]) : null;
  const packedOptions = selectedEntry ? packAltRepeatKeyOptions(normalizedOptions(selectedEntry.options)) : 0;
  const unavailable = !loading && entryCount === 0;
  const keySlots = useMemo(
    () =>
      KEY_SLOTS.map((slot) => ({
        ...slot,
        keycode: selectedEntry?.[slot.field] ?? 0,
        selected: selectedKeyField === slot.field,
      })),
    [selectedEntry, selectedKeyField],
  );

  function selectEntry(index: number): void {
    if (index >= 0 && index < entryCount) {
      setSelectedIndex(index);
      setSelectedKeyField("keycode");
    }
  }

  function selectKeyField(field: AltRepeatKeyField): void {
    setSelectedKeyField(field);
  }

  async function writeSelectedEntry(nextEntry: AltRepeatKeyEntry): Promise<void> {
    if (loading || writing || unavailable) {
      return;
    }

    setWriting(true);
    setError(null);
    try {
      await service.writeEntry(selectedIndex, nextEntry);
      setEntries((previous) => replaceEntry(previous, selectedIndex, nextEntry));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setWriting(false);
    }
  }

  async function setKeycode(field: AltRepeatKeyField, keycode: number): Promise<void> {
    const entry = entries[selectedIndex];
    if (!entry) {
      return;
    }
    setSelectedKeyField(field);
    await writeSelectedEntry(altRepeatKeyEntryWithKeycode(entry, field, keycode));
  }

  async function setAllowedMods(value: number): Promise<void> {
    const entry = entries[selectedIndex];
    if (!entry) {
      return;
    }
    await writeSelectedEntry(altRepeatKeyEntryWithAllowedMods(entry, value));
  }

  async function setOption(field: keyof AltRepeatKeyOptions, value: boolean): Promise<void> {
    const entry = entries[selectedIndex];
    if (!entry) {
      return;
    }
    await writeSelectedEntry(altRepeatKeyEntryWithOption(entry, field, value));
  }

  return {
    loading,
    writing,
    error,
    entryCount,
    selectedIndex,
    selectedKeyField,
    selectedEntry,
    packedOptions,
    tabs,
    keySlots,
    unavailable,
    selectEntry,
    selectKeyField,
    setKeycode,
    setAllowedMods,
    setOption,
  };
}
