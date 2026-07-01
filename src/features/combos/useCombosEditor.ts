import { useEffect, useMemo, useState } from "react";

import type { KeycodeInfo, KeycodeRegistry } from "../../core/keycodes";
import type { FiveKeycodeEntry } from "../../core/protocol/dynamicEntries";
import type { KeycodeFilterPredicate } from "../keycodes";

export type ComboEntry = FiveKeycodeEntry;

export interface CombosEditorService {
  count(): Promise<number>;
  readEntry(index: number): Promise<ComboEntry>;
  writeEntry(index: number, entry: ComboEntry): Promise<void>;
}

export interface UseCombosEditorOptions {
  service: CombosEditorService;
  registry: KeycodeRegistry;
}

export interface ComboTab {
  index: number;
  label: string;
}

export interface ComboKeySlot {
  index: number;
  label: string;
  keycode: number;
  selected: boolean;
  selectedMask: boolean;
  masked: boolean;
}

export interface UseCombosEditorState {
  loading: boolean;
  writing: boolean;
  error: string | null;
  entryCount: number;
  selectedIndex: number;
  selectedSlot: number;
  selectedMask: boolean;
  selectedEntry: ComboEntry | null;
  tabs: readonly ComboTab[];
  slots: readonly ComboKeySlot[];
  keycodeFilter: KeycodeFilterPredicate | undefined;
  unavailable: boolean;
  selectEntry(index: number): void;
  selectSlot(index: number, masked?: boolean): void;
  setKeycode(slot: number, keycode: number, masked?: boolean): Promise<void>;
}

export interface LoadedCombosEditorState {
  readonly entryCount: number;
  readonly entries: readonly ComboEntry[];
}

const COMBO_SLOT_LABELS = ["Trigger 1", "Trigger 2", "Trigger 3", "Trigger 4", "Output"] as const;

export function cloneComboEntry(entry: ComboEntry): ComboEntry {
  return [...entry] as ComboEntry;
}

export function cloneComboEntries(entries: readonly ComboEntry[]): ComboEntry[] {
  return entries.map(cloneComboEntry);
}

export function comboTabLabels(entries: readonly ComboEntry[]): ComboTab[] {
  return entries.map((_, index) => ({
    index,
    label: String(index + 1),
  }));
}

export function comboEntryWithKeycode(entry: ComboEntry, slot: number, keycode: number): ComboEntry {
  if (!Number.isInteger(slot) || slot < 0 || slot >= 5) {
    throw new RangeError(`combo key slot ${slot} is out of range`);
  }
  return [
    slot === 0 ? keycode : entry[0],
    slot === 1 ? keycode : entry[1],
    slot === 2 ? keycode : entry[2],
    slot === 3 ? keycode : entry[3],
    slot === 4 ? keycode : entry[4],
  ];
}

export function comboEntryWithMaskedInner(entry: ComboEntry, slot: number, keycode: number): ComboEntry {
  const current = entry[slot];
  if (current === undefined) {
    throw new RangeError(`combo key slot ${slot} is out of range`);
  }
  return comboEntryWithKeycode(entry, slot, (current & 0xff00) | (keycode & 0x00ff));
}

export function isBasicInnerKeycode(registry: KeycodeRegistry, qmkId: string, info: KeycodeInfo): boolean {
  const value = registry.deserialize(qmkId);
  return info.qmkId === qmkId && info.masked !== true && (value & 0xff00) === 0;
}

export async function loadCombosEditorState(
  service: Pick<CombosEditorService, "count" | "readEntry">,
): Promise<LoadedCombosEditorState> {
  const entryCount = await service.count();
  const entries = await Promise.all(Array.from({ length: entryCount }, (_, index) => service.readEntry(index)));
  return {
    entryCount,
    entries: cloneComboEntries(entries),
  };
}

function replaceEntry(entries: readonly ComboEntry[], index: number, entry: ComboEntry): ComboEntry[] {
  return entries.map((candidate, candidateIndex) =>
    candidateIndex === index ? cloneComboEntry(entry) : cloneComboEntry(candidate),
  );
}

export function useCombosEditor({ service, registry }: UseCombosEditorOptions): UseCombosEditorState {
  const [loading, setLoading] = useState(true);
  const [writing, setWriting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [entryCount, setEntryCount] = useState(0);
  const [entries, setEntries] = useState<ComboEntry[]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [selectedSlot, setSelectedSlot] = useState(0);
  const [selectedMask, setSelectedMask] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const loaded = await loadCombosEditorState(service);
        if (cancelled) {
          return;
        }
        setEntryCount(loaded.entryCount);
        setEntries(cloneComboEntries(loaded.entries));
        setSelectedIndex(0);
        setSelectedSlot(0);
        setSelectedMask(false);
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

  const tabs = useMemo(() => comboTabLabels(entries), [entries]);
  const selectedEntry = entries[selectedIndex] ? cloneComboEntry(entries[selectedIndex]) : null;
  const unavailable = !loading && entryCount === 0;
  const slots = useMemo(
    () =>
      COMBO_SLOT_LABELS.map((label, index) => {
        const keycode = selectedEntry?.[index] ?? 0;
        const masked = registry.isMask(registry.serialize(keycode));
        return {
          index,
          label,
          keycode,
          selected: selectedSlot === index && !selectedMask,
          selectedMask: selectedSlot === index && selectedMask,
          masked,
        };
      }),
    [registry, selectedEntry, selectedMask, selectedSlot],
  );
  const keycodeFilter = useMemo<KeycodeFilterPredicate | undefined>(
    () => (selectedMask ? (qmkId, info) => isBasicInnerKeycode(registry, qmkId, info) : undefined),
    [registry, selectedMask],
  );

  function selectEntry(index: number): void {
    if (index >= 0 && index < entryCount) {
      setSelectedIndex(index);
      setSelectedSlot(0);
      setSelectedMask(false);
    }
  }

  function selectSlot(index: number, masked = false): void {
    if (index >= 0 && index < 5) {
      setSelectedSlot(index);
      setSelectedMask(masked);
    }
  }

  async function setKeycode(slot: number, keycode: number, masked = selectedMask): Promise<void> {
    const entry = entries[selectedIndex];
    if (!entry || loading || writing || unavailable) {
      return;
    }

    setWriting(true);
    setError(null);
    try {
      const nextEntry = masked ? comboEntryWithMaskedInner(entry, slot, keycode) : comboEntryWithKeycode(entry, slot, keycode);
      await service.writeEntry(selectedIndex, nextEntry);
      setEntries((previous) => replaceEntry(previous, selectedIndex, nextEntry));
      setSelectedSlot(slot);
      setSelectedMask(masked);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setWriting(false);
    }
  }

  return {
    loading,
    writing,
    error,
    entryCount,
    selectedIndex,
    selectedSlot,
    selectedMask,
    selectedEntry,
    tabs,
    slots,
    keycodeFilter,
    unavailable,
    selectEntry,
    selectSlot,
    setKeycode,
  };
}
