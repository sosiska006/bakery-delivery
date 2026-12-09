import { useCallback, useEffect, useState } from "react";
import { ApiError } from "./api";

const numberFmt = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 3 });

/** 40 -> "40", 25.5 -> "25,5", 1200 -> "1 200" */
export const formatQty = (n: number) => numberFmt.format(n);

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

/** Загрузка данных: данные, ошибка, индикатор загрузки и повтор. */
export function useRequest<T>(fn: () => Promise<T>) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<ApiError | null>(null);
  const [loading, setLoading] = useState(true);

  const load = useCallback(() => {
    setLoading(true);
    setError(null);
    fn()
      .then(setData)
      .catch((e) =>
        setError(e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка"))
      )
      .finally(() => setLoading(false));
  }, [fn]);

  useEffect(() => {
    load();
  }, [load]);

  return { data, error, loading, reload: load };
}