"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { Modal } from "@/components/ui/Modal";
import { cn } from "@/lib/utils";

/**
 * Modal reutilizable que pide un motivo antes de una acción sensible
 * (anular, cancelar, ajustar, quitar de lista negra). Pedido del cliente para
 * trazabilidad: nada relevante se modifica sin dejar constancia de por qué.
 * Admite motivos sugeridos (chips) y motivo libre.
 */
export function ReasonModal({
  title,
  subtitle,
  description,
  placeholder = "Escribe el motivo",
  presets,
  confirmLabel = "Confirmar",
  minLength = 4,
  destructive = true,
  onConfirm,
  onClose,
}: {
  title: string;
  subtitle?: string;
  description?: string;
  placeholder?: string;
  presets?: string[];
  confirmLabel?: string;
  minLength?: number;
  destructive?: boolean;
  onConfirm: (reason: string) => void;
  onClose: () => void;
}) {
  const [reason, setReason] = useState("");
  const valid = reason.trim().length >= minLength;

  return (
    <Modal title={title} subtitle={subtitle} onClose={onClose}>
      <div className="space-y-4">
        {description && <p className="text-sm leading-relaxed text-muted">{description}</p>}

        {presets && presets.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {presets.map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setReason(p)}
                className={cn(
                  "border px-3 py-1.5 text-xs transition-colors",
                  reason === p
                    ? "border-gold/70 text-gold"
                    : "border-line text-muted hover:border-line-strong hover:text-cream",
                )}
              >
                {p}
              </button>
            ))}
          </div>
        )}

        <div>
          <label className="kicker text-dim" htmlFor="reason-field">
            Motivo
          </label>
          <textarea
            id="reason-field"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            rows={3}
            placeholder={placeholder}
            className="mt-2 min-h-[88px] w-full resize-none rounded-sm border border-line bg-surface px-3 py-2.5 text-sm text-cream placeholder:text-dim focus:border-gold/60 focus-visible:outline-none"
          />
          <p className="mt-1.5 text-xs text-dim">
            Queda registrado en auditoría con tu usuario y la hora.
          </p>
        </div>

        <Button
          className="w-full"
          variant={destructive ? "secondary" : "primary"}
          disabled={!valid}
          onClick={() => onConfirm(reason.trim())}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
