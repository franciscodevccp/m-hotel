import { getCategory, isBlackLine } from "@/lib/pricing";
import type { CategoryId, InventoryMovement, Product, Reservation } from "@/types";

// Selectores de reportes derivados del estado real del store. Cada uno se mueve
// solo cuando ocurre la operación correspondiente (reserva, pago, venta).

const CATEGORY_ORDER: CategoryId[] = [
  "standard-vip",
  "standard-black",
  "jacuzzi-vip",
  "jacuzzi-premium",
  "jacuzzi-black",
];

/** Monto de reservas agrupado por categoría de habitación. */
export function ingresosPorCategoria(reservations: Reservation[]) {
  const byCat = new Map<CategoryId, number>();
  for (const r of reservations) {
    byCat.set(r.categoryId, (byCat.get(r.categoryId) ?? 0) + r.total);
  }
  return CATEGORY_ORDER.map((id) => ({
    cat: getCategory(id).shortName,
    monto: byCat.get(id) ?? 0,
    black: isBlackLine(id),
  }));
}

export interface TopProduct {
  name: string;
  unidades: number;
  monto: number;
}

/** Top de productos por monto vendido (presencial + online). */
export function topProductos(
  movements: InventoryMovement[],
  products: Product[],
  n = 5,
): TopProduct[] {
  const byId = new Map(products.map((p) => [p.id, p]));
  const acc = new Map<string, TopProduct>();
  for (const m of movements) {
    if (m.type !== "venta_presencial" && m.type !== "venta_online") continue;
    const product = byId.get(m.productId);
    if (!product) continue;
    const qty = Math.abs(m.quantity);
    const cur = acc.get(m.productId) ?? { name: product.name, unidades: 0, monto: 0 };
    cur.unidades += qty;
    cur.monto += qty * product.price;
    acc.set(m.productId, cur);
  }
  return [...acc.values()].sort((a, b) => b.monto - a.monto).slice(0, n);
}
