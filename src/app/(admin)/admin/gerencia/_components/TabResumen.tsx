"use client";

import { useEffect, useState } from "react";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { stockLevelFor } from "@/components/admin/StockBadge";
import { DAILY_HISTORY } from "@/data/history";
import { totalDiff } from "@/lib/cash";
import { formatCLP } from "@/lib/format";
import { totalOf } from "@/lib/inventory";
import {
  comparativoMensual,
  ocupacionPromedio,
  ticketPromedio,
  ventaDia,
  ventasHoy,
} from "@/lib/management";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { AXIS, ChartCard, GOLD, GRID, StatCard, tooltipStyle, tooltipText } from "./charts";

export function TabResumen() {
  const { rooms, shift, products, charges, cleaningLog } = useAppStore();
  const [now, setNow] = useState(0);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- siembra la hora actual al montar (alertas en vivo)
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const hoy = ventasHoy(DAILY_HISTORY);
  const comparativo = comparativoMensual(DAILY_HISTORY);
  const ocupacion30 = ocupacionPromedio(DAILY_HISTORY, 30);
  const ticket30 = ticketPromedio(DAILY_HISTORY, 30);

  const byStatus = (s: string) => rooms.filter((r) => r.status === s).length;
  const ocupadas = byStatus("occupied");
  const ocupacionActual = Math.round((ocupadas / rooms.length) * 100);
  const dif = totalDiff(shift);

  // Stock crítico (rojo o sin stock sobre el saldo total del recinto).
  const stockCritico = products.filter(
    (p) => p.active && ["critical", "out"].includes(stockLevelFor(totalOf(p), p.lowStockThreshold)),
  ).length;

  // Alertas operacionales: sobre-estadía, cobro pendiente, limpieza demorada.
  const slowAfter = (() => {
    const withMin = cleaningLog.filter((e) => e.minutes != null);
    const avg = withMin.length > 0 ? withMin.reduce((s, e) => s + (e.minutes ?? 0), 0) / withMin.length : 30;
    return avg + 15;
  })();
  const pendingByRoom = new Map<string, number>();
  for (const c of charges) {
    if (c.status === "pendiente") pendingByRoom.set(c.roomId, (pendingByRoom.get(c.roomId) ?? 0) + c.amount);
  }
  const alerts: { room: number; reason: string }[] = [];
  for (const r of rooms) {
    if (r.status === "occupied" && r.occupiedUntil && new Date(r.occupiedUntil).getTime() <= now)
      alerts.push({ room: r.number, reason: "Sobre tiempo" });
    const pend = pendingByRoom.get(r.id) ?? 0;
    if (r.status === "occupied" && pend > 0)
      alerts.push({ room: r.number, reason: `Por cobrar ${formatCLP(pend)}` });
    const from = r.cleaningStartedAt ?? r.cleaningSince;
    if (r.status === "cleaning" && from && (now - new Date(from).getTime()) / 60000 > slowAfter)
      alerts.push({ room: r.number, reason: "Limpieza demorada" });
  }

  const last30 = DAILY_HISTORY.slice(-30).map((s) => ({ dia: s.date.slice(8), total: ventaDia(s) }));

  return (
    <div className="space-y-6">
      {/* KPIs de cabecera */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Ventas de hoy" value={formatCLP(hoy)} accent hint="Hospedaje + productos + tienda" />
        <StatCard
          label="Ventas del mes (al 9)"
          value={formatCLP(comparativo.actual)}
          hint={`${comparativo.tendenciaPct >= 0 ? "↑" : "↓"} ${Math.abs(comparativo.tendenciaPct)} % vs 4 semanas previas`}
          hintTone={comparativo.tendenciaPct >= 0 ? "ok" : "busy"}
        />
        <StatCard label="Ocupación actual" value={`${ocupacionActual}%`} hint={`${ocupadas} de ${rooms.length} ocupadas`} />
        <StatCard label="Ocupación promedio (30 días)" value={`${ocupacion30}%`} />
        <StatCard label="Ticket promedio (30 días)" value={formatCLP(ticket30)} hint="Por estancia" />
        <StatCard label="Habitaciones disponibles" value={byStatus("available")} />
        <StatCard label="En limpieza" value={byStatus("cleaning")} hint={`${byStatus("maintenance")} en mantención`} />
        <StatCard
          label="Diferencia de caja"
          value={dif === 0 ? "Cuadrada" : formatCLP(dif)}
          hintTone={dif === 0 ? "ok" : "busy"}
          hint={dif === 0 ? "Sin descuadre" : "Revisar el turno"}
        />
        <StatCard
          label="Stock crítico"
          value={stockCritico}
          hintTone={stockCritico > 0 ? "busy" : "ok"}
          hint={stockCritico > 0 ? "Productos por reponer" : "Todo en nivel"}
        />
      </div>

      {/* Alertas operacionales */}
      <section className="border border-line bg-surface/40 p-6">
        <h2 className="font-display text-xl text-cream">Alertas operacionales</h2>
        <p className="mt-1 text-xs text-dim">Situaciones que requieren atención ahora.</p>
        {alerts.length === 0 ? (
          <p className="mt-4 text-sm text-ok">Sin alertas: operación al día.</p>
        ) : (
          <ul className="mt-4 flex flex-wrap gap-2">
            {alerts.map((a, i) => (
              <li
                key={`${a.room}-${i}`}
                className="flex items-center gap-2 border border-busy/40 bg-busy/5 px-3 py-2"
              >
                <span className="tnum font-display text-lg text-cream">{a.room}</span>
                <span className="text-xs text-busy">{a.reason}</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ChartCard title="Ventas últimos 30 días" hint="Total diario (hospedaje + productos + tienda).">
        <BarChart data={last30} margin={{ left: 0, right: 8 }}>
          <CartesianGrid stroke={GRID} vertical={false} />
          <XAxis dataKey="dia" stroke={AXIS} fontSize={10} tickLine={false} axisLine={false} interval={4} />
          <YAxis hide />
          <Tooltip
            contentStyle={tooltipStyle}
            itemStyle={tooltipText}
            labelStyle={tooltipText}
            cursor={{ fill: "rgba(201,162,74,0.06)" }}
            formatter={(v) => [formatCLP(Number(v)), "Ventas"]}
            labelFormatter={(l) => `Día ${l}`}
          />
          <Bar dataKey="total" name="Ventas" fill={GOLD} radius={[2, 2, 0, 0]} />
        </BarChart>
      </ChartCard>

      <p className={cn("text-xs leading-relaxed text-dim")}>
        Los KPI de ocupación, caja, stock y alertas son <span className="text-muted">en vivo</span>;
        las ventas y el ticket vienen del histórico de ejemplo.
      </p>
    </div>
  );
}
