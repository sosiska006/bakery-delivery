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