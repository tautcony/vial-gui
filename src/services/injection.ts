import type { HidService } from "./hid";
import type { NativeBridgeService } from "./native";

export interface AppServices {
  readonly hid: HidService;
  readonly native: NativeBridgeService;
}

export interface ServiceProvider {
  getServices(): AppServices;
  replaceServices(services: AppServices): () => void;
}

export function createServiceProvider(initialServices: AppServices): ServiceProvider {
  let currentServices = initialServices;

  return {
    getServices() {
      return currentServices;
    },
    replaceServices(services) {
      const previousServices = currentServices;
      currentServices = services;

      return () => {
        currentServices = previousServices;
      };
    }
  };
}

export async function withServices<T>(
  provider: ServiceProvider,
  services: AppServices,
  run: () => Promise<T>
): Promise<T> {
  const restore = provider.replaceServices(services);

  try {
    return await run();
  } finally {
    restore();
  }
}

