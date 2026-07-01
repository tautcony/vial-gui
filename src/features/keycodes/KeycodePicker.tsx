import type { ReactElement } from "react";
import { useEffect, useMemo, useRef, useState } from "react";

import type { KeycodeRegistry } from "../../core/keycodes";
import { KeycodeDisplay } from "../../core/keymaps";
import {
  buildKeycodePickerModel,
  type KeycodeFilterPredicate,
  type KeycodePickerTab,
  type KeycodePickerTabId,
} from "./pickerModel";

export interface KeycodePickerSelection {
  qmkId: string;
  value: number;
  targetId?: string | null;
}

export interface KeycodePickerProps {
  registry: KeycodeRegistry;
  display?: KeycodeDisplay;
  open?: boolean;
  defaultOpen?: boolean;
  targetId?: string | null;
  filter?: KeycodeFilterPredicate;
  onOpenChange?: (open: boolean) => void;
  onSelect?: (selection: KeycodePickerSelection) => void;
}

function firstTabId(tabs: readonly KeycodePickerTab[]): KeycodePickerTabId | null {
  return tabs[0]?.id ?? null;
}

function lineBreakLabel(label: string): string {
  return label.replace(/\n/g, " ");
}

export function KeycodePicker({
  registry,
  display = new KeycodeDisplay(registry),
  open,
  defaultOpen = false,
  targetId = null,
  filter,
  onOpenChange,
  onSelect,
}: KeycodePickerProps): ReactElement {
  const controlled = open !== undefined;
  const [uncontrolledOpen, setUncontrolledOpen] = useState(defaultOpen);
  const isOpen = controlled ? open : uncontrolledOpen;
  const tabs = useMemo(() => {
    const options = filter ? { registry, display, filter } : { registry, display };
    return buildKeycodePickerModel(options);
  }, [registry, display, filter]);
  const [activeTabId, setActiveTabId] = useState<KeycodePickerTabId | null>(() => firstTabId(tabs));
  const previousTargetId = useRef(targetId);
  const activeTab = tabs.find((tab) => tab.id === activeTabId) ?? tabs[0];

  function setTrayOpen(nextOpen: boolean): void {
    if (!controlled) {
      setUncontrolledOpen(nextOpen);
    }
    onOpenChange?.(nextOpen);
  }

  useEffect(() => {
    if (previousTargetId.current === targetId) {
      return;
    }
    previousTargetId.current = targetId;
    setTrayOpen(false);
    setActiveTabId(firstTabId(tabs));
  }, [targetId]);

  useEffect(() => {
    if (activeTabId && tabs.some((tab) => tab.id === activeTabId)) {
      return;
    }
    setActiveTabId(firstTabId(tabs));
  }, [activeTabId, tabs]);

  function selectKeycode(qmkId: string, value: number): void {
    onSelect?.({ qmkId, value, targetId });
  }

  return (
    <section className="keycode-picker" data-testid="keycode-picker" data-open={isOpen ? "true" : "false"}>
      <button
        type="button"
        aria-expanded={isOpen}
        aria-controls="keycode-picker-tray"
        data-testid="keycode-picker-toggle"
        onClick={() => setTrayOpen(!isOpen)}
      >
        Keycodes
      </button>
      {isOpen ? (
        <div id="keycode-picker-tray" className="keycode-picker__tray" data-testid="keycode-picker-tray">
          <div role="tablist" aria-label="Keycode categories" className="keycode-picker__tabs">
            {tabs.map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={tab.id === activeTab?.id}
                data-testid={`keycode-picker-tab-${tab.id}`}
                onClick={() => setActiveTabId(tab.id)}
              >
                {tab.name}
              </button>
            ))}
          </div>
          {activeTab ? (
            <div
              role="tabpanel"
              aria-label={activeTab.name}
              className="keycode-picker__panel"
              data-testid={`keycode-picker-panel-${activeTab.id}`}
            >
              {activeTab.items.map((item) => (
                <button
                  key={item.qmkId}
                  type="button"
                  className="keycode-picker__keycode"
                  title={item.tooltip}
                  data-testid={`keycode-picker-key-${item.qmkId}`}
                  data-qmk-id={item.qmkId}
                  onClick={() => selectKeycode(item.qmkId, item.value)}
                >
                  <span>{lineBreakLabel(item.label)}</span>
                  {item.alternatives.length > 0 ? (
                    <small data-testid={`keycode-picker-key-${item.qmkId}-alternatives`}>
                      {item.alternatives.map((alternative) => alternative.qmkId).join(", ")}
                    </small>
                  ) : null}
                </button>
              ))}
            </div>
          ) : (
            <div role="tabpanel" aria-label="No keycodes" data-testid="keycode-picker-empty" />
          )}
        </div>
      ) : null}
    </section>
  );
}
