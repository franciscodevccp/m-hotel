"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useAdminTheme } from "@/lib/adminTheme";
import { useSession } from "@/lib/session";
import { cn } from "@/lib/utils";
import type { Role } from "@/types";

interface NavLink {
  href: string;
  label: string;
  roles: Role[];
}

interface NavGroup {
  title: string;
  links: NavLink[];
}

const BOTH: Role[] = ["recepcion", "admin"];
const ADMIN: Role[] = ["admin"];
// Encargado: como admin pero acotado — operación básica e inventario, sin caja,
// precios, reportes ni configuración.
const STAFF: Role[] = ["recepcion", "admin", "encargado"];
const STOCK: Role[] = ["encargado", "admin"];

// Núcleo (etapa 1) primero; las etapas 2 y 3 de la propuesta van al final,
// con su título a la vista. Recepción ve un subconjunto (sin precios, reportes
// ni configuración).
const MOTEL_GROUPS: NavGroup[] = [
  {
    title: "Operación",
    links: [
      { href: "/admin", label: "Dashboard", roles: STAFF },
      { href: "/admin/habitaciones", label: "Habitaciones", roles: STAFF },
      { href: "/admin/reservas", label: "Reservas", roles: STAFF },
      { href: "/admin/huespedes", label: "Huéspedes", roles: STAFF },
      { href: "/admin/caja", label: "Caja y turnos", roles: BOTH },
      { href: "/admin/room-service", label: "Room service", roles: STAFF },
      { href: "/admin/limpieza", label: "Limpieza", roles: STAFF },
    ],
  },
  {
    title: "Precios",
    links: [{ href: "/admin/precios", label: "Precios y tarifas", roles: ADMIN }],
  },
  {
    title: "Reportes",
    links: [
      { href: "/admin/reportes", label: "Lo más vendido", roles: ADMIN },
      { href: "/admin/cortes", label: "Cortes de caja", roles: ADMIN },
    ],
  },
  {
    title: "Configuración",
    links: [
      { href: "/admin/configuracion", label: "Configuración", roles: ADMIN },
      { href: "/admin/auditoria", label: "Auditoría", roles: ADMIN },
    ],
  },
  {
    title: "Etapa 2 · opcional",
    links: [
      { href: "/admin/compras", label: "Ingreso de stock", roles: STOCK },
      { href: "/admin/inventario", label: "Productos y stock", roles: STAFF },
      { href: "/admin/bodegas", label: "Bodegas y traspasos", roles: STAFF },
    ],
  },
  {
    title: "Etapa 3 · opcional",
    links: [
      { href: "/admin/gerencia", label: "Panel gerencial", roles: ADMIN },
      { href: "/admin/personal", label: "Personal", roles: ADMIN },
    ],
  },
];

// Área del aseo: una sola cola de trabajo.
const ASEO_GROUPS: NavGroup[] = [
  {
    title: "Aseo",
    links: [{ href: "/admin/aseo", label: "Mis habitaciones", roles: ["aseo"] }],
  },
];

// Área del dueño: vista de solo lectura.
const DUENO: Role[] = ["dueno"];
const DUENO_GROUPS: NavGroup[] = [
  {
    title: "Operación",
    links: [{ href: "/admin/habitaciones", label: "Habitaciones", roles: DUENO }],
  },
  {
    title: "Reportes",
    links: [
      { href: "/admin/reportes", label: "Lo más vendido", roles: DUENO },
      { href: "/admin/cortes", label: "Cortes de caja", roles: DUENO },
    ],
  },
  {
    title: "Control",
    links: [{ href: "/admin/auditoria", label: "Auditoría", roles: DUENO }],
  },
  {
    title: "Etapa 3 · opcional",
    links: [
      { href: "/admin/gerencia", label: "Panel gerencial", roles: DUENO },
      { href: "/admin/personal", label: "Personal", roles: DUENO },
    ],
  },
];

export function AdminNav() {
  const pathname = usePathname();
  const router = useRouter();
  const { user, logout } = useSession();
  const { theme, toggle } = useAdminTheme();

  const isActive = (href: string) =>
    href === "/admin" ? pathname === href : pathname.startsWith(href);

  const baseGroups =
    user?.role === "aseo"
      ? ASEO_GROUPS
      : user?.role === "dueno"
        ? DUENO_GROUPS
        : MOTEL_GROUPS;

  const visibleGroups = baseGroups
    .map((group) => ({
      ...group,
      links: group.links.filter((link) => !user || link.roles.includes(user.role)),
    }))
    .filter((group) => group.links.length > 0);

  const flatLinks = visibleGroups.flatMap((group) => group.links);
  const initial = (user?.name ?? "M").charAt(0).toUpperCase();

  function signOut() {
    logout();
    router.push("/admin/login");
  }

  return (
    <>
      {/* Sidebar — desktop */}
      <aside className="fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-line bg-surface/50 lg:flex">
        <div className="px-6 pt-5">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-2xl text-cream">M</span>
            <span className="kicker text-dim">Panel</span>
          </div>
        </div>

        <nav className="mt-4 flex-1 space-y-3 overflow-y-auto px-4 pb-3">
          {visibleGroups.map((group) => (
            <div key={group.title}>
              <p className="kicker px-2 text-dim">{group.title}</p>
              <div className="mt-1 flex flex-col gap-0.5">
                {group.links.map((link) => (
                  <Link
                    key={link.href}
                    href={link.href}
                    className={cn(
                      "rounded-sm px-3 py-1.5 text-sm transition-colors",
                      isActive(link.href)
                        ? "bg-surface-2 text-gold"
                        : "text-muted hover:text-cream",
                    )}
                  >
                    {link.label}
                  </Link>
                ))}
              </div>
            </div>
          ))}
        </nav>

        <div className="border-t border-line px-4 py-4">
          <div className="flex items-start gap-3">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-sm border border-line-strong bg-surface-2 font-display text-base leading-none text-gold">
              {initial}
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm text-cream">{user?.name ?? "Invitado"}</p>
              <p className="kicker mt-1 leading-snug text-dim">
                {user ? `${user.roleLabel} · ${user.context}` : "Sin sesión"}
              </p>
            </div>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={toggle}
              className="rounded-sm border border-line px-3 py-2 text-xs uppercase tracking-[0.12em] text-muted transition-colors hover:border-gold/50 hover:text-gold"
            >
              {theme === "light" ? "Oscuro" : "Claro"}
            </button>
            <button
              type="button"
              onClick={signOut}
              className="rounded-sm border border-line px-3 py-2 text-xs uppercase tracking-[0.12em] text-muted transition-colors hover:border-gold/50 hover:text-gold"
            >
              Salir
            </button>
          </div>
        </div>
      </aside>

      {/* Topbar — mobile */}
      <div className="fixed inset-x-0 top-0 z-40 border-b border-line bg-bg/90 backdrop-blur lg:hidden">
        <div className="flex h-14 items-center justify-between px-5">
          <div className="flex items-baseline gap-2">
            <span className="font-display text-xl text-cream">M</span>
            <span className="kicker text-dim">{user?.roleLabel ?? "Panel"}</span>
          </div>
          <div className="flex items-center gap-4">
            <button
              type="button"
              onClick={toggle}
              className="text-xs uppercase tracking-[0.16em] text-dim"
            >
              {theme === "light" ? "Oscuro" : "Claro"}
            </button>
            <button
              type="button"
              onClick={signOut}
              className="text-xs uppercase tracking-[0.16em] text-dim"
            >
              Salir
            </button>
          </div>
        </div>
        <nav className="flex gap-1 overflow-x-auto px-3 pb-2">
          {flatLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className={cn(
                "whitespace-nowrap rounded-sm px-3 py-1.5 text-xs transition-colors",
                isActive(link.href) ? "bg-surface-2 text-gold" : "text-muted",
              )}
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>
    </>
  );
}
