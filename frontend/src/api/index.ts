import type {
  ApiErrorBody,
  BatchStock,
  Product,
  StockItem,
  SupplyRequest,
  SupplyResponse,
} from "../types/api";

// Адрес API берём из переменной окружения, чтобы не хардкодить его в коде.
const BASE_URL = (import.meta.env.VITE_API_URL ?? "http://localhost:8080").replace(/\/+$/, "");

/**
 * Ошибка запроса. status = 0 означает, что до сервера не удалось достучаться.
 * details — расшифровка ошибок полей из ответа Spring (errors[].defaultMessage).
 */
export class ApiError extends Error {
  readonly status: number;
  readonly details?: string[];

  constructor(status: number, message: string, details?: string[]) {
    super(message);
    this.name = "ApiError";
    this.status = status;
    this.details = details;
  }
}

const NETWORK_MESSAGE = `Нет связи с сервером (${BASE_URL}). Проверьте, что бэкенд запущен.`;

// Человекочитаемые названия полей из тела ошибки Spring
const FIELD_LABELS: Record<string, string> = {
  number: "Номер поставки",
  items: "Позиции",
  productId: "Продукт",
  quantity: "Количество",
  shelfLifeDays: "Срок хранения",
};

function fieldLabel(field?: string): string {
  if (!field) return "";
  const clean = field.replace(/^items\[\d+\]\./, "");
  return FIELD_LABELS[clean] ?? clean;
}

function detailsFrom(body: ApiErrorBody | null): string[] | undefined {
  if (!body?.errors?.length) return undefined;
  return body.errors.map((e) => {
    const label = fieldLabel(e.field);
    return label ? `${label}: ${e.defaultMessage}` : e.defaultMessage;
  });
}

function parseJson(text: string): unknown {
  if (!text) return null;
  try {
    return JSON.parse(text);
  } catch {
    return null;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  let response: Response;
  try {
    response = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        Accept: "application/json",
        ...(init?.body ? { "Content-Type": "application/json" } : {}),
        ...init?.headers,
      },
    });
  } catch {
    // fetch падает только при сетевой ошибке (бэкенд не запущен, нет интернета и т.п.)
    throw new ApiError(0, NETWORK_MESSAGE);
  }

  const raw = await response.text();
  const body = parseJson(raw) as ApiErrorBody | T | null;

  if (!response.ok) {
    const errorBody = body as ApiErrorBody | null;
    const fallback =
      response.status === 409
        ? "Поставка с таким номером уже зарегистрирована"
        : `Сервер вернул ошибку ${response.status}`;

    throw new ApiError(
      response.status,
      errorBody?.message?.trim() || fallback,
      detailsFrom(errorBody)
    );
  }

  return body as T;
}

// --- Эндпоинты строго по контракту ---

/** Справочник продуктов. */
export function getProducts(): Promise<Product[]> {
  return request<Product[]>("/api/products");
}

/** Остатки по продуктам (годные / истекающие / просроченные). */
export function getStock(): Promise<StockItem[]> {
  return request<StockItem[]>("/api/stock");
}

/** Остатки по партиям (уже отсортированы бэком: раньше истекает — выше). */
export function getBatches(): Promise<BatchStock[]> {
  return request<BatchStock[]>("/api/stock/batches");
}

/** Принять поставку: создать партии со сроками годности. */
export function createSupply(payload: SupplyRequest): Promise<SupplyResponse> {
  return request<SupplyResponse>("/api/supplies", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}
