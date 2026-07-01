import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { AppShell } from "./app/AppShell";
import { createBrowserServiceProvider } from "./app/browserServices";
import "./styles.css";

const rootElement = document.getElementById("root");

if (rootElement === null) {
  throw new Error("Missing root element");
}

createRoot(rootElement).render(
  <StrictMode>
    <AppShell serviceProvider={createBrowserServiceProvider()} showLinuxUdevHint={false} />
  </StrictMode>
);
