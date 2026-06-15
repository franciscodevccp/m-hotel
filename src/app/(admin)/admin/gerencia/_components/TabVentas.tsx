"use client";

import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Cell, Tooltip, XAxis, YAxis } from "recharts";
import { DAILY_HISTORY, ROOM_USAGE_90D, YEAR_SALES } from "@/data/history";
import { formatCLP } from "@/lib/format";
import {
  comparativoPeriodo,
  ingresoPromedioPorHab,
  ticketPromedio,
  ventasHoy,
  ventasMes,
  ventasPorMedio,
  ventasPorTurno,
  ventasPorUsuario,
  ventasUltimosDias,
} from "@/lib/management";
import { useAppStore } from "@/lib/store";
import { AXIS, ChartCard, GOLD, GOLD_DIM, GRID, Meter, shortCLP, StatCard, STONE, tooltipStyle, tooltipText, WINE } from "./charts";

export function TabVentas() {
  const { shift, transactions } = useAppStore();

  const hoy = ventasHoy(DAILY_HISTORY);
  const semana = ventasUltimosDias(DAILY_HISTORY, 7);
  const mes = ventasMes(DAILY_HISTORY, "2026-06");
  const anio = YEAR_SALES.reduce((s, m) => s + m.total, 0);
  const compSemana = comparativoPeriodo(DAILY_HISTORY, 7);
  const ingresoHab = ingresoPromedioPorHab(ROOM_USAGE_90D);

  const last30 = useMemo(
    () =>
      DAILY_HISTORY.slice(-30).map((s) => ({
        dia: s.date.slice(8),
        hospedaje: s.revenueRooms,
        productos: s.revenueProducts,
        tienda: s.revenueShop,
      })),
    [],
  );
  const medios = ventasPorMedio(shift);
  const turnos = ventasPorTurno(transactions);
  const usuarios = ventasPorUsuario(transactions);
  const maxUsuario = Math.max(1, ...usuarios.map((u) => u.monto));

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Ventas de hoy" value={formatCLP(hoy)} accent />
        <StatCard
          label="Ventas de la semana"
          value={formatCLP(semana)}
          hint={`${compSemana.deltaPct >= 0 ? "↑" : "↓"} ${Math.abs(compSemana.deltaPct)} % vs semana anterior`}
          hintTone={compSemana.deltaPct >= 0 ? "ok" : "busy"}
        />
        <StatCard label="Ventas del mes (al 9)" value={formatCLP(mes)} />
        <StatCard label="Ventas del año" value={formatCLP(anio)} hint="2026 acumulado" />
        <StatCard label="Ticket promedio (día)" value={formatCLP(ticketPromedio(DAILY_HISTORY, 1))} />
        <StatCard label="Ticket promedio (semana)" value={formatCLP(ticketPromedio(DAILY_HISTORY, 7))} />
        <StatCard label="Ticket promedio (mes)" value={formatCLP(ticketPromedio(DAILY_HISTORY, 30))} />
        <StatCard label="Ingreso prom. por habitación" value={formatCLP(ingresoHab)} hint="Por estancia (90 días)" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Evolución de ventas (30 días)" hint="Diario, con desglose por origen.">
          <BarChart data={last30} margin={{ left: 0, right: 8 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="dia" stroke={AXIS} fontSize={10} tickLine={false} axisLine={false} interval={4} />
            <YAxis hide />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ fill: "rgba(201,162,74,0.06)" }}
              formatter={(v, name) => [formatCLP(Number(v)), String(name)]}
              labelFormatter={(l) => `Día ${l}`}
            />
            <Bar dataKey="hospedaje" name="Hospedaje" stackId="v" fill={GOLD} />
            <Bar dataKey="productos" name="Productos" stackId="v" fill={GOLD_DIM} />
            <Bar dataKey="tienda" name="Tienda online" stackId="v" fill={WINE} radius={[2, 2, 0, 0]} />
          </BarChart>
        </ChartCard>

        <ChartCard title="Ventas por mes (2026)" hint="Año en curso; junio parcial.">
          <BarChart data={YEAR_SALES} margin={{ left: 8, right: 8 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="mes" stroke={AXIS} fontSize={11} tickLine={false} axisLine={false} />
            <YAxis
              stroke={AXIS}
              fontSize={10}
              tickLine={false}
              axisLine={false}
              tickFormatter={shortCLP}
              width={56}
              domain={[0, 40000000]}
              ticks={[0, 10000000, 20000000, 30000000, 40000000]}
            />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ fill: "rgba(201,162,74,0.06)" }}
              formatter={(v) => [formatCLP(Number(v)), "Ventas"]}
            />
            <Bar dataKey="total" name="Ventas" radius={[2, 2, 0, 0]} barSize={28}>
              {YEAR_SALES.map((m) => (
                <Cell key={m.mes} fill={m.partial ? GOLD_DIM : GOLD} />
              ))}
            </Bar>
          </BarChart>
        </ChartCard>

        <ChartCard title="Ventas por medio de pago (turno)" hint="Distribución del corte en curso.">
          <BarChart data={medios} layout="vertical" margin={{ left: 8, right: 16 }}>
            <CartesianGrid stroke={GRID} horizontal={false} />
            <XAxis type="number" stroke={AXIS} fontSize={10} tickLine={false} axisLine={false} tickFormatter={shortCLP} />
            <YAxis type="category" dataKey="medio" stroke={AXIS} fontSize={11} tickLine={false} axisLine={false} width={88} />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ fill: "rgba(201,162,74,0.06)" }}
              formatter={(v) => [formatCLP(Number(v)), "Monto"]}
            />
            <Bar dataKey="monto" name="Monto" fill={GOLD} radius={[0, 2, 2, 0]} barSize={20} />
          </BarChart>
        </ChartCard>

        <ChartCard title="Ventas por turno (hoy)" hint="Mañana, tarde y noche del turno en curso.">
          <BarChart data={turnos} margin={{ left: 8, right: 8 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="turno" stroke={AXIS} fontSize={11} tickLine={false} axisLine={false} />
            <YAxis stroke={AXIS} fontSize={10} tickLine={false} axisLine={false} tickFormatter={shortCLP} width={72} />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ fill: "rgba(201,162,74,0.06)" }}
              formatter={(v) => [formatCLP(Number(v)), "Ventas"]}
            />
            <Bar dataKey="monto" name="Ventas" fill={STONE} radius={[2, 2, 0, 0]} barSize={48} />
          </BarChart>
        </ChartCard>
      </div>

      <section className="border border-line bg-surface/40 p-6">
        <h2 className="font-display text-xl text-cream">Ventas por recepcionista (turno)</h2>
        <p className="mt-1 text-xs text-dim">Monto cobrado por responsable en el turno en curso.</p>
        <ul className="mt-5 space-y-3">
          {usuarios.map((u) => (
            <li key={u.usuario}>
              <div className="flex items-baseline justify-between gap-3">
                <span className="min-w-0 truncate text-sm text-cream">{u.usuario}</span>
                <span className="tnum shrink-0 text-sm text-gold">{formatCLP(u.monto)}</span>
              </div>
              <div className="mt-1.5">
                <Meter value={u.monto / maxUsuario} />
              </div>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
