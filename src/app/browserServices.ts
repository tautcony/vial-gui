import { createDummyHidMetadata, createServiceProvider, type AppServices, type ServiceProvider } from "../services";

export function createBrowserServiceProvider(): ServiceProvider {
  return createServiceProvider(createBrowserServices());
}

export function createBrowserServices(): AppServices {
  const textCache = new Map<string, string>();
  const binaryCache = new Map<string, Uint8Array>();

  return {
    hid: {
      async enumerate() {
        return [
          {
            ...createDummyHidMetadata(),
            manufacturerName: "Vial",
            productName: "Browser Preview Keyboard",
            transport: "fake"
          }
        ];
      },
      async open() {
        throw new Error("Browser-only mode cannot open real HID devices.");
      }
    },
    native: {
      dialogs: {
        async openFile() {
          return undefined;
        },
        async saveFile() {
          return undefined;
        }
      },
      files: {
        async readText() {
          throw new Error("Browser-only mode does not provide native filesystem reads.");
        },
        async writeText() {
          throw new Error("Browser-only mode does not provide native filesystem writes.");
        },
        async readBinary() {
          throw new Error("Browser-only mode does not provide native filesystem reads.");
        },
        async writeBinary() {
          throw new Error("Browser-only mode does not provide native filesystem writes.");
        }
      },
      cache: {
        async getText(key) {
          return textCache.get(key);
        },
        async setText(key, value) {
          textCache.set(key, value);
        },
        async getBinary(key) {
          return binaryCache.get(key)?.slice();
        },
        async setBinary(key, value) {
          binaryCache.set(key, value.slice());
        },
        async delete(key) {
          textCache.delete(key);
          binaryCache.delete(key);
        },
        async clear() {
          textCache.clear();
          binaryCache.clear();
        }
      },
      downloads: {
        async download() {
          throw new Error("Browser-only mode does not provide native downloads.");
        }
      }
    }
  };
}
