import { seedProductId } from "@/data/products";
import type { RoomServiceOrder } from "@/types";

// Pedidos de room service de la demo: uno en preparación, uno ya cobrado y uno
// entregado SIN cobrar (dispara la alerta de "sin cobrar" que pidió el cliente).
export const SEED_ROOM_SERVICE: RoomServiceOrder[] = [
  {
    id: "rso-310",
    roomId: "4",
    items: [
      { productId: seedProductId("Pizza Pepperoni"), quantity: 1 },
      { productId: seedProductId("Corona (330 ml)"), quantity: 2 },
    ],
    total: 10500, // 4.500 + 3.000 x2
    notes: "Sin ají en la pizza.",
    status: "preparando",
    createdAt: "2026-06-04T23:20:00",
    user: "Recepción · turno noche",
  },
  {
    id: "rso-309",
    roomId: "2",
    items: [{ productId: seedProductId("Piscola Mistral"), quantity: 1 }],
    total: 4500,
    status: "preparando",
    createdAt: "2026-06-04T23:05:00",
    user: "Recepción · turno noche",
  },
  {
    id: "rso-308",
    roomId: "7",
    items: [{ productId: seedProductId("Copa de Espumante"), quantity: 2 }],
    total: 6000,
    status: "entregado",
    createdAt: "2026-06-04T22:40:00",
    deliveredAt: "2026-06-04T22:55:00",
    user: "Recepción · turno noche",
    // Entregado pero sin cobrar a propósito: el caso que el cliente quiere evitar.
  },
  {
    id: "rso-307",
    roomId: "5",
    items: [{ productId: seedProductId("Pizza Pepperoni"), quantity: 1 }],
    total: 4500,
    status: "entregado",
    createdAt: "2026-06-04T22:10:00",
    deliveredAt: "2026-06-04T22:25:00",
    user: "Recepción · turno noche",
    paid: true,
    paymentMethod: "cash",
    paidAt: "2026-06-04T22:25:00",
    paidBy: "Recepción · turno noche",
  },
];
