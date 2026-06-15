"use client";

import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Line, LineChart, Tooltip, XAxis, YAxis } from "recharts";
import { CLIENTS_6W, HOURLY_DEMAND, WEEKDAY_DEMAND } from "@/data/history";
import { SEED_GUESTS } from "@/data/guests";
import { formatCLP, formatDate } from "@/lib/format";
import { frecuenciaDistribucion, gastoPromedioCliente } from "@/lib/management";
import { AXIS, ChartCard, GOLD, GOLD_DIM, GRID, StatCard, tooltipStyle, tooltipText, WINE } from "./charts";

export function TabClientes() {
  const guests = SEED_GUESTS;

  const frecuentes = guests.filter((g) => g.tags.includes("frecuente")).length;
  const vip = guests.filter((g) => g.tags.includes("vip")).length;
  const gastoProm = gastoPromedioCliente(guests);
  const frecuencia = useMemo(() => frecuenciaDistribucion(guests), [guests]);

  // Atendidos y nuevos del mes vienen de la serie semanal de ejemplo.
  const atendidosMes = CLIENTS_6W.reduce((s, w) => s + w.nuevos + w.recurrentes, 0);
  const nuevosSemana = CLIENTS_6W[CLIENTS_6W.length - 1]?.nuevos ?? 0;
  const recurrentesSemana = CLIENTS_6W[CLIENTS_6W.length - 1]?.recurrentes ?? 0;
  const totalSemana = nuevosSemana + recurrentesSemana;
  const pctRecurrentes = totalSemana === 0 ? 0 : Math.round((recurrentesSemana / totalSemana) * 100);

  // Hora y día de mayor concurrencia (de las curvas de demanda).
  const peakHora = [...HOURLY_DEMAND].sort((a, b) => b.checkins - a.checkins)[0];
  const peakDia = [...WEEKDAY_DEMAND].sort((a, b) => b.checkins - a.checkins)[0];

  const ranking = useMemo(
    () => [...guests].sort((a, b) => b.totalSpent - a.totalSpent).slice(0, 6),
    [guests],
  );

  const DIA_LARGO: Record<string, string> = {
    Lun: "lunes", Mar: "martes", Mié: "miércoles", Jue: "jueves", Vie: "viernes", Sáb: "sábado", Dom: "domingo",
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Atendidos (6 semanas)" value={atendidosMes} accent />
        <StatCard label="Nuevos (última semana)" value={nuevosSemana} hint="Primera visita registrada" />
        <StatCard label="Recurrentes" value={`${pctRecurrentes}%`} hint="De la última semana" hintTone="ok" />
        <StatCard label="Gasto promedio" value={formatCLP(gastoProm)} hint="Acumulado por cliente" />
        <StatCard label="Clientes frecuentes" value={frecuentes} hint="6+ visitas" />
        <StatCard label="Clientes VIP" value={vip} hint="Asignado por administración" />
        <StatCard label="Hora de mayor demanda" value={peakHora?.label ?? "—"} hint="Concurrencia máxima" />
        <StatCard label="Día de mayor demanda" value={peakDia?.day ?? "—"} hint={`${peakDia?.occupancyPct ?? 0}% ocupación`} />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Concurrencia por hora" hint={`Promedio diario (90 días). Peak a las ${peakHora?.label}.`}>
          <LineChart data={HOURLY_DEMAND} margin={{ left: 0, right: 8 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="label" stroke={AXIS} fontSize={10} tickLine={false} axisLine={false} interval={2} />
            <YAxis hide />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ stroke: "rgba(201,162,74,0.2)" }}
              formatter={(v) => [`${v}`, "Índice"]}
              labelFormatter={(l) => `${l} h`}
            />
            <Line type="monotone" dataKey="checkins" name="Concurrencia" stroke={GOLD} strokeWidth={2} dot={false} />
          </LineChart>
        </ChartCard>

        <ChartCard title="Demanda por día de la semana" hint={`Ocupación promedio (90 días). El ${DIA_LARGO[peakDia?.day ?? ""]} manda.`}>
          <BarChart data={WEEKDAY_DEMAND} margin={{ left: 0, right: 8 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="day" stroke={AXIS} fontSize={11} tickLine={false} axisLine={false} />
            <YAxis hide domain={[0, 100]} />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ fill: "rgba(201,162,74,0.06)" }}
              formatter={(v) => [`${v} %`, "Ocupación"]}
            />
            <Bar dataKey="occupancyPct" name="Ocupación" radius={[2, 2, 0, 0]} barSize={34}>
              {WEEKDAY_DEMAND.map((d) => (
                <Cell key={d.day} fill={d === peakDia ? GOLD : GOLD_DIM} />
              ))}
            </Bar>
          </BarChart>
        </ChartCard>

        <ChartCard title="Nuevos vs recurrentes (6 semanas)" hint="Captación y fidelización por semana.">
          <BarChart data={CLIENTS_6W} margin={{ left: 0, right: 8 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="week" stroke={AXIS} fontSize={10} tickLine={false} axisLine={false} />
            <YAxis hide />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ fill: "rgba(201,162,74,0.06)" }}
              formatter={(v, name) => [`${v} clientes`, String(name)]}
            />
            <Bar dataKey="recurrentes" name="Recurrentes" stackId="c" fill={GOLD} />
            <Bar dataKey="nuevos" name="Nuevos" stackId="c" fill={WINE} radius={[2, 2, 0, 0]} />
          </BarChart>
        </ChartCard>

        <ChartCard title="Distribución por frecuencia" hint="Clientes del historial según visitas acumuladas.">
          <BarChart data={frecuencia} margin={{ left: 0, right: 8 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="tramo" stroke={AXIS} fontSize={11} tickLine={false} axisLine={false} />
            <YAxis hide />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ fill: "rgba(201,162,74,0.06)" }}
              formatter={(v) => [`${v} clientes`, "Clientes"]}
              labelFormatter={(l) => `${l} visitas`}
            />
            <Bar dataKey="clientes" name="Clientes" fill={GOLD} radius={[2, 2, 0, 0]} barSize={44} />
          </BarChart>
        </ChartCard>
      </div>

      {/* Historial por cliente */}
      <section className="border border-line bg-surface/40">
        <div className="border-b border-line px-5 py-3">
          <span className="kicker text-dim">Historial por cliente (mayor gasto acumulado)</span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-line text-dim">
                <th className="kicker px-5 py-3 font-normal">Cliente</th>
                <th className="kicker px-5 py-3 text-right font-normal">Visitas</th>
                <th className="kicker hidden px-5 py-3 text-right font-normal sm:table-cell">Última visita</th>
                <th className="kicker px-5 py-3 text-right font-normal">Gasto acumulado</th>
                <th className="kicker hidden px-5 py-3 font-normal md:table-cell">Distinción</th>
              </tr>
            </thead>
            <tbody>
              {ranking.map((g) => (
                <tr key={g.id} className="border-b border-line last:border-b-0">
                  <td className="px-5 py-2.5 text-cream">{g.name}</td>
                  <td className="tnum px-5 py-2.5 text-right text-muted">{g.visits}</td>
                  <td className="hidden px-5 py-2.5 text-right text-muted sm:table-cell">{formatDate(new Date(g.lastVisit))}</td>
                  <td className="tnum px-5 py-2.5 text-right text-gold">{formatCLP(g.totalSpent)}</td>
                  <td className="hidden px-5 py-2.5 md:table-cell">
                    {g.tags.length === 0 ? (
                      <span className="text-xs text-dim">—</span>
                    ) : (
                      <span className="flex gap-1.5">
                        {g.tags.includes("vip") && (
                          <span className="border border-gold/50 px-2 py-0.5 text-xs uppercase tracking-[0.1em] text-gold">VIP</span>
                        )}
                        {g.tags.includes("frecuente") && (
                          <span className="border border-line px-2 py-0.5 text-xs uppercase tracking-[0.1em] text-muted">Frecuente</span>
                        )}
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <p className="text-xs leading-relaxed text-dim">
        El historial cruza con la lista negra por RUT: si un cliente observado se presenta, recepción recibe la
        alerta al registrar la cédula. Las curvas de concurrencia orientan dotación de personal y turnos.
      </p>
    </div>
  );
}
