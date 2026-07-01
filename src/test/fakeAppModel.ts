import {
  buildDynamicEntryCountQueryCommand,
  parseDynamicEntryCounts,
  type DynamicEntryCounts
} from "../core/protocol/dynamic";
import {
  CMD_VIA_MACRO_GET_BUFFER_SIZE,
  CMD_VIA_MACRO_GET_COUNT,
  VIAL_PROTOCOL_ADVANCED_MACROS,
  VIAL_PROTOCOL_EXT_MACROS
} from "../core/protocol/constants";
import {
  buildGetKeyboardIdCommand,
  buildGetProtocolVersionCommand,
  buildQmkSettingsQueryCommand
} from "../core/protocol/keyboard";
import type { AppServices, HidDeviceConnection, HidDeviceMetadata } from "../services";

export interface FakeStartupAboutModel {
  readonly deviceOptions: readonly string[];
  readonly selectedDevice: HidDeviceMetadata;
  readonly selectedDeviceLabel: string;
  readonly about: FakeAboutKeyboardInfo;
}

export interface FakeAboutKeyboardInfo {
  readonly title: string;
  readonly text: string;
  readonly manufacturer: string;
  readonly product: string;
  readonly path: string;
  readonly vid: string;
  readonly pid: string;
  readonly viaProtocol: number;
  readonly vialProtocol: number;
  readonly keyboardUid: string;
  readonly macroEntries: number;
  readonly macroMemoryBytes: number;
  readonly macroDelays: "yes" | "no";
  readonly complexMacroKeycodes: "yes" | "no";
  readonly dynamic: DynamicEntryCounts;
  readonly qmkSettings: "enabled" | "disabled in firmware";
}

export async function loadFakeStartupAboutModel(services: AppServices): Promise<FakeStartupAboutModel> {
  const devices = await services.hid.enumerate();
  const selectedDevice = devices[0];

  if (selectedDevice === undefined) {
    throw new Error("fake startup requires at least one HID device");
  }

  const connection = await services.hid.open(selectedDevice);
  try {
    const about = await readAboutKeyboardInfo(connection, selectedDevice);
    const deviceOptions = devices.map(formatDeviceLabel);

    return {
      deviceOptions,
      selectedDevice,
      selectedDeviceLabel: formatDeviceLabel(selectedDevice),
      about
    };
  } finally {
    await connection.close();
  }
}

async function readAboutKeyboardInfo(
  connection: HidDeviceConnection,
  device: HidDeviceMetadata
): Promise<FakeAboutKeyboardInfo> {
  const viaProtocol = parseViaProtocol(await exchange(connection, buildGetProtocolVersionCommand()));
  const keyboardId = parseKeyboardId(await exchange(connection, buildGetKeyboardIdCommand()));
  const macroEntries = parseMacroCount(await exchange(connection, Uint8Array.of(CMD_VIA_MACRO_GET_COUNT)));
  const macroMemoryBytes = parseMacroBufferSize(
    await exchange(connection, Uint8Array.of(CMD_VIA_MACRO_GET_BUFFER_SIZE))
  );
  const dynamic = parseDynamicEntryCounts(
    await exchange(connection, buildDynamicEntryCountQueryCommand()),
    keyboardId.vialProtocol
  );
  const qmkSettingsQuery = await exchange(connection, buildQmkSettingsQueryCommand(0xffff));
  const qmkSettings = allBytes(qmkSettingsQuery, 0xff) ? "disabled in firmware" : "enabled";

  const info = {
    title: `About ${formatDeviceLabel(device)}`,
    manufacturer: device.manufacturerName,
    product: device.productName,
    path: device.path,
    vid: hexWord(device.vendorId),
    pid: hexWord(device.productId),
    viaProtocol,
    vialProtocol: keyboardId.vialProtocol,
    keyboardUid: hexUid(keyboardId.keyboardUid),
    macroEntries,
    macroMemoryBytes,
    macroDelays: yesNo(keyboardId.vialProtocol >= VIAL_PROTOCOL_ADVANCED_MACROS),
    complexMacroKeycodes: yesNo(keyboardId.vialProtocol >= VIAL_PROTOCOL_EXT_MACROS),
    dynamic,
    qmkSettings
  } satisfies Omit<FakeAboutKeyboardInfo, "text">;

  return {
    ...info,
    text: formatAboutKeyboardText(info)
  };
}

async function exchange(connection: HidDeviceConnection, command: Uint8Array): Promise<Uint8Array> {
  await connection.send(command);
  return connection.receive();
}

function parseViaProtocol(response: Uint8Array): number {
  return ((response[1] ?? 0) << 8) | (response[2] ?? 0);
}

function parseKeyboardId(response: Uint8Array): { readonly vialProtocol: number; readonly keyboardUid: bigint } {
  const view = new DataView(response.buffer, response.byteOffset, response.byteLength);
  return {
    vialProtocol: view.getUint32(0, true),
    keyboardUid: view.getBigUint64(4, true)
  };
}

function parseMacroCount(response: Uint8Array): number {
  return response[1] ?? 0;
}

function parseMacroBufferSize(response: Uint8Array): number {
  const view = new DataView(response.buffer, response.byteOffset, response.byteLength);
  return view.getUint16(1, false);
}

function formatAboutKeyboardText(info: Omit<FakeAboutKeyboardInfo, "text">): string {
  return [
    `Manufacturer: ${info.manufacturer}`,
    `Product: ${info.product}`,
    `Path: ${info.path}`,
    `VID: ${info.vid}`,
    `PID: ${info.pid}`,
    `VIA protocol: ${info.viaProtocol}`,
    `Vial protocol: ${info.vialProtocol}`,
    `Keyboard ID: ${info.keyboardUid}`,
    `Macro entries: ${info.macroEntries}`,
    `Macro memory: ${info.macroMemoryBytes} bytes`,
    `Macro delays: ${info.macroDelays}`,
    `Complex 2-byte macro keycodes: ${info.complexMacroKeycodes}`,
    `Tap Dance: ${unsupportedIfZero(info.dynamic.tapDanceCount)}`,
    `Combos: ${unsupportedIfZero(info.dynamic.comboCount)}`,
    `Key Override: ${unsupportedIfZero(info.dynamic.keyOverrideCount)}`,
    `Alt Repeat Key: ${unsupportedIfZero(info.dynamic.altRepeatKeyCount)}`,
    `Caps Word: ${yesNo(info.dynamic.supportedFeatures.includes("caps_word"))}`,
    `Layer Lock: ${yesNo(info.dynamic.supportedFeatures.includes("layer_lock"))}`,
    `QMK Settings: ${info.qmkSettings}`
  ].join("\n");
}

function unsupportedIfZero(count: number): string {
  return count === 0 ? "unsupported" : String(count);
}

function formatDeviceLabel(device: HidDeviceMetadata): string {
  return `${device.manufacturerName} ${device.productName}`;
}

function hexWord(value: number): string {
  return value.toString(16).toUpperCase().padStart(4, "0");
}

function hexUid(value: bigint): string {
  return value.toString(16).toUpperCase().padStart(16, "0");
}

function yesNo(value: boolean): "yes" | "no" {
  return value ? "yes" : "no";
}

function allBytes(bytes: Uint8Array, value: number): boolean {
  return bytes.every((byte) => byte === value);
}
