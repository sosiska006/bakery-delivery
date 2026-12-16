// Типы строго по контракту бэкенда (раздел 4 ТЗ)

export interface Product {
  id: number;
  name: string;
  unit: string; // "кг" | "л" | "шт"
  shelfLifeDays: number;
}

// --- Приём поставки ---

export interface SupplyItemRequest {
  productId: number;
  quantity: number;
  shelfLifeDays?: number; // необязательно: иначе берётся срок из справочника
}

export interface SupplyRequest {
  number: string;
  items: SupplyItemRequest[];
}

export interface CreatedBatch {
  batchId: number;
  productId: number;
  productName: string;
  unit: string;
  quantity: number;
  expiresAt: string; // "2026-12-14"
}

export interface SupplyResponse {
  id: number;
  number: string;
  createdAt: string; // "2026-12-09T19:30:00.123"
  batches: CreatedBatch[];
}

// --- Остатки ---

export interface StockItem {
  productId: number;
  productName: string;
  unit: string;
  available: number; // годное, включает истекающее
  expiringSoon: number; // часть available, срок истекает в ближайшие 2 дня
  expired: number; // просроченное, в available НЕ входит
}

export type BatchStatus = "OK" | "EXPIRING" | "EXPIRED";

export interface BatchStock {
  batchId: number;
  supplyNumber: string;
  productId: number;
  productName: string;
  unit: string;
  remaining: number;
  expiresAt: string;
  daysLeft: number; // у просроченных отрицательный
  status: BatchStatus;
}

// --- Ошибки Spring ---

export interface ApiFieldError {
  field: string;
  defaultMessage: string;
}

export interface ApiErrorBody {
  timestamp?: string;
  status?: number;
  error?: string;
  message?: string;
  path?: string;
  errors?: ApiFieldError[];
}

// --- Готовая продукция и рецепты ---

export interface RecipeIngredient {
  productId: number;
  productName: string;
  unit: string;
  quantity: number;
}

export interface Good {
  id: number;
  name: string;
  category: string;
  price: number;
  available: boolean;
  recipe: RecipeIngredient[];
}

// --- Клиенты ---

export interface Customer {
  id: number;
  fullName: string;
  phone: string;
  email: string | null;
  address: string | null;
}

// --- Заказы ---

export type OrderStatus =
  | "NEW"
  | "CONFIRMED"
  | "COOKING"
  | "DELIVERING"
  | "DONE"
  | "CANCELLED";

export interface OrderItem {
  goodId: number;
  goodName: string;
  quantity: number;
  price: number;
}

export interface OrderHistoryEntry {
  status: OrderStatus;
  changedAt: string;
  comment: string | null;
}

export interface Order {
  id: number;
  number: string;
  customerId: number;
  customerName: string;
  status: OrderStatus;
  createdAt: string;
  deliveryAddress: string | null;
  total: number;
  items: OrderItem[];
  history: OrderHistoryEntry[];
}

export interface OrderRequest {
  number: string;
  customerId: number;
  deliveryAddress?: string;
  items: { goodId: number; quantity: number }[];
}

export interface StatusChangeRequest {
  status: OrderStatus;
  comment?: string;
}

// --- Стоп-лист ---

export interface StopListShortage {
  productName: string;
  unit: string;
  needed: number;
  available: number;
}

export interface StopListItem {
  goodId: number;
  goodName: string;
  category: string;
  price: number;
  portions: number;
  stopped: boolean;
  shortages: StopListShortage[];
}

// --- Горячие предложения ---

export interface HotOffer {
  goodId: number;
  goodName: string;
  category: string;
  price: number;
  priority: number;
  reason: string;
  expiringIngredients: string[];
}

// --- Авторизация ---

export interface CaptchaResponse {
  id: string;
  question: string;
}

export interface LoginRequest {
  phone: string;
  password: string;
  captchaId: string;
  captchaAnswer: string;
}

export interface RegisterRequest {
  fullName: string;
  phone: string;
  email?: string;
  address?: string;
  password: string;
  captchaId: string;
  captchaAnswer: string;
}

export interface LoginResponse {
  token: string;
  role: "ADMIN" | "USER";
  name: string;
  customerId: number | null;
}