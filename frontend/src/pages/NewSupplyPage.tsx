import { useRef, useState } from "react";
import type { FormEvent } from "react";
import { Link as RouterLink } from "react-router-dom";
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormErrorMessage,
  FormLabel,
  Grid,
  Heading,
  Input,
  InputGroup,
  InputRightAddon,
  Select,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
} from "@chakra-ui/react";
import { ApiError, createSupply, getProducts } from "../api";
import { EmptyState, ErrorState, LoadingState } from "../components/States";
import type { SupplyRequest, SupplyResponse } from "../types/api";
import { BATCHES, formatDate, formatDateTime, formatQty, plural, useRequest } from "../utils";

interface ItemForm {
  key: number;
  productId: string;
  quantity: string;
  shelfLifeDays: string;
}

interface ItemErrors {
  productId?: string;
  quantity?: string;
  shelfLifeDays?: string;
}

function validate(number: string, items: ItemForm[]) {
  const n = number.trim();
  const numberError = !n
    ? "Укажите номер поставки"
    : n.length > 30
    ? "Не больше 30 символов"
    : undefined;

  const itemErrors: Record<number, ItemErrors> = {};
  items.forEach((it) => {
    const e: ItemErrors = {};
    if (!it.productId) e.productId = "Выберите продукт";

    const q = it.quantity.trim();
    if (!q) e.quantity = "Укажите количество";
    else if (!/^\d+([.,]\d{1,3})?$/.test(q)) e.quantity = "Число, до 3 знаков после запятой";
    else if (parseFloat(q.replace(",", ".")) < 0.001) e.quantity = "Не меньше 0,001";

    const s = it.shelfLifeDays.trim();
    if (s && (!/^\d+$/.test(s) || Number(s) < 1)) e.shelfLifeDays = "Целое число больше 0";

    if (Object.keys(e).length > 0) itemErrors[it.key] = e;
  });

  return {
    numberError,
    itemErrors,
    ok: !numberError && Object.keys(itemErrors).length === 0,
  };
}

export default function NewSupplyPage() {
  const products = useRequest(getProducts);

  const keyCounter = useRef(1);
  const newItem = (): ItemForm => ({
    key: keyCounter.current++,
    productId: "",
    quantity: "",
    shelfLifeDays: "",
  });

  const [number, setNumber] = useState("");
  const [items, setItems] = useState<ItemForm[]>(() => [newItem()]);
  const [numberError, setNumberError] = useState<string | undefined>();
  const [itemErrors, setItemErrors] = useState<Record<number, ItemErrors>>({});
  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [result, setResult] = useState<SupplyResponse | null>(null);

  function updateItem(key: number, field: keyof Omit<ItemForm, "key">, value: string) {
    setItems((prev) => prev.map((it) => (it.key === key ? { ...it, [field]: value } : it)));
    setItemErrors((prev) => {
      if (!prev[key]?.[field]) return prev;
      return { ...prev, [key]: { ...prev[key], [field]: undefined } };
    });
  }

  function removeItem(key: number) {
    setItems((prev) => (prev.length > 1 ? prev.filter((it) => it.key !== key) : prev));
  }

  function reset() {
    setNumber("");
    setItems([newItem()]);
    setNumberError(undefined);
    setItemErrors({});
    setApiError(null);
    setResult(null);
  }

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    const v = validate(number, items);
    setNumberError(v.numberError);
    setItemErrors(v.itemErrors);
    setApiError(null);
    if (!v.ok) return;

    const payload: SupplyRequest = {
      number: number.trim(),
      items: items.map((it) => ({
        productId: Number(it.productId),
        quantity: parseFloat(it.quantity.replace(",", ".")),
        ...(it.shelfLifeDays.trim() ? { shelfLifeDays: Number(it.shelfLifeDays) } : {}),
      })),
    };

    setSubmitting(true);
    try {
      setResult(await createSupply(payload));
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка");
      setApiError(err);
      if (err.status === 409) setNumberError("Измените номер поставки");
    } finally {
      setSubmitting(false);
    }
  }

  const header = (
    <>
      <Heading as="h1" size="lg">
        Новая поставка
      </Heading>
      <Text color="muted" mt={1} mb={6}>
        Каждая позиция станет отдельной партией со своим сроком годности
      </Text>
    </>
  );

  // --- Результат: поставка принята ---
  if (result) {
    return (
      <Box>
        {header}
        <Box bg="surface" border="1px solid" borderColor="line" borderRadius="md">
          <Box
            px={5}
            py={4}
            bg="ok.bg"
            borderBottom="1px solid"
            borderColor="line"
            borderTopRadius="md"
          >
            <Text fontFamily="heading" fontSize="lg" fontWeight={600} color="ok.fg">
              Поставка {result.number} принята
            </Text>
            <Text className="tabular" fontSize="sm" color="ok.fg">
              Создано: {result.batches.length} {plural(result.batches.length, BATCHES)} ·{" "}
              {formatDateTime(result.createdAt)}
            </Text>
          </Box>

          <TableContainer>
            <Table>
              <Thead>
                <Tr>
                  <Th>Партия</Th>
                  <Th>Продукт</Th>
                  <Th isNumeric>Количество</Th>
                  <Th>Годен до</Th>
                </Tr>
              </Thead>
              <Tbody>
                {result.batches.map((b) => (
                  <Tr key={b.batchId}>
                    <Td>№{b.batchId}</Td>
                    <Td fontWeight={500}>{b.productName}</Td>
                    <Td isNumeric>
                      {formatQty(b.quantity)} {b.unit}
                    </Td>
                    <Td>{formatDate(b.expiresAt)}</Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>

          <Flex gap={3} p={4} wrap="wrap">
            <Button onClick={reset}>Принять ещё одну поставку</Button>
            <Button as={RouterLink} to="/batches" variant="outline">
              Смотреть все партии
            </Button>
          </Flex>
        </Box>
      </Box>
    );
  }

  // --- Загрузка справочника ---
  if (products.loading) {
    return (
      <Box>
        {header}
        <LoadingState text="Загружаем справочник продуктов…" />
      </Box>
    );
  }

  if (products.error) {
    return (
      <Box>
        {header}
        <ErrorState
          message={products.error.message}
          details={products.error.details}
          onRetry={products.reload}
        />
      </Box>
    );
  }

  const productList = products.data ?? [];
  if (productList.length === 0) {
    return (
      <Box>
        {header}
        <EmptyState
          title="Справочник продуктов пуст"
          text="Без продуктов поставку принять нельзя"
        />
      </Box>
    );
  }

  // --- Форма ---
  return (
    <Box>
      {header}

      <Box
        as="form"
        noValidate
        onSubmit={handleSubmit}
        bg="surface"
        border="1px solid"
        borderColor="line"
        borderRadius="md"
        p={{ base: 4, md: 6 }}
      >
        <FormControl isInvalid={!!numberError} maxW="320px" mb={6}>
          <FormLabel>Номер поставки</FormLabel>
          <Input
            value={number}
            maxLength={30}
            placeholder="SUP-001"
            onChange={(e) => {
              setNumber(e.target.value);
              setNumberError(undefined);
            }}
          />
          <FormErrorMessage>{numberError}</FormErrorMessage>
        </FormControl>

        <Heading as="h2" size="sm" mb={3}>
          Позиции
        </Heading>

        <Flex direction="column" gap={4}>
          {items.map((it, index) => {
            const errors = itemErrors[it.key] ?? {};
            const product = productList.find((p) => String(p.id) === it.productId);
            return (
              <Grid
                key={it.key}
                templateColumns={{ base: "1fr", md: "2fr 1.4fr 1.2fr auto" }}
                gap={3}
                alignItems="start"
                pb={4}
                borderBottom="1px solid"
                borderColor="line"
              >
                <FormControl isInvalid={!!errors.productId}>
                  <FormLabel>Продукт</FormLabel>
                  <Select
                    placeholder="Выберите продукт"
                    value={it.productId}
                    onChange={(e) => updateItem(it.key, "productId", e.target.value)}
                  >
                    {productList.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </Select>
                  <FormErrorMessage>{errors.productId}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={!!errors.quantity}>
                  <FormLabel>Количество</FormLabel>
                  <InputGroup>
                    <Input
                      inputMode="decimal"
                      placeholder="0"
                      value={it.quantity}
                      onChange={(e) => updateItem(it.key, "quantity", e.target.value)}
                    />
                    <InputRightAddon
                      bg="paper"
                      borderColor="line"
                      color="muted"
                      minW="3.5rem"
                      justifyContent="center"
                    >
                      {product?.unit ?? "—"}
                    </InputRightAddon>
                  </InputGroup>
                  <FormErrorMessage>{errors.quantity}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={!!errors.shelfLifeDays}>
                  <FormLabel>Срок хранения, дн.</FormLabel>
                  <Input
                    inputMode="numeric"
                    placeholder={product ? `по умолчанию ${product.shelfLifeDays}` : "необязательно"}
                    value={it.shelfLifeDays}
                    onChange={(e) => updateItem(it.key, "shelfLifeDays", e.target.value)}
                  />
                  <FormErrorMessage>{errors.shelfLifeDays}</FormErrorMessage>
                </FormControl>

                <Button
                  variant="outline"
                  alignSelf={{ base: "stretch", md: "end" }}
                  onClick={() => removeItem(it.key)}
                  isDisabled={items.length === 1}
                  aria-label={`Удалить позицию ${index + 1}`}
                >
                  Удалить
                </Button>
              </Grid>
            );
          })}
        </Flex>

        <Button variant="outline" mt={4} onClick={() => setItems((prev) => [...prev, newItem()])}>
          + Добавить позицию
        </Button>

        {apiError && (
          <Box mt={6}>
            <ErrorState
              title="Поставка не принята"
              message={apiError.message}
              details={apiError.details}
            />
          </Box>
        )}

        <Flex mt={6} pt={5} borderTop="1px solid" borderColor="line">
          <Button type="submit" isLoading={submitting} loadingText="Отправляем…">
            Принять поставку
          </Button>
        </Flex>
      </Box>
    </Box>
  );
}