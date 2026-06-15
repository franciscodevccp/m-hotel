import type { Expense, Shift, Tip, Transaction } from "@/types";

const SHIFT_USER = "Recepción · turno noche";

// Id del turno en curso. Los movimientos de inventario del turno lo referencian
// (refId) para poder itemizar los artículos vendidos en el corte.
export const CURRENT_SHIFT_ID = "s-1477";

// Pagos registrados en el turno en curso. La suma alimenta el detalle de "Pagos
// del turno"; los totales del corte se llevan en las líneas cash/card del turno.
export const SEED_TRANSACTIONS: Transaction[] = [
  { id: "t-501", roomId: "2", method: "cash", amount: 50000, at: "2026-06-04T22:20:00", user: SHIFT_USER },
  { id: "t-502", roomId: "7", method: "debit", amount: 50000, at: "2026-06-04T22:48:00", user: SHIFT_USER },
  { id: "t-503", roomId: "19", method: "cash", amount: 40000, at: "2026-06-04T23:05:00", user: SHIFT_USER },
  { id: "t-504", roomId: "4", method: "transfer", amount: 75000, at: "2026-06-04T23:30:00", user: SHIFT_USER },
  { id: "t-505", roomId: "5", method: "cash", amount: 45000, at: "2026-06-05T00:10:00", user: SHIFT_USER },
  { id: "t-506", roomId: "12", method: "credit", amount: 90000, at: "2026-06-05T00:42:00", user: SHIFT_USER },
];

// Propinas registradas en el turno (control de caja, no se distribuyen). La
// suma cuadra con tipsCash (efectivo) y tipsCard (tarjeta) del corte.
export const SEED_TIPS: Tip[] = [
  { id: "tip-1", amount: 5000, method: "cash", at: "2026-06-04T22:20:00", source: "habitacion", sourceLabel: "Hab. 2", user: SHIFT_USER },
  { id: "tip-2", amount: 12000, method: "credit", at: "2026-06-05T00:42:00", source: "habitacion", sourceLabel: "Hab. 12", user: SHIFT_USER },
  { id: "tip-3", amount: 4500, method: "cash", at: "2026-06-04T23:05:00", source: "roomservice", sourceLabel: "Room service · Hab. 19", user: SHIFT_USER },
  { id: "tip-4", amount: 15000, method: "debit", at: "2026-06-04T22:48:00", source: "habitacion", sourceLabel: "Hab. 7", user: SHIFT_USER },
  { id: "tip-5", amount: 10000, method: "cash", at: "2026-06-05T00:10:00", source: "producto", sourceLabel: "Espumante Vionelli Rosé", user: SHIFT_USER },
];

// Turno abierto sembrado con los números del corte real del cliente (folio 1477).
// El total tarjetas/transferencia del corte original (416.000 real / 501.000
// deber) se reparte por medio; el descuadre fuerte sigue en tarjetas (−$85.000),
// el dolor que cierra el trato. tipsCash/tipsCard cuadran con SEED_TIPS.
export const SEED_SHIFT: Shift = {
  id: CURRENT_SHIFT_ID,
  folio: 1477,
  user: SHIFT_USER,
  openedAt: "2026-06-04T22:00:00",
  openingCash: 15000,
  cash: { real: 419000, expected: 417000 },
  debit: { real: 226000, expected: 281000 },
  credit: { real: 130000, expected: 160000 },
  transfer: { real: 60000, expected: 60000 },
  expenses: { real: 0, expected: 0 },
  tipsCash: 19500,
  tipsCard: 27000,
  tips: SEED_TIPS,
};

// Gastos del turno. Arranca vacío: registrar un gasto sube expenses.real y baja
// la utilidad del turno.
export const SEED_EXPENSES: Expense[] = [];
