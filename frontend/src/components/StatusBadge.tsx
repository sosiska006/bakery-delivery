import { Box } from "@chakra-ui/react";
import type { BatchStatus } from "../types/api";

// Цвет + обязательный текст, чтобы статус читался не только по цвету
const config = {
  OK: { label: "Свежее", c: "ok" },
  EXPIRING: { label: "Истекает", c: "expiring" },
  EXPIRED: { label: "Просрочено", c: "expired" },
} as const;

export default function StatusBadge({ status }: { status: BatchStatus }) {
  const { label, c } = config[status];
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
      bg={`${c}.bg`}
      color={`${c}.fg`}
      borderColor={`${c}.fg`}
      whiteSpace="nowrap"
    >
      {label}
    </Box>
  );
}