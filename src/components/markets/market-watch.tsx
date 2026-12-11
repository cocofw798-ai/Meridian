"use client";

import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from "react";
import { Icon } from "@/components/icons";
import { Button } from "@/components/ui/button";

const LIST_KEY = "meridian-watchlist";
const CONSENT_KEY = "meridian-markets-consent";
const CHANGE_EVENT = "meridian-storage";
const MAX_SYMBOLS = 12;

/** A sensible start: big names, a builders' merchant and a broad index fund. */
const DEFAULT_SYMBOLS = ["NASDAQ:AAPL", "NASDAQ:MSFT", "NASDAQ:NVDA", "NYSE:HD", "EURONEXT:ASML", "AMEX:SPY"];

/** "AAPL", "NASDAQ:AAPL" or "XETR:SAP": letters, digits and . - _ with an optional exchange. */
const SYMBOL = /^(?:[A-Z0-9_]{1,20}:)?[A-Z0-9][A-Z0-9.\-_!]{0,19}$/;

export function normalizeSymbol(input: string): string | null {
  const s = input.trim().toUpperCase().replace(/\s+/g, "");
  return SYMBOL.test(s) ? s : null;
}

function subscribe(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener(CHANGE_EVENT, onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener(CHANGE_EVENT, onChange);
  };
}

function read(key: string): string | null {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function write(key: string, value: string | null) {
  try {
    if (value === null) window.localStorage.removeItem(key);
    else window.localStorage.setItem(key, value);
  } catch {
    // Private mode or storage full: the change just won't be remembered.
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
}

/** A value kept in this browser's localStorage; null on the server and before it is set. */
function useStored(key: string): string | null {
  return useSyncExternalStore(subscribe, () => read(key), () => null);
}

function parseList(raw: string | null): string[] {
  if (raw === null) return DEFAULT_SYMBOLS;
  try {
    const list: unknown = JSON.parse(raw);
    if (!Array.isArray(list)) return DEFAULT_SYMBOLS;
    return list.map((s) => (typeof s === "string" ? normalizeSymbol(s) : null)).filter((s): s is string => s !== null).slice(0, MAX_SYMBOLS);
  } catch {
    return DEFAULT_SYMBOLS;
  }
}

const tickerOf = (symbol: string) => symbol.split(":").pop() ?? symbol;

/**
 * The watchlist: symbols kept in this browser, live prices from TradingView's
 * free widgets. Nothing loads from TradingView until the person asks for it.
 */
export function MarketWatch() {
  const rawList = useStored(LIST_KEY);
  const consent = useStored(CONSENT_KEY) === "yes";
  const symbols = useMemo(() => parseList(rawList), [rawList]);
  const [draft, setDraft] = useState("");
  const [error, setError] = useState<string | null>(null);

  const save = (next: string[]) => write(LIST_KEY, JSON.stringify(next));

  function add() {
    const symbol = normalizeSymbol(draft);
    if (!symbol) return setError("Use a ticker like TSLA, or exchange and ticker like NASDAQ:TSLA.");
    if (symbols.includes(symbol)) return setError(`${symbol} is already on your list.`);
    if (symbols.length >= MAX_SYMBOLS) return setError(`Your list holds up to ${MAX_SYMBOLS}. Remove one first.`);
    save([...symbols, symbol]);
    setDraft("");
    setError(null);
  }

  return (
    <div className="space-y-6">
      <form
        className="rounded-2xl border border-line bg-surface p-4 shadow-card sm:p-5"
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
      >
        <label htmlFor="symbol" className="block text-[13px] font-semibold">
          Add a stock or fund
        </label>
        <div className="mt-1.5 flex gap-2">
          <input
            id="symbol"
            value={draft}
            onChange={(e) => {
              setDraft(e.target.value);
              setError(null);
            }}
            placeholder="TSLA or NASDAQ:TSLA"
            autoCapitalize="characters"
            autoComplete="off"
            spellCheck={false}
            aria-invalid={error ? true : undefined}
            aria-describedby={error ? "symbol-error" : "symbol-hint"}
            className="block min-h-12 w-full min-w-0 rounded-xl border border-line bg-surface px-3.5 font-mono text-base uppercase placeholder:normal-case placeholder:text-ink-faint transition-[border-color,box-shadow] focus:border-brand-500 focus:shadow-[0_0_0_4px_rgb(16_185_129/0.15)] focus:outline-none sm:min-h-11 sm:text-sm"
          />
          <Button type="submit" variant="signal" className="shrink-0">
            <Icon name="plus" className="h-4 w-4" /> Add
          </Button>
        </div>
        {error ? (
          <p id="symbol-error" className="mt-2 text-sm text-brick-700">
            {error}
          </p>
        ) : (
          <p id="symbol-hint" className="mt-2 text-xs text-ink-soft">
            Saved in this browser only. Up to {MAX_SYMBOLS}.
          </p>
        )}
        <ul aria-label="Your watchlist" className="mt-4 flex flex-wrap gap-2">
          {symbols.map((s) => (
            <li key={s} className="inline-flex items-center gap-1 rounded-md border border-line bg-canvas py-1 pr-1 pl-2.5 font-mono text-xs">
              {s}
              <button
                type="button"
                onClick={() => save(symbols.filter((x) => x !== s))}
                aria-label={`Remove ${s}`}
                className="grid h-6 w-6 place-items-center rounded-sm hover:bg-ink hover:text-surface"
              >
                <Icon name="x" className="h-3.5 w-3.5" />
              </button>
            </li>
          ))}
          {symbols.length === 0 ? <li className="text-sm text-ink-soft">Your list is empty. Add a ticker above.</li> : null}
        </ul>
      </form>

      {consent ? (
        <>
          <Widget
            key={`tape-${symbols.join(",")}`}
            script="ticker-tape"
            className="h-[76px] overflow-hidden rounded-2xl border border-line bg-surface"
            config={{
              symbols: symbols.map((s) => ({ proName: s, title: tickerOf(s) })),
              showSymbolLogo: true,
              isTransparent: true,
              displayMode: "adaptive",
              colorTheme: "light",
              locale: "en",
            }}
          />
          <ul className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {symbols.map((s) => (
              <li key={s} className="overflow-hidden rounded-2xl border border-line bg-surface shadow-card">
                <p className="flex items-center justify-between border-b border-line px-4 py-2 font-mono text-xs tracking-[0.12em] uppercase">
                  <span>{s}</span>
                  <span className="text-ink-soft">12 months</span>
                </p>
                <Widget
                  script="mini-symbol-overview"
                  className="h-[220px]"
                  config={{
                    symbol: s,
                    width: "100%",
                    height: "100%",
                    locale: "en",
                    dateRange: "12M",
                    colorTheme: "light",
                    isTransparent: true,
                    autosize: true,
                    largeChartUrl: "",
                  }}
                />
              </li>
            ))}
          </ul>
          <p className="text-xs text-ink-soft">
            Prices and charts by{" "}
            <a href="https://www.tradingview.com/" target="_blank" rel="noopener nofollow" className="font-semibold text-ink underline underline-offset-2">
              TradingView
            </a>
            , and may be delayed. Information only, not investment advice.{" "}
            <button type="button" onClick={() => write(CONSENT_KEY, null)} className="font-semibold text-ink underline underline-offset-2">
              Stop loading TradingView
            </button>
          </p>
        </>
      ) : (
        <section className="rounded-2xl border border-dashed border-ink/20 p-5 sm:p-6">
          <h2 className="font-display text-xl">Live prices come from TradingView</h2>
          <p className="mt-2 max-w-xl text-[15px] text-ink-soft">
            Showing them loads TradingView&apos;s charts in your browser, so TradingView receives your IP address and may set its own cookies.
            Nothing is loaded until you say so.
          </p>
          <Button variant="signal" className="mt-4" onClick={() => write(CONSENT_KEY, "yes")}>
            Show live prices <Icon name="arrowRight" className="h-4 w-4" />
          </Button>
        </section>
      )}
    </div>
  );
}

/** One TradingView embed. Its script reads the JSON config placed inside it. */
function Widget({ script, config, className }: { script: string; config: Record<string, unknown>; className?: string }) {
  const box = useRef<HTMLDivElement>(null);
  const json = JSON.stringify(config);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const container = document.createElement("div");
    container.className = "tradingview-widget-container h-full w-full";
    const target = document.createElement("div");
    target.className = "tradingview-widget-container__widget h-full w-full";
    const tag = document.createElement("script");
    tag.src = `https://s3.tradingview.com/external-embedding/embed-widget-${script}.js`;
    tag.async = true;
    tag.type = "text/javascript";
    tag.text = json;
    container.append(target, tag);
    el.replaceChildren(container);
    return () => el.replaceChildren();
  }, [script, json]);

  return <div ref={box} className={className} />;
}
