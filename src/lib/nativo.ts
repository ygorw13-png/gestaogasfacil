import { Capacitor, registerPlugin } from "@capacitor/core";
import type { BackgroundGeolocationPlugin } from "@capacitor-community/background-geolocation";

/** true só dentro do app Android/iOS (Capacitor); no navegador tudo segue como antes. */
export const ehAppNativo = () => Capacitor.isNativePlatform();

const BackgroundGeolocation = registerPlugin<BackgroundGeolocationPlugin>("BackgroundGeolocation");

export interface PosicaoNativa {
  latitude: number;
  longitude: number;
  accuracy: number | null;
}

/**
 * Rastreio em segundo plano: no Android roda como serviço em primeiro plano
 * (aparece uma notificação fixa) e continua com a tela bloqueada.
 * Devolve a função que para o rastreio.
 */
export async function iniciarRastreioNativo(
  aoReceber: (p: PosicaoNativa) => void,
  aoErro?: (codigo: string) => void,
): Promise<() => Promise<void>> {
  const id = await BackgroundGeolocation.addWatcher(
    {
      backgroundTitle: "GásFácil — entregas em andamento",
      backgroundMessage: "Compartilhando sua localização com a loja.",
      requestPermissions: true,
      stale: false,
      distanceFilter: 25,
    },
    (location, erro) => {
      if (erro) {
        aoErro?.(erro.code);
        if (erro.code === "NOT_AUTHORIZED") {
          // Leva o entregador às configurações para escolher "Permitir o tempo todo".
          if (window.confirm("Para rastrear com a tela bloqueada, permita a localização o tempo todo. Abrir configurações?")) {
            void BackgroundGeolocation.openSettings();
          }
        }
        return;
      }
      if (!location) return;
      aoReceber({ latitude: location.latitude, longitude: location.longitude, accuracy: location.accuracy ?? null });
    },
  );
  return () => BackgroundGeolocation.removeWatcher({ id });
}
