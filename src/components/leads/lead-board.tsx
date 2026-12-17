"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { useT } from "@/components/i18n/lang-provider";
import { Icon } from "@/components/icons";
import { Avatar } from "@/components/ui/avatar";
import { idleState } from "@/lib/action-state";
import { cn } from "@/lib/cn";
import { relativeTime } from "@/lib/format";
import { formatMoney } from "@/lib/money";
import type { LeadStatus } from "@/lib/types";
import { setLeadStatus } from "@/modules/leads/actions";
import type { BoardLead, LeadBoardData } from "@/modules/leads/board";

type Column = "new" | "contacted" | "quoted";
type Zone = Column | "won" | "lost";

const COLUMNS: { key: Column; label: string; hint: string; dot: string; ring: string; tint: string }[] = [
  { key: "new", label: "New", hint: "New inquiries land here.", dot: "bg-sky-500", ring: "ring-sky-400/70", tint: "bg-sky-500/[0.06]" },
  { key: "contacted", label: "Contacted", hint: "Drag a lead here once you've spoken.", dot: "bg-violet-500", ring: "ring-violet-400/70", tint: "bg-violet-500/[0.06]" },
  { key: "quoted", label: "Quoted", hint: "Leads with a quote out.", dot: "bg-amber-500", ring: "ring-amber-400/70", tint: "bg-amber-500/[0.06]" },
];

type Drag = {
  lead: BoardLead;
  card: HTMLElement;
  ghost: HTMLElement;
  pointerId: number;
  offX: number;
  offY: number;
  x: number;
  y: number;
  vx: number;
  tilt: number;
  raf: number;
  target: Zone | null;
};

type Toast = { text: string; undo?: () => void; href?: string; hrefLabel?: string };

/** Moves the lifted card every frame: tilt follows speed, and the board scrolls near its edges. */
function startLoop(d: Drag, sc: HTMLElement | null) {
  const step = () => {
    const want = reduced() ? 0 : Math.max(-4, Math.min(4, d.vx * 0.35));
    d.tilt += (want - d.tilt) * 0.22; // critically damped, at most 4 degrees
    d.vx *= 0.82;
    d.ghost.style.transform = `translate3d(${d.x - d.offX}px, ${d.y - d.offY}px, 0) rotate(${d.tilt.toFixed(2)}deg) scale(1.03)`;
    if (sc) {
      const r = sc.getBoundingClientRect();
      if (d.x < r.left + 48) sc.scrollLeft -= 12;
      else if (d.x > r.right - 48) sc.scrollLeft += 12;
    }
    d.raf = requestAnimationFrame(step);
  };
  d.raf = requestAnimationFrame(step);
}

const reduced = () => typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * The pipeline as a board. Drag a card to another column, or onto Won or
 * Lost, to change the lead's status. Mouse drags start after 5px; on touch,
 * hold a card for a moment first, so swiping still scrolls the board.
 * Everything a drag does can also be done on the lead's own page.
 */
export function LeadBoard({
  orgId,
  data,
  canWrite,
  timezone,
  demo = false,
}: {
  orgId: string;
  data: LeadBoardData;
  canWrite: boolean;
  timezone: string;
  /** The public demo: moves stay on this page and nothing is saved. */
  demo?: boolean;
}) {
  const t = useT();
  const [leads, setLeads] = useState(data.leads);
  const [won, setWon] = useState(data.won);
  const [lostCount, setLostCount] = useState(data.lostCount);
  const [dragging, setDragging] = useState<BoardLead | null>(null);
  const [target, setTarget] = useState<Zone | null>(null);
  const [placeholderH, setPlaceholderH] = useState(0);
  const [burst, setBurst] = useState(0);
  const [toast, setToast] = useState<Toast | null>(null);
  const [, startTransition] = useTransition();
  const drag = useRef<Drag | null>(null);
  const suppressClick = useRef(false);
  const scroller = useRef<HTMLDivElement>(null);
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const moveRef = useRef<(lead: BoardLead, to: Zone, undoable?: boolean) => void>(() => {});

  // A refresh from the server (after a save) brings the true state.
  useEffect(() => {
    if (drag.current) return;
    setLeads(data.leads);
    setWon(data.won);
    setLostCount(data.lostCount);
  }, [data]);

  const money = (minor: number) => formatMoney(minor, data.currency, { compact: true });

  const showToast = useCallback((next: Toast) => {
    setToast(next);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(null), 5000);
  }, []);

  const save = useCallback(
    (lead: BoardLead, to: LeadStatus, from: LeadStatus) => {
      const fd = new FormData();
      fd.set("organizationId", orgId);
      fd.set("leadId", lead.id);
      fd.set("status", to);
      if (demo) return;
      startTransition(async () => {
        const res = await setLeadStatus(idleState, fd);
        if (res.status === "error") {
          // Put it back where it was.
          setLeads((ls) => (ls.some((l) => l.id === lead.id) ? ls.map((l) => (l.id === lead.id ? { ...l, status: from } : l)) : [{ ...lead, status: from }, ...ls]));
          if (to === "won") setWon((w) => ({ count: w.count - 1, valueMinor: w.valueMinor - (lead.valueMinor ?? 0) }));
          if (to === "lost") setLostCount((n) => n - 1);
          showToast({ text: res.message ?? t("Couldn't save. Please try again.") });
        }
      });
    },
    [demo, orgId, showToast, t],
  );

  const move = useCallback(
    (lead: BoardLead, to: Zone, undoable = true) => {
      const from = lead.status;
      if (to === from) return;
      if (to === "won" || to === "lost") {
        setLeads((ls) => ls.filter((l) => l.id !== lead.id));
        if (to === "won") {
          setWon((w) => ({ count: w.count + 1, valueMinor: w.valueMinor + (lead.valueMinor ?? 0) }));
          setBurst((b) => b + 1);
        } else setLostCount((n) => n + 1);
      } else {
        setLeads((ls) => {
          const rest = ls.filter((l) => l.id !== lead.id);
          return [{ ...lead, status: to }, ...rest];
        });
      }
      if (from === "won") setWon((w) => ({ count: w.count - 1, valueMinor: w.valueMinor - (lead.valueMinor ?? 0) }));
      if (from === "lost") setLostCount((n) => n - 1);
      save(lead, to, from);
      if (!undoable) return;
      const undo = () => {
        setToast(null);
        moveRef.current({ ...lead, status: to }, from as Zone, false);
      };
      if (to === "won") showToast({ text: t("{name} won", { name: lead.name }), undo, ...(demo ? {} : { href: `/o/${orgId}/leads/${lead.id}`, hrefLabel: t("Open") }) });
      else if (to === "lost") showToast({ text: t("{name} moved to Lost", { name: lead.name }), undo });
      else showToast({ text: t("Moved to {stage}", { stage: t(COLUMNS.find((c) => c.key === to)!.label) }), undo });
    },
    [demo, orgId, save, showToast, t],
  );
  useEffect(() => {
    moveRef.current = move;
  }, [move]);

  /* ---------- the drag engine ---------- */

  const zoneAt = (x: number, y: number): Zone | null => {
    for (const el of document.elementsFromPoint(x, y)) {
      const z = (el as HTMLElement).dataset?.drop as Zone | undefined;
      if (z) return z;
    }
    return null;
  };


  const lift = useCallback(
    (lead: BoardLead, card: HTMLElement, e: { clientX: number; clientY: number; pointerId: number }) => {
      const rect = card.getBoundingClientRect();
      const ghost = card.cloneNode(true) as HTMLElement;
      ghost.removeAttribute("href");
      Object.assign(ghost.style, {
        position: "fixed",
        left: "0px",
        top: "0px",
        width: `${rect.width}px`,
        height: `${rect.height}px`,
        margin: "0",
        zIndex: "80",
        pointerEvents: "none",
        transform: `translate3d(${rect.left}px, ${rect.top}px, 0)`,
        boxShadow: "0 1px 2px rgb(9 9 11 / .06), 0 28px 60px -20px rgb(9 9 11 / .45)",
        transition: "box-shadow .2s, outline-color .25s",
        outline: "2px solid transparent",
        outlineOffset: "0px",
        borderRadius: "1rem",
      });
      document.body.appendChild(ghost);
      drag.current = { lead, card, ghost, pointerId: e.pointerId, offX: e.clientX - rect.left, offY: e.clientY - rect.top, x: e.clientX, y: e.clientY, vx: 0, tilt: 0, raf: 0, target: lead.status as Zone };
      card.style.opacity = "0.35";
      setPlaceholderH(rect.height);
      setDragging(lead);
      setTarget(lead.status as Zone);
      navigator.vibrate?.(8);
      startLoop(drag.current, scroller.current);
    },
    [],
  );

  const OUTLINE: Record<Zone, string> = { new: "#38bdf8", contacted: "#a78bfa", quoted: "#fbbf24", won: "#10b981", lost: "#a1a1aa" };

  const end = useCallback(
    (cancel: boolean) => {
      const d = drag.current;
      if (!d) return;
      cancelAnimationFrame(d.raf);
      const to = cancel ? null : d.target;
      const finish = () => {
        d.ghost.remove();
        d.card.style.opacity = "";
        drag.current = null;
        setDragging(null);
        setTarget(null);
        if (to && to !== d.lead.status) move(d.lead, to);
      };
      // Fly into place: the drop slot, the Won/Lost zone, or back home.
      let dest: DOMRect | null = null;
      if (to && to !== d.lead.status) {
        const slot = document.querySelector<HTMLElement>(to === "won" || to === "lost" ? `[data-drop="${to}"]` : `[data-slot="${to}"]`);
        dest = slot?.getBoundingClientRect() ?? null;
      } else dest = d.card.getBoundingClientRect();
      if (!dest || reduced()) return finish();
      const zone = to === "won" || to === "lost";
      const w = d.ghost.offsetWidth;
      const scale = zone ? 0.4 : 1;
      const x = zone ? dest.left + dest.width / 2 - w / 2 : dest.left;
      const y = zone ? dest.top + dest.height / 2 - d.ghost.offsetHeight / 2 : dest.top;
      d.ghost.style.transition = "transform .2s cubic-bezier(.22,1,.36,1), opacity .2s, box-shadow .2s";
      d.ghost.style.transform = `translate3d(${x}px, ${y}px, 0) rotate(0deg) scale(${scale})`;
      d.ghost.style.boxShadow = "0 1px 2px rgb(9 9 11 / .06)";
      if (zone) d.ghost.style.opacity = "0";
      setTimeout(finish, 210);
    },
    [move],
  );

  useEffect(() => {
    if (!dragging) return;
    const onMove = (e: PointerEvent) => {
      const d = drag.current;
      if (!d || e.pointerId !== d.pointerId) return;
      d.vx = d.vx * 0.5 + (e.clientX - d.x) * 0.5;
      d.x = e.clientX;
      d.y = e.clientY;
      const z = zoneAt(e.clientX, e.clientY);
      if (z !== d.target) {
        d.target = z;
        setTarget(z);
        d.ghost.style.outlineColor = z && z !== d.lead.status ? OUTLINE[z] : "transparent";
      }
    };
    const onUp = (e: PointerEvent) => {
      if (drag.current && e.pointerId === drag.current.pointerId) end(false);
    };
    const onCancel = (e: PointerEvent) => {
      if (drag.current && e.pointerId === drag.current.pointerId) end(true);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") end(true);
    };
    const stopScroll = (e: TouchEvent) => e.preventDefault();
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onCancel);
    window.addEventListener("keydown", onKey);
    window.addEventListener("touchmove", stopScroll, { passive: false });
    return () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onCancel);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("touchmove", stopScroll);
    };
    // OUTLINE is constant.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dragging, end]);

  const onCardPointerDown = (lead: BoardLead) => (e: React.PointerEvent<HTMLAnchorElement>) => {
    if (!canWrite || e.button !== 0 || drag.current) return;
    const card = e.currentTarget;
    const sx = e.clientX;
    const sy = e.clientY;
    const id = e.pointerId;
    const touch = e.pointerType !== "mouse";
    suppressClick.current = false;
    let timer: ReturnType<typeof setTimeout> | null = null;
    let last = { clientX: sx, clientY: sy, pointerId: id };

    // While waiting for a touch hold, stop the page from scrolling only once the hold has fired.
    const cleanup = () => {
      if (timer) clearTimeout(timer);
      window.removeEventListener("pointermove", pre);
      window.removeEventListener("pointerup", cleanup);
      window.removeEventListener("pointercancel", cleanup);
    };
    const pre = (ev: PointerEvent) => {
      if (ev.pointerId !== id) return;
      last = { clientX: ev.clientX, clientY: ev.clientY, pointerId: id };
      const dist = Math.hypot(ev.clientX - sx, ev.clientY - sy);
      if (!touch && dist > 5) {
        cleanup();
        suppressClick.current = true;
        lift(lead, card, last);
      } else if (touch && dist > 8) cleanup(); // a swipe: let it scroll
    };
    window.addEventListener("pointermove", pre);
    window.addEventListener("pointerup", cleanup);
    window.addEventListener("pointercancel", cleanup);
    if (touch) {
      timer = setTimeout(() => {
        cleanup();
        suppressClick.current = true;
        lift(lead, card, last);
      }, 320);
    }
  };

  /* ---------- view ---------- */

  const byColumn = (c: Column) => leads.filter((l) => l.status === c);
  const total = (ls: BoardLead[]) => ls.reduce((s, l) => s + (l.valueMinor ?? 0), 0);
  const openValue = total(leads);

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-baseline gap-x-6 gap-y-1 text-sm">
        <p>
          <span className="font-display text-2xl tracking-tight tabular-nums">{money(openValue)}</span>{" "}
          <span className="text-ink-soft">{t("open in quotes")}</span>
        </p>
        <p className="text-ink-soft">
          <span className="font-semibold text-ink tabular-nums">{leads.length}</span> {t("open leads")}
        </p>
        {canWrite ? <p className="hidden text-ink-faint sm:block">{t("Drag a card to change its stage.")}</p> : null}
        {canWrite ? <p className="text-ink-faint sm:hidden">{t("Hold a card, then drag it.")}</p> : null}
      </div>

      <div
        ref={scroller}
        className="-mx-4 flex snap-x snap-mandatory gap-3 overflow-x-auto px-4 pb-3 md:mx-0 md:grid md:snap-none md:grid-cols-[repeat(3,minmax(0,1fr))_112px] md:overflow-visible md:px-0"
      >
        {COLUMNS.map((col) => {
          const items = byColumn(col.key);
          const over = dragging && target === col.key && dragging.status !== col.key;
          return (
            <section
              key={col.key}
              data-drop={col.key}
              aria-label={t(col.label)}
              className={cn(
                "flex w-[82vw] max-w-[340px] shrink-0 snap-center flex-col rounded-2xl bg-muted/60 p-2 ring-1 ring-line/60 transition-[box-shadow,background-color] duration-200 md:w-auto md:max-w-none",
                over && `ring-2 ${col.ring} ${col.tint}`,
              )}
            >
              <header className="flex items-center gap-2 px-2 pt-1.5 pb-2.5">
                <span className={cn("h-2 w-2 rounded-full", col.dot)} />
                <h2 className="text-sm font-semibold">{t(col.label)}</h2>
                <span className="rounded-full bg-surface px-1.5 text-xs text-ink-soft tabular-nums ring-1 ring-line/70">{items.length}</span>
                <span className="ml-auto text-xs font-medium text-ink-soft tabular-nums">{total(items) ? money(total(items)) : ""}</span>
                {col.key === "new" && canWrite ? (
                  <Link href={`/o/${orgId}/leads/new`} aria-label={t("Add lead")} className="-mr-1 grid h-7 w-7 place-items-center rounded-lg text-ink-soft hover:bg-surface hover:text-ink">
                    <Icon name="plus" className="h-4 w-4" />
                  </Link>
                ) : null}
              </header>
              <ul className="flex min-h-24 flex-1 flex-col gap-2">
                {over ? (
                  <li aria-hidden data-slot={col.key} className="board-slot rounded-2xl border-2 border-dashed border-line bg-surface/50" style={{ height: placeholderH }} />
                ) : null}
                {items.map((l) => (
                  <li key={l.id} className="board-card-in">
                    <Link
                      href={`/o/${orgId}/leads/${l.id}`}
                      draggable={false}
                      onPointerDown={onCardPointerDown(l)}
                      onClick={(e) => {
                        if (suppressClick.current) {
                          e.preventDefault();
                          suppressClick.current = false;
                        }
                      }}
                      onContextMenu={(e) => { if (canWrite && (e.nativeEvent as PointerEvent).pointerType !== "mouse") e.preventDefault(); }}
                      className={cn(
                        "block rounded-2xl bg-surface p-3.5 shadow-card ring-1 ring-line/70 transition-[box-shadow,transform] select-none hover:shadow-soft",
                        canWrite && "cursor-grab active:cursor-grabbing [-webkit-touch-callout:none]",
                      )}
                    >
                      <span className="flex items-start gap-2.5">
                        <Avatar name={l.name} size="sm" />
                        <span className="min-w-0 flex-1">
                          <span className="block truncate font-medium leading-tight">{l.name}</span>
                          <span className="mt-0.5 line-clamp-2 text-sm leading-snug text-ink-soft">{l.message ?? l.company ?? t("No details")}</span>
                        </span>
                      </span>
                      <span className="mt-3 flex items-center gap-2 text-xs">
                        {l.valueMinor !== null ? (
                          <span className="rounded-md bg-brand-50 px-1.5 py-0.5 font-semibold text-brand-800 tabular-nums">{money(l.valueMinor)}</span>
                        ) : (
                          <span className="text-ink-faint">{t("No quote yet")}</span>
                        )}
                        {l.source !== "manual" ? (
                          <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-semibold tracking-wide text-ink-soft uppercase">
                            {l.source === "booking" ? t("Booking") : t("Form")}
                          </span>
                        ) : null}
                        <span className="ml-auto text-ink-faint">{relativeTime(l.createdAt, timezone)}</span>
                      </span>
                    </Link>
                  </li>
                ))}
                {!items.length && !over ? (
                  <li className="grid flex-1 place-items-center rounded-2xl border border-dashed border-line px-4 py-6 text-center text-sm text-ink-faint">{t(col.hint)}</li>
                ) : null}
              </ul>
            </section>
          );
        })}

        {/* Won and Lost: a rail on wide screens. */}
        <div className="hidden flex-col gap-3 md:flex">
          <DropZone kind="won" active={dragging !== null} over={target === "won"} burst={burst} label={t("Won")} sub={t("{n} this month", { n: won.count })} value={won.valueMinor ? money(won.valueMinor) : null} delta={dragging && target === "won" && dragging.valueMinor ? `+${money(dragging.valueMinor)}` : null} href={`/o/${orgId}/leads?status=won&view=list`} />
          <DropZone kind="lost" active={dragging !== null} over={target === "lost"} burst={0} label={t("Lost")} sub={t("{n} in total", { n: lostCount })} value={null} delta={null} href={`/o/${orgId}/leads?status=lost&view=list`} />
        </div>
      </div>

      {/* On phones they appear at the bottom while you drag. */}
      <div className={cn("fixed inset-x-3 bottom-24 z-[70] grid grid-cols-2 gap-3 transition duration-200 md:hidden", dragging ? "translate-y-0 opacity-100" : "pointer-events-none translate-y-6 opacity-0")}>
        <DropZone compact kind="won" active={dragging !== null} over={target === "won"} burst={burst} label={t("Won")} sub={t("{n} this month", { n: won.count })} value={null} delta={dragging && target === "won" && dragging.valueMinor ? `+${money(dragging.valueMinor)}` : null} />
        <DropZone compact kind="lost" active={dragging !== null} over={target === "lost"} burst={0} label={t("Lost")} sub={t("{n} in total", { n: lostCount })} value={null} delta={null} />
      </div>

      <div className="flex justify-between gap-3 text-sm md:hidden">
        <Link href={`/o/${orgId}/leads?status=won&view=list`} className="flex-1 rounded-xl bg-surface px-3 py-2.5 ring-1 ring-line">
          <span className="font-semibold text-brand-700">{t("Won")}</span> <span className="text-ink-soft">· {t("{n} this month", { n: won.count })}{won.valueMinor ? ` · ${money(won.valueMinor)}` : ""}</span>
        </Link>
        <Link href={`/o/${orgId}/leads?status=lost&view=list`} className="rounded-xl bg-surface px-3 py-2.5 text-ink-soft ring-1 ring-line">
          {t("Lost")} · {lostCount}
        </Link>
      </div>

      {toast ? (
        <div role="status" data-demo-allow className="animate-enter-scale fixed inset-x-3 bottom-24 z-[75] mx-auto flex max-w-md items-center gap-3 rounded-2xl bg-chrome p-3 pl-4 text-sm text-chrome-ink shadow-raised md:bottom-6">
          <span className="min-w-0 flex-1 truncate">{toast.text}</span>
          {toast.href ? (
            <Link href={toast.href} className="rounded-lg px-2.5 py-1.5 font-semibold text-brand-300 hover:bg-white/10">
              {toast.hrefLabel}
            </Link>
          ) : null}
          {toast.undo ? (
            <button type="button" onClick={toast.undo} className="rounded-lg px-2.5 py-1.5 font-semibold hover:bg-white/10">
              {t("Undo")}
            </button>
          ) : null}
        </div>
      ) : null}
    </div>
  );
}

function DropZone({
  kind,
  active,
  over,
  burst,
  label,
  sub,
  value,
  delta,
  href,
  compact = false,
}: {
  kind: "won" | "lost";
  active: boolean;
  over: boolean;
  burst: number;
  label: string;
  sub: string;
  value: string | null;
  delta: string | null;
  href?: string;
  compact?: boolean;
}) {
  const won = kind === "won";
  const body = (
    <>
      <span className={cn("grid h-9 w-9 place-items-center rounded-xl", won ? "bg-brand-500 text-white" : "bg-muted text-ink-soft")}>
        <Icon name={won ? "check" : "x"} className="h-4 w-4" strokeWidth={2.4} />
      </span>
      <span className={cn("font-semibold", won && "text-brand-700")}>{label}</span>
      <span className="text-xs leading-tight text-ink-soft">{sub}</span>
      {value ? <span className="text-xs font-semibold tabular-nums">{value}</span> : null}
      {delta ? <span className="rounded-full bg-brand-500 px-2 py-0.5 text-xs font-semibold text-white tabular-nums">{delta}</span> : null}
      {won && burst ? (
        <span key={burst} aria-hidden className="board-burst pointer-events-none absolute inset-0">
          {Array.from({ length: 10 }, (_, i) => (
            <i key={i} style={{ "--a": `${i * 36}deg` } as React.CSSProperties} />
          ))}
        </span>
      ) : null}
    </>
  );
  const cls = cn(
    "relative flex flex-col items-center justify-center gap-1 overflow-visible rounded-2xl text-center ring-1 transition-all duration-200",
    compact ? "min-h-24 bg-surface p-3 shadow-raised" : "flex-1 bg-surface p-3",
    won ? "ring-brand-200" : "ring-line",
    over && (won ? "scale-[1.04] bg-brand-50 shadow-glow ring-2 ring-brand-400" : "scale-[1.04] bg-muted ring-2 ring-zinc-400"),
  );
  return href && !active ? (
    <Link href={href} data-drop={kind} className={cn(cls, "hover:shadow-soft")}>
      {body}
    </Link>
  ) : (
    <div data-drop={kind} className={cls}>
      {body}
    </div>
  );
}

