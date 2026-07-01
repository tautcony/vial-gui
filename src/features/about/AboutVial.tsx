import type { NativeAppInfo } from "../../services";

export interface AboutVialInfo {
  readonly title: string;
  readonly text: string;
  readonly appName: string;
  readonly appVersion: string;
  readonly platform: string;
  readonly pythonVersion?: string;
  readonly qtVersion?: string;
}

export function createAboutVialInfo(appInfo: NativeAppInfo): AboutVialInfo {
  const appName = appInfo.name || "Vial";
  const appVersion = appInfo.version || "unknown";
  const lines = [
    `${appName} ${appVersion}`,
    `Platform: ${appInfo.platform}`,
    appInfo.pythonVersion === undefined ? undefined : `Python: ${appInfo.pythonVersion}`,
    appInfo.qtVersion === undefined ? undefined : `Qt: ${appInfo.qtVersion}`,
    "License: GNU General Public License v2.0",
    "Project: https://get.vial.today/"
  ].filter((line): line is string => line !== undefined);

  return {
    title: "About Vial",
    text: lines.join("\n"),
    appName,
    appVersion,
    platform: appInfo.platform,
    ...(appInfo.pythonVersion === undefined ? {} : { pythonVersion: appInfo.pythonVersion }),
    ...(appInfo.qtVersion === undefined ? {} : { qtVersion: appInfo.qtVersion })
  };
}

export interface AboutVialProps {
  readonly info: AboutVialInfo;
}

export function AboutVial({ info }: AboutVialProps) {
  return (
    <section aria-labelledby="about-vial-title" className="about-vial">
      <h2 id="about-vial-title">{info.title}</h2>
      <pre>{info.text}</pre>
    </section>
  );
}
