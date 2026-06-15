"use client";

import { useEffect, useState, type ReactNode } from "react";
import { ResponsiveContainer } from "recharts";
import { cn } from "@/lib/utils";

// Paleta y estilos compartidos por todas las gráficas del módulo gerencial.
export const GOLD = "#c9a24a";
export const GOLD_DIM = "#8a6a2f";
export const WINE = "#7a2233";
export const STONE = "#5a544c";
export const OK = "#7c9a6b";
export const BUSY = "#b25a4e";
export const AXIS = "#a79f97";
export const GRID = "rgba(244, 241, 236, 0.08)";

export const tooltipStyle = {
  background: "#211c26",
  border: "1px solid rgba(244, 241, 236, 0.16)",
  borderRadius: 6,
  color: "#f4f1ec",
  fontSize: 12,
};
export const tooltipText = { color: "#f4f1ec" };

/** Monto CLP abreviado para ejes, sin decimales ("$4 M" / "$340 mil"). */
export function shortCLP(n: number): string {
  if (n >= 1000000) return `$${Math.round(n / 1000000)} M`;
  if (n >= 1000) return `$${Math.round(n / 1000)} mil`;
  return `$${n}`;
}

export function StatCard({
  label,
  value,
  hint,
  hintTone,
  accent,
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  hintTone?: "ok" | "busy";
  accent?: boolean;
}) {
  return (
    <div className="flex flex-col border border-line bg-surface/40 p-5">
      <p className="kicker text-dim">{label}</p>
      <div className="mt-auto pt-3">
        <p className={cn("tnum font-display text-2xl sm:text-3xl", accent ? "text-gold" : "text-cream")}>
          {value}
        </p>
        {hint && (
          <p
            className={cn(
              "mt-1 text-xs",
              hintTone === "ok" ? "text-ok" : hintTone === "busy" ? "text-busy" : "text-dim",
            )}
          >
            {hint}
          </p>
        )}
      </div>
    </div>
  );
}

/** Tarjeta con gráfico recharts; monta en cliente para que mida el contenedor. */
export function ChartCard({
  title,
  hint,
  height = "h-56",
  children,
}: {
  title: string;
  hint?: string;
  height?: string;
  children: ReactNode;
}) {
  const [mounted, setMounted] = useState(false);
  // eslint-disable-next-line react-hooks/set-state-in-effect -- montaje en cliente para recharts
  useEffect(() => setMounted(true), []);
  return (
    <section className="border border-line bg-surface/40 p-6">
      <div className="mb-6">
        <h2 className="font-display text-xl text-cream">{title}</h2>
        {hint && <p className="mt-1 text-xs text-dim">{hint}</p>}
      </div>
      <div className={cn("w-full", height)}>
        {mounted && (
          <ResponsiveContainer width="100%" height="100%">
            {children as never}
          </ResponsiveContainer>
        )}
      </div>
    </section>
  );
}

/** Barra de progreso simple para rankings (0–1). */
export function Meter({ value, tone = "gold" }: { value: number; tone?: "gold" | "busy" | "ok" }) {
  const color = tone === "busy" ? "bg-busy/60" : tone === "ok" ? "bg-ok/60" : "bg-gold/60";
  return (
    <div className="h-1.5 w-full bg-surface-2">
      <div className={cn("h-1.5", color)} style={{ width: `${Math.max(4, Math.round(value * 100))}%` }} />
    </div>
  );
}
