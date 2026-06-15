"use client";

import { useEffect, useState } from "react";
import { COURTESY_MENU, openingPackFor, type CourtesyItem } from "@/data/courtesies";
import { GuestRecognition } from "@/components/admin/GuestRecognition";
import { IdScanModal } from "@/components/admin/IdScanModal";
import { TipInput, type TipValue } from "@/components/admin/TipInput";
import { ProductThumb } from "@/components/ui/ProductThumb";
import { Button } from "@/components/ui/Button";
import { Chip } from "@/components/ui/Chip";
import { ImagePlaceholder } from "@/components/ui/ImagePlaceholder";
import { Modal } from "@/components/ui/Modal";
import { Select } from "@/components/ui/Select";
import { SegmentedToggle } from "@/components/ui/SegmentedToggle";
import { DAY_LABELS, DURATION_LABELS, formatCLP, formatDateTime, formatTime } from "@/lib/format";
import { exampleIdentity } from "@/lib/idScan";
import { DURATIONS, getCategory, isBlackLine, priceFor } from "@/lib/pricing";
import { comandaHtml, comprobanteHtml, printTicket, type TicketLine } from "@/lib/printTicket";
import { formatRut } from "@/lib/rut";
import { useSession } from "@/lib/session";
import { useAppStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import type { DayType, Duration, PaymentMethod, Room } from "@/types";
import { RoomCell } from "./RoomCell";
import { ROOM_STATUS, ROOM_STATUS_ORDER } from "./roomStatus";

type View = "main" | "checkin" | "cobro" | "checkout" | "move";

const POPUP_BLOCKED =
  "El navegador bloqueó la ventana de impresión. Permite ventanas emergentes y vuelve a intentarlo.";

function todayDayType(): DayType {
  const day = new Date().getDay();
  return day >= 1 && day <= 4 ? "weekday" : "weekend";
}

function remainingLabel(occupiedUntil: string | undefined, now: number | null): string | null {
  if (!occupiedUntil || now == null) return null;
  const ms = new Date(occupiedUntil).getTime() - now;
  if (ms <= 0) return "Finalizando";
  const totalMin = Math.round(ms / 60000);
  const h = Math.floor(totalMin / 60);
  const m = totalMin % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

const PAY_METHODS: { value: PaymentMethod; label: string }[] = [
  { value: "cash", label: "Efectivo" },
  { value: "debit", label: "Tarjeta débito" },
  { value: "credit", label: "Tarjeta crédito" },
  { value: "transfer", label: "Transferencia" },
];


/** Lista "1× Papel higiénico · 2× Alkas · …" del paquete de ingreso de una categoría. */
function openingPackLabel(items: CourtesyItem[]): string {
  return items.map((c) => `${c.quantity}× ${c.label}`).join(" · ");
}

export function RoomBoard() {
  const {
    rooms,
    blacklist,
    charges,
    cleaningLog,
    products,
    setRoomStatus,
    checkIn,
    checkOut,
    moveRoom,
    extendStay,
    logCourtesy,
    removeCourtesy,
    setCourtesyQuantity,
    payCharge,
  } = useAppStore();
  const { user, readOnly } = useSession();
  const actor = user ? { name: user.name, role: user.role } : undefined;
  const [courtesyMsg, setCourtesyMsg] = useState<string | null>(null);
  const [now, setNow] = useState<number | null>(null);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [view, setView] = useState<View>("main");
  const [query, setQuery] = useState("");

  // Estado de los formularios del modal.
  const [tip, setTip] = useState<TipValue>({ amount: 0, method: "cash" });
  const [day, setDay] = useState<DayType>("weekday");
  const [duration, setDuration] = useState<Duration | null>(null);
  const [guestName, setGuestName] = useState("");
  const [guestRut, setGuestRut] = useState("");
  const [scanOpen, setScanOpen] = useState(false);
  const [payMethod, setPayMethod] = useState<PaymentMethod | "none">("cash");
  const [moveTarget, setMoveTarget] = useState("");

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- siembra la hora actual al montar (tablero en vivo)
    setNow(Date.now());
    const timer = setInterval(() => setNow(Date.now()), 30000);
    return () => clearInterval(timer);
  }, []);

  const current = selectedId ? (rooms.find((r) => r.id === selectedId) ?? null) : null;
  const userLabel = user ? `${user.roleLabel} · ${user.name}` : undefined;
  // Con la pieza ocupada, el modal crece y las cortesías quedan a la vista al costado.
  const courtesySidebar = Boolean(current && current.status === "occupied" && !readOnly);

  // El reconocimiento automático del cliente (lista negra, frecuente/VIP o
  // cualquier antecedente) vive en <GuestRecognition>, que se alimenta del RUT.

  // Monto por cobrar por habitación (alimenta la marca "Por cobrar" y las alertas).
  const pendingByRoom = new Map<string, number>();
  for (const c of charges) {
    if (c.status === "pendiente")
      pendingByRoom.set(c.roomId, (pendingByRoom.get(c.roomId) ?? 0) + c.amount);
  }

  // Umbral de limpieza demorada: promedio del historial + 15 min de tolerancia.
  const cleaningSlowAfterMin = (() => {
    const withMin = cleaningLog.filter((e) => e.minutes != null);
    const avg =
      withMin.length > 0
        ? Math.round(withMin.reduce((s, e) => s + (e.minutes ?? 0), 0) / withMin.length)
        : 30;
    return avg + 15;
  })();

  // Zona de alertas del tablero: piezas que requieren acción inmediata.
  const alerts = rooms
    .map((r) => {
      const left =
        r.status === "occupied" && r.occupiedUntil && now != null
          ? Math.round((new Date(r.occupiedUntil).getTime() - now) / 60000)
          : null;
      const pend = pendingByRoom.get(r.id) ?? 0;
      const cleanMin =
        r.status === "cleaning" && now != null && (r.cleaningStartedAt ?? r.cleaningSince)
          ? Math.round((now - new Date(r.cleaningStartedAt ?? r.cleaningSince!).getTime()) / 60000)
          : null;
      const reasons: string[] = [];
      if (left != null && left <= 0) reasons.push("Sobre tiempo");
      if (r.status === "occupied" && pend > 0) reasons.push(`Por cobrar ${formatCLP(pend)}`);
      if (cleanMin != null && cleanMin > cleaningSlowAfterMin) reasons.push("Limpieza demorada");
      if (r.status === "cleaning" && !r.cleaningAssignee) reasons.push("Aseo sin asignar");
      return reasons.length > 0 ? { room: r, reasons } : null;
    })
    .filter((a): a is { room: (typeof rooms)[number]; reasons: string[] } => a !== null);

  // Cobro en pieza de la habitación abierta: lo pendiente lo cobra la camarera.
  const currentPending = current
    ? charges.filter((c) => c.roomId === current.id && c.status === "pendiente")
    : [];
  const currentPendingSum = currentPending.reduce((s, c) => s + c.amount, 0);
  const paidLabel = current?.stay?.paymentMethod
    ? PAY_METHODS.find((m) => m.value === current.stay?.paymentMethod)?.label
    : undefined;

  const q = query.trim().toLowerCase();
  const filtered = q
    ? rooms.filter(
        (r) =>
          String(r.number).includes(q) ||
          (r.stay?.guestName ?? "").toLowerCase().includes(q),
      )
    : rooms;

  function open(id: string) {
    setSelectedId(id);
    setView("main");
    setDay(todayDayType());
    setDuration(null);
    setGuestName("");
    setGuestRut("");
    setScanOpen(false);
    setPayMethod("cash");
    setTip({ amount: 0, method: "cash" });
    setMoveTarget("");
    setCourtesyMsg(null);
  }

  /**
   * Comanda de la pieza para servicio: cortesías a preparar, valor de la
   * habitación y total a cobrar en la entrega. Se imprime a demanda con el
   * botón del listado (no por cada toque), cuando ya está todo cargado.
   */
  function printRoomComanda(room: Room) {
    const pendingSum = charges
      .filter((c) => c.roomId === room.id && c.status === "pendiente")
      .reduce((s, c) => s + c.amount, 0);
    const lines: TicketLine[] = (room.courtesies ?? [])
      .filter((c) => !c.opening)
      .map((c) => ({ qty: c.quantity, name: c.label, amount: null }));
    if (room.stay) {
      lines.push(
        pendingSum > 0
          ? { qty: 1, name: `Habitación · bloque ${room.stay.duration} h (pendiente)`, amount: pendingSum }
          : { qty: 1, name: `Habitación · bloque ${room.stay.duration} h`, amount: null, tag: "Pagada" },
      );
    }
    return printTicket(
      comandaHtml({
        banner: "CORTESÍAS DE LA PIEZA",
        room: `Habitación ${room.number}`,
        at: formatDateTime(new Date()),
        user: userLabel ?? "Recepción",
        lines,
        total: pendingSum,
        footer:
          pendingSum > 0
            ? "Preparar y llevar. Cobrar el total al entregar en la pieza."
            : "Preparar y llevar. Habitación pagada: nada por cobrar.",
      }),
      "Comanda de cortesías",
    );
  }

  function quickCourtesy(room: Room, item: CourtesyItem) {
    logCourtesy(room.id, item.productId, item.quantity, actor, item.label);
    // El aviso refleja el acumulado: tocar de nuevo suma, no reemplaza. La
    // comanda se imprime una sola vez, con el botón, cuando ya está todo cargado.
    const previous = (room.courtesies ?? [])
      .filter((c) => !c.opening && c.productId === item.productId)
      .reduce((s, c) => s + c.quantity, 0);
    const count =
      (room.courtesies ?? []).filter((c) => !c.opening && c.productId !== item.productId).length + 1;
    setCourtesyMsg(
      `Registrada: ${previous + item.quantity}× ${item.label} · ${count} cortesía${count === 1 ? "" : "s"} pedida${count === 1 ? "" : "s"} en la pieza`,
    );
  }

  /** Imprime el comprobante de cobro (boucher) de la habitación. */
  function printRoomComprobante(room: Room, paid: number, method: PaymentMethod, tipAmount: number) {
    const pending = charges.filter((c) => c.roomId === room.id && c.status === "pendiente");
    const category = getCategory(room.categoryId);
    return printTicket(
      comprobanteHtml({
        folio: room.id.padStart(6, "0"),
        room: `Habitación ${room.number}`,
        at: formatDateTime(new Date()),
        user: userLabel ?? "Recepción",
        guestId: room.stay?.guestRut,
        concept: room.stay ? `${category.name} · Bloque ${room.stay.duration} h` : category.name,
        lines: pending.map((c) => ({ qty: 1, name: c.concept, amount: c.amount })),
        total: paid,
        method: PAY_METHODS.find((m) => m.value === method)?.label ?? method,
        tip: tipAmount > 0 ? tipAmount : undefined,
        received: method === "cash" ? paid + tipAmount : undefined,
      }),
      "Comprobante de cobro",
    );
  }

  /** Cobra todos los tickets pendientes de la pieza sin liberarla. */
  function payRoom(room: Room, method: PaymentMethod) {
    const pending = charges.filter((c) => c.roomId === room.id && c.status === "pendiente");
    const paid = pending.reduce((s, c) => s + c.amount, 0);
    const tipAmount = tip.amount;
    // La propina (si la hay) se registra una sola vez, junto al primer ticket.
    pending.forEach((c, i) =>
      payCharge(c.id, method, userLabel, actor, i === 0 && tip.amount > 0 ? tip : undefined),
    );
    // Sale el boucher de cobro para el huésped (con IVA, ticket y datos del recinto).
    const printed = printRoomComprobante(room, paid, method, tipAmount);
    setCourtesyMsg(
      `Cobro registrado (${PAY_METHODS.find((m) => m.value === method)?.label.toLowerCase()})${tipAmount > 0 ? ` + propina ${formatCLP(tipAmount)}` : ""}. La habitación sigue ocupada.${printed ? "" : ` ${POPUP_BLOCKED}`}`,
    );
    setTip({ amount: 0, method: "cash" });
    setView("main");
  }

  /** Respaldo del lector: rellena con una identidad de ejemplo (demo sin carnet). */
  function fillExampleId(roomNumber: number) {
    const identity = exampleIdentity(roomNumber);
    setGuestName(identity.name);
    setGuestRut(identity.rut);
    setScanOpen(false);
  }

  function close() {
    setSelectedId(null);
  }

  return (
    <>
      {/* Búsqueda rápida de habitación o huésped */}
      <div className="mb-4">
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar habitación o huésped"
          className="min-h-[44px] w-full rounded-sm border border-line bg-surface px-4 py-2.5 text-sm text-cream placeholder:text-dim focus:border-gold/60 focus-visible:outline-none sm:max-w-sm"
        />
      </div>

      {/* Zona de alertas: lo que exige acción inmediata, sin entrar a la pieza */}
      {alerts.length > 0 && (
        <div className="mb-6 border border-busy/40 bg-busy/5">
          <div className="border-b border-busy/30 px-4 py-2.5">
            <span className="kicker text-busy">
              Requieren atención · {alerts.length}
            </span>
          </div>
          <ul className="flex flex-wrap gap-2 p-3">
            {alerts.map(({ room, reasons }) => (
              <li key={room.id}>
                <button
                  type="button"
                  onClick={() => open(room.id)}
                  className="flex items-center gap-2 border border-busy/40 bg-bg/40 px-3 py-2 text-left transition-colors hover:border-busy"
                >
                  <span className="tnum font-display text-lg text-cream">{room.number}</span>
                  <span className="text-xs leading-tight text-busy">{reasons.join(" · ")}</span>
                </button>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* Leyenda de estados */}
      <div className="mb-6 flex flex-wrap gap-x-6 gap-y-2">
        {ROOM_STATUS_ORDER.map((status) => (
          <span key={status} className="flex items-center gap-2 text-xs text-muted">
            <span className={cn("size-2 rounded-full", ROOM_STATUS[status].dot)} aria-hidden />
            {ROOM_STATUS[status].label}
          </span>
        ))}
        <span className="flex items-center gap-2 text-xs text-muted">
          <span className="size-2 rounded-full bg-busy" aria-hidden />
          Alerta (sobre tiempo · por cobrar · limpieza lenta)
        </span>
      </div>

      {filtered.length === 0 ? (
        <p className="border border-line bg-surface/40 px-6 py-12 text-center text-sm text-muted">
          Sin resultados para “{query}”.
        </p>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 md:grid-cols-4 xl:grid-cols-5">
          {filtered.map((room) => (
            <RoomCell
              key={room.id}
              room={room}
              now={now}
              pendingAmount={pendingByRoom.get(room.id) ?? 0}
              cleaningSlowAfterMin={cleaningSlowAfterMin}
              onSelect={(r) => open(r.id)}
            />
          ))}
        </div>
      )}

      {current && (
        <Modal
          title={`Habitación ${current.number}`}
          subtitle={getCategory(current.categoryId).name}
          onClose={close}
          wide={view === "main" && courtesySidebar}
        >
          {/* ---- Vista principal ---- */}
          {view === "main" && (
            <div className={cn(courtesySidebar && "sm:grid sm:grid-cols-[1fr_280px] sm:gap-7")}>
            <div className="space-y-5">
              {/* Foto de referencia de la pieza (pendiente de producción) */}
              <ImagePlaceholder
                ratio="landscape"
                label="Fotografía de la habitación · próximamente"
                accent={isBlackLine(current.categoryId)}
                className="max-h-44 w-full"
              />

              <div className="flex items-baseline justify-between">
                <span className="text-sm text-muted">Estado</span>
                <span className={cn("text-sm", ROOM_STATUS[current.status].text)}>
                  {ROOM_STATUS[current.status].label}
                </span>
              </div>

              {current.status === "occupied" && (
                <dl className="space-y-2 border-y border-line py-4">
                  {current.stay?.guestName && (
                    <div className="flex items-baseline justify-between gap-6">
                      <dt className="kicker text-dim">Huésped</dt>
                      <dd className="text-sm text-cream">{current.stay.guestName}</dd>
                    </div>
                  )}
                  {current.stay?.guestRut && (
                    <div className="flex items-baseline justify-between gap-6">
                      <dt className="kicker text-dim">RUT</dt>
                      <dd className="tnum text-sm text-cream">{current.stay.guestRut}</dd>
                    </div>
                  )}
                  {current.stay && (
                    <>
                      <div className="flex items-baseline justify-between gap-6">
                        <dt className="kicker text-dim">Bloque</dt>
                        <dd className="text-sm text-cream">
                          {DURATION_LABELS[current.stay.duration]} · {DAY_LABELS[current.stay.dayType]}
                        </dd>
                      </div>
                      <div className="flex items-baseline justify-between gap-6">
                        <dt className="kicker text-dim">Total estancia</dt>
                        <dd className="tnum text-sm text-gold">{formatCLP(current.stay.total)}</dd>
                      </div>
                    </>
                  )}
                  <div className="flex items-baseline justify-between gap-6">
                    <dt className="kicker text-dim">Término</dt>
                    <dd className="tnum text-sm text-cream">
                      {current.occupiedUntil ? formatTime(new Date(current.occupiedUntil)) : "—"}
                      {remainingLabel(current.occupiedUntil, now) && (
                        <span className="text-dim"> · {remainingLabel(current.occupiedUntil, now)}</span>
                      )}
                    </dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-6">
                    <dt className="kicker text-dim">Cobro en pieza</dt>
                    <dd className="tnum text-sm">
                      {currentPendingSum > 0 ? (
                        <span className="text-busy">Pendiente · {formatCLP(currentPendingSum)}</span>
                      ) : (
                        <span className="text-ok">Pagada{paidLabel ? ` · ${paidLabel}` : ""}</span>
                      )}
                    </dd>
                  </div>
                </dl>
              )}

              {/* Acciones contextuales (el perfil de solo lectura ve solo la información) */}
              {!readOnly && current.status === "available" && (
                <Button className="w-full" onClick={() => setView("checkin")}>
                  Check-in
                </Button>
              )}

              {/* Cortesías cargadas: listado completo de la ocupación, editable */}
              {current.status === "occupied" && (current.courtesies?.length ?? 0) > 0 && (
                <div>
                  <div className="flex items-center justify-between gap-4">
                    <p className="kicker text-dim">Cortesías cargadas</p>
                    {!readOnly && (
                      <button
                        type="button"
                        onClick={() => {
                          if (!printRoomComanda(current)) setCourtesyMsg(POPUP_BLOCKED);
                        }}
                        className="text-xs uppercase tracking-[0.14em] text-dim transition-colors hover:text-gold"
                      >
                        Imprimir comanda
                      </button>
                    )}
                  </div>
                  <ul className="mt-2 divide-y divide-line border border-line bg-surface/40">
                    {(current.courtesies ?? []).map((c) => (
                      <li key={c.id} className="flex items-center gap-2 px-3 py-2">
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-sm text-cream">
                            <span className="tnum text-gold">{c.quantity}×</span> {c.label}
                          </p>
                          <p className="text-xs text-dim">
                            {c.opening ? "Paquete de ingreso" : "Cortesía"} ·{" "}
                            {formatTime(new Date(c.at))}
                          </p>
                        </div>
                        {!readOnly && (
                          <div className="flex shrink-0 items-center gap-1">
                            <button
                              type="button"
                              onClick={() => setCourtesyQuantity(current.id, c.id, c.quantity - 1, actor)}
                              disabled={c.quantity <= 1}
                              aria-label={`Quitar una unidad de ${c.label}`}
                              className="flex size-8 items-center justify-center border border-line text-base text-muted transition-colors hover:border-gold/70 hover:text-gold disabled:pointer-events-none disabled:opacity-30"
                            >
                              −
                            </button>
                            <button
                              type="button"
                              onClick={() => setCourtesyQuantity(current.id, c.id, c.quantity + 1, actor)}
                              aria-label={`Agregar una unidad de ${c.label}`}
                              className="flex size-8 items-center justify-center border border-line text-base text-muted transition-colors hover:border-gold/70 hover:text-gold"
                            >
                              +
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                removeCourtesy(current.id, c.id, actor);
                                setCourtesyMsg(`Anulada: ${c.quantity}× ${c.label}. Stock repuesto.`);
                              }}
                              aria-label={`Anular ${c.label}`}
                              className="ml-1 flex size-8 items-center justify-center border border-line text-base text-dim transition-colors hover:border-busy/60 hover:text-busy"
                            >
                              ×
                            </button>
                          </div>
                        )}
                      </li>
                    ))}
                  </ul>
                  <p className="mt-1.5 text-xs leading-relaxed text-dim">
                    Anular repone el stock; toda corrección queda en auditoría.
                  </p>
                </div>
              )}

              {!readOnly && current.status === "occupied" && (
                <div className="space-y-3">
                  <div className={cn("grid gap-2", currentPendingSum > 0 ? "grid-cols-3" : "grid-cols-2")}>
                    {currentPendingSum > 0 && (
                      <Button onClick={() => setView("cobro")}>Cobrar</Button>
                    )}
                    <Button
                      variant={currentPendingSum > 0 ? "secondary" : "primary"}
                      onClick={() => setView("checkout")}
                    >
                      Liberar habitación
                    </Button>
                    <Button variant="secondary" onClick={() => setView("move")}>
                      Cambiar de pieza
                    </Button>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="kicker text-dim">Ampliar estadía</span>
                    {[1, 3, 6, 12].map((h) => (
                      <button
                        key={h}
                        type="button"
                        onClick={() => extendStay(current.id, h, actor)}
                        className="border border-line px-3 py-1.5 text-xs text-muted transition-colors hover:border-gold/70 hover:text-gold"
                      >
                        +{h} {h === 1 ? "hora" : "horas"}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {!readOnly && (current.status === "cleaning" || current.status === "maintenance") && (
                <Button
                  className="w-full"
                  onClick={() => setRoomStatus(current.id, "available", actor)}
                >
                  Marcar disponible
                </Button>
              )}

              {/* Cambio de estado manual. Con cobro pendiente, una pieza ocupada
                  no puede pasar a otro estado: primero se cobra (evita liberar
                  sin cobro). */}
              {!readOnly && (
                <div>
                  <p className="kicker text-dim">Cambiar estado</p>
                  <div className="mt-3 grid grid-cols-2 gap-2">
                    {ROOM_STATUS_ORDER.map((status) => {
                      const blocked =
                        current.status === "occupied" &&
                        currentPendingSum > 0 &&
                        status !== "occupied";
                      return (
                        <button
                          key={status}
                          type="button"
                          disabled={blocked}
                          onClick={() => setRoomStatus(current.id, status, actor)}
                          className={cn(
                            "border px-3 py-2.5 text-sm transition-colors",
                            status === current.status
                              ? "border-gold/70 text-gold"
                              : "border-line text-muted hover:border-line-strong hover:text-cream",
                            blocked && "pointer-events-none opacity-30",
                          )}
                        >
                          {ROOM_STATUS[status].label}
                        </button>
                      );
                    })}
                  </div>
                  {current.status === "occupied" && currentPendingSum > 0 && (
                    <p className="mt-2 text-xs leading-relaxed text-busy">
                      Hay {formatCLP(currentPendingSum)} por cobrar: cobra antes de cambiar el
                      estado o liberar la pieza.
                    </p>
                  )}
                </div>
              )}
            </div>

            {/* Cortesías de un toque: todo el menú a la vista, sin cobro y con rastro */}
            {courtesySidebar && (
              <aside className="mt-6 border-t border-line pt-5 sm:mt-0 sm:border-l sm:border-t-0 sm:pl-6 sm:pt-0">
                <p className="kicker text-gold">Cortesías · un toque</p>
                <p className={cn("mt-2 min-h-4 text-xs", courtesyMsg ? "text-ok" : "text-dim")}>
                  {courtesyMsg ??
                    "Quedan registradas al toque, sin cobro. Cuando esté todo cargado, imprime la comanda desde el listado."}
                </p>
                <div className="mt-3 space-y-4">
                  {COURTESY_MENU.map((group) => (
                    <div key={group.label}>
                      <p className="kicker text-dim">{group.label}</p>
                      <div className="mt-2 grid grid-cols-2 gap-1.5">
                        {group.items.map((item) => {
                          const product = products.find((p) => p.id === item.productId);
                          return (
                            <button
                              key={item.productId}
                              type="button"
                              onClick={() => quickCourtesy(current, item)}
                              className="flex items-center gap-2 border border-line px-2 py-2 text-left text-xs text-muted transition-colors hover:border-gold/70 hover:text-gold"
                            >
                              <ProductThumb
                                product={product ?? { name: item.label, image: null, category: "carta" }}
                                size="sm"
                              />
                              <span className="min-w-0 flex-1 leading-tight">
                                {item.label}
                                {item.quantity > 1 ? ` ×${item.quantity}` : ""}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </aside>
            )}
            </div>
          )}

          {/* ---- Check-in ---- */}
          {view === "checkin" && (
            <div className="space-y-5">
              <SegmentedToggle
                segments={[
                  { value: "weekday", label: "Entre semana" },
                  { value: "weekend", label: "Finde y festivos" },
                ]}
                value={day}
                onChange={setDay}
                className="w-full"
              />
              <div className="grid grid-cols-3 gap-2">
                {DURATIONS.map((d) => {
                  const selected = d === duration;
                  return (
                    <Chip
                      key={d}
                      selected={selected}
                      onClick={() => setDuration(d)}
                      className="flex flex-col gap-1"
                    >
                      <span className={cn("kicker", selected ? "text-gold" : "text-dim")}>{d} h</span>
                      <span className="tnum font-display text-base">
                        {formatCLP(priceFor(getCategory(current.categoryId), day, d))}
                      </span>
                    </Chip>
                  );
                })}
              </div>
              <div>
                <div className="flex items-center justify-between">
                  <span className="kicker text-dim">Registro del huésped (opcional)</span>
                  <button
                    type="button"
                    onClick={() => setScanOpen(true)}
                    className="border border-line px-3 py-1.5 text-xs uppercase tracking-[0.12em] text-muted transition-colors hover:border-gold/70 hover:text-gold"
                  >
                    Escanear cédula
                  </button>
                </div>
                <div className="mt-2 grid grid-cols-[1.4fr_1fr] gap-2">
                  <input
                    id="guest"
                    value={guestName}
                    onChange={(e) => setGuestName(e.target.value)}
                    placeholder="Nombre"
                    aria-label="Nombre del huésped"
                    className="min-h-[44px] w-full rounded-sm border border-line bg-surface px-4 py-2.5 text-cream placeholder:text-dim focus:border-gold/60 focus-visible:outline-none"
                  />
                  <input
                    id="guest-rut"
                    value={guestRut}
                    onChange={(e) => setGuestRut(formatRut(e.target.value))}
                    placeholder="RUT"
                    maxLength={12}
                    aria-label="RUT del huésped"
                    className="min-h-[44px] w-full rounded-sm border border-line bg-surface px-4 py-2.5 text-cream placeholder:text-dim focus:border-gold/60 focus-visible:outline-none"
                  />
                </div>
                <p className="mt-2 text-xs leading-relaxed text-dim">
                  El escáner lee el código de la cédula y completa nombre y RUT en un paso. No
                  se almacenan imágenes del documento.
                </p>
                {/* Reconocimiento automático del cliente por RUT (lista negra,
                    frecuente/VIP o cualquier antecedente del historial). */}
                <GuestRecognition rut={guestRut} blacklist={blacklist} className="mt-3" />
                <p className="mt-2 text-xs leading-relaxed text-dim">
                  Al confirmar se descuenta solo el paquete de ingreso de la categoría (
                  {openingPackLabel(openingPackFor(current.categoryId))}) y se genera el ticket
                  de cobro: la camarera cobra el bloque en la pieza.
                </p>
              </div>
              <div className="flex gap-3">
                <Button variant="ghost" onClick={() => setView("main")}>
                  Volver
                </Button>
                <Button
                  className="flex-1"
                  disabled={!duration}
                  onClick={() => {
                    if (!duration) return;
                    checkIn(current.id, day, duration, guestName, guestRut, actor);
                    close();
                  }}
                >
                  Confirmar check-in
                </Button>
              </div>
            </div>
          )}

          {/* ---- Cobro en recepción: paga el bloque sin liberar la pieza ---- */}
          {view === "cobro" && (
            <div className="space-y-5">
              <div className="flex items-baseline justify-between border-b border-line pb-4">
                <span className="kicker text-dim">Total a cobrar</span>
                <span className="tnum font-display text-2xl text-gold">
                  {formatCLP(currentPendingSum)}
                </span>
              </div>
              <div>
                <span className="kicker text-dim">Medio de pago</span>
                <div className="mt-2 grid grid-cols-2 gap-2">
                  {PAY_METHODS.map((m) => (
                    <button
                      key={m.value}
                      type="button"
                      onClick={() => setPayMethod(m.value)}
                      className={cn(
                        "border px-3 py-2.5 text-sm transition-colors",
                        payMethod === m.value
                          ? "border-gold/70 text-gold"
                          : "border-line text-muted hover:border-line-strong hover:text-cream",
                      )}
                    >
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>
              <p className="text-xs leading-relaxed text-dim">
                El pago entra al corte del turno y la habitación sigue ocupada hasta que el
                huésped se retire (Liberar habitación).
              </p>
              <TipInput value={tip} onChange={setTip} />
              <div className="flex gap-3">
                <Button variant="ghost" onClick={() => setView("main")}>
                  Volver
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => {
                    if (payMethod !== "none") payRoom(current, payMethod);
                  }}
                >
                  Confirmar cobro
                </Button>
              </div>
            </div>
          )}

          {/* ---- Liberar habitación (el huésped se retira) ---- */}
          {view === "checkout" && (
            <div className="space-y-5">
              {currentPendingSum > 0 ? (
                <>
                  <div className="flex items-baseline justify-between border-b border-line pb-4">
                    <span className="kicker text-dim">Saldo pendiente</span>
                    <span className="tnum font-display text-2xl text-gold">
                      {formatCLP(currentPendingSum)}
                    </span>
                  </div>
                  <div>
                    <span className="kicker text-dim">Cobro (obligatorio para liberar)</span>
                    <div className="mt-2 grid grid-cols-2 gap-2">
                      {PAY_METHODS.map((m) => (
                        <button
                          key={m.value}
                          type="button"
                          onClick={() => setPayMethod(m.value)}
                          className={cn(
                            "border px-3 py-2.5 text-sm transition-colors",
                            payMethod === m.value
                              ? "border-gold/70 text-gold"
                              : "border-line text-muted hover:border-line-strong hover:text-cream",
                          )}
                        >
                          {m.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <p className="text-xs leading-relaxed text-dim">
                    No se puede liberar con saldo pendiente: el cobro entra al corte del turno y la
                    habitación pasa a limpieza.
                  </p>
                  <TipInput value={tip} onChange={setTip} />
                </>
              ) : (
                <div className="border-b border-line pb-4">
                  <div className="flex items-baseline justify-between">
                    <span className="kicker text-dim">Estancia</span>
                    <span className="text-sm text-ok">
                      Pagada en la pieza{paidLabel ? ` · ${paidLabel}` : ""}
                    </span>
                  </div>
                  <p className="mt-3 text-xs leading-relaxed text-dim">
                    Sin saldo pendiente: el cobro ya se registró. La habitación pasa a
                    limpieza.
                  </p>
                </div>
              )}
              <div className="flex gap-3">
                <Button variant="ghost" onClick={() => setView("main")}>
                  Volver
                </Button>
                <Button
                  className="flex-1"
                  onClick={() => {
                    const cobra = currentPendingSum > 0 && payMethod !== "none";
                    checkOut(
                      current.id,
                      cobra ? payMethod : undefined,
                      userLabel,
                      actor,
                      cobra && tip.amount > 0 ? tip : undefined,
                    );
                    close();
                  }}
                >
                  {currentPendingSum > 0 ? "Cobrar y liberar" : "Liberar habitación"}
                </Button>
              </div>
            </div>
          )}

          {/* ---- Cambio de pieza ---- */}
          {view === "move" &&
            (() => {
              const stay = current.stay;
              const available = rooms
                .filter((r) => r.status === "available" && r.id !== current.id)
                .sort(
                  (a, b) =>
                    getCategory(a.categoryId).name.localeCompare(getCategory(b.categoryId).name) ||
                    a.number - b.number,
                );
              const target = available.find((r) => r.id === moveTarget) ?? null;
              const newTotal =
                stay && target
                  ? priceFor(getCategory(target.categoryId), stay.dayType, stay.duration)
                  : 0;
              const diff = stay && target ? newTotal - stay.total : 0;
              return (
                <div className="space-y-5">
                  <p className="text-sm leading-relaxed text-muted">
                    Traslada la estancia a otra habitación disponible. La actual queda en limpieza
                    y los cobros pendientes viajan a la pieza nueva.
                  </p>

                  {/* Pieza y tarifa actual */}
                  <div className="flex items-baseline justify-between border-b border-line pb-3">
                    <span className="kicker text-dim">Desde</span>
                    <span className="text-sm text-cream">
                      Hab. {current.number} · {getCategory(current.categoryId).shortName}
                      {stay ? ` · ${formatCLP(stay.total)}` : ""}
                    </span>
                  </div>

                  <div>
                    <label className="kicker text-dim" htmlFor="move-target">
                      Habitación destino (por categoría)
                    </label>
                    <Select
                      id="move-target"
                      value={moveTarget}
                      onValueChange={setMoveTarget}
                      placeholder="Elegir habitación…"
                      options={available.map((r) => {
                        const t =
                          stay != null
                            ? priceFor(getCategory(r.categoryId), stay.dayType, stay.duration)
                            : 0;
                        const d = stay ? t - stay.total : 0;
                        return {
                          value: r.id,
                          label: `Hab. ${r.number} · ${getCategory(r.categoryId).shortName}${d > 0 ? ` · +${formatCLP(d)}` : d < 0 ? " · menor tarifa" : ""}`,
                        };
                      })}
                    />
                  </div>

                  {target && stay && (
                    <div className="border border-line bg-surface/40 px-4 py-3">
                      <div className="flex items-baseline justify-between">
                        <span className="kicker text-dim">A</span>
                        <span className="text-sm text-cream">
                          Hab. {target.number} · {getCategory(target.categoryId).shortName} ·{" "}
                          {formatCLP(newTotal)}
                        </span>
                      </div>
                      {diff > 0 ? (
                        <p className="mt-2 text-xs leading-relaxed text-busy">
                          Diferencia de tarifa: {formatCLP(diff)}. Se genera como cobro pendiente
                          en la pieza nueva.
                        </p>
                      ) : (
                        <p className="mt-2 text-xs leading-relaxed text-dim">
                          {diff < 0
                            ? "La pieza nueva es de menor tarifa: no se cobra diferencia."
                            : "Misma tarifa: sin diferencia que cobrar."}
                        </p>
                      )}
                    </div>
                  )}

                  <div className="flex gap-3">
                    <Button variant="ghost" onClick={() => setView("main")}>
                      Volver
                    </Button>
                    <Button
                      className="flex-1"
                      disabled={!moveTarget}
                      onClick={() => {
                        if (!moveTarget) return;
                        moveRoom(current.id, moveTarget, actor);
                        close();
                      }}
                    >
                      Trasladar
                    </Button>
                  </div>
                </div>
              );
            })()}
        </Modal>
      )}

      {current && scanOpen && (
        <IdScanModal
          onResult={({ name, rut }) => {
            if (name) setGuestName(name);
            if (rut) setGuestRut(rut);
            setScanOpen(false);
          }}
          onSimulate={() => fillExampleId(current.number)}
          onClose={() => setScanOpen(false)}
        />
      )}
    </>
  );
}
