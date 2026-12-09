import {
  Box,
  Button,
  Grid,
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
import { Link as RouterLink } from "react-router-dom";
import { getBatches, getStock } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/States";
import { BATCHES, formatQty, plural, useRequest } from "../utils";

// Строгая информационная плашка сводки
function Plaque({
  label,
  value,
  hint,
  color,
}: {
  label: string;
  value: number;
  hint: string;
  color?: string;
}) {
  return (
    <Box
      bg="surface"
      border="1px solid"
      borderColor="line"
      borderLeft="4px solid"
      borderLeftColor={color ?? "line"}
      borderRadius="md"
      px={4}
      py={3}
    >
      <Text fontSize="xs" fontWeight={600} letterSpacing="0.05em" textTransform="uppercase" color="muted">
        {label}
      </Text>
      <Text className="tabular" fontFamily="heading" fontSize="3xl" fontWeight={600} color={color ?? "ink"} lineHeight={1.2}>
        {value}
      </Text>
      <Text fontSize="sm" color="muted">
        {hint}
      </Text>
    </Box>
  );
}

export default function StockPage() {
  const stock = useRequest(getStock);
  const batches = useRequest(getBatches);

  const loading = stock.loading || batches.loading;
  const error = stock.error ?? batches.error;
  const reload = () => {
    stock.reload();
    batches.reload();
  };

  const expiring = batches.data?.filter((b) => b.status === "EXPIRING").length ?? 0;
  const expired = batches.data?.filter((b) => b.status === "EXPIRED").length ?? 0;

  return (
    <Box>
      <Heading as="h1" size="lg">
        Остатки
      </Heading>
      <Text color="muted" mt={1} mb={6}>
        Сколько продуктов на складе и что из этого скоро испортится
      </Text>

      {loading && <LoadingState text="Загружаем остатки…" />}

      {!loading && error && (
        <ErrorState message={error.message} details={error.details} onRetry={reload} />
      )}

      {!loading && !error && stock.data && (
        <>
          <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap={4} mb={6}>
            <Plaque
              label="Продуктов на складе"
              value={stock.data.length}
              hint="позиций с остатком на складе"
            />
            <Plaque
              label="Партий истекает"
              value={expiring}
              hint={`${plural(expiring, BATCHES)} скоро испортятся`}
              color={expiring > 0 ? "expiring.fg" : undefined}
            />
            <Plaque
              label="Партий просрочено"
              value={expired}
              hint={`${plural(expired, BATCHES)} с истёкшим сроком`}
              color={expired > 0 ? "expired.fg" : undefined}
            />
          </Grid>

          {stock.data.length === 0 ? (
            <EmptyState
              title="На складе пока ничего нет"
              text="Остатки появятся после приёма первой поставки"
            >
              <Button as={RouterLink} to="/supply">
                Принять поставку
              </Button>
            </EmptyState>
          ) : (
            <TableContainer border="1px solid" borderColor="line" borderRadius="md" bg="surface">
              <Table>
                <Thead>
                  <Tr>
                    <Th>Продукт</Th>
                    <Th isNumeric>Годно</Th>
                    <Th isNumeric>Из них истекает</Th>
                    <Th isNumeric>Просрочено</Th>
                  </Tr>
                </Thead>
                <Tbody>
                  {stock.data.map((s) => (
                    <Tr key={s.productId}>
                      <Td fontWeight={500}>{s.productName}</Td>
                      <Td isNumeric>
                        {formatQty(s.available)} {s.unit}
                      </Td>
                      <Td
                        isNumeric
                        color={s.expiringSoon > 0 ? "expiring.fg" : "muted"}
                        fontWeight={s.expiringSoon > 0 ? 600 : 400}
                      >
                        {formatQty(s.expiringSoon)} {s.unit}
                      </Td>
                      <Td
                        isNumeric
                        color={s.expired > 0 ? "expired.fg" : "muted"}
                        fontWeight={s.expired > 0 ? 600 : 400}
                      >
                        {formatQty(s.expired)} {s.unit}
                      </Td>
                    </Tr>
                  ))}
                </Tbody>
              </Table>
            </TableContainer>
          )}
        </>
      )}
    </Box>
  );
}