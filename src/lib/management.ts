import type { DailyStat, RoomUsage } from "@/data/history";
import type { CleaningLogEntry, Guest, PaymentMethod, Product, Shift, Transaction } from "@/types";

// Selectores puros del panel gerencial. Trabajan sobre los agregados de
// src/data/history.ts; en producción se derivan de la base de datos real.

/** Venta total de un día: hospedaje + productos + tienda online. */
export function ventaDia(stat: DailyStat): number {
  return stat.revenueRooms + stat.revenueProducts + stat.revenueShop;
}

/** Ventas del último día de la serie (el "hoy" de la demo). */
export function ventasHoy(history: DailyStat[]): number {
  const last = history[history.length - 1];
  return last ? ventaDia(last) : 0;
}

/** Ventas acumuladas de un mes (prefijo YYYY-MM). */
export function ventasMes(history: DailyStat[], monthPrefix: string): number {
  return history
    .filter((s) => s.date.startsWith(monthPrefix))
    .reduce((sum, s) => sum + ventaDia(s), 0);
}

/** Ventas de los últimos N días de la serie (día = 1, semana = 7). */
export function ventasUltimosDias(history: DailyStat[], days: number): number {
  return history.slice(-days).reduce((sum, s) => sum + ventaDia(s), 0);
}

/** Comparativo genérico: últimos N días vs los N anteriores, con delta %. */
export function comparativoPeriodo(
  history: DailyStat[],
  days: number,
): { actual: number; anterior: number; deltaPct: number } {
  const actual = history.slice(-days).reduce((s, d) => s + ventaDia(d), 0);
  const anterior = history.slice(-days * 2, -days).reduce((s, d) => s + ventaDia(d), 0);
  const deltaPct = anterior === 0 ? 0 : Math.round(((actual - anterior) / anterior) * 100);
  return { actual, anterior, deltaPct };
}

/** Totales de los últimos 3 meses de la serie, con etiqueta honesta del parcial. */
export function ventasPorMes(history: DailyStat[]): { mes: string; total: number }[] {
  return [
    { mes: "Abril", total: ventasMes(history, "2026-04") },
    { mes: "Mayo", total: ventasMes(history, "2026-05") },
    { mes: "Junio (al 9)", total: ventasMes(history, "2026-06") },
  ];
}

/** Ocupación promedio de los últimos N días de la serie. */
export function ocupacionPromedio(history: DailyStat[], days: number): number {
  const slice = history.slice(-days);
  if (slice.length === 0) return 0;
  return Math.round(slice.reduce((s, d) => s + d.occupancyPct, 0) / slice.length);
}

/** Ocupación promedio de los últimos N días, separada por fin de semana / semana. */
export function ocupacionPorTipoDia(
  history: DailyStat[],
  days: number,
): { weekend: number; weekday: number } {
  const slice = history.slice(-days);
  const isWeekend = (date: string) => {
    const [y, m, d] = date.split("-").map(Number);
    const day = new Date(y, m - 1, d).getDay();
    return day === 5 || day === 6 || day === 0;
  };
  const we = slice.filter((s) => isWeekend(s.date));
  const wd = slice.filter((s) => !isWeekend(s.date));
  const avg = (list: DailyStat[]) =>
    list.length === 0 ? 0 : Math.round(list.reduce((s, d) => s + d.occupancyPct, 0) / list.length);
  return { weekend: avg(we), weekday: avg(wd) };
}

/** Ticket promedio por estancia de los últimos N días (hospedaje / estancias estimadas). */
export function ticketPromedio(history: DailyStat[], days: number): number {
  const slice = history.slice(-days);
  const revenue = slice.reduce((s, d) => s + d.revenueRooms, 0);
  const stays = slice.reduce((s, d) => s + (d.occupancyPct / 100) * 21, 0); // 21 habitaciones
  return stays === 0 ? 0 : Math.round(revenue / stays / 100) * 100;
}

/**
 * KPI mensual del dashboard. `actual` = ventas del mes en curso (junio, parcial
 * al día 9). `tendenciaPct` = tendencia weekend-neutral: las últimas 4 semanas
 * contra las 4 previas. Se usan ventanas de 28 días (múltiplos de 7) para que
 * ambas tengan el mismo mix de fines de semana; comparar junio parcial contra
 * los primeros días de mayo distorsiona por ese mix (un tramo con más viernes y
 * sábados rinde más sin que el negocio haya cambiado). Por eso el valor y la
 * tendencia describen cosas distintas y la UI las rotula por separado.
 */
export function comparativoMensual(history: DailyStat[]): {
  actual: number;
  tendenciaPct: number;
} {
  const total = (list: DailyStat[]) => list.reduce((s, d) => s + ventaDia(d), 0);
  const actual = ventasMes(history, "2026-06");
  const last = total(history.slice(-28));
  const prev = total(history.slice(-56, -28));
  const tendenciaPct = prev === 0 ? 0 : Math.round(((last - prev) / prev) * 100);
  return { actual, tendenciaPct };
}

/** Habitaciones con más ingreso en 90 días. */
export function topHabitaciones(usage: RoomUsage[], n: number): RoomUsage[] {
  return [...usage].sort((a, b) => b.revenue - a.revenue).slice(0, n);
}

/** Habitaciones con menor rotación en 90 días. */
export function bottomHabitaciones(usage: RoomUsage[], n: number): RoomUsage[] {
  return [...usage].sort((a, b) => a.stays - b.stays).slice(0, n);
}

export interface ProductRank {
  product: Product;
  units: number;
  revenue: number;
}

/** Productos más vendidos en 30 días (por ingreso: unidades × precio). */
export function topProductos30d(
  sales: Record<string, number>,
  products: Product[],
  n: number,
): ProductRank[] {
  return products
    .filter((p) => p.category !== "insumo" && p.active)
    .map((p) => ({ product: p, units: sales[p.id] ?? 0, revenue: (sales[p.id] ?? 0) * p.price }))
    .sort((a, b) => b.revenue - a.revenue)
    .slice(0, n);
}

/** Productos vendibles con menos rotación en 30 días (excluye los sin ventas). */
export function bottomProductos30d(
  sales: Record<string, number>,
  products: Product[],
  n: number,
): ProductRank[] {
  return products
    .filter((p) => p.category !== "insumo" && p.active && (sales[p.id] ?? 0) > 0)
    .map((p) => ({ product: p, units: sales[p.id] ?? 0, revenue: (sales[p.id] ?? 0) * p.price }))
    .sort((a, b) => a.units - b.units || a.revenue - b.revenue)
    .slice(0, n);
}

// ---------------------------------------------------------------- Habitaciones

/** Ocupación general (promedio de toda la serie). */
export function ocupacionGeneral(history: DailyStat[]): number {
  return ocupacionPromedio(history, history.length);
}

/** Ingreso promedio por estancia, por habitación (revenue / stays). */
export function ingresoPromedioPorHab(usage: RoomUsage[]): number {
  const totalRev = usage.reduce((s, r) => s + r.revenue, 0);
  const totalStays = usage.reduce((s, r) => s + r.stays, 0);
  return totalStays === 0 ? 0 : Math.round(totalRev / totalStays / 100) * 100;
}

/** Habitaciones con más rotación (por estancias). */
export function topHabitacionesPorRotacion(usage: RoomUsage[], n: number): RoomUsage[] {
  return [...usage].sort((a, b) => b.stays - a.stays).slice(0, n);
}

// ------------------------------------------------------------------------ Ventas

/** Ventas del turno por medio de pago (línea real del corte). */
export function ventasPorMedio(shift: Shift): { medio: string; monto: number; key: PaymentMethod }[] {
  return [
    { key: "cash" as const, medio: "Efectivo", monto: shift.cash.real },
    { key: "debit" as const, medio: "Débito", monto: shift.debit.real },
    { key: "credit" as const, medio: "Crédito", monto: shift.credit.real },
    { key: "transfer" as const, medio: "Transferencia", monto: shift.transfer.real },
  ];
}

/** Ventas del turno por franja horaria (mañana / tarde / noche). */
export function ventasPorTurno(transactions: Transaction[]): { turno: string; monto: number }[] {
  const band = (h: number) => (h >= 6 && h < 14 ? "Mañana" : h >= 14 && h < 20 ? "Tarde" : "Noche");
  const acc: Record<string, number> = { Mañana: 0, Tarde: 0, Noche: 0 };
  for (const t of transactions) acc[band(new Date(t.at).getHours())] += t.amount;
  return [
    { turno: "Mañana", monto: acc["Mañana"] },
    { turno: "Tarde", monto: acc["Tarde"] },
    { turno: "Noche", monto: acc["Noche"] },
  ];
}

/** Ventas del turno por responsable (campo user de la transacción). */
export function ventasPorUsuario(transactions: Transaction[]): { usuario: string; monto: number }[] {
  const acc = new Map<string, number>();
  for (const t of transactions) acc.set(t.user, (acc.get(t.user) ?? 0) + t.amount);
  return [...acc.entries()]
    .map(([usuario, monto]) => ({ usuario, monto }))
    .sort((a, b) => b.monto - a.monto);
}

// --------------------------------------------------------------------- Limpieza

export interface CamareraStat {
  nombre: string;
  limpiezas: number;
  avgMin: number;
  cumplimiento: number; // % de checklist completo
}

/** Productividad por camarera a partir del historial de limpiezas. */
export function productividadCamareras(log: CleaningLogEntry[]): CamareraStat[] {
  const acc = new Map<string, { n: number; min: number; minN: number; ok: number }>();
  for (const e of log) {
    const name = e.by ?? "Sin asignar";
    const cur = acc.get(name) ?? { n: 0, min: 0, minN: 0, ok: 0 };
    cur.n += 1;
    if (e.minutes != null) {
      cur.min += e.minutes;
      cur.minN += 1;
    }
    if (e.checklist !== false) cur.ok += 1;
    acc.set(name, cur);
  }
  return [...acc.entries()]
    .map(([nombre, v]) => ({
      nombre,
      limpiezas: v.n,
      avgMin: v.minN > 0 ? Math.round(v.min / v.minN) : 0,
      cumplimiento: v.n > 0 ? Math.round((v.ok / v.n) * 100) : 100,
    }))
    .sort((a, b) => b.limpiezas - a.limpiezas);
}

/** Tiempo promedio de limpieza por habitación (minutos). */
export function tiempoPromedioPorHab(log: CleaningLogEntry[]): { roomId: string; avgMin: number; n: number }[] {
  const acc = new Map<string, { min: number; n: number }>();
  for (const e of log) {
    if (e.minutes == null) continue;
    const cur = acc.get(e.roomId) ?? { min: 0, n: 0 };
    cur.min += e.minutes;
    cur.n += 1;
    acc.set(e.roomId, cur);
  }
  return [...acc.entries()]
    .map(([roomId, v]) => ({ roomId, avgMin: Math.round(v.min / v.n), n: v.n }))
    .sort((a, b) => b.avgMin - a.avgMin);
}

// --------------------------------------------------------------------- Clientes

/** Gasto promedio acumulado por cliente del historial. */
export function gastoPromedioCliente(guests: Guest[]): number {
  if (guests.length === 0) return 0;
  return Math.round(guests.reduce((s, g) => s + g.totalSpent, 0) / guests.length / 100) * 100;
}

/** Distribución de clientes por tramo de frecuencia de visitas. */
export function frecuenciaDistribucion(guests: Guest[]): { tramo: string; clientes: number }[] {
  const tramos = [
    { tramo: "1–2", min: 1, max: 2 },
    { tramo: "3–5", min: 3, max: 5 },
    { tramo: "6–9", min: 6, max: 9 },
    { tramo: "10+", min: 10, max: Infinity },
  ];
  return tramos.map((t) => ({
    tramo: t.tramo,
    clientes: guests.filter((g) => g.visits >= t.min && g.visits <= t.max).length,
  }));
}
