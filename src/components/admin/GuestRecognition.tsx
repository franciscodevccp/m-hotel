"use client";

import { formatCLP, formatDate } from "@/lib/format";
import { guestLabel, lookupGuest } from "@/lib/guestLookup";
import { cn } from "@/lib/utils";
import type { BlacklistEntry } from "@/types";

/**
 * Aviso automático al registrar/escanear la cédula: reconoce al cliente y
 * muestra los antecedentes relevantes para la decisión del personal —
 * restringido (lista negra), frecuente/VIP o cualquier observación del
 * historial—. Pedido del cliente: no depender de la memoria de quien atiende.
 */
export function GuestRecognition({
  rut,
  blacklist,
  showEmpty = false,
  className,
}: {
  rut: string;
  blacklist: BlacklistEntry[];
  /** Mostrar un aviso neutro cuando el RUT no tiene antecedentes. */
  showEmpty?: boolean;
  className?: string;
}) {
  const { ready, blocked, guest } = lookupGuest(rut, blacklist);
  if (!ready) return null;

  if (!blocked && !guest) {
    return showEmpty ? (
      <div className={cn("border border-line bg-surface/40 px-4 py-3", className)}>
        <p className="text-xs leading-relaxed text-dim">
          Sin antecedentes para este RUT: cliente nuevo o no registrado.
        </p>
      </div>
    ) : null;
  }

  const vip = guest?.tags.includes("vip");

  return (
    <div className={cn("space-y-2", className)}>
      {blocked && (
        <div className="border border-busy/60 bg-busy/10 px-4 py-3" role="alert">
          <p className="text-sm font-semibold text-busy">Cliente en lista negra</p>
          <p className="mt-1 text-xs leading-relaxed text-muted">
            {blocked.name} · {blocked.reason} No ingresar sin autorización de jefatura.
          </p>
        </div>
      )}

      {guest && (
        <div
          className={cn(
            "border px-4 py-3",
            vip ? "border-gold/55 bg-gold/10" : "border-line-strong bg-surface/60",
          )}
        >
          <div className="flex items-baseline justify-between gap-3">
            <p className={cn("text-sm font-medium", vip ? "text-gold" : "text-cream")}>
              {guestLabel(guest)}
            </p>
            <span className="tnum text-xs text-dim">
              {guest.visits} visita{guest.visits === 1 ? "" : "s"}
            </span>
          </div>
          <p className="mt-1 text-xs text-muted">
            {guest.name} · última {formatDate(new Date(guest.lastVisit))} ·{" "}
            {formatCLP(guest.totalSpent)} acumulado
          </p>
          {guest.notes && (
            <p className="mt-1.5 border-t border-line pt-1.5 text-xs leading-relaxed text-clean">
              Antecedente: {guest.notes}
            </p>
          )}
        </div>
      )}
    </div>
  );
}
