"use client";

import { useMemo, useState } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from "recharts";
import { DAILY_HISTORY, ROOM_USAGE_90D } from "@/data/history";
import { formatCLP, formatNumber } from "@/lib/format";
import { getCategory } from "@/lib/pricing";
import {
  bottomHabitaciones,
  ingresoPromedioPorHab,
  ocupacionGeneral,
  ocupacionPromedio,
  topHabitaciones,
  topHabitacionesPorRotacion,
} from "@/lib/management";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { AXIS, ChartCard, GOLD, GRID, shortCLP, StatCard, tooltipStyle, tooltipText, WINE } from "./charts";

type SortKey = "stays" | "hours" | "revenue";

const isBlackCat = (cat?: string) => cat === "jacuzzi-black" || cat === "standard-black";

export function TabHabitaciones() {
  const { rooms } = useAppStore();
  const [sort, setSort] = useState<SortKey>("revenue");

  const catOf = useMemo(() => {
    const m = new Map<string, string>();
    for (const r of rooms) m.set(String(r.number), r.categoryId);
    return m;
  }, [rooms]);
  const ocupGeneral = ocupacionGeneral(DAILY_HISTORY);
  const ocup30 = ocupacionPromedio(DAILY_HISTORY, 30);
  const ocup7 = ocupacionPromedio(DAILY_HISTORY, 7);
  const ingresoHab = ingresoPromedioPorHab(ROOM_USAGE_90D);
  const horasTotales = ROOM_USAGE_90D.reduce((s, r) => s + r.hours, 0);

  const topRev = useMemo(
    () =>
      topHabitaciones(ROOM_USAGE_90D, 8).map((r) => ({
        hab: `Hab. ${r.roomId}`,
        revenue: r.revenue,
        black: isBlackCat(catOf.get(r.roomId)),
      })),
    [catOf],
  );
  const topRot = topHabitacionesPorRotacion(ROOM_USAGE_90D, 5);
  const bottomRot = bottomHabitaciones(ROOM_USAGE_90D, 5);

  const tabla = useMemo(
    () =>
      [...ROOM_USAGE_90D]
        .map((r) => ({
          ...r,
          ticket: r.stays > 0 ? Math.round(r.revenue / r.stays) : 0,
          horaProm: r.stays > 0 ? Math.round((r.hours / r.stays) * 10) / 10 : 0,
        }))
        .sort((a, b) => b[sort] - a[sort]),
    [sort],
  );

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Ocupación general" value={`${ocupGeneral}%`} accent hint="Promedio 90 días" />
        <StatCard label="Ocupación (30 días)" value={`${ocup30}%`} />
        <StatCard label="Ocupación (7 días)" value={`${ocup7}%`} />
        <StatCard label="Ingreso prom. por habitación" value={formatCLP(ingresoHab)} hint="Por estancia" />
        <StatCard label="Horas vendidas (90 días)" value={`${formatNumber(horasTotales)} h`} />
        <StatCard label="Más usada" value={`Hab. ${topRot[0]?.roomId ?? "—"}`} hint={`${topRot[0]?.stays ?? 0} estancias`} />
        <StatCard label="Más rentable" value={`Hab. ${topRev[0]?.hab.replace("Hab. ", "") ?? "—"}`} hint={formatCLP(topRev[0]?.revenue ?? 0)} />
        <StatCard label="Menos usada" value={`Hab. ${bottomRot[0]?.roomId ?? "—"}`} hint={`${bottomRot[0]?.stays ?? 0} estancias`} hintTone="busy" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Ingresos por habitación (90 días)" hint="Top 8 por ingreso; BLACK en vino.">
          <BarChart data={topRev} layout="vertical" margin={{ left: 8, right: 16 }}>
            <CartesianGrid stroke={GRID} horizontal={false} />
            <XAxis
              type="number"
              stroke={AXIS}
              fontSize={10}
              tickLine={false}
              axisLine={false}
              tickFormatter={shortCLP}
              domain={[0, 5000000]}
              ticks={[0, 1000000, 2000000, 3000000, 4000000, 5000000]}
            />
            <YAxis type="category" dataKey="hab" stroke={AXIS} fontSize={11} tickLine={false} axisLine={false} width={64} />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ fill: "rgba(201,162,74,0.06)" }}
              formatter={(v) => [formatCLP(Number(v)), "Ingresos"]}
            />
            <Bar dataKey="revenue" name="Ingresos" radius={[0, 2, 2, 0]} barSize={16}>
              {topRev.map((r) => (
                <Cell key={r.hab} fill={r.black ? WINE : GOLD} />
              ))}
            </Bar>
          </BarChart>
        </ChartCard>

        <ChartCard title="Ocupación últimos 30 días" hint="Promedio diario de las 21 habitaciones.">
          <BarChart data={DAILY_HISTORY.slice(-30).map((s) => ({ dia: s.date.slice(8), ocupacion: s.occupancyPct }))} margin={{ left: 0, right: 8 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="dia" stroke={AXIS} fontSize={10} tickLine={false} axisLine={false} interval={4} />
            <YAxis hide domain={[0, 100]} />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ fill: "rgba(201,162,74,0.06)" }}
              formatter={(v) => [`${v} %`, "Ocupación"]}
              labelFormatter={(l) => `Día ${l}`}
            />
            <Bar dataKey="ocupacion" name="Ocupación" fill={GOLD} radius={[2, 2, 0, 0]} />
          </BarChart>
        </ChartCard>
      </div>

      {/* Tabla por habitación, ordenable */}
      <section className="border border-line bg-surface/40">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-3">
          <span className="kicker text-dim">Rendimiento por habitación (90 días)</span>
          <div className="flex gap-2">
            {([
              ["revenue", "Ingresos"],
              ["stays", "Estancias"],
              ["hours", "Horas"],
            ] as [SortKey, string][]).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setSort(k)}
                className={cn(
                  "border px-3 py-1.5 text-xs uppercase tracking-[0.12em] transition-colors",
                  sort === k ? "border-gold/70 text-gold" : "border-line text-muted hover:text-cream",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-dim">
                <th className="kicker px-5 py-3 font-normal">Habitación</th>
                <th className="kicker px-5 py-3 text-right font-normal">Estancias</th>
                <th className="kicker hidden px-5 py-3 text-right font-normal sm:table-cell">Horas</th>
                <th className="kicker hidden px-5 py-3 text-right font-normal sm:table-cell">Bloque prom.</th>
                <th className="kicker px-5 py-3 text-right font-normal">Ingresos</th>
                <th className="kicker hidden px-5 py-3 text-right font-normal md:table-cell">Por estancia</th>
              </tr>
            </thead>
            <tbody>
              {tabla.map((r) => (
                <tr key={r.roomId} className="border-b border-line last:border-b-0">
                  <td className="px-5 py-2.5 text-cream">
                    Hab. {r.roomId}
                    <span className="ml-2 text-xs text-dim">{getCategory(catOf.get(r.roomId) as never)?.shortName ?? ""}</span>
                  </td>
                  <td className="tnum px-5 py-2.5 text-right text-muted">{r.stays}</td>
                  <td className="tnum hidden px-5 py-2.5 text-right text-muted sm:table-cell">{r.hours}</td>
                  <td className="tnum hidden px-5 py-2.5 text-right text-muted sm:table-cell">{r.horaProm} h</td>
                  <td className="tnum px-5 py-2.5 text-right text-gold">{formatCLP(r.revenue)}</td>
                  <td className="tnum hidden px-5 py-2.5 text-right text-muted md:table-cell">{formatCLP(r.ticket)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
