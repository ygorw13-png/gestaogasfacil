import { PaymentSummary } from "../../PaymentSummary";
import { InventoryTable } from "../../InventoryTable";
import { CashierData } from "../../../types/cashierTypes";
import { formatCurrency, formatQuantities } from "@/lib/formatUtils";
import { ValueConferenceSection } from "./ValueConferenceSection";

interface SummarySectionProps {
  cashierData: CashierData;
  inventoryData: any;
  /** Data do fechamento (YYYY-MM-DD) */
  date: string;
  /** Corte do último fechamento: os valores mostrados começam depois dele */
  desde?: string | null;
  /** Fechamento total: parciais já retirados no dia e o que entrou depois do último */
  composicao?: { parciais: { id: string; fim: string; por: string | null; total: number }[]; depoisDoUltimo: number; totalDoDia: number } | null;
}

const hora = (iso: string) => new Date(iso).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" });

export function SummarySection({ cashierData, inventoryData, date, desde, composicao }: SummarySectionProps) {
  return (
    <div className="space-y-6">
      {composicao && composicao.parciais.length > 0 && (
        <div className="bg-muted p-4 rounded-md">
          <h3 className="text-md font-medium mb-2">Fechamentos parciais do dia</h3>
          <div className="text-sm space-y-1">
            {composicao.parciais.map((p, i) => (
              <div key={p.id} className="flex justify-between gap-2">
                <span>{i + 1}º parcial · fechado às {hora(p.fim)}{p.por ? ` · ${p.por}` : ""}</span>
                <span className="font-medium">{formatCurrency(p.total)}</span>
              </div>
            ))}
            <div className="flex justify-between gap-2">
              <span>Depois do último parcial</span>
              <span className="font-medium">{formatCurrency(composicao.depoisDoUltimo)}</span>
            </div>
            <div className="flex justify-between gap-2 mt-2 pt-2 border-t font-medium">
              <span>Total do dia</span>
              <span>{formatCurrency(composicao.totalDoDia)}</span>
            </div>
          </div>
        </div>
      )}

      <PaymentSummary data={cashierData} formatCurrency={formatCurrency} formatQuantities={formatQuantities} />

      <ValueConferenceSection date={date} desde={desde} />

      <InventoryTable data={inventoryData} inventoryMovements={[]} />
    </div>
  );
}
