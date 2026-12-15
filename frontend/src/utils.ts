import { useCallback, useEffect, useState } from "react";
import { ApiError } from "./api";

const numberFmt = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 3 });
const priceFmt = new Intl.NumberFormat("ru-RU", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

/** 40 -> "40", 25.5 -> "25,5", 1200 -> "1 200" */
export const formatQty = (n: number) => numberFmt.format(n);

/** 89 -> "89,00 ₽", 1450.5 -> "1 450,50 ₽" */
export const formatPrice = (n: number) => `${priceFmt.format(n)} ₽`;

/** "2026-12-14" -> "14.12.2026" */
export function formatDate(iso: string): string {
  const [y, m, d] = iso.slice(0, 10).split("-");
  return `${d}.${m}.${y}`;
}

/** "2026-12-09T19:30:00.123" -> "09.12.2026 19:30" */
export function formatDateTime(iso: string): string {
  return `${formatDate(iso)} ${iso.slice(11, 16)}`;
}

/** Склонение: plural(2, ["день","дня","дней"]) -> "дня" */
export function plural(n: number, forms: [string, string, string]): string {
  const a = Math.abs(n);
  if (a % 100 >= 11 && a % 100 <= 14) return forms[2];
  if (a % 10 === 1) return forms[0];
  if (a % 10 >= 2 && a % 10 <= 4) return forms[1];
  return forms[2];
}

export const DAYS: [string, string, string] = ["день", "дня", "дней"];
export const BATCHES: [string, string, string] = ["партия", "партии", "партий"];
export const PORTIONS: [string, string, string] = ["порция", "порции", "порций"];
export const ITEMS: [string, string, string] = ["позиция", "позиции", "позиций"];

/** Исправляет UTF-8 строку, ошибочно прочитанную бэкендом как ISO-8859-1. */
export function fixLatin1Utf8(text: string): string {
  if (!/[\u00C0-\u00DF][\u0080-\u00BF]/.test(text)) return text;
  const bytes = new Uint8Array(text.length);
  for (let i = 0; i < text.length; i++) {
    const code = text.charCodeAt(i);
    if (code > 0xff) return text;
    bytes[i] = code;
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return text;
  }
}

/** Загрузка данных: данные, ошибка, индикатор загрузки и повтор. */
export function useRequest<T>(fn: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);
  const [tick, setTick] = useState(0);

  const load = useCallback(() => {
    setTick((t) => t + 1);
  }, []);

  useEffect(() => {
    let cancelled = false;
    setLoading(true);
    setError(null);
    fn()
      .then((res) => {
        if (!cancelled) setData(res);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [fn, tick]);

  return { data, error, loading, reload: load };
}