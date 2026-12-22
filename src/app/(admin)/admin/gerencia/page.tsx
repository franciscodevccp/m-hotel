"use client";

import Link from "next/link";
import { useState } from "react";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import { TabHabitaciones } from "./_components/TabHabitaciones";
import { TabInventario } from "./_components/TabInventario";
import { TabLimpieza } from "./_components/TabLimpieza";
import { TabResumen } from "./_components/TabResumen";
import { TabVentas } from "./_components/TabVentas";

type TabId = "resumen" | "ventas" | "habitaciones" | "limpieza" | "inventario";

const TABS: { id: TabId; label: string }[] = [
  { id: "resumen", label: "Resumen" },
  { id: "ventas", label: "Ventas e ingresos" },
  { id: "habitaciones", label: "Habitaciones" },
  { id: "limpieza", label: "Limpieza" },
  { id: "inventario", label: "Inventario" },
];

export default function GerenciaPage() {
  const { user } = useSession();
  const [tab, setTab] = useState<TabId>("resumen");

  // Estadísticas y gestión es material de Administración y del Dueño.
  if (user && user.role !== "admin" && user.role !== "dueno") {
    return (
      <div className="mx-auto max-w-md py-16 text-center">
        <span className="kicker text-gold">Gerencia</span>
        <h1 className="mt-3 font-display text-3xl text-cream">Sección de Administración</h1>
        <p className="mt-3 text-sm leading-relaxed text-muted">
          El módulo de estadísticas y gestión está disponible para administración y gerencia.
        </p>
        <Link
          href="/admin"
          className="mt-6 inline-block text-xs uppercase tracking-[0.16em] text-gold transition-colors hover:text-gold-soft"
        >
          Volver al panel
        </Link>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6">
        <span className="kicker text-gold">Gerencia</span>
        <h1 className="mt-3 font-display text-3xl text-cream sm:text-4xl">
          Estadísticas y gestión
        </h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-muted">
          Indicadores y reportes para la toma de decisiones: ventas, habitaciones, limpieza e
          inventario, con comparativos históricos y alertas.
        </p>
      </div>

      {/* Pestañas del módulo */}
      <div className="mb-6 -mx-1 flex gap-1 overflow-x-auto border-b border-line pb-px">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id)}
            className={cn(
              "shrink-0 border-b-2 px-4 py-2.5 text-sm transition-colors",
              tab === t.id
                ? "border-gold text-gold"
                : "border-transparent text-muted hover:text-cream",
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "resumen" && <TabResumen />}
      {tab === "ventas" && <TabVentas />}
      {tab === "habitaciones" && <TabHabitaciones />}
      {tab === "limpieza" && <TabLimpieza />}
      {tab === "inventario" && <TabInventario />}

      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-3 border-t border-line pt-5">
        <p className="max-w-2xl text-xs leading-relaxed text-dim">
          Módulo con <span className="text-muted">datos de ejemplo</span> para evaluación del
          formato. En operación real, cada indicador se alimenta automáticamente de los registros
          del sistema (reservas, cortes, ventas, limpiezas y movimientos) — registro único.
        </p>
        <Link
          href="/admin/reportes"
          className="text-xs uppercase tracking-[0.16em] text-gold transition-colors hover:text-gold-soft"
        >
          Lo más vendido →
        </Link>
      </div>
    </div>
  );
}
