import { useEffect, useMemo, useState } from "react";

import type { FiveKeycodeEntry } from "../../core/protocol/dynamicEntries";

export type TapDanceEntry = FiveKeycodeEntry;

export interface TapDanceEditorService {
  count(): Promise<number>;
  readEntry(index: number): Promise<TapDanceEntry>;
  writeEntry(index: number, entry: TapDanceEntry): Promise<void>;
}

export interface UseTapDanceEditorOptions {
  service: TapDanceEditorService;
}

export interface TapDanceTab {
  index: number;
  label: string;
  dirty: boolean;
}

export interface TapDanceKeySlot {
  index: number;
  label: string;
  keycode: number;
  selected: boolean;
}

export interface UseTapDanceEditorState {
  loading: boolean;
  saving: boolean;
  error: string | null;
  entryCount: number;
  selectedIndex: number;
  selectedSlot: number;
  selectedEntry: TapDanceEntry | null;
  savedEntry: TapDanceEntry | null;
  tabs: readonly TapDanceTab[];
  slots: readonly TapDanceKeySlot[];
  dirtyTabs: readonly boolean[];
  dirty: boolean;
  unavailable: boolean;
  saveDisabled: boolean;
  selectEntry(index: number): void;
  selectSlot(index: number): void;
  setKeycode(slot: number, keycode: number): Promise<void>;
  setTimeout(value: number): void;
  save(): Promise<void>;
  revert(): void;
}

export interface LoadedTapDanceEditorState {
  readonly entryCount: number;
  readonly entries: readonly TapDanceEntry[];
}

const TAP_DANCE_SLOT_LABELS = ["On tap", "On hold", "On double tap", "On tap + hold"] as const;

export function cloneTapDanceEntry(entry: TapDanceEntry): TapDanceEntry {
  return [...entry] as TapDanceEntry;
}

export function cloneTapDanceEntries(entries: readonly TapDanceEntry[]): TapDanceEntry[] {
  return entries.map(cloneTapDanceEntry);
}

export function tapDanceEntryWithKeycode(entry: TapDanceEntry, slot: number, keycode: number): TapDanceEntry {
  if (!Number.isInteger(slot) || slot < 0 || slot >= 4) {
    throw new RangeError(`tap dance key slot ${slot} is out of range`);
  }
  return [
    slot === 0 ? keycode : entry[0],
    slot === 1 ? keycode : entry[1],
    slot === 2 ? keycode : entry[2],
    slot === 3 ? keycode : entry[3],
    entry[4],
  ];
}

export function tapDanceEntryWithTimeout(entry: TapDanceEntry, timeout: number): TapDanceEntry {
  if (!Number.isFinite(timeout)) {
    return cloneTapDanceEntry(entry);
  }
  return [entry[0], entry[1], entry[2], entry[3], Math.max(0, Math.min(10000, Math.floor(timeout)))];
}

export function tapDanceDirtyTabs(current: readonly TapDanceEntry[], saved: readonly TapDanceEntry[]): boolean[] {
  return current.map((entry, index) => entry[4] !== (saved[index]?.[4] ?? entry[4]));
}

export function tapDanceTabLabels(current: readonly TapDanceEntry[], saved: readonly TapDanceEntry[]): TapDanceTab[] {
  return tapDanceDirtyTabs(current, saved).map((dirty, index) => ({
    index,
    label: `${index}${dirty ? "*" : ""}`,
    dirty,
  }));
}

export async function loadTapDanceEditorState(
  service: Pick<TapDanceEditorService, "count" | "readEntry">,
): Promise<LoadedTapDanceEditorState> {
  const entryCount = await service.count();
  const entries = await Promise.all(Array.from({ length: entryCount }, (_, index) => service.readEntry(index)));
  return {
    entryCount,
    entries: cloneTapDanceEntries(entries),
  };
}

function replaceEntry(
  entries: readonly TapDanceEntry[],
  index: number,
  entry: TapDanceEntry,
): TapDanceEntry[] {
  return entries.map((candidate, candidateIndex) =>
    candidateIndex === index ? cloneTapDanceEntry(entry) : cloneTapDanceEntry(candidate),
  );
}

export function useTapDanceEditor({ service }: UseTapDanceEditorOptions): UseTapDanceEditorState {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entryCount, setEntryCount] = useState(0);
  const [savedEntries, setSavedEntries] = useState<TapDanceEntry[]>([]);
  const [entries, setEntries] = useState<TapDanceEntry[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState(0);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const loaded = await loadTapDanceEditorState(service);
        if (cancelled) {
          return;
        }
        const next = cloneTapDanceEntries(loaded.entries);
        setEntryCount(loaded.entryCount);
        setSavedEntries(cloneTapDanceEntries(next));
        setEntries(next);
        setSelectedIndex(0);
        setSelectedSlot(0);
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

  const dirtyTabs = useMemo(() => tapDanceDirtyTabs(entries, savedEntries), [entries, savedEntries]);
  const tabs = useMemo(() => tapDanceTabLabels(entries, savedEntries), [entries, savedEntries]);
  const selectedEntry = entries[selectedIndex] ? cloneTapDanceEntry(entries[selectedIndex]) : null;
  const savedEntry = savedEntries[selectedIndex] ? cloneTapDanceEntry(savedEntries[selectedIndex]) : null;
  const dirty = dirtyTabs[selectedIndex] ?? false;
  const unavailable = !loading && entryCount === 0;
  const saveDisabled = loading || saving || unavailable || !dirty;
  const slots = useMemo(
    () =>
      TAP_DANCE_SLOT_LABELS.map((label, index) => ({
        index,
        label,
        keycode: selectedEntry?.[index] ?? 0,
        selected: selectedSlot === index,
      })),
    [selectedEntry, selectedSlot],
  );

  function selectEntry(index: number): void {
    if (index >= 0 && index < entryCount) {
      setSelectedIndex(index);
      setSelectedSlot(0);
    }
  }

  function selectSlot(index: number): void {
    if (index >= 0 && index < 4) {
      setSelectedSlot(index);
    }
  }

  async function setKeycode(slot: number, keycode: number): Promise<void> {
    const entry = entries[selectedIndex];
    if (!entry || loading || saving || unavailable) {
      return;
    }

    setSaving(true);
    setError(null);
    try {
      const nextEntry = tapDanceEntryWithKeycode(entry, slot, keycode);
      await service.writeEntry(selectedIndex, nextEntry);
      setEntries((previous) => replaceEntry(previous, selectedIndex, nextEntry));
      setSavedEntries((previous) => replaceEntry(previous, selectedIndex, nextEntry));
      setSelectedSlot(slot);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setSaving(false);
    }
  }

  function setTimeout(value: number): void {
    setEntries((previous) => {
      const entry = previous[selectedIndex];
      if (!entry) {
        return cloneTapDanceEntries(previous);
      }
      return replaceEntry(previous, selectedIndex, tapDanceEntryWithTimeout(entry, value));
    });
  }

  async function save(): Promise<void> {
    const entry = entries[selectedIndex];
    if (!entry || saveDisabled) {
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await service.writeEntry(selectedIndex, entry);
      setSavedEntries((previous) => replaceEntry(previous, selectedIndex, entry));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setSaving(false);
    }
  }

  function revert(): void {
    setEntries(cloneTapDanceEntries(savedEntries));
  }

  return {
    loading,
    saving,
    error,
    entryCount,
    selectedIndex,
    selectedSlot,
    selectedEntry,
    savedEntry,
    tabs,
    slots,
    dirtyTabs,
    dirty,
    unavailable,
    saveDisabled,
    selectEntry,
    selectSlot,
    setKeycode,
    setTimeout,
    save,
    revert,
  };
}
