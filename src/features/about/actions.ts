import { loadFakeStartupAboutModel, type FakeAboutKeyboardInfo } from "../../test/fakeAppModel";
import type { AppServices, DesktopNativeBridgeService, NativeAppInfo } from "../../services";
import { createAboutVialInfo, type AboutVialInfo } from "./AboutVial";

export async function loadAboutKeyboardInfo(services: AppServices): Promise<FakeAboutKeyboardInfo> {
  return (await loadFakeStartupAboutModel(services)).about;
}

export async function loadAboutVialInfo(services: AppServices): Promise<AboutVialInfo> {
  return createAboutVialInfo(await getNativeAppInfo(services));
}

async function getNativeAppInfo(services: AppServices): Promise<NativeAppInfo> {
  const native = services.native as Partial<DesktopNativeBridgeService>;
  if (native.lifecycle !== undefined) {
    return native.lifecycle.getAppInfo();
  }

  return {
    name: "Vial",
    version: "unknown",
    platform: "unknown"
  };
}
