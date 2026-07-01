import { useEffect, useMemo, useRef, useState } from "react";

import {
  delay,
  down,
  keyDown,
  keyString,
  keyTap,
  keyUp,
  macrosDeserialize,
  macrosSerialize,
  tap,
  text,
  up,
  type Macro,
  type MacroAction,
  type MacroKeyEvent,
} from "../../core/macro";
import type {
  MacroRecorderEvent,
  MacroRecorderStartOptions,
  NativeAppPlatform,
} from "../../services/native";

export interface MacrosRecorderService {
  start(listener: (event: MacroRecorderEvent) => void, options?: MacroRecorderStartOptions): Promise<{ stop(): Promise<void> }>;
  stop(): Promise<void> | void;
}

export interface MacrosEditorService {
  count(): Promise<number>;
  bufferSize(): Promise<number>;
  readBuffer(offset: number, size: number): Promise<Uint8Array>;
  writeBuffer(offset: number, payload: Uint8Array): Promise<void>;
  recorder?: MacrosRecorderService;
}

export interface UseMacrosEditorOptions {
  service: MacrosEditorService;
  vialProtocol: number;
  chunkSize?: number;
  recorderOptions?: MacroRecorderStartOptions;
}

export interface UseMacrosEditorState {
  loading: boolean;
  saving: boolean;
  error: string | null;
  macroCount: number;
  bufferSize: number;
  selectedIndex: number;
  macros: readonly Macro[];
  actions: readonly MacroAction[];
  dirtyTabs: readonly boolean[];
  dirty: boolean;
  memoryUsed: number;
  memoryOverflow: boolean;
  saveDisabled: boolean;
  recorderRunning: boolean;
  selectMacro(index: number): void;
  updateTextAction(actionIndex: number, value: string): void;
  updateDelayAction(actionIndex: number, value: number): void;
  addTextAction(value?: string): void;
  addDelayAction(value?: number): void;
  save(): Promise<void>;
  revert(): void;
  startRecorder(): Promise<void>;
  stopRecorder(): Promise<void>;
}

export interface LoadedMacrosEditorState {
  readonly macroCount: number;
  readonly bufferSize: number;
  readonly macros: readonly Macro[];
}

export function isRecorderSupportedPlatform(platform: NativeAppPlatform): boolean {
  return platform === "windows" || platform === "linux";
}

export function macroRecorderEventToKeyEvent(event: MacroRecorderEvent): MacroKeyEvent | undefined {
  if (event.type === "text") {
    return keyString(event.text ?? "");
  }

  const keycode = event.keycode ?? event.nativeCode ?? event.scanCode;
  if (keycode === undefined) {
    return undefined;
  }

  switch (event.type) {
    case "press":
      return keyDown(keycode);
    case "release":
      return keyUp(keycode);
    case "tap":
      return keyTap(keycode);
  }
}

export function macroRecorderEventsToActions(events: readonly MacroRecorderEvent[]): MacroAction[] {
  return events.flatMap<MacroAction>((event) => {
    const keyEvent = macroRecorderEventToKeyEvent(event);
    if (keyEvent === undefined) {
      return [];
    }

    switch (keyEvent.kind) {
      case "down":
        return [down([keyEvent.keycode])];
      case "string":
        return [text(keyEvent.string)];
      case "tap":
        return [tap([keyEvent.keycode])];
      case "up":
        return [up([keyEvent.keycode])];
    }
  });
}

export function cloneMacroAction(action: MacroAction): MacroAction {
  switch (action.tag) {
    case "text":
      return text(action.text);
    case "delay":
      return delay(action.delay);
    case "tap":
    case "down":
    case "up":
      return { tag: action.tag, sequence: [...action.sequence] };
  }
}

export function cloneMacros(macros: readonly Macro[]): MacroAction[][] {
  return macros.map((macro) => macro.map(cloneMacroAction));
}

export function serializeMacrosForDevice(
  macros: readonly Macro[],
  macroCount: number,
  bufferSize: number,
  vialProtocol: number,
): Uint8Array {
  const serialized = macrosSerialize(macros, macroCount, vialProtocol);
  const payload = new Uint8Array(bufferSize);
  payload.set(serialized.slice(0, bufferSize));
  return payload;
}

export function macroMemoryUsed(macros: readonly Macro[], macroCount: number, vialProtocol: number): number {
  return macrosSerialize(macros, macroCount, vialProtocol).length;
}

export function macroDirtyTabs(current: readonly Macro[], saved: readonly Macro[]): boolean[] {
  return current.map((macro, index) => JSON.stringify(macro) !== JSON.stringify(saved[index] ?? []));
}

export async function loadMacrosEditorState(
  service: Pick<MacrosEditorService, "count" | "bufferSize" | "readBuffer">,
  vialProtocol: number,
  chunkSize = 32,
): Promise<LoadedMacrosEditorState> {
  const [macroCount, bufferSize] = await Promise.all([service.count(), service.bufferSize()]);
  const buffer = new Uint8Array(bufferSize);

  for (let offset = 0; offset < bufferSize; offset += chunkSize) {
    const size = Math.min(chunkSize, bufferSize - offset);
    buffer.set(await service.readBuffer(offset, size), offset);
  }

  return {
    macroCount,
    bufferSize,
    macros: macrosDeserialize(buffer, macroCount, vialProtocol),
  };
}

function replaceAction(
  macros: readonly Macro[],
  macroIndex: number,
  actionIndex: number,
  nextAction: MacroAction,
): MacroAction[][] {
  return macros.map((macro, index) =>
    index === macroIndex
      ? macro.map((action, candidateIndex) => (candidateIndex === actionIndex ? nextAction : cloneMacroAction(action)))
      : macro.map(cloneMacroAction),
  );
}

function appendAction(macros: readonly Macro[], macroIndex: number, action: MacroAction): MacroAction[][] {
  return macros.map((macro, index) =>
    index === macroIndex ? [...macro.map(cloneMacroAction), action] : macro.map(cloneMacroAction),
  );
}

function appendActions(macros: readonly Macro[], macroIndex: number, actions: readonly MacroAction[]): MacroAction[][] {
  return macros.map((macro, index) =>
    index === macroIndex ? [...macro.map(cloneMacroAction), ...actions] : macro.map(cloneMacroAction),
  );
}

export function useMacrosEditor({
  service,
  vialProtocol,
  chunkSize = 32,
  recorderOptions,
}: UseMacrosEditorOptions): UseMacrosEditorState {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [macroCount, setMacroCount] = useState(0);
  const [bufferSize, setBufferSize] = useState(0);
  const [savedMacros, setSavedMacros] = useState<MacroAction[][]>([]);
  const [macros, setMacros] = useState<MacroAction[][]>([]);
  const [selectedIndex, setSelectedIndex] = useState(0);
  const [recorderRunning, setRecorderRunning] = useState(false);
  const recorderEventsRef = useRef<MacroRecorderEvent[]>([]);

  useEffect(() => {
    let cancelled = false;

    async function load(): Promise<void> {
      setLoading(true);
      setError(null);
      try {
        const loaded = await loadMacrosEditorState(service, vialProtocol, chunkSize);
        if (cancelled) {
          return;
        }
        const next = cloneMacros(loaded.macros);
        setMacroCount(loaded.macroCount);
        setBufferSize(loaded.bufferSize);
        setSavedMacros(cloneMacros(next));
        setMacros(next);
        setSelectedIndex(0);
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
  }, [chunkSize, service, vialProtocol]);

  const dirtyTabs = useMemo(() => macroDirtyTabs(macros, savedMacros), [macros, savedMacros]);
  const memoryUsed = useMemo(
    () => (macroCount === 0 ? 0 : macroMemoryUsed(macros, macroCount, vialProtocol)),
    [macroCount, macros, vialProtocol],
  );
  const memoryOverflow = bufferSize > 0 && memoryUsed > bufferSize;
  const dirty = dirtyTabs.some(Boolean);
  const saveDisabled = loading || saving || !dirty || memoryOverflow;
  const actions = macros[selectedIndex] ?? [];

  function selectMacro(index: number): void {
    if (index >= 0 && index < macroCount) {
      setSelectedIndex(index);
    }
  }

  function updateTextAction(actionIndex: number, value: string): void {
    const action = actions[actionIndex];
    if (action?.tag !== "text") {
      return;
    }
    setMacros((previous) => replaceAction(previous, selectedIndex, actionIndex, text(value)));
  }

  function updateDelayAction(actionIndex: number, value: number): void {
    const action = actions[actionIndex];
    if (action?.tag !== "delay" || !Number.isFinite(value)) {
      return;
    }
    setMacros((previous) => replaceAction(previous, selectedIndex, actionIndex, delay(Math.max(0, Math.floor(value)))));
  }

  function addTextAction(value = ""): void {
    setMacros((previous) => appendAction(previous, selectedIndex, text(value)));
  }

  function addDelayAction(value = 0): void {
    setMacros((previous) => appendAction(previous, selectedIndex, delay(Math.max(0, Math.floor(value)))));
  }

  async function save(): Promise<void> {
    if (saveDisabled) {
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await service.writeBuffer(0, serializeMacrosForDevice(macros, macroCount, bufferSize, vialProtocol));
      setSavedMacros(cloneMacros(macros));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      setSaving(false);
    }
  }

  function revert(): void {
    setMacros(cloneMacros(savedMacros));
  }

  async function startRecorder(): Promise<void> {
    if (recorderRunning) {
      return;
    }

    if (service.recorder === undefined) {
      setError("Macro recorder is unavailable in browser-only mode.");
      return;
    }

    setError(null);
    recorderEventsRef.current = [];

    try {
      await service.recorder.start(
        (event) => {
          recorderEventsRef.current.push(event);
        },
        recorderOptions,
      );
      setRecorderRunning(true);
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
      setRecorderRunning(false);
    }
  }

  async function stopRecorder(): Promise<void> {
    if (service.recorder === undefined) {
      setRecorderRunning(false);
      recorderEventsRef.current = [];
      return;
    }

    try {
      await service.recorder.stop();
      setMacros((previous) => appendActions(previous, selectedIndex, macroRecorderEventsToActions(recorderEventsRef.current)));
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught));
    } finally {
      recorderEventsRef.current = [];
      setRecorderRunning(false);
    }
  }

  return {
    loading,
    saving,
    error,
    macroCount,
    bufferSize,
    selectedIndex,
    macros,
    actions,
    dirtyTabs,
    dirty,
    memoryUsed,
    memoryOverflow,
    saveDisabled,
    recorderRunning,
    selectMacro,
    updateTextAction,
    updateDelayAction,
    addTextAction,
    addDelayAction,
    save,
    revert,
    startRecorder,
    stopRecorder,
  };
}
