"use client";

import { useMemo } from "react";
import { Bar, BarChart, CartesianGrid, Tooltip, XAxis, YAxis } from "recharts";
import { StockDot, stockLevelFor } from "@/components/admin/StockBadge";
import { CONSUMPTION_8W, PRODUCT_SALES_30D } from "@/data/history";
import { warehouseName } from "@/data/warehouses";
import { formatDate, formatNumber } from "@/lib/format";
import { lowMovement, totalOf } from "@/lib/inventory";
import { bottomProductos30d, topProductos30d } from "@/lib/management";
import { useAppStore } from "@/lib/store";
import { AXIS, ChartCard, GOLD, GRID, StatCard, STONE, tooltipStyle, tooltipText, WINE } from "./charts";

export function TabInventario() {
  const { products, transfers, stockCounts } = useAppStore();

  const activos = products.filter((p) => p.active);
  const top = useMemo(() => topProductos30d(PRODUCT_SALES_30D, products, 8), [products]);
  const bottom = useMemo(() => bottomProductos30d(PRODUCT_SALES_30D, products, 6), [products]);
  const sinMovimiento = useMemo(() => lowMovement(products), [products]);

  // Próximos a agotarse: crítico o sin stock sobre el saldo total del recinto.
  const porAgotarse = useMemo(
    () =>
      activos
        .map((p) => ({ p, total: totalOf(p), level: stockLevelFor(totalOf(p), p.lowStockThreshold) }))
        .filter((x) => x.level === "critical" || x.level === "out")
        .sort((a, b) => a.total - b.total)
        .slice(0, 8),
    [activos],
  );

  // Diferencias de inventario: conteos cerrados con su descuadre neto.
  const diferencias = useMemo(
    () =>
      stockCounts
        .filter((c) => c.status === "cerrado")
        .map((c) => ({
          c,
          diff: c.lines.reduce((s, l) => s + (l.counted - l.expected), 0),
          faltan: c.lines.filter((l) => l.counted < l.expected).length,
        }))
        .slice(0, 6),
    [stockCounts],
  );

  const traspasos = useMemo(
    () => [...transfers].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 6),
    [transfers],
  );

  const STATUS_LABEL: Record<string, string> = {
    solicitado: "Solicitado",
    parcial: "Entrega parcial",
    entregado: "Entregado",
    recibido: "Recibido",
    rechazado: "Rechazado",
  };

  return (
    <div className="space-y-6">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <StatCard label="Productos activos" value={activos.length} accent />
        <StatCard
          label="Próximos a agotarse"
          value={porAgotarse.length}
          hintTone={porAgotarse.length > 0 ? "busy" : "ok"}
          hint={porAgotarse.length > 0 ? "Reponer pronto" : "Sin urgencias"}
        />
        <StatCard label="Sin movimiento (30 días)" value={sinMovimiento.length} hint="Sobrestock o baja rotación" />
        <StatCard label="Más consumido" value={top[0]?.product.name.split(" ").slice(0, 2).join(" ") ?? "—"} hint={`${top[0]?.units ?? 0} unidades`} />
        <StatCard label="Traspasos recientes" value={transfers.length} hint="Entre bodegas" />
        <StatCard label="Conteos cerrados" value={stockCounts.filter((c) => c.status === "cerrado").length} />
        <StatCard
          label="Conteos con descuadre"
          value={diferencias.filter((d) => d.diff !== 0).length}
          hintTone={diferencias.some((d) => d.diff !== 0) ? "busy" : "ok"}
        />
        <StatCard label="Bodegas" value={3} hint="Recepción · central · lavandería" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Más consumidos (30 días)" hint="Top 8 por unidades vendidas.">
          <BarChart
            data={top.map((r) => ({ name: r.product.name.length > 22 ? `${r.product.name.slice(0, 21)}…` : r.product.name, units: r.units }))}
            layout="vertical"
            margin={{ left: 8, right: 16 }}
          >
            <CartesianGrid stroke={GRID} horizontal={false} />
            <XAxis type="number" stroke={AXIS} fontSize={10} tickLine={false} axisLine={false} />
            <YAxis type="category" dataKey="name" stroke={AXIS} fontSize={10} tickLine={false} axisLine={false} width={132} />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ fill: "rgba(201,162,74,0.06)" }}
              formatter={(v) => [`${v} unidades`, "Vendidas"]}
            />
            <Bar dataKey="units" name="Unidades" fill={GOLD} radius={[0, 2, 2, 0]} barSize={14} />
          </BarChart>
        </ChartCard>

        <ChartCard title="Consumo por familia (8 semanas)" hint="Unidades consumidas: room service, boutique e insumos.">
          <BarChart data={CONSUMPTION_8W} margin={{ left: 0, right: 8 }}>
            <CartesianGrid stroke={GRID} vertical={false} />
            <XAxis dataKey="week" stroke={AXIS} fontSize={10} tickLine={false} axisLine={false} />
            <YAxis hide />
            <Tooltip
              contentStyle={tooltipStyle} itemStyle={tooltipText} labelStyle={tooltipText}
              cursor={{ fill: "rgba(201,162,74,0.06)" }}
              formatter={(v, name) => [`${v} unidades`, String(name)]}
            />
            <Bar dataKey="carta" name="Room service" stackId="c" fill={GOLD} />
            <Bar dataKey="sexshop" name="Boutique" stackId="c" fill={WINE} />
            <Bar dataKey="insumo" name="Insumos" stackId="c" fill={STONE} radius={[2, 2, 0, 0]} />
          </BarChart>
        </ChartCard>
      </div>

      {/* Próximos a agotarse */}
      <section className="border border-line bg-surface/40">
        <div className="border-b border-line px-5 py-3">
          <span className="kicker text-dim">Próximos a agotarse</span>
        </div>
        {porAgotarse.length === 0 ? (
          <p className="px-5 py-6 text-sm text-ok">Sin productos en nivel crítico.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-line text-dim">
                  <th className="kicker px-5 py-3 font-normal">Producto</th>
                  <th className="kicker hidden px-5 py-3 font-normal sm:table-cell">Familia</th>
                  <th className="kicker px-5 py-3 text-right font-normal">Saldo total</th>
                  <th className="kicker px-5 py-3 text-right font-normal">Umbral</th>
                  <th className="kicker px-5 py-3 text-right font-normal">Nivel</th>
                </tr>
              </thead>
              <tbody>
                {porAgotarse.map(({ p, total }) => (
                  <tr key={p.id} className="border-b border-line last:border-b-0">
                    <td className="px-5 py-2.5 text-cream">{p.name}</td>
                    <td className="hidden px-5 py-2.5 capitalize text-muted sm:table-cell">{p.category}</td>
                    <td className="tnum px-5 py-2.5 text-right text-cream">{total}</td>
                    <td className="tnum px-5 py-2.5 text-right text-muted">{p.lowStockThreshold}</td>
                    <td className="px-5 py-2.5 text-right">
                      <StockDot quantity={total} threshold={p.lowStockThreshold} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Movimientos entre bodegas */}
        <section className="border border-line bg-surface/40 p-6">
          <h2 className="font-display text-xl text-cream">Movimientos entre bodegas</h2>
          <p className="mt-1 text-xs text-dim">Traspasos recientes con guía interna de despacho.</p>
          {traspasos.length === 0 ? (
            <p className="mt-4 text-sm text-dim">Sin traspasos en el período.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {traspasos.map((t) => (
                <li key={t.id} className="flex items-baseline justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm text-cream">
                      {warehouseName(t.from)} <span className="text-dim">→</span> {warehouseName(t.to)}
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {t.folio ? `Guía N° ${t.folio} · ` : ""}
                      {t.items.length} ítem{t.items.length === 1 ? "" : "s"} · {formatDate(new Date(t.createdAt))}
                    </p>
                  </div>
                  <span className="shrink-0 text-xs uppercase tracking-[0.1em] text-gold">{STATUS_LABEL[t.status] ?? t.status}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Diferencias de inventario */}
        <section className="border border-line bg-surface/40 p-6">
          <h2 className="font-display text-xl text-cream">Diferencias de inventario</h2>
          <p className="mt-1 text-xs text-dim">Conteos cerrados y su descuadre frente al sistema.</p>
          {diferencias.length === 0 ? (
            <p className="mt-4 text-sm text-dim">Sin conteos cerrados en el período.</p>
          ) : (
            <ul className="mt-4 divide-y divide-line">
              {diferencias.map(({ c, diff, faltan }) => (
                <li key={c.id} className="flex items-baseline justify-between gap-3 py-3">
                  <div className="min-w-0">
                    <p className="text-sm text-cream">
                      {warehouseName(c.warehouseId)}
                      <span className="ml-2 text-xs uppercase tracking-[0.1em] text-dim">{c.scope}</span>
                    </p>
                    <p className="mt-0.5 text-xs text-muted">
                      {c.lines.length} líneas · {faltan} con faltante · {formatDate(new Date(c.createdAt))}
                    </p>
                  </div>
                  <span className={`tnum shrink-0 text-sm ${diff === 0 ? "text-ok" : "text-busy"}`}>
                    {diff === 0 ? "Cuadrado" : `${diff > 0 ? "+" : ""}${formatNumber(diff)} u`}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {/* Menos consumidos / sin movimiento */}
      <section className="border border-line bg-surface/40 p-6">
        <h2 className="font-display text-xl text-cream">Menor rotación</h2>
        <p className="mt-1 text-xs text-dim">
          Productos con menos salida en 30 días. {sinMovimiento.length} sin ninguna venta (posible sobrestock).
        </p>
        <ul className="mt-4 grid gap-x-8 gap-y-2 sm:grid-cols-2">
          {bottom.map((r) => (
            <li key={r.product.id} className="flex items-baseline justify-between gap-3 border-b border-line/60 py-1.5">
              <span className="min-w-0 truncate text-sm text-muted">{r.product.name}</span>
              <span className="tnum shrink-0 text-xs text-dim">{r.units} u</span>
            </li>
          ))}
          {sinMovimiento.slice(0, 4).map((p) => (
            <li key={p.id} className="flex items-baseline justify-between gap-3 border-b border-line/60 py-1.5">
              <span className="min-w-0 truncate text-sm text-muted">{p.name}</span>
              <span className="shrink-0 text-xs text-busy">Sin ventas</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
}
