"use client";

import { MoneyInput } from "@/components/ui/MoneyInput";
import { formatCLP } from "@/lib/format";
import { cn } from "@/lib/utils";
import type { PaymentMethod } from "@/types";

/** Propina capturada en un cobro: monto y forma de pago. */
export interface TipValue {
  amount: number;
  method: PaymentMethod;
}

const TIP_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Efectivo" },
  { value: "debit", label: "Débito" },
  { value: "credit", label: "Crédito" },
  { value: "transfer", label: "Transferencia" },
];

const QUICK = [1000, 2000, 5000];

const fieldClass =
  "mt-2 min-h-[44px] w-full rounded-sm border border-line bg-surface px-3 py-2.5 text-sm text-cream placeholder:text-dim focus:border-gold/60 focus-visible:outline-none";

/**
 * Bloque reutilizable para registrar una propina en un cobro (pedido del
 * cliente). El monto es opcional: si queda en 0, no se registra propina. La
 * propina con tarjeta entra junto al pago; la de efectivo, a la caja. El
 * sistema solo la registra (no la distribuye).
 */
export function TipInput({
  value,
  onChange,
}: {
  value: TipValue;
  onChange: (next: TipValue) => void;
}) {
  const hasTip = value.amount > 0;
  return (
    <div className="border-t border-line pt-4">
      <div className="flex items-baseline justify-between">
        <span className="kicker text-dim">Propina (opcional)</span>
        {hasTip && (
          <button
            type="button"
            onClick={() => onChange({ ...value, amount: 0 })}
            className="text-xs uppercase tracking-[0.14em] text-dim transition-colors hover:text-busy"
          >
            Quitar
          </button>
        )}
      </div>
      <div className="mt-2 flex gap-2">
        {QUICK.map((q) => (
          <button
            key={q}
            type="button"
            onClick={() => onChange({ ...value, amount: value.amount + q })}
            className="flex-1 border border-line px-2 py-2 text-xs text-muted transition-colors hover:border-gold/70 hover:text-gold"
          >
            +{formatCLP(q)}
          </button>
        ))}
      </div>
      <MoneyInput
        value={value.amount}
        onValueChange={(amount) => onChange({ ...value, amount })}
        placeholder="Otro monto"
        className={fieldClass}
      />
      {hasTip && (
        <div className="mt-2 grid grid-cols-4 gap-2">
          {TIP_METHODS.map((m) => (
            <button
              key={m.value}
              type="button"
              onClick={() => onChange({ ...value, method: m.value })}
              className={cn(
                "border px-2 py-2 text-xs transition-colors",
                value.method === m.value
                  ? "border-gold/70 text-gold"
                  : "border-line text-muted hover:border-line-strong hover:text-cream",
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
