"use client";

import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "@/i18n/useTranslation";
import { field } from "@/components/auth/AuthCard";
import { formatPrice } from "@/lib/format";

type Change = {
  id: string;
  name: string;
  fromCents: number;
  toCents: number;
  fromStock: boolean;
  toStock: boolean;
};

type Status = {
  enabled: boolean;
  markupPercent: number;
  running: boolean;
  lastRun: {
    at: string;
    ok: boolean;
    error?: string;
    checked: number;
    read: number;
    updated: number;
    changes: Change[];
    held: Change[];
    notFound: { id: string; name: string }[];
  } | null;
};

/** «Импорт / экспорт» block: daily UNIX Fit price sync with unixfit.ru. */
export function UnixPriceSync() {
  const t = useTranslation();
  const [status, setStatus] = useState<Status | null>(null);
  const [markup, setMarkup] = useState("0");
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const apply = useCallback((s: Status) => {
    setStatus(s);
    setMarkup(String(s.markupPercent));
  }, []);

  const load = useCallback(async () => {
    const res = await fetch("/api/admin/unix-sync").catch(() => null);
    const json = (await res?.json().catch(() => null)) as Status | null;
    if (res?.ok && json) setStatus(json);
    return json;
  }, []);

  useEffect(() => {
    fetch("/api/admin/unix-sync")
      .then((r) => (r.ok ? r.json() : null))
      .then((s: Status | null) => s && apply(s))
      .catch(() => null);
  }, [apply]);

  // Poll while a sync is running.
  useEffect(() => {
    if (!status?.running) return;
    const timer = setInterval(load, 5000);
    return () => clearInterval(timer);
  }, [status?.running, load]);

  async function call(method: "PATCH" | "POST", body: unknown) {
    setBusy(true);
    setError(null);
    setSaved(false);
    const res = await fetch("/api/admin/unix-sync", {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }).catch(() => null);
    const json = (await res?.json().catch(() => null)) as (Status & { error?: string }) | null;
    setBusy(false);
    if (!res?.ok || !json) {
      setError(json?.error ?? t("admin.errGeneric"));
      return false;
    }
    apply(json);
    return true;
  }

  async function saveMarkup() {
    const value = Number(markup.replace(",", ".").replace("−", "-"));
    if (!Number.isFinite(value)) {
      setError(t("admin.usMarkupHint"));
      return;
    }
    if (await call("PATCH", { markupPercent: value })) setSaved(true);
  }

  const last = status?.lastRun;
  const priced = last?.changes.filter((c) => c.toCents !== c.fromCents) ?? [];

  return (
    <section className="max-w-3xl space-y-4 rounded-2xl border border-stone p-5">
      <div>
        <h2 className="text-xl font-black uppercase">{t("admin.usTitle")}</h2>
        <p className="mt-2 text-sm text-ink-soft">{t("admin.usLead")}</p>
      </div>

      {status && (
        <>
          <label className="flex items-center gap-3 text-sm font-semibold">
            <input
              type="checkbox"
              className="h-4 w-4 accent-ink"
              checked={status.enabled}
              disabled={busy}
              onChange={(e) => call("PATCH", { enabled: e.target.checked })}
            />
            {t("admin.usEnabled")}
          </label>

          <div>
            <label htmlFor="us-markup" className="mb-1 block text-xs font-bold uppercase">
              {t("admin.usMarkup")}
            </label>
            <div className="flex flex-wrap items-center gap-3">
              <input
                id="us-markup"
                inputMode="decimal"
                className={`${field} max-w-32`}
                value={markup}
                onChange={(e) => {
                  setMarkup(e.target.value);
                  setSaved(false);
                }}
              />
              <button
                type="button"
                disabled={busy}
                onClick={saveMarkup}
                className="rounded-full border border-ink px-5 py-2 text-xs font-bold uppercase disabled:opacity-50"
              >
                {t("admin.usSave")}
              </button>
              {saved && <span className="text-xs font-semibold text-green-800">{t("admin.usSaved")}</span>}
            </div>
            <p className="mt-1 text-xs text-ink-soft">{t("admin.usMarkupHint")}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              disabled={busy || status.running}
              onClick={() => call("POST", { action: "run" })}
              className="hover-lift rounded-full bg-accent px-6 py-3 text-sm font-bold uppercase text-ink disabled:opacity-50"
            >
              {t("admin.usRunNow")}
            </button>
            {status.running && <span className="text-sm text-ink-soft">{t("admin.usRunning")}</span>}
          </div>

          <div className="rounded-xl bg-mist p-4 text-sm">
            {!last ? (
              <p>{t("admin.usNever")}</p>
            ) : (
              <div className="space-y-3">
                <p className="font-semibold">
                  {t("admin.usLastRun", { date: new Date(last.at).toLocaleString("ru-RU") })}
                </p>
                {last.error ? (
                  <p className="text-red-700">{t("admin.usError", { error: last.error })}</p>
                ) : (
                  <p>
                    {t("admin.usResult", {
                      read: last.read,
                      checked: last.checked,
                      updated: last.changes.length,
                    })}
                  </p>
                )}

                {priced.length > 0 && (
                  <details>
                    <summary className="cursor-pointer font-semibold">
                      {t("admin.usChanges")} ({priced.length})
                    </summary>
                    <ul className="mt-2 space-y-1">
                      {priced.map((c) => (
                        <li key={c.id}>
                          {c.toCents > c.fromCents ? "↑" : "↓"} {c.name}: {formatPrice(c.fromCents)} →{" "}
                          {formatPrice(c.toCents)}
                        </li>
                      ))}
                    </ul>
                  </details>
                )}

                {last.held.length > 0 && (
                  <div className="rounded-lg border border-amber-300 bg-paper p-3">
                    <p className="font-semibold text-amber-800">{t("admin.usHeldTitle")}</p>
                    <ul className="mt-2 space-y-1">
                      {last.held.map((c) => (
                        <li key={c.id}>
                          {c.name}: {formatPrice(c.fromCents)} → {formatPrice(c.toCents)}
                        </li>
                      ))}
                    </ul>
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => call("POST", { action: "applyHeld" })}
                      className="mt-3 rounded-full border border-ink px-5 py-2 text-xs font-bold uppercase disabled:opacity-50"
                    >
                      {t("admin.usApplyHeld")}
                    </button>
                  </div>
                )}

                {last.notFound.length > 0 && (
                  <div>
                    <p className="font-semibold">{t("admin.usNotFound")}</p>
                    <ul className="mt-1 list-disc pl-5">
                      {last.notFound.map((p) => (
                        <li key={p.id}>{p.name}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            )}
          </div>

          <p className="text-xs text-ink-soft">{t("admin.usManualNote")}</p>
        </>
      )}

      {error && <p className="text-sm text-red-600">{error}</p>}
    </section>
  );
}
