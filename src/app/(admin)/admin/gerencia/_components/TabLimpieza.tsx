"use client";

import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { formatDate } from "@/lib/format";
import { productividadCamareras, tiempoPromedioPorHab } from "@/lib/management";
import { useAppStore } from "@/lib/store";
import { AXIS, ChartCard, GOLD, GRID, Meter, StatCard, tooltipStyle, tooltipText } from "./charts";

export function TabLimpieza() {
  const { cleaningLog, rooms, maintenanceReports } = useAppStore();

  const camareras = useMemo(() => productividadCamareras(cleaningLog), [cleaningLog]);
  const porHab = useMemo(() => tiempoPromedioPorHab(cleaningLog).slice(0, 8), [cleaningLog]);

  const withMin = cleaningLog.filter((e) => e.minutes != null);
  const avgMin = withMin.length > 0 ? Math.round(withMin.reduce((s, e) => s + (e.minutes ?? 0), 0) / withMin.length) : 0;
  const checklistOk = cleaningLog.filter((e) => e.checklist !== false).length;
  const cumplimiento = cleaningLog.length > 0 ? Math.round((checklistOk / cleaningLog.length) * 100) : 100;
  const observadas = cleaningLog.filter((e) => e.note).length;
  const pendientes = rooms.filter((r) => r.status === "cleaning").length;
  const maxLimp = Math.max(1, ...camareras.map((c) => c.limpiezas));

  const roomNumber = (id: string) => rooms.find((r) => r.id === id)?.number ?? id;

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Limpiezas (30 días)" value={cleaningLog.length} accent />
        <StatCard label="Tiempo promedio" value={`${avgMin} min`} />
        <StatCard label="Cumplimiento checklist" value={`${cumplimiento}%`} hintTone={cumplimiento < 95 ? "busy" : "ok"} />
        <StatCard label="Observadas" value={observadas} hint="Con incidencia" hintTone={observadas > 0 ? "busy" : undefined} />
        <StatCard label="Pendientes ahora" value={pendientes} />
        <StatCard label="Incidencias de mantención" value={maintenanceReports.length} />
        <StatCard label="Camareras activas" value={camareras.filter((c) => c.nombre !== "Sin asignar").length} />
        <StatCard
          label="Más productiva"
          value={camareras[0]?.nombre.split(" ")[0] ?? "—"}
          hint={`${camareras[0]?.limpiezas ?? 0} limpiezas`}
        />
      </div>

      {/* Ranking de productividad por camarera */}
      <section className="border border-line bg-surface/40 p-6">
        <h2 className="font-display text-xl text-cream">Productividad por camarera</h2>
        <p className="mt-1 text-xs text-dim">Limpiezas, tiempo promedio y cumplimiento de protocolo (30 días).</p>
        <ul className="mt-5 space-y-4">
          {camareras
            .filter((c) => c.nombre !== "Sin asignar")
            .map((c) => (
              <li key={c.nombre}>
                <div className="flex items-baseline justify-between gap-3">
                  <span className="text-sm text-cream">{c.nombre}</span>
                  <span className="text-xs text-muted">
                    <span className="tnum text-cream">{c.limpiezas}</span> limpiezas ·{" "}
                    <span className="tnum">{c.avgMin} min</span> prom ·{" "}
                    <span className={c.cumplimiento < 95 ? "text-busy" : "text-ok"}>{c.cumplimiento}%</span> checklist
                  </span>
                </div>
                <div className="mt-1.5">
                  <Meter value={c.limpiezas / maxLimp} />
                </div>
              </li>
            ))}
        </ul>
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Tiempo promedio por habitación" hint="Minutos promedio de limpieza (top 8).">
          <BarChart data={porHab.map((p) => ({ hab: `Hab. ${roomNumber(p.roomId)}`, min: p.avgMin }))} layout="vertical" margin={{ left: 8, right: 16 }}>
            <CartesianGrid stroke={GRID} horizontal={false} />
            <XAxis type="number" stroke={AXIS} fontSize={10} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="hab" stroke={AXIS} fontSize={11} tickLine={false} axisLine={false} width={64} />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ fill: "rgba(201,162,74,0.06)" }}
              formatter={(v) => [`${v} min`, "Promedio"]}
            />
            <Bar dataKey="min" name="Minutos" fill={GOLD} radius={[0, 2, 2, 0]} barSize={16} />
          </BarChart>
        </ChartCard>

        {/* Habitaciones observadas (incidencias) */}
        <section className="border border-line bg-surface/40 p-6">
          <h2 className="font-display text-xl text-cream">Habitaciones observadas</h2>
          <p className="mt-1 text-xs text-dim">Observaciones del aseo y mantención reportada.</p>
          {observadas === 0 && maintenanceReports.length === 0 ? (
            <p className="mt-4 text-sm text-dim">Sin observaciones en el período.</p>
          ) : (
            <ul className="mt-4 max-h-72 divide-y divide-line overflow-y-auto">
              {maintenanceReports.map((m) => (
                <li key={m.id} className="py-3">
                  <p className="text-sm text-cream">
                    Habitación {roomNumber(m.roomId)}
                    <span className="ml-2 text-xs uppercase tracking-[0.1em] text-busy">Mantención</span>
                  </p>
                  <p className="mt-0.5 text-xs text-muted">{m.note ?? "Sin detalle."} · {formatDate(new Date(m.at))}</p>
                </li>
              ))}
              {cleaningLog
                .filter((e) => e.note)
                .slice(0, 10)
                .map((e) => (
                  <li key={e.id} className="py-3">
                    <p className="text-sm text-cream">
                      Habitación {roomNumber(e.roomId)}
                      <span className="ml-2 text-xs uppercase tracking-[0.1em] text-clean">Observación</span>
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-muted">{e.note} · {e.by ?? ""}</p>
                  </li>
                ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  );
}
