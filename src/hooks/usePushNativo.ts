import { useEffect } from "react";
import { PushNotifications } from "@capacitor/push-notifications";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/auth";
import { ehAppNativo } from "@/lib/nativo";

/**
 * App Android: registra o aparelho no Firebase (FCM) e guarda o token do entregador
 * em push_tokens_nativos (candidato 021). Avisos chegam com o app fechado ou em segundo plano.
 */
export function usePushNativo(enabled: boolean) {
  const { user } = useAuth();

  useEffect(() => {
    if (!enabled || !user?.id || !ehAppNativo()) return;
    let ativo = true;
    const handles: Array<{ remove: () => Promise<void> }> = [];

    (async () => {
      const perm = await PushNotifications.requestPermissions();
      if (perm.receive !== "granted" || !ativo) return;
      handles.push(
        await PushNotifications.addListener("registration", async (t) => {
          await (supabase.from("push_tokens_nativos") as any).upsert(
            { user_id: user.id, token: t.value, plataforma: "android", updated_at: new Date().toISOString() },
            { onConflict: "token" },
          );
        }),
      );
      handles.push(
        await PushNotifications.addListener("pushNotificationActionPerformed", (a) => {
          const url = (a.notification.data as { url?: string } | undefined)?.url;
          if (url && url.startsWith("/")) window.location.assign(url);
        }),
      );
      await PushNotifications.register();
    })().catch(() => {});

    return () => {
      ativo = false;
      handles.forEach((h) => void h.remove());
    };
  }, [enabled, user?.id]);
}
