import { useState } from "react";
import {
  Box,
  Button,
  Flex,
  Grid,
  Heading,
  ListItem,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
  UnorderedList,
} from "@chakra-ui/react";
import { getStopList } from "../api";
import GoodRecipeModal from "../components/GoodRecipeModal";
import { EmptyState, ErrorState, LoadingState } from "../components/States";
import { PORTIONS, formatPrice, formatQty, plural, useRequest } from "../utils";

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
      <Text
        fontSize="xs"
        fontWeight={600}
        letterSpacing="0.05em"
        textTransform="uppercase"
        color="muted"
      >
        {label}
      </Text>
      <Text
        className="tabular"
        fontFamily="heading"
        fontSize="3xl"
        fontWeight={600}
        color={color ?? "ink"}
        lineHeight={1.2}
      >
        {value}
      </Text>
      <Text fontSize="sm" color="muted">
        {hint}
      </Text>
    </Box>
  );
}

export default function StopListPage() {
  const { data, error, loading, reload } = useRequest(getStopList);
  const [onlyStopped, setOnlyStopped] = useState(false);
  const [showAllWhenNoneStopped, setShowAllWhenNoneStopped] = useState(false);
  const [inspectGoodId, setInspectGoodId] = useState<number | null>(null);

  const stoppedCount = data?.filter((item) => item.stopped).length ?? 0;
  const availableCount = (data?.length ?? 0) - stoppedCount;

  const rows = data
    ? onlyStopped
      ? data.filter((item) => item.stopped)
      : data
    : [];

  return (
    <Box>
      <Flex
        justify="space-between"
        align={{ base: "flex-start", sm: "center" }}
        direction={{ base: "column", sm: "row" }}
        gap={4}
        mb={6}
      >
        <Box>
          <Heading as="h1" size="lg">
            Стоп-лист
          </Heading>
          <Text color="muted" mt={1}>
            Сколько порций можно приготовить из годных остатков и чего не хватает
          </Text>
        </Box>

        {data && data.length > 0 && stoppedCount > 0 && (
          <Flex gap={2}>
            <Button
              size="sm"
              variant={!onlyStopped ? "solid" : "outline"}
              onClick={() => setOnlyStopped(false)}
            >
              Все блюда ({data.length})
            </Button>
            <Button
              size="sm"
              variant={onlyStopped ? "solid" : "outline"}
              onClick={() => setOnlyStopped(true)}
            >
              Только стоп-лист ({stoppedCount})
            </Button>
          </Flex>
        )}
      </Flex>

      {loading && <LoadingState text="Проверяем остатки по рецептам…" />}

      {!loading && error && (
        <ErrorState message={error.message} details={error.details} onRetry={reload} />
      )}

      {!loading && !error && data && (
        <>
          <Grid templateColumns={{ base: "1fr", md: "repeat(3, 1fr)" }} gap={4} mb={6}>
            <Plaque
              label="Всего в меню"
              value={data.length}
              hint="позиций готовой продукции"
            />
            <Plaque
              label="В стоп-листе"
              value={stoppedCount}
              hint="нельзя приготовить сейчас"
              color={stoppedCount > 0 ? "expired.fg" : undefined}
            />
            <Plaque
              label="Доступно к заказу"
              value={availableCount}
              hint="хватает ингредиентов"
              color={availableCount > 0 ? "ok.fg" : undefined}
            />
          </Grid>

          {data.length === 0 ? (
            <EmptyState
              title="Справочник готовой продукции пуст"
              text="Когда в меню появятся блюда, здесь отобразится их доступность"
            />
          ) : stoppedCount === 0 && !showAllWhenNoneStopped ? (
            <EmptyState
              title="Все блюда доступны"
              text="В стоп-листе сейчас пусто — ингредиентов хватает для каждой позиции меню"
            >
              <Button variant="outline" onClick={() => setShowAllWhenNoneStopped(true)}>
                Показать таблицу всех блюд ({data.length})
              </Button>
            </EmptyState>
          ) : (
            <>
              {/* Мобильные карточки */}
              <Flex display={{ base: "flex", md: "none" }} direction="column" gap={3}>
                {rows.map((item) => (
                  <Box
                    key={item.goodId}
                    bg={item.stopped ? "expired.bg" : "surface"}
                    border="1px solid"
                    borderColor={item.stopped ? "expired.fg" : "line"}
                    borderRadius="md"
                    p={4}
                  >
                    <Flex justify="space-between" align="flex-start" gap={2} mb={2}>
                      <Box>
                        <Button
                          variant="link"
                          size="sm"
                          fontWeight={600}
                          color="ink"
                          whiteSpace="normal"
                          textAlign="left"
                          h="auto"
                          onClick={() => setInspectGoodId(item.goodId)}
                        >
                          {item.goodName}
                        </Button>
                        <Text fontSize="xs" color="muted" mt={0.5}>
                          {item.category} ·{" "}
                          <span className="tabular">{formatPrice(item.price)}</span> ·{" "}
                          <span className="tabular">
                            {item.portions} {plural(item.portions, PORTIONS)}
                          </span>
                        </Text>
                      </Box>

                      <Box
                        as="span"
                        display="inline-block"
                        px={2}
                        py={0.5}
                        fontSize="xs"
                        fontWeight={600}
                        borderRadius="sm"
                        border="1px solid"
                        bg={item.stopped ? "expired.bg" : "ok.bg"}
                        color={item.stopped ? "expired.fg" : "ok.fg"}
                        borderColor={item.stopped ? "expired.fg" : "ok.fg"}
                        whiteSpace="nowrap"
                        flexShrink={0}
                      >
                        {item.stopped ? "В стоп-листе" : "Доступно"}
                      </Box>
                    </Flex>

                    {item.shortages.length > 0 ? (
                      <UnorderedList spacing={1} ml={4} fontSize="xs" color="expired.fg" mt={2}>
                        {item.shortages.map((sh) => (
                          <ListItem key={sh.productName}>
                            <Box as="span" fontWeight={600}>
                              {sh.productName}
                            </Box>
                            : нужно{" "}
                            <span className="tabular">
                              {formatQty(sh.needed)} {sh.unit}
                            </span>
                            , доступно{" "}
                            <span className="tabular">
                              {formatQty(sh.available)} {sh.unit}
                            </span>
                          </ListItem>
                        ))}
                      </UnorderedList>
                    ) : item.stopped ? (
                      <Text fontSize="xs" color="expired.fg" mt={2}>
                        Не задан рецепт
                      </Text>
                    ) : (
                      <Text fontSize="xs" color="muted" mt={2}>
                        Все ингредиенты в наличии
                      </Text>
                    )}
                  </Box>
                ))}
              </Flex>

              {/* Десктопная таблица */}
              <TableContainer
                display={{ base: "none", md: "block" }}
                border="1px solid"
                borderColor="line"
                borderRadius="md"
                bg="surface"
              >
                <Table>
                  <Thead>
                    <Tr>
                      <Th>Блюдо</Th>
                      <Th isNumeric whiteSpace="nowrap">
                        Порций
                      </Th>
                      <Th whiteSpace="nowrap">Статус</Th>
                      <Th>Чего не хватает</Th>
                    </Tr>
                  </Thead>
                  <Tbody>
                    {rows.map((item) => (
                      <Tr
                        key={item.goodId}
                        bg={item.stopped ? "expired.bg" : undefined}
                      >
                        <Td>
                          <Button
                            variant="link"
                            size="sm"
                            fontWeight={600}
                            color="ink"
                            whiteSpace="normal"
                            textAlign="left"
                            h="auto"
                            onClick={() => setInspectGoodId(item.goodId)}
                          >
                            {item.goodName}
                          </Button>
                          <Text fontSize="xs" color="muted" mt={0.5}>
                            {item.category} ·{" "}
                            <span className="tabular">{formatPrice(item.price)}</span>
                          </Text>
                        </Td>
                        <Td isNumeric fontWeight={item.stopped ? 700 : 500} whiteSpace="nowrap">
                          {item.portions} {plural(item.portions, PORTIONS)}
                        </Td>
                        <Td>
                          <Box
                            as="span"
                            display="inline-block"
                            px={2}
                            py={0.5}
                            fontSize="xs"
                            fontWeight={600}
                            borderRadius="sm"
                            border="1px solid"
                            bg={item.stopped ? "expired.bg" : "ok.bg"}
                            color={item.stopped ? "expired.fg" : "ok.fg"}
                            borderColor={item.stopped ? "expired.fg" : "ok.fg"}
                            whiteSpace="nowrap"
                          >
                            {item.stopped ? "В стоп-листе" : "Доступно"}
                          </Box>
                        </Td>
                        <Td whiteSpace="normal">
                          {item.shortages.length > 0 ? (
                            <UnorderedList spacing={1} ml={4} fontSize="sm" color="expired.fg">
                              {item.shortages.map((sh) => (
                                <ListItem key={sh.productName}>
                                  <Box as="span" fontWeight={600}>
                                    {sh.productName}
                                  </Box>
                                  : нужно{" "}
                                  <span className="tabular">
                                    {formatQty(sh.needed)} {sh.unit}
                                  </span>
                                  , доступно{" "}
                                  <span className="tabular">
                                    {formatQty(sh.available)} {sh.unit}
                                  </span>
                                </ListItem>
                              ))}
                            </UnorderedList>
                          ) : item.stopped ? (
                            <Text fontSize="sm" color="expired.fg">
                              Не задан рецепт
                            </Text>
                          ) : (
                            <Text fontSize="sm" color="muted">
                              Все ингредиенты в наличии
                            </Text>
                          )}
                        </Td>
                      </Tr>
                    ))}
                  </Tbody>
                </Table>
              </TableContainer>
            </>
          )}
        </>
      )}

      <GoodRecipeModal
        goodId={inspectGoodId}
        onClose={() => setInspectGoodId(null)}
      />
    </Box>
  );
}
