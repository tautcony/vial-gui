import { createServiceProvider, withServices, type AppServices, type ServiceProvider } from "../services";
import {
  createFakeHidService,
  type FakeHidService,
  VirtualKeyboard,
  type VirtualKeyboardOptions
} from "./fakes";
import { createFakeNativeBridge, type FakeNativeBridge, type FakeNativeBridgeOptions } from "./nativeBridge";

export interface FakeAppServiceOptions {
  readonly keyboard?: VirtualKeyboard;
  readonly keyboardOptions?: VirtualKeyboardOptions;
  readonly hid?: FakeHidService;
  readonly native?: FakeNativeBridge;
  readonly nativeOptions?: FakeNativeBridgeOptions;
}

export interface FakeAppServiceBundle {
  readonly keyboard: VirtualKeyboard;
  readonly hid: FakeHidService;
  readonly native: FakeNativeBridge;
  readonly services: AppServices;
}

export interface FakeAppServiceProvider extends FakeAppServiceBundle {
  readonly provider: ServiceProvider;
}

export function createFakeAppServiceBundle(options: FakeAppServiceOptions = {}): FakeAppServiceBundle {
  const keyboard = options.keyboard ?? new VirtualKeyboard(options.keyboardOptions);
  const hid = options.hid ?? createFakeHidService(keyboard);
  const native = options.native ?? createFakeNativeBridge(options.nativeOptions);

  return {
    keyboard,
    hid,
    native,
    services: {
      hid,
      native
    }
  };
}

export function createFakeAppServiceProvider(options: FakeAppServiceOptions = {}): FakeAppServiceProvider {
  const bundle = createFakeAppServiceBundle(options);

  return {
    ...bundle,
    provider: createServiceProvider(bundle.services)
  };
}

export function injectFakeAppServices(
  provider: ServiceProvider,
  options: FakeAppServiceOptions = {}
): FakeAppServiceBundle & { readonly restore: () => void } {
  const bundle = createFakeAppServiceBundle(options);
  const restore = provider.replaceServices(bundle.services);

  return {
    ...bundle,
    restore
  };
}

export async function withFakeAppServices<T>(
  provider: ServiceProvider,
  run: (bundle: FakeAppServiceBundle) => Promise<T>,
  options: FakeAppServiceOptions = {}
): Promise<T> {
  const bundle = createFakeAppServiceBundle(options);

  return withServices(provider, bundle.services, () => run(bundle));
}
