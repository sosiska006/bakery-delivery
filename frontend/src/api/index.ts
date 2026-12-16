import type {
  ApiErrorBody,
  BatchStock,
  CaptchaResponse,
  Customer,
  Good,
  HotOffer,
  LoginRequest,
  LoginResponse,
  Order,
  OrderRequest,
  OrderStatus,
  Product,
  RegisterRequest,
  StatusChangeRequest,
  StockItem,
  StopListItem,
  SupplyRequest,
  SupplyResponse,
} from "../types/api";
import { fixLatin1Utf8 } from "../utils";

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
  number: "Номер",
  items: "Позиции",
  productId: "Продукт",
  quantity: "Количество",
  shelfLifeDays: "Срок хранения",
  goodId: "Блюдо",
  customerId: "Клиент",
  status: "Статус",
  phone: "Телефон",
  password: "Пароль",
  fullName: "ФИО",
  deliveryAddress: "Адрес доставки",
  email: "Email",
  address: "Адрес",
  comment: "Комментарий",
  captchaId: "Капча",
  captchaAnswer: "Ответ на капчу",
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
    const defaultFallbacks: Record<number, string> = {
      400: "Проверьте правильность заполнения полей",
      401: "Неверный телефон или пароль",
      404: "Запрашиваемая запись не найдена",
      409: "Операция невозможна из-за конфликта данных",
    };
    const fallback =
      defaultFallbacks[response.status] ?? `Сервер вернул ошибку ${response.status}`;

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

// --- Новые эндпоинты (без заголовка Authorization, как требует бэкенд) ---

/** Справочник готовой продукции с рецептами. */
export function getGoods(): Promise<Good[]> {
  return request<Good[]>("/api/goods");
}

/** Карточка блюда с рецептом. */
export function getGood(id: number): Promise<Good> {
  return request<Good>(`/api/goods/${id}`);
}

/** Список клиентов. */
export function getCustomers(): Promise<Customer[]> {
  return request<Customer[]>("/api/customers");
}

/** Карточка клиента. */
export function getCustomer(id: number): Promise<Customer> {
  return request<Customer>(`/api/customers/${id}`);
}

/** Список и поиск заказов (свежие сверху). */
export function getOrders(params?: { q?: string; status?: OrderStatus | "" }): Promise<Order[]> {
  const search = new URLSearchParams();
  const q = params?.q?.trim();
  // Обход бага Hibernate/PostgreSQL при q=null (lower(bytea)): "%" матчит все записи
  search.set("q", q || "%");
  if (params?.status) search.set("status", params.status);
  return request<Order[]>(`/api/orders?${search.toString()}`);
}

/** Заказ с позициями и историей статусов. */
export function getOrder(id: number): Promise<Order> {
  return request<Order>(`/api/orders/${id}`);
}

/** Оформить новый заказ. */
export function createOrder(payload: OrderRequest): Promise<Order> {
  return request<Order>("/api/orders", {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/** Сменить статус заказа. */
export function changeOrderStatus(id: number, payload: StatusChangeRequest): Promise<Order> {
  return request<Order>(`/api/orders/${id}/status`, {
    method: "POST",
    body: JSON.stringify(payload),
  });
}

/** Стоп-лист: сколько порций можно приготовить и чего не хватает. */
export function getStopList(): Promise<StopListItem[]> {
  return request<StopListItem[]>("/api/stoplist");
}

/** Горячие предложения по истекающим ингредиентам. */
export function getHotOffers(): Promise<HotOffer[]> {
  return request<HotOffer[]>("/api/offers");
}

/** Получить арифметическую капчу перед входом или регистрацией. */
export function getCaptcha(): Promise<CaptchaResponse> {
  return request<CaptchaResponse>("/api/auth/captcha");
}

/** Вход менеджера или клиента. */
export async function login(payload: LoginRequest): Promise<LoginResponse> {
  const res = await request<LoginResponse>("/api/auth/login", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return { ...res, name: fixLatin1Utf8(res.name) };
}

/** Регистрация нового клиента (роль USER). */
export async function register(payload: RegisterRequest): Promise<LoginResponse> {
  const res = await request<LoginResponse>("/api/auth/register", {
    method: "POST",
    body: JSON.stringify(payload),
  });
  return { ...res, name: fixLatin1Utf8(res.name) };
}
