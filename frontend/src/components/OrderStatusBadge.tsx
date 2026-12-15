import { Box } from "@chakra-ui/react";
import type { OrderStatus } from "../types/api";

export const ORDER_STATUS_CONFIG: Record<
  OrderStatus,
  { label: string; color: string; actionLabel: string }
> = {
  NEW: { label: "Новый", color: "orderNew", actionLabel: "Новый" },
  CONFIRMED: { label: "Подтверждён", color: "orderConfirmed", actionLabel: "Подтвердить" },
  COOKING: { label: "Готовится", color: "expiring", actionLabel: "В производство" },
  DELIVERING: { label: "В доставке", color: "orderDelivering", actionLabel: "В доставку" },
  DONE: { label: "Выполнен", color: "ok", actionLabel: "Выполнен" },
  CANCELLED: { label: "Отменён", color: "expired", actionLabel: "Отменить заказ" },
};

export const ORDER_STATUS_LIST: OrderStatus[] = [
  "NEW",
  "CONFIRMED",
  "COOKING",
  "DELIVERING",
  "DONE",
  "CANCELLED",
];

export const ALLOWED_NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  NEW: ["CONFIRMED", "CANCELLED"],
  CONFIRMED: ["COOKING", "CANCELLED"],
  COOKING: ["DELIVERING", "CANCELLED"],
  DELIVERING: ["DONE"],
  DONE: [],
  CANCELLED: [],
};

export default function OrderStatusBadge({ status }: { status: OrderStatus }) {
  const { label, color } = ORDER_STATUS_CONFIG[status] ?? {
    label: status,
    color: "orderNew",
  };
  return (
    <Box
      as="span"
      display="inline-block"
      px={2}
      py={0.5}
      fontSize="xs"
      fontWeight={600}
      borderRadius="sm"
      border="1px solid"
      bg={`${color}.bg`}
      color={`${color}.fg`}
      borderColor={`${color}.fg`}
      whiteSpace="nowrap"
    >
      {label}
    </Box>
  );
}
