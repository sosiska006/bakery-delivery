import {
  Box,
  Heading,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
} from "@chakra-ui/react";
import { getBatches } from "../api";
import StatusBadge from "../components/StatusBadge";
import { EmptyState, ErrorState, LoadingState } from "../components/States";
import { DAYS, formatDate, formatQty, plural, useRequest } from "../utils";

function daysText(d: number): string {
  if (d < 0) {
    const n = -d;
    return `просрочено ${n} ${plural(n, DAYS)} назад`;
  }
  if (d === 0) return "сегодня";
  return `${d} ${plural(d, DAYS)}`;
}

export default function BatchesPage() {
  const { data, error, loading, reload } = useRequest(getBatches);

  return (
    <Box>
      <Heading as="h1" size="lg">
        Партии
      </Heading>
      <Text color="muted" mt={1} mb={6}>
        Сверху то, что испортится раньше всего
      </Text>

      {loading && <LoadingState text="Загружаем партии…" />}

      {!loading && error && (
        <ErrorState message={error.message} details={error.details} onRetry={reload} />
      )}

      {!loading && !error && data && data.length === 0 && (
        <EmptyState
          title="На складе пока ничего нет"
          text="Партии появятся после приёма первой поставки"
        />
      )}

      {!loading && !error && data && data.length > 0 && (
        <TableContainer border="1px solid" borderColor="line" borderRadius="md" bg="surface">
          <Table>
            <Thead>
              <Tr>
                <Th>Партия</Th>
                <Th>Поставка</Th>
                <Th>Продукт</Th>
                <Th isNumeric>Остаток</Th>
                <Th>Годен до</Th>
                <Th>Осталось</Th>
                <Th>Статус</Th>
              </Tr>
            </Thead>
            <Tbody>
              {data.map((b) => (
                <Tr
                  key={b.batchId}
                  bg={
                    b.status === "EXPIRED"
                      ? "expired.bg"
                      : b.status === "EXPIRING"
                      ? "expiring.bg"
                      : undefined
                  }
                >
                  <Td>№{b.batchId}</Td>
                  <Td>{b.supplyNumber}</Td>
                  <Td fontWeight={500}>{b.productName}</Td>
                  <Td isNumeric>
                    {formatQty(b.remaining)} {b.unit}
                  </Td>
                  <Td>{formatDate(b.expiresAt)}</Td>
                  <Td whiteSpace="nowrap">{daysText(b.daysLeft)}</Td>
                  <Td>
                    <StatusBadge status={b.status} />
                  </Td>
                </Tr>
              ))}
            </Tbody>
          </Table>
        </TableContainer>
      )}
    </Box>
  );
}