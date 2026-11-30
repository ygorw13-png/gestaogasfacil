/**
 * Períodos do fechamento de caixa da portaria.
 * Cada fechamento parcial corta o dia: o próximo começa zerado, a partir do corte.
 * O fechamento total cobre o dia inteiro e lista os parciais.
 * Refazer um fechamento (só com senha do administrador) grava um novo que substitui o anterior;
 * o anterior continua no histórico.
 */
export interface PeriodoMeta {
  /** Início do período (ISO); null = desde o começo do dia */
  inicio: string | null;
  /** Instante do corte (ISO) */
  fim: string;
  /** Fechamento que este substitui */
  substitui?: string | null;
  /** Quem autorizou a alteração (administrador) */
  autorizadoPor?: string | null;
}

export interface FechamentoBase {
  id: string;
  tipo: "partial" | "total";
  created_at: string;
  total_vendas: number;
  fechado_por_nome?: string | null;
  quantidades?: { periodo?: PeriodoMeta } | null;
}

const meta = (f: FechamentoBase) => (f.quantidades?.periodo?.fim ? f.quantidades.periodo : null);
const t = (iso: string) => new Date(iso).getTime();

/** Período coberto pelo fechamento. Registros antigos (sem período) eram retratos do dia inteiro. */
export const periodoDe = (f: FechamentoBase): { inicio: string | null; fim: string } => {
  const p = meta(f);
  return p ? { inicio: p.inicio ?? null, fim: p.fim } : { inicio: null, fim: f.created_at };
};

/** Fechamentos que valem para o dia, em ordem: sem os substituídos e, dos antigos, só o último. */
export function fechamentosValidos<T extends FechamentoBase>(lista: T[]): T[] {
  const asc = [...lista].sort((a, b) => t(a.created_at) - t(b.created_at));
  const substituidos = new Set(asc.map((f) => meta(f)?.substitui).filter(Boolean) as string[]);
  const ultimoAntigo = [...asc].reverse().find((f) => !meta(f));
  return asc.filter((f) => !substituidos.has(f.id) && (meta(f) || f === ultimoAntigo));
}

export function situacaoDoDia<T extends FechamentoBase>(lista: T[]) {
  const validos = fechamentosValidos(lista);
  const ultimo = validos[validos.length - 1] ?? null;
  const total = [...validos].reverse().find((f) => f.tipo === "total") ?? null;
  return {
    validos,
    ultimo,
    total,
    diaFechado: !!total,
    parciais: validos.filter((f) => f.tipo === "partial"),
    /** De onde parte o próximo fechamento parcial (null = começo do dia) */
    inicioProximo: ultimo ? periodoDe(ultimo).fim : null,
  };
}

/** Um lançamento pertence ao período se veio depois do início e até o corte. */
export const noPeriodo = (iso: string, inicio: string | null, fim?: string | null) =>
  (!inicio || t(iso) > t(inicio)) && (!fim || t(iso) <= t(fim));

/** Fechamento total: cada parcial já retirado e o que entrou depois do último. */
export function composicaoDoTotal(parciais: FechamentoBase[], totalDoDia: number) {
  const somaParciais = parciais.reduce((s, p) => s + (Number(p.total_vendas) || 0), 0);
  return {
    parciais: parciais.map((p) => ({ id: p.id, fim: periodoDe(p).fim, por: p.fechado_por_nome ?? null, total: Number(p.total_vendas) || 0 })),
    somaParciais,
    depoisDoUltimo: Math.round((totalDoDia - somaParciais) * 100) / 100,
    totalDoDia,
  };
}
