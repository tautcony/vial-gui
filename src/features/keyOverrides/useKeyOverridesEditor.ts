import { useEffect, useMemo, useState } from "react";

import {
  packKeyOverrideOptions,
  unpackKeyOverrideOptions,
  type KeyOverrideEntry,
  type KeyOverrideOptions,
} from "../../core/protocol/dynamicEntries";

export type KeyOverrideKeyField = "trigger" | "replacement";

export interface KeyOverridesEditorService {
  count(): Promise<number>;
  readEntry(index: number): Promise<KeyOverrideEntry>;
  writeEntry(index: number, entry: KeyOverrideEntry): Promise<void>;
}

export interface UseKeyOverridesEditorOptions {
  service: KeyOverridesEditorService;
}

export interface KeyOverrideTab {
  index: number;
  label: string;
}

export interface KeyOverrideKeySlot {
  field: KeyOverrideKeyField;
  label: string;
  keycode: number;
  selected: boolean;
}

export interface LoadedKeyOverridesEditorState {
  readonly entryCount: number;
  readonly entries: readonly KeyOverrideEntry[];
}

export interface UseKeyOverridesEditorState {
  loading: boolean;
  writing: boolean;
  error: string | null;
  entryCount: number;
  selectedIndex: number;
  selectedKeyField: KeyOverrideKeyField;
  selectedEntry: KeyOverrideEntry | null;
  packedOptions: number;
  tabs: readonly KeyOverrideTab[];
  keySlots: readonly KeyOverrideKeySlot[];
  unavailable: boolean;
  selectEntry(index: number): void;
  selectKeyField(field: KeyOverrideKeyField): void;
  setKeycode(field: KeyOverrideKeyField, keycode: number): Promise<void>;
  setNumericField(field: KeyOverrideNumericField, value: number): Promise<void>;
  setOption(field: keyof KeyOverrideOptions, value: boolean): Promise<void>;
}

export type KeyOverrideNumericField = "layers" | "triggerMods" | "negativeModMask" | "suppressedMods";

export const keyOverrideOptionFields = [
  "activationTriggerDown",
  "activationRequiredModDown",
  "activationNegativeModUp",
  "oneMod",
  "noReregisterTrigger",
  "noUnregisterOnOtherKeyDown",
  "enabled",
] as const satisfies readonly (keyof KeyOverrideOptions)[];

const KEY_SLOTS: readonly { field: KeyOverrideKeyField; label: string }[] = [
  { field: "trigger", label: "Trigger" },
  { field: "replacement", label: "Replacement" },
];

function normalizedOptions(options: KeyOverrideEntry["options"]): KeyOverrideOptions {
  return typeof options === "number" ? unpackKeyOverrideOptions(options) : { ...options };
}

export function normalizeKeyOverrideEntry(entry: KeyOverrideEntry): KeyOverrideEntry {
  return {
    trigger: entry.trigger,
    replacement: entry.replacement,
    layers: entry.layers,
    triggerMods: entry.triggerMods,
    negativeModMask: entry.negativeModMask,
    suppressedMods: entry.suppressedMods,
    options: normalizedOptions(entry.options),
  };
}

export function cloneKeyOverrideEntry(entry: KeyOverrideEntry): KeyOverrideEntry {
  return normalizeKeyOverrideEntry(entry);
}

export function cloneKeyOverrideEntries(entries: readonly KeyOverrideEntry[]): KeyOverrideEntry[] {
  return entries.map(cloneKeyOverrideEntry);
}

export function keyOverrideTabLabels(entries: readonly KeyOverrideEntry[]): KeyOverrideTab[] {
  return entries.map((_, index) => ({
    index,
    label: String(index + 1),
  }));
}

export function keyOverrideEntryWithKeycode(
  entry: KeyOverrideEntry,
  field: KeyOverrideKeyField,
  keycode: number,
): KeyOverrideEntry {
  return {
    ...cloneKeyOverrideEntry(entry),
    [field]: keycode,
  };
}

export function keyOverrideEntryWithNumericField(
  entry: KeyOverrideEntry,
  field: KeyOverrideNumericField,
  value: number,
): KeyOverrideEntry {
  const max = field === "layers" ? 0xffff : 0xff;
  const nextValue = Number.isFinite(value) ? Math.max(0, Math.min(max, Math.floor(value))) : entry[field];
  return {
    ...cloneKeyOverrideEntry(entry),
    [field]: nextValue,
  };
}

export function keyOverrideEntryWithOption(
  entry: KeyOverrideEntry,
  field: keyof KeyOverrideOptions,
  value: boolean,
): KeyOverrideEntry {
  return {
    ...cloneKeyOverrideEntry(entry),
    options: {
      ...normalizedOptions(entry.options),
      [field]: value,
    },
  };
}

export async function loadKeyOverridesEditorState(
  service: Pick<KeyOverridesEditorService, "count" | "readEntry">,
): Promise<LoadedKeyOverridesEditorState> {
  const entryCount = await service.count();
  const entries = await Promise.all(Array.from({ length: entryCount }, (_, index) => service.readEntry(index)));
  return {
    entryCount,
    entries: cloneKeyOverrideEntries(entries),
  };
}

function replaceEntry(
  entries: readonly KeyOverrideEntry[],
  index: number,
  entry: KeyOverrideEntry,
): KeyOverrideEntry[] {
  return entries.map((candidate, candidateIndex) =>
    candidateIndex === index ? cloneKeyOverrideEntry(entry) : cloneKeyOverrideEntry(candidate),
  );
}

export function useKeyOverridesEditor({ service }: UseKeyOverridesEditorOptions): UseKeyOverridesEditorState {
  const [loading, setLoading] = useState(true);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entryCount, setEntryCount] = useState(0);
  const [entries, setEntries] = useState<KeyOverrideEntry[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedKeyField, setSelectedKeyField] = useState<KeyOverrideKeyField>("trigger");

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const loaded = await loadKeyOverridesEditorState(service);
        if (cancelled) {
          return;
        }
        setEntryCount(loaded.entryCount);
        setEntries(cloneKeyOverrideEntries(loaded.entries));
        setSelectedIndex(0);
        setSelectedKeyField("trigger");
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

  const tabs = useMemo(() => keyOverrideTabLabels(entries), [entries]);
  const selectedEntry = entries[selectedIndex] ? cloneKeyOverrideEntry(entries[selectedIndex]) : null;
  const packedOptions = selectedEntry ? packKeyOverrideOptions(normalizedOptions(selectedEntry.options)) : 0;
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
      setSelectedKeyField("trigger");
    }
  }

  function selectKeyField(field: KeyOverrideKeyField): void {
    setSelectedKeyField(field);
  }

  async function writeSelectedEntry(nextEntry: KeyOverrideEntry): Promise<void> {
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

  async function setKeycode(field: KeyOverrideKeyField, keycode: number): Promise<void> {
    const entry = entries[selectedIndex];
    if (!entry) {
      return;
    }
    setSelectedKeyField(field);
    await writeSelectedEntry(keyOverrideEntryWithKeycode(entry, field, keycode));
  }

  async function setNumericField(field: KeyOverrideNumericField, value: number): Promise<void> {
    const entry = entries[selectedIndex];
    if (!entry) {
      return;
    }
    await writeSelectedEntry(keyOverrideEntryWithNumericField(entry, field, value));
  }

  async function setOption(field: keyof KeyOverrideOptions, value: boolean): Promise<void> {
    const entry = entries[selectedIndex];
    if (!entry) {
      return;
    }
    await writeSelectedEntry(keyOverrideEntryWithOption(entry, field, value));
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
    setNumericField,
    setOption,
  };
}
