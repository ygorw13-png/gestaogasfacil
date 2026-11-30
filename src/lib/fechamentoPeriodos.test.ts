import { describe, it, expect } from "vitest";
import { situacaoDoDia, fechamentosValidos, noPeriodo, composicaoDoTotal, periodoDe, type FechamentoBase } from "./fechamentoPeriodos";
import { calcularSaldoDia } from "@/pages/entrance/hooks/usePortariaStock";
import { resumirPagamentos } from "@/pages/entrance/hooks/useResumoPagamentos";

// Dados fictícios.
const f = (id: string, tipo: "partial" | "total", hora: string, total: number, periodo?: any): FechamentoBase => ({
  id, tipo, created_at: `2030-01-10T${hora}:00.000Z`, total_vendas: total, quantidades: periodo ? { periodo } : {},
});
const T = (h: string) => `2030-01-10T${h}:00.000Z`;

describe("fechamento parcial zera a movimentação para o próximo caixa", () => {
  it("sem fechamento, o período começa no início do dia", () => {
    expect(situacaoDoDia([]).inicioProximo).toBeNull();
  });

  it("depois de um parcial, só entra o que veio depois do corte", () => {
    const s = situacaoDoDia([f("a", "partial", "12:00", 500, { inicio: null, fim: T("12:00") })]);
    expect(s.inicioProximo).toBe(T("12:00"));
    expect(noPeriodo(T("11:59"), s.inicioProximo)).toBe(false);
    expect(noPeriodo(T("12:00"), s.inicioProximo)).toBe(false);
    expect(noPeriodo(T("12:01"), s.inicioProximo)).toBe(true);
    expect(s.diaFechado).toBe(false);
  });

  it("o segundo parcial parte do corte do primeiro", () => {
    const s = situacaoDoDia([
      f("a", "partial", "12:00", 500, { inicio: null, fim: T("12:00") }),
      f("b", "partial", "15:00", 300, { inicio: T("12:00"), fim: T("15:00") }),
    ]);
    expect(s.inicioProximo).toBe(T("15:00"));
    expect(s.parciais.map((p) => p.id)).toEqual(["a", "b"]);
  });
});

describe("fechamento total junta os parciais e o que veio depois", () => {
  it("mostra cada parcial e o restante, somando o total do dia", () => {
    const parciais = [
      f("a", "partial", "12:00", 500, { inicio: null, fim: T("12:00") }),
      f("b", "partial", "15:00", 300, { inicio: T("12:00"), fim: T("15:00") }),
    ];
    const c = composicaoDoTotal(parciais, 1000);
    expect(c.parciais.map((p) => p.total)).toEqual([500, 300]);
    expect(c.depoisDoUltimo).toBe(200);
    expect(c.somaParciais + c.depoisDoUltimo).toBe(1000);
  });

  it("com fechamento total, o dia fica fechado", () => {
    const s = situacaoDoDia([
      f("a", "partial", "12:00", 500, { inicio: null, fim: T("12:00") }),
      f("t", "total", "18:00", 1000, { inicio: null, fim: T("18:00") }),
    ]);
    expect(s.diaFechado).toBe(true);
    expect(s.parciais.map((p) => p.id)).toEqual(["a"]);
  });
});

describe("refazer um fechamento (senha do administrador)", () => {
  it("o novo substitui o anterior, que sai da conta mas continua na lista", () => {
    const lista = [
      f("a", "partial", "12:00", 500, { inicio: null, fim: T("12:00") }),
      f("a2", "partial", "12:30", 630, { inicio: null, fim: T("12:30"), substitui: "a" }),
    ];
    const s = situacaoDoDia(lista);
    expect(s.validos.map((x) => x.id)).toEqual(["a2"]);
    expect(s.inicioProximo).toBe(T("12:30"));
    expect(lista).toHaveLength(2);
  });

  it("registros antigos (retrato do dia inteiro): só o último vale", () => {
    const lista = [f("v1", "partial", "13:50", 1556), f("v2", "partial", "14:00", 1686)];
    expect(fechamentosValidos(lista).map((x) => x.id)).toEqual(["v2"]);
    expect(periodoDe(lista[1])).toEqual({ inicio: null, fim: T("14:00") });
  });
});

describe("vendidos do estoque batem com as vendas por forma de pagamento", () => {
  const mov = (tipo: string, produto: string, cheios: number, h: string, vazios = 0) => ({ tipo, produto, delta_cheios: cheios, delta_vazios: vazios, criado_em: T(h) });
  const rows = [
    mov("abertura", "P13", 7, "08:00", 66),
    mov("transferencia_patio_para_portaria", "P13", 44, "08:10"),
    mov("venda", "P13", -30, "09:00", 30),
    mov("venda", "agua", -2, "09:30"),
    mov("venda", "P13", -7, "11:00", 7),
    mov("venda", "P13", -1, "13:00", 1), // lançada depois do primeiro corte
  ];
  const venda = (product: string, quantity: number, paymentCode: string, h: string, amount = 0): any => ({
    id: h, date: new Date(T(h)), product, quantity, paymentCode, payment: paymentCode, amount, status: "delivered",
  });
  const sales = [
    venda("GLP P13", 30, "money", "09:00", 3000), venda("Água 20L", 2, "money", "09:30", 30),
    venda("GLP P13", 7, "convenio", "11:00"), venda("GLP P13", 1, "promissoria", "13:00", 130),
  ];

  it("dia inteiro: 38 P13 + 2 água = 40 nas duas tabelas", () => {
    const saldo = calcularSaldoDia(rows);
    const r = resumirPagamentos(sales);
    expect(saldo.P13.vendas_dia).toBe(38);
    expect(saldo.agua.vendas_dia).toBe(2);
    expect(r.totalProdutos).toEqual({ p13: 38, p20: 0, p45: 0, water: 2 });
    expect(r.totalQtd).toBe(saldo.P13.vendas_dia + saldo.agua.vendas_dia);
  });

  it("lidas até o mesmo instante, as duas tabelas continuam iguais", () => {
    const ate = T("12:00");
    const saldo = calcularSaldoDia(rows, null, ate);
    const r = resumirPagamentos(sales.filter((s) => noPeriodo(s.date.toISOString(), null, ate)));
    expect(saldo.P13.vendas_dia).toBe(37);
    expect(r.totalProdutos.p13).toBe(37);
  });

  it("depois do corte: vendas zeradas e o saldo inicial é o que sobrou", () => {
    const saldo = calcularSaldoDia(rows, T("12:00"));
    expect(saldo.P13.vendas_dia).toBe(1);
    expect(saldo.agua.vendas_dia).toBe(0);
    expect(saldo.P13.abertura_cheios).toBe(7 + 44 - 37);
    expect(saldo.P13.abertura_vazios).toBe(66 + 37);
  });
});
