import type { ConfigContext, ExpoConfig } from "expo/config";

const VARIANTS = {
  dev: { name: "Giulietto Dev", id: "online.giulietto.app.dev", assets: "./assets/dev" },
  production: { name: "Giulietto", id: "online.giulietto.app", assets: "./assets" },
};

const key = process.env.EXPO_PUBLIC_VARIANT || "dev";
if (!(key in VARIANTS)) throw new Error(`Unknown EXPO_PUBLIC_VARIANT: ${key}`);
const { name, id, assets } = VARIANTS[key as keyof typeof VARIANTS];

export default ({ config }: ConfigContext): ExpoConfig => ({
  ...config,
  name,
  slug: config.slug!,
  scheme: key === "dev" ? "giulietto-dev" : "giulietto",
  icon: `${assets}/icon.png`,
  ios: { ...config.ios, icon: `${assets}/giulietto.icon`, bundleIdentifier: id },
  android: {
    ...config.android,
    package: id,
    adaptiveIcon: {
      foregroundImage: `${assets}/android-front.png`,
      backgroundImage: `${assets}/android-back.png`,
      monochromeImage: `${assets}/android-mono.png`,
    },
  },
  updates: { ...config.updates, enabled: key !== "dev" },
});
