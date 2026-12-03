// Envio FCM HTTP v1 sem SDK: JWT de conta de serviço (RS256) -> token OAuth -> messages:send.
type Conta = { project_id: string; client_email: string; private_key: string };

const b64url = (b: ArrayBuffer | string) => {
  const bytes = typeof b === "string" ? new TextEncoder().encode(b) : new Uint8Array(b);
  let s = "";
  bytes.forEach((x) => (s += String.fromCharCode(x)));
  return btoa(s).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};

async function tokenOAuth(c: Conta): Promise<string> {
  const agora = Math.floor(Date.now() / 1000);
  const corpo = `${b64url(JSON.stringify({ alg: "RS256", typ: "JWT" }))}.${b64url(JSON.stringify({
    iss: c.client_email,
    scope: "https://www.googleapis.com/auth/firebase.messaging",
    aud: "https://oauth2.googleapis.com/token",
    iat: agora,
    exp: agora + 3600,
  }))}`;
  const pem = c.private_key.replace(/-----[^-]+-----/g, "").replace(/\s+/g, "");
  const chave = await crypto.subtle.importKey(
    "pkcs8",
    Uint8Array.from(atob(pem), (ch) => ch.charCodeAt(0)),
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const assinatura = await crypto.subtle.sign("RSASSA-PKCS1-v1_5", chave, new TextEncoder().encode(corpo));
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer",
      assertion: `${corpo}.${b64url(assinatura)}`,
    }),
  });
  if (!r.ok) throw new Error(`oauth ${r.status}`);
  return (await r.json()).access_token as string;
}

/** Envia a um token. Devolve "ok", "invalido" (apagar o token) ou "erro". */
export async function enviarFcm(
  contaJson: string,
  token: string,
  msg: { title: string; body: string; url?: string; tag?: string },
): Promise<"ok" | "invalido" | "erro"> {
  const conta = JSON.parse(contaJson) as Conta;
  const acesso = await tokenOAuth(conta);
  const r = await fetch(`https://fcm.googleapis.com/v1/projects/${conta.project_id}/messages:send`, {
    method: "POST",
    headers: { Authorization: `Bearer ${acesso}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      message: {
        token,
        notification: { title: msg.title, body: msg.body },
        data: { url: msg.url ?? "/entregador/entregas" },
        android: { priority: "HIGH", notification: { tag: msg.tag, channel_id: "default", sound: "default" } },
      },
    }),
  });
  if (r.ok) return "ok";
  return r.status === 404 || r.status === 400 ? "invalido" : "erro";
}
