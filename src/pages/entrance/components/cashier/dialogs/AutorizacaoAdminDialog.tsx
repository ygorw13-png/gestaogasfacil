import { useState } from "react";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Loader2 } from "lucide-react";

export interface AutorizacaoAdmin {
  /** Sessão só em memória do administrador; a alteração é gravada em nome dele */
  cliente: SupabaseClient<any>;
  nome: string;
}

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  descricao: string;
  onAutorizado: (a: AutorizacaoAdmin) => void;
}

/**
 * Pede e-mail e senha de um administrador da mesma empresa.
 * A senha é conferida pelo login do sistema, em uma sessão separada que não é guardada
 * no aparelho e não troca o usuário que está usando a tela.
 */
export function AutorizacaoAdminDialog({ open, onOpenChange, descricao, onAutorizado }: Props) {
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState<string | null>(null);
  const [conferindo, setConferindo] = useState(false);

  const fechar = (v: boolean) => {
    if (!v) { setSenha(""); setErro(null); }
    onOpenChange(v);
  };

  const conferir = async () => {
    if (conferindo || !email.trim() || !senha) return;
    setConferindo(true);
    setErro(null);
    const cliente = createClient<any>(import.meta.env.VITE_SUPABASE_URL, import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false, storageKey: "gf-autorizacao-admin" },
    });
    const recusar = async (msg: string) => {
      await cliente.auth.signOut({ scope: "local" }).catch(() => undefined);
      setErro(msg);
      setConferindo(false);
    };
    try {
      const { data: login, error } = await cliente.auth.signInWithPassword({ email: email.trim(), password: senha });
      if (error || !login.user) return await recusar("E-mail ou senha do administrador incorretos.");
      const [adm, orgAdm, orgAtual, perfil] = await Promise.all([
        cliente.rpc("is_admin"),
        cliente.rpc("get_my_org"),
        (supabase as any).rpc("get_my_org"),
        cliente.from("profiles").select("name").eq("id", login.user.id).maybeSingle(),
      ]);
      if (adm.error || adm.data !== true) return await recusar("Esta conta não é de administrador.");
      if (orgAdm.error || orgAtual.error || !orgAdm.data || orgAdm.data !== orgAtual.data)
        return await recusar("Este administrador não pertence a esta empresa ou está inativo.");
      setSenha("");
      setConferindo(false);
      onAutorizado({ cliente, nome: perfil.data?.name || email.trim() });
      onOpenChange(false);
    } catch {
      await recusar("Não foi possível conferir a senha. Verifique a conexão.");
    }
  };

  return (
    <Dialog open={open} onOpenChange={fechar}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>Senha do administrador</DialogTitle>
          <DialogDescription>{descricao}</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="space-y-1">
            <Label htmlFor="adm-email">E-mail do administrador</Label>
            <Input id="adm-email" type="email" autoComplete="off" value={email} onChange={(e) => setEmail(e.target.value)} />
          </div>
          <div className="space-y-1">
            <Label htmlFor="adm-senha">Senha</Label>
            <Input
              id="adm-senha"
              type="password"
              autoComplete="new-password"
              value={senha}
              onChange={(e) => setSenha(e.target.value)}
              onKeyDown={(e) => { if (e.key === "Enter") { e.preventDefault(); void conferir(); } }}
            />
          </div>
          {erro && <p className="text-sm text-destructive">{erro}</p>}
        </div>
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => fechar(false)}>Cancelar</Button>
          <Button type="button" onClick={() => void conferir()} disabled={conferindo || !email.trim() || !senha} className="gap-2">
            {conferindo && <Loader2 className="h-4 w-4 animate-spin" />}
            Autorizar
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
