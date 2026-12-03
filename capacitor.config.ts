import type { CapacitorConfig } from "@capacitor/cli";

// App Android do entregador: empacota o build do site (dist) e usa o mesmo login do Supabase.
const config: CapacitorConfig = {
  appId: "com.gasfacil.entregador",
  appName: "GásFácil Entregador",
  webDir: "dist",
  android: { allowMixedContent: false },
  plugins: {
    PushNotifications: { presentationOptions: ["badge", "sound", "alert"] },
  },
};

export default config;
