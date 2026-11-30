import { Button } from "@/components/ui/button";
import { DialogFooter } from "@/components/ui/dialog";
import { ObservationsSection } from "../../ObservationsSection";
import { useEffect, useMemo, useState } from "react";
import { FileText, CalendarIcon, AlertTriangle, Save, Loader2, Lock, Info } from "lucide-react";
import { ClosingTypeTabs } from "../ClosingTypeTabs";
import { CashierData, PartialClosing } from "../../../types/cashierTypes";
import { SummarySection } from "./SummarySection";
import { ClosingSalesEditor } from "./ClosingSalesEditor";
import { PaymentBreakdownPanel } from "./PaymentBreakdownPanel";
import { buildCashierDataFromVendasPorData } from "../../../utils/closingCalculations";
import { gerarPdfFechamento } from "../../../utils/closingPdf";
import {
  RemainingStockSection,
  emptyRemainingStock,
  type RemainingStockMap,
} from "./RemainingStockSection";
import {
  useRegistrarMovimentacao,
  useSaldoPortariaDia,
  fetchSaldoPortariaDia,
  type SaldoDiaProduto,
  produtoLabel,
  type PortariaProduto,
} from "../../../hooks/usePortariaStock";
import { useVendasPorData, fetchVendasPorData } from "../../../hooks/useVendasPorData";
import { fetchSalesHistory } from "../../../hooks/useSalesHistory";
import { useResumoPagamentos, resumirPagamentos } from "../../../hooks/useResumoPagamentos";
import { useDespesasPorData } from "../../../hooks/useDespesasPorData";
import { useSalvarFechamento, useFechamentosDoDia } from "../../../hooks/useFechamentosCaixa";
import { situacaoDoDia, composicaoDoTotal, periodoDe } from "@/lib/fechamentoPeriodos";
import { AutorizacaoAdminDialog, type AutorizacaoAdmin } from "./AutorizacaoAdminDialog";
import { formatCurrency } from "@/lib/formatUtils";

import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { useToast } from "@/hooks/use-toast";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import { cn } from "@/lib/utils";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";

import { hojePortaria } from "@/lib/g1/dataPortaria";
import { useQuery } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import { acao, G1_ACOES } from "@/lib/g1/acoes";
import { numeroPedido } from "@/lib/entregas";

interface EntregaBloqueando { id: string; client_name: string; status: string; data_prevista: string; entregador_nome: string | null }
interface CashierClosingFormProps {
  onSubmit: (type: "partial" | "total", observations?: string, isRetroactive?: boolean) => void;
  onCancel: () => void;
  cashierData: CashierData;
  partialClosings: PartialClosing[];
  totalSalesSinceLastPartial: {
    count: number;
    amount: number;
  };
}


const PRODUCTS: PortariaProduto[] = ["P13", "P20", "P45", "agua"];

const DRAFT_KEY = "portaria:fechamento:rascunho";

// Dia da portaria (mesmo dia que o banco usa; ver src/lib/g1/dataPortaria.ts).
const todayStr = () => hojePortaria();
const isSameDayAsToday = (dateStr: string) => dateStr === todayStr();
const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });
const toDateStr = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;

interface Draft {
  closingType: "partial" | "total";
  observations: string;
  remaining: RemainingStockMap;
  closingDate: string;
  savedAt: string;
}

export function CashierClosingForm({
  onSubmit,
  onCancel,
  cashierData,
  partialClosings,
  totalSalesSinceLastPartial,
}: CashierClosingFormProps) {
  const [closingType, setClosingType] = useState<"partial" | "total">("partial");
  const [observations, setObservations] = useState<string>("");
  const [remaining, setRemaining] = useState<RemainingStockMap>(emptyRemainingStock());
  const [closingDate, setClosingDate] = useState<string>(todayStr());
  const [selectedDateObj, setSelectedDateObj] = useState<Date | undefined>(new Date());
  const [draftInfo, setDraftInfo] = useState<string | null>(null);
  const [motivoAlteracao, setMotivoAlteracao] = useState<string>("");
  const [submitting, setSubmitting] = useState(false);
  const [autorizacao, setAutorizacao] = useState<AutorizacaoAdmin | null>(null);
  const [pedirSenha, setPedirSenha] = useState(false);


  const registrar = useRegistrarMovimentacao();
  const salvarFechamento = useSalvarFechamento();
  // Fechamentos já salvos nesta data: cada parcial corta o dia e o próximo começa zerado.
  const { data: fechamentosDia = [], refetch: refetchFechamentosDia } = useFechamentosDoDia(closingDate);
  const dia = useMemo(() => situacaoDoDia(fechamentosDia), [fechamentosDia]);
  // Refazer o último fechamento só com a senha do administrador
  const alvo = autorizacao ? dia.ultimo : null;
  const refazendo = !!alvo;
  const diaFechado = dia.diaFechado && !refazendo;
  // Parcial: só o que veio depois do último corte. Total: o dia inteiro.
  const desde = closingType === "total" ? null : alvo ? periodoDe(alvo).inicio : dia.inicioProximo;

  const { data: vendasPorData } = useVendasPorData(closingDate, desde);
  const { data: saldo } = useSaldoPortariaDia(closingDate, desde);
  const resumoTela = useResumoPagamentos(closingDate, desde);
  const { data: despesasDia = [] } = useDespesasPorData(closingDate, desde);

  const encerrarAutorizacao = () => {
    autorizacao?.cliente.auth.signOut({ scope: "local" }).catch(() => undefined);
    setAutorizacao(null);
    setMotivoAlteracao("");
  };
  // A autorização vale para um fechamento de uma data: trocar a data encerra.
  useEffect(() => {
    if (autorizacao) encerrarAutorizacao();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [closingDate]);
  // Ao refazer, o tipo é o do fechamento que está sendo refeito.
  useEffect(() => {
    if (alvo && closingType !== alvo.tipo) setClosingType(alvo.tipo);
  }, [alvo, closingType]);
  const { toast } = useToast();


  const isRetroactive = !isSameDayAsToday(closingDate);

  // Fechamento total: qualquer entrega aberta com previsão até o dia do fechamento impede (sem limite de antiguidade).
  // O banco confere de novo, com trava, na gravação; aqui é só para mostrar quais são.
  const bloqueio = useQuery({
    queryKey: ["entregas-bloqueando-fechamento", closingDate],
    enabled: G1_ACOES && closingType === "total",
    queryFn: () => acao<EntregaBloqueando[]>("entregas_bloqueando_fechamento", { _data: closingDate }),
    refetchInterval: 30_000,
  });
  const bloqueioTotal = G1_ACOES && closingType === "total" && (bloqueio.isLoading || bloqueio.isError || (bloqueio.data?.length ?? 0) > 0);

  // Restaurar rascunho salvo (caso o usuário não tenha finalizado o fechamento)
  useEffect(() => {
    try {
      const raw = localStorage.getItem(DRAFT_KEY);
      if (!raw) return;
      const draft: Draft = JSON.parse(raw);
      if (!draft?.remaining) return;
      setClosingType(draft.closingType || "partial");
      setObservations(draft.observations || "");
      setRemaining({ ...emptyRemainingStock(), ...draft.remaining });
      if (draft.closingDate) {
        setClosingDate(draft.closingDate);
        setSelectedDateObj(new Date(draft.closingDate + "T00:00:00"));
      }
      setDraftInfo(draft.savedAt);
    } catch {
      /* rascunho inválido, ignora */
    }
  }, []);

  // Salvar rascunho automaticamente
  useEffect(() => {
    const draft: Draft = {
      closingType,
      observations,
      remaining,
      closingDate,
      savedAt: new Date().toISOString(),
    };
    const t = setTimeout(() => {
      try {
        localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
      } catch {
        /* ignora */
      }
    }, 500);
    return () => clearTimeout(t);
  }, [closingType, observations, remaining, closingDate]);

  // Dia atual e retroativo usam a mesma fonte (vendas entregues no dia, com
  // divisão por forma de pagamento). O estado local do caixa só guarda o total.
  const selectedDateCashierData = useMemo(() => buildCashierDataFromVendasPorData(vendasPorData), [vendasPorData]);

  // Fechamento total: parciais já retirados e o que entrou depois do último.
  const parciaisDoDia = closingType === "total" ? dia.parciais : [];
  const composicao =
    parciaisDoDia.length > 0 ? composicaoDoTotal(parciaisDoDia, selectedDateCashierData.totalSales) : null;

  const selectedDateSales = useMemo(() => {
    if (!isRetroactive) return null;
    return {
      p13: vendasPorData?.glpSales.p13 ?? 0,
      p20: vendasPorData?.glpSales.p20 ?? 0,
      p45: vendasPorData?.glpSales.p45 ?? 0,
      water: vendasPorData?.waterSales ?? 0,
    };
  }, [isRetroactive, vendasPorData]);

  // Divergências entre a contagem informada e o saldo do sistema
  const divergencias = useMemo(() => {
    if (!saldo) return [];
    return PRODUCTS.map((p) => ({
      produto: produtoLabel(p),
      cheios: remaining[p].cheios - (saldo[p]?.esperado_cheios ?? 0),
      vazios: remaining[p].vazios - (saldo[p]?.esperado_vazios ?? 0),
    })).filter((d) => d.cheios !== 0 || d.vazios !== 0);
  }, [saldo, remaining]);

  const handleDateSelect = (date: Date | undefined) => {
    setSelectedDateObj(date);
    if (date) {
      setClosingDate(toDateStr(date));
    }
  };

  type SaldoMap = Record<PortariaProduto, SaldoDiaProduto> | undefined;
  const buildEstoque = (saldo: SaldoMap) =>
    PRODUCTS.map((p) => {
      const vendas = saldo?.[p]?.vendas_dia ?? 0;
      return {
        produto: produtoLabel(p),
        vendas,
        sistemaCheios: saldo?.[p]?.esperado_cheios ?? 0,
        contadoCheios: remaining[p].cheios,
        sistemaVazios: saldo?.[p]?.esperado_vazios ?? 0,
        contadoVazios: remaining[p].vazios,
      };
    });

  const buildMovimento = (saldo: SaldoMap) =>
    PRODUCTS.map((p) => {
      const s = saldo?.[p];
      return {
        produto: produtoLabel(p),
        aberturaCheios: s?.abertura_cheios ?? 0,
        aberturaVazios: s?.abertura_vazios ?? 0,
        patioRecebidoCheios: s?.patio_recebido_cheios ?? 0,
        patioEnviadoCheios: s?.patio_enviado_cheios ?? 0,
        patioVazios: s?.patio_vazios ?? 0,
        devolucoesVazios: s?.devolucoes_vazios ?? 0,
        vendas: s?.vendas_dia ?? 0,
      };
    });

  /** `retrato` = leitura feita no instante do corte (ao salvar); sem ele usa o que está na tela. */
  const handleGerarPdf = (retrato?: { cashier: CashierData; saldo: SaldoMap; resumo: ReturnType<typeof resumirPagamentos>; fim: string }) => {
    const baseData = retrato?.cashier ?? selectedDateCashierData;
    const saldoPdf = retrato ? retrato.saldo : saldo;
    const { categorias, agregados, totalAgregadosQtd, totalAgregadosValor, totalAgregadosProdutos, totalAgregadosAAcertar } =
      retrato?.resumo ?? resumoTela;
    const comp = parciaisDoDia.length > 0 ? composicaoDoTotal(parciaisDoDia, baseData.totalSales) : null;
    gerarPdfFechamento({
      tipo: closingType,
      cashierData: baseData,
      observacoes: observations,
      motivoAlteracao: refazendo ? motivoAlteracao : undefined,
      autorizadoPor: refazendo ? autorizacao?.nome : undefined,
      periodo: { inicio: desde, fim: retrato?.fim ?? new Date().toISOString() },
      parciais: comp?.parciais,
      depoisDoUltimo: comp?.depoisDoUltimo,
      dataFechamento: closingDate,
      estoque: buildEstoque(saldoPdf),
      categorias: categorias
        .filter((c) => !c.agregado)
        .map((c) => ({
          label: c.label,
          quantidade: c.quantidade,
          valor: c.valor,
          produtos: c.produtos,
        })),
      agregados:
        agregados.length > 0
          ? {
              quantidade: totalAgregadosQtd,
              valor: totalAgregadosValor,
              produtos: totalAgregadosProdutos,
              aAcertar: totalAgregadosAAcertar,
            }
          : undefined,
      despesas: despesasDia.map((d) => ({
        descricao: d.descricao,
        categoria: d.categoria,
        origem: d.origem_dinheiro,
        valor: d.valor,
      })),
      movimento: buildMovimento(saldoPdf),
    });
    toast({
      title: "PDF gerado",
      description: "O relatório foi baixado. Imprima e coloque junto ao envelope.",
    });
  };


  const handleSubmit = async (e?: React.FormEvent) => {
    if (e) {
      // Evita que o submit de formulários internos (ex.: lançar venda) feche o caixa
      if (e.target !== e.currentTarget) return;
      e.preventDefault();
    }

    if (submitting) return;

    if (closingType === "total" && G1_ACOES) {
      const r = await bloqueio.refetch();
      if (r.error || !r.data) {
        toast({ title: "Fechamento total não liberado", description: "Não foi possível conferir as entregas em aberto. Nada foi salvo.", variant: "destructive" });
        return;
      }
      if (r.data.length > 0) {
        toast({ title: "Fechamento total bloqueado", description: `${r.data.length} entrega(s) em aberto. Resolva em Pedidos.`, variant: "destructive" });
        return;
      }
    }


    if (diaFechado) {
      toast({
        title: "Dia já fechado",
        description: "Este dia já tem fechamento total. Para alterar, é necessária a senha do administrador.",
        variant: "destructive",
      });
      return;
    }

    if (refazendo && motivoAlteracao.trim().length < 5) {
      toast({ title: "Motivo obrigatório", description: "Informe o motivo da alteração do fechamento.", variant: "destructive" });
      return;
    }

    if (closingType === "total" && divergencias.length > 0 && !observations.trim()) {
      toast({
        title: "Divergência encontrada",
        description:
          "A contagem informada não bate com o estoque do sistema. Explique o motivo nas observações antes de confirmar.",
        variant: "destructive",
      });
      return;
    }

    setSubmitting(true);
    toast({
      title: closingType === "total" ? "Fechando o caixa..." : "Registrando fechamento parcial...",
      description: "Aguarde enquanto salvamos os dados e geramos o PDF.",
    });

    // Retrato no instante de corte: relê as vendas do dia agora. Se a leitura
    // falhar, nada é gravado (não salvar zeros como se fossem o caixa real).
    // Vendas, formas de pagamento e estoque são lidos juntos, até o mesmo instante,
    // para o relatório não misturar leituras de momentos diferentes.
    const fim = new Date().toISOString();
    const dObj = new Date(`${closingDate}T00:00:00`);
    let retrato: { cashier: CashierData; saldo: SaldoMap; resumo: ReturnType<typeof resumirPagamentos>; fim: string };
    try {
      const [atuais, vendasF, salesF, saldoF] = await Promise.all([
        refetchFechamentosDia(),
        fetchVendasPorData(closingDate, desde, fim),
        fetchSalesHistory(dObj, dObj, desde, fim),
        fetchSaldoPortariaDia(closingDate, desde, fim),
      ]);
      if (atuais.error || !atuais.data) throw new Error("fechamentos");
      if ((situacaoDoDia(atuais.data).ultimo?.id ?? null) !== (dia.ultimo?.id ?? null)) {
        setSubmitting(false);
        toast({
          title: "Outro fechamento acabou de ser salvo",
          description: "Nada foi salvo. Confira os valores atualizados e confirme de novo.",
          variant: "destructive",
        });
        return;
      }
      retrato = { cashier: buildCashierDataFromVendasPorData(vendasF), saldo: saldoF, resumo: resumirPagamentos(salesF), fim };
    } catch {
      setSubmitting(false);
      toast({
        title: "Não foi possível ler as vendas do dia",
        description: "Nada foi salvo. Verifique a conexão e tente novamente.",
        variant: "destructive",
      });
      return;
    }
    const snapshot = retrato.cashier;

    // Para fechamento total, registrar snapshot por produto (com ajuste se houver divergência)
    if (closingType === "total") {
      try {
        for (const p of PRODUCTS) {
          const infCheios = remaining[p].cheios;
          const infVazios = remaining[p].vazios;
          const observacaoBase = isRetroactive
            ? `Fechamento retroativo de ${format(new Date(closingDate + "T00:00:00"), "dd/MM/yyyy", { locale: ptBR })}`
            : "Fechamento de caixa";

          // Para fechamento retroativo, ajuste baseado na contagem informada (sem saldo atual do sistema)
          if (isRetroactive) {
            await registrar.mutateAsync({
              tipo: "fechamento",
              produto: p,
              delta_cheios: 0,
              delta_vazios: 0,
              observacoes: `${observacaoBase} — contagem final: ${infCheios} cheios / ${infVazios} vazios`,
              data_operacao: closingDate,
            });
          } else {
            // Fechamento normal do dia atual
            await registrar.mutateAsync({
              tipo: "fechamento",
              produto: p,
              delta_cheios: 0,
              delta_vazios: 0,
              observacoes: `Fechamento: ${infCheios} cheios / ${infVazios} vazios`,
            });
          }
        }
      } catch (err: any) {
        setSubmitting(false);
        toast({
          title: "Erro ao registrar fechamento",
          description: err?.message || "Tente novamente",
          variant: "destructive",
        });
        return;
      }
    }

    // Guarda o fechamento no histórico permanente
    try {
      await salvarFechamento.mutateAsync({
        data_fechamento: closingDate,
        tipo: closingType,
        cashierData: snapshot,
        estoque: buildEstoque(retrato.saldo),
        divergencias,
        observacoes: refazendo
          ? `${observations}${observations ? "\n" : ""}[Fechamento refeito — autorizado por ${autorizacao?.nome}] ${motivoAlteracao}`
          : observations,
        retroativo: isRetroactive,
        periodo: { inicio: desde, fim, substitui: alvo?.id ?? null, autorizadoPor: refazendo ? autorizacao?.nome ?? null : null },
        cliente: refazendo ? autorizacao?.cliente : undefined,
      });
    } catch (err: any) {
      setSubmitting(false);
      toast({
        title: "Erro ao salvar fechamento",
        description: err?.message || "Não foi possível salvar. Tente novamente.",
        variant: "destructive",
      });
      return;
    }

    // Gera automaticamente o PDF para imprimir e anexar ao envelope
    handleGerarPdf(retrato);
    if (refazendo) encerrarAutorizacao();

    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* ignora */
    }
    setDraftInfo(null);
    setSubmitting(false);

    toast({
      title: closingType === "total" ? "Caixa fechado com sucesso" : "Fechamento parcial salvo",
      description: `Fechamento de ${format(new Date(closingDate + "T00:00:00"), "dd/MM/yyyy", { locale: ptBR })} salvo no histórico e PDF baixado.`,
    });

    onSubmit(closingType, observations, isRetroactive);
  };



  const inventoryData = PRODUCTS.map((p) => {
    const sp = saldo?.[p];
    const initial = sp?.abertura_cheios ?? 0;
    const additions = (sp?.patio_recebido_cheios ?? 0) - (sp?.patio_enviado_cheios ?? 0);
    const sales = sp?.vendas_dia ?? 0;
    return {
      product: p === "agua" ? "Água" : p,
      initial,
      additions,
      sales,
      final: closingType === "total" ? remaining[p].cheios : initial + additions - sales,
    };
  });

  const isSaving = submitting || registrar.isPending || salvarFechamento.isPending;

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
        <ClosingTypeTabs
          type={closingType}
          setType={(v) => { if (!refazendo) setClosingType(v); }}
          partialCount={dia.parciais.length}
        />
        <div className="flex items-center gap-2">
          <span className="text-sm text-muted-foreground whitespace-nowrap">Data do fechamento:</span>
          <Popover modal>
            <PopoverTrigger asChild>
              <Button
                type="button"
                variant="outline"
                className={cn(
                  "w-full sm:w-[180px] justify-start text-left font-normal",
                  !selectedDateObj && "text-muted-foreground"
                )}
              >
                <CalendarIcon className="mr-2 h-4 w-4" />
                {selectedDateObj ? (
                  format(selectedDateObj, "dd/MM/yyyy", { locale: ptBR })
                ) : (
                  <span>Selecione uma data</span>
                )}
              </Button>
            </PopoverTrigger>
            <PopoverContent className="w-auto p-0 z-[60]" align="start">
              <Calendar
                mode="single"
                selected={selectedDateObj}
                onSelect={handleDateSelect}
                initialFocus
                locale={ptBR}
                defaultMonth={selectedDateObj}
                disabled={(date) => date > new Date()}
                className={cn("p-3 pointer-events-auto")}
              />
            </PopoverContent>
          </Popover>
        </div>
      </div>

      {draftInfo && (
        <Alert>
          <Save className="h-4 w-4" />
          <AlertDescription>
            Rascunho recuperado (salvo em{" "}
            {new Date(draftInfo).toLocaleString("pt-BR", { dateStyle: "short", timeStyle: "short" })}). Você
            pode continuar de onde parou.
          </AlertDescription>
        </Alert>
      )}

      {isRetroactive && (
        <Alert variant="warning" className="border-amber-500 text-amber-800 dark:text-amber-200">
          <AlertTriangle className="h-4 w-4" />
          <AlertDescription>
            Você está fechando o caixa de um dia anterior. Os valores exibidos são as vendas registradas
            naquela data. A contagem de estoque deve ser a que restou no final daquele dia.
          </AlertDescription>
        </Alert>
      )}

      {closingType === "total" && divergencias.length > 0 && (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Divergência entre a contagem e o sistema</AlertTitle>
          <AlertDescription>
            <ul className="mt-1 space-y-0.5 text-sm">
              {divergencias.map((d) => (
                <li key={d.produto}>
                  <strong>{d.produto}</strong>:{" "}
                  {d.cheios !== 0 && (
                    <span>
                      cheios {d.cheios > 0 ? `+${d.cheios}` : d.cheios}
                      {d.vazios !== 0 ? " · " : ""}
                    </span>
                  )}
                  {d.vazios !== 0 && <span>vazios {d.vazios > 0 ? `+${d.vazios}` : d.vazios}</span>}
                </li>
              ))}
            </ul>
            <p className="mt-2 text-sm">
              Explique o motivo no campo de observações para poder confirmar o fechamento.
            </p>
          </AlertDescription>
        </Alert>
      )}

      {refazendo ? (
        <Alert className="border-amber-500/60">
          <Lock className="h-4 w-4" />
          <AlertTitle>Alterando o fechamento {alvo!.tipo === "total" ? "total" : "parcial"} das {hora(periodoDe(alvo!).fim)}</AlertTitle>
          <AlertDescription className="space-y-2">
            <p className="text-sm">
              Autorizado por {autorizacao!.nome} (administrador). Ao confirmar, o novo fechamento substitui o anterior, que continua no histórico.
            </p>
            <Button type="button" size="sm" variant="outline" onClick={encerrarAutorizacao}>Desistir da alteração</Button>
          </AlertDescription>
        </Alert>
      ) : dia.ultimo ? (
        <Alert variant={diaFechado ? "destructive" : "default"}>
          {diaFechado ? <Lock className="h-4 w-4" /> : <Info className="h-4 w-4" />}
          <AlertTitle>
            {diaFechado
              ? `Dia já fechado (fechamento total às ${hora(periodoDe(dia.total!).fim)})`
              : `Último fechamento parcial às ${hora(periodoDe(dia.ultimo).fim)} · ${formatCurrency(dia.ultimo.total_vendas)}`}
          </AlertTitle>
          <AlertDescription className="space-y-2">
            <p className="text-sm">
              {diaFechado
                ? "Para alterar este fechamento é necessária a senha do administrador."
                : closingType === "partial"
                  ? "O caixa foi zerado nesse horário: abaixo aparece só o que foi movimentado depois. O fechamento total do dia junta todos os parciais."
                  : "O total do dia junta os fechamentos parciais e o que foi movimentado depois do último."}
            </p>
            <Button type="button" size="sm" variant="outline" className="gap-2" onClick={() => setPedirSenha(true)}>
              <Lock className="h-3.5 w-3.5" />
              Alterar o que já foi fechado (senha do administrador)
            </Button>
          </AlertDescription>
        </Alert>
      ) : null}

      <AutorizacaoAdminDialog
        open={pedirSenha}
        onOpenChange={setPedirSenha}
        descricao="Alterar um fechamento já salvo exige a senha de um administrador. O fechamento anterior fica guardado no histórico."
        onAutorizado={setAutorizacao}
      />

      <SummarySection
        cashierData={selectedDateCashierData}
        inventoryData={inventoryData}
        date={closingDate}
        desde={desde}
        composicao={composicao}
      />

      <ClosingSalesEditor date={closingDate} desde={desde} />

      <PaymentBreakdownPanel date={closingDate} desde={desde} />


      {closingType === "total" && (
        <RemainingStockSection value={remaining} onChange={setRemaining} date={closingDate} />
      )}

      {refazendo && (
        <div className="space-y-2 rounded-md border border-amber-500/50 bg-amber-500/10 p-3">
          <Label htmlFor="motivo-alteracao" className="flex items-center gap-2 text-sm font-medium">
            <AlertTriangle className="h-4 w-4" />
            Motivo da alteração (obrigatório)
          </Label>
          <p className="text-xs text-muted-foreground">O motivo e o nome do administrador saem impressos no PDF.</p>
          <Textarea
            id="motivo-alteracao"
            value={motivoAlteracao}
            onChange={(e) => setMotivoAlteracao(e.target.value)}
            placeholder="Ex.: promissória lançada depois do fechamento"
            className="min-h-[70px] resize-none"
          />
        </div>
      )}

      {closingType === "total" && G1_ACOES && (bloqueio.isLoading ? (
        <p className="text-sm text-muted-foreground">Conferindo entregas em aberto…</p>
      ) : bloqueio.isError ? (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Não foi possível conferir as entregas em aberto</AlertTitle>
          <AlertDescription>O fechamento total fica bloqueado até a consulta funcionar. O fechamento parcial continua disponível.</AlertDescription>
        </Alert>
      ) : (bloqueio.data?.length ?? 0) > 0 ? (
        <Alert variant="destructive">
          <AlertTriangle className="h-4 w-4" />
          <AlertTitle>Fechamento total bloqueado: {bloqueio.data!.length} entrega(s) em aberto</AlertTitle>
          <AlertDescription>
            <p className="text-sm">Entregas com previsão até {format(new Date(closingDate + "T00:00:00"), "dd/MM/yyyy", { locale: ptBR })} ainda não foram concluídas nem canceladas. Nada é concluído ou reagendado automaticamente.</p>
            <ul className="mt-1 space-y-0.5 text-sm">
              {bloqueio.data!.slice(0, 8).map((e) => (
                <li key={e.id}>
                  <Link to={`/orders/${e.id}`} className="font-mono underline">{numeroPedido(e.id)}</Link> · {e.data_prevista ? format(new Date(e.data_prevista + "T00:00:00"), "dd/MM/yyyy", { locale: ptBR }) + " · " : ""}{e.client_name}
                  {e.entregador_nome ? ` · ${e.entregador_nome}` : " · sem entregador"}
                </li>
              ))}
            </ul>
            {bloqueio.data!.length > 8 && <p className="mt-1 text-sm">e mais {bloqueio.data!.length - 8} em Pedidos.</p>}
            <Link to="/orders?filtro=operacional" className="mt-2 inline-block text-sm font-medium underline">Abrir em Pedidos</Link>
          </AlertDescription>
        </Alert>
      ) : null)}

      <ObservationsSection value={observations} onChange={setObservations} />

      <DialogFooter className="gap-2 sm:gap-2">
        <Button type="button" variant="outline" onClick={onCancel}>
          Cancelar
        </Button>
        <Button type="button" variant="secondary" onClick={() => handleGerarPdf()} className="gap-2">
          <FileText className="h-4 w-4" />
          Gerar PDF
        </Button>
        <Button type="button" onClick={() => handleSubmit()} disabled={isSaving || bloqueioTotal || diaFechado} className="gap-2">
          {isSaving && <Loader2 className="h-4 w-4 animate-spin" />}
          {isSaving
            ? "Registrando fechamento..."
            : closingType === "partial"
              ? "Confirmar Fechamento Parcial"
              : "Confirmar Fechamento Total"}
        </Button>

      </DialogFooter>
    </form>
  );
}
