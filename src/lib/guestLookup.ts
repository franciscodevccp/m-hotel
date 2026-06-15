import { SEED_GUESTS } from "@/data/guests";
import { normalizeRut } from "@/lib/rut";
import type { BlacklistEntry, Guest } from "@/types";

export interface GuestMatch {
  /** true cuando el RUT está completo y se puede evaluar. */
  ready: boolean;
  /** Entrada de lista negra que coincide (cliente restringido). */
  blocked?: BlacklistEntry;
  /** Ficha del historial interno que coincide por RUT. */
  guest?: Guest;
}

/**
 * Reconoce a un cliente por su RUT cruzando la lista negra y el historial
 * interno. Es la base del aviso automático al registrar/escanear la cédula:
 * el sistema reconoce al cliente sin depender de la memoria del personal.
 */
export function lookupGuest(
  rut: string | undefined,
  blacklist: BlacklistEntry[],
): GuestMatch {
  const digits = (rut ?? "").replace(/[^0-9kK]/g, "");
  if (digits.length < 7) return { ready: false };
  const norm = normalizeRut(rut ?? "");
  return {
    ready: true,
    blocked: blacklist.find((b) => b.rut && normalizeRut(b.rut) === norm),
    guest: SEED_GUESTS.find((g) => g.rut && normalizeRut(g.rut) === norm),
  };
}

/** Etiqueta de clasificación del huésped reconocido (para el aviso). */
export function guestLabel(guest: Guest): string {
  if (guest.tags.includes("vip")) return "Cliente VIP";
  if (guest.tags.includes("frecuente")) return "Cliente frecuente";
  return "Cliente reconocido";
}
