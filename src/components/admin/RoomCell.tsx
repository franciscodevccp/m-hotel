import { formatCLP } from "@/lib/format";
import { getCategory } from "@/lib/pricing";
import { cn } from "@/lib/utils";
import type { CategoryId, Room } from "@/types";
import { ROOM_STATUS } from "./roomStatus";

/** Minutos restantes del bloque (negativo = sobre tiempo). Solo ocupadas. */
function minutesLeft(room: Room, now: number | null): number | null {
  if (room.status !== "occupied" || !room.occupiedUntil || now == null) return null;
  return Math.round((new Date(room.occupiedUntil).getTime() - now) / 60000);
}

/** Minutos que lleva la pieza en limpieza (desde que empezó o desde que entró). */
function cleaningMinutes(room: Room, now: number | null): number | null {
  if (room.status !== "cleaning" || now == null) return null;
  const from = room.cleaningStartedAt ?? room.cleaningSince;
  if (!from) return null;
  return Math.max(0, Math.round((now - new Date(from).getTime()) / 60000));
}

function durationLabel(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

/** Aviso para contactar al huésped antes del término de su bloque. */
const ENDING_SOON_MIN = 30;
/** Sobre qué tiempo de limpieza se considera demorada (por defecto). */
const CLEANING_SLOW_MIN = 40;

// Distintivo de categoría: el recepcionista no memoriza qué pieza es qué.
const CATEGORY_BADGE: Record<CategoryId, string> = {
  "standard-vip": "border-line-strong bg-surface/70 text-muted",
  // Fondo negro fijo: el texto va fijo también (text-cream se invierte en el tema claro).
  "standard-black": "border-gold/40 bg-[#181410] text-[#e7e0d0]",
  "jacuzzi-vip": "border-gold/60 bg-gold/10 text-gold",
  "jacuzzi-premium": "border-wine/60 bg-wine/10 text-wine-soft",
  "jacuzzi-black": "border-gold/70 bg-[#181410] text-gold",
};

interface RoomCellProps {
  room: Room;
  now: number | null;
  /** Monto por cobrar en la pieza (0 = nada pendiente). */
  pendingAmount?: number;
  /** Umbral de limpieza demorada en minutos (promedio + tolerancia). */
  cleaningSlowAfterMin?: number;
  onSelect: (room: Room) => void;
}

export function RoomCell({
  room,
  now,
  pendingAmount = 0,
  cleaningSlowAfterMin = CLEANING_SLOW_MIN,
  onSelect,
}: RoomCellProps) {
  const status = ROOM_STATUS[room.status];
  const category = getCategory(room.categoryId);
  const minutes = minutesLeft(room, now);
  const endingSoon = minutes != null && minutes > 0 && minutes <= ENDING_SOON_MIN;
  const overstay = minutes != null && minutes <= 0;
  const cleanMin = cleaningMinutes(room, now);
  const cleaningSlow = cleanMin != null && cleanMin > cleaningSlowAfterMin;
  // Cualquier situación que pida acción inmediata enmarca la tarjeta.
  const alert = overstay || pendingAmount > 0 || cleaningSlow;

  return (
    <button
      type="button"
      onClick={() => onSelect(room)}
      className={cn(
        "group flex flex-col gap-2.5 border p-4 text-left transition-all hover:brightness-110",
        status.card,
        endingSoon && !alert && "border-transparent ring-2 ring-gold",
        alert && "border-transparent ring-2 ring-busy",
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <span className={cn("tnum font-display text-2xl leading-none", status.fg)}>
          {room.number}
        </span>
        <span
          className={cn(
            "size-2.5 shrink-0 rounded-full",
            status.dot,
            endingSoon && "animate-pulse bg-gold",
            alert && "animate-pulse bg-busy",
          )}
          aria-hidden
        />
      </div>

      <p className={cn("text-sm font-medium", status.fg)}>{status.label}</p>

      <span className="flex flex-wrap items-center gap-1.5">
        <span
          className={cn(
            "rounded-xs border px-2 py-0.5 text-[0.65rem] font-medium uppercase tracking-[0.1em]",
            CATEGORY_BADGE[room.categoryId],
          )}
        >
          {category.shortName}
        </span>
        {room.status === "occupied" && pendingAmount > 0 && (
          <span className="rounded-xs border border-busy/60 bg-busy/10 px-2 py-0.5 text-[0.65rem] font-semibold uppercase tracking-[0.1em] text-busy">
            Por cobrar {formatCLP(pendingAmount)}
          </span>
        )}
      </span>

      {/* Línea de estado/tiempo: sobre-estadía, por terminar o restante */}
      <p className="tnum min-h-4 text-xs">
        {minutes != null ? (
          overstay ? (
            <span className="font-semibold text-busy">
              Sobre tiempo · +{durationLabel(Math.abs(minutes))}
            </span>
          ) : endingSoon ? (
            <span className="font-semibold text-gold">Por terminar · {durationLabel(minutes)}</span>
          ) : (
            <span className={cn("opacity-80", status.fg)}>{durationLabel(minutes)} restante</span>
          )
        ) : cleanMin != null ? (
          <span className={cn(cleaningSlow ? "font-semibold text-busy" : "opacity-80", !cleaningSlow && status.fg)}>
            {cleaningSlow ? "Limpieza lenta · " : "Limpieza · "}
            {durationLabel(cleanMin)} · {room.cleaningAssignee ?? "Sin asignar"}
          </span>
        ) : (
          " "
        )}
      </p>
    </button>
  );
}
