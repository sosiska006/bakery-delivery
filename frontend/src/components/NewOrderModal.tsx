import { useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  Box,
  Button,
  Flex,
  FormControl,
  FormErrorMessage,
  FormLabel,
  Grid,
  Input,
  Modal,
  ModalBody,
  ModalCloseButton,
  ModalContent,
  ModalFooter,
  ModalHeader,
  ModalOverlay,
  Select,
  Text,
} from "@chakra-ui/react";
import { ApiError, createOrder, getCustomer, getCustomers, getGoods, getStopList } from "../api";
import { useAuth } from "../context/AuthContext";
import type { Customer, Good, Order, OrderRequest, StopListItem } from "../types/api";
import { formatPrice, formatQty } from "../utils";
import { EmptyState, ErrorState, LoadingState } from "./States";

interface ItemForm {
  key: number;
  goodId: string;
  quantity: string;
}

interface ItemErrors {
  goodId?: string;
  quantity?: string;
}

interface Props {
  isOpen: boolean;
  prefillGoodId?: number | null;
  onClose: () => void;
  onCreated: (order: Order) => void;
  onInspectGood: (goodId: number) => void;
}

function parseQty(raw: string): number | null {
  const trimmed = raw.trim();
  if (!/^\d+([.,]\d{1,3})?$/.test(trimmed)) return null;
  const n = parseFloat(trimmed.replace(",", "."));
  return Number.isFinite(n) ? n : null;
}

function validateOrder(
  number: string,
  customerId: string,
  deliveryAddress: string,
  items: ItemForm[]
) {
  const n = number.trim();
  const numberError = !n
    ? "Укажите номер заказа"
    : n.length > 30
    ? "Не больше 30 символов"
    : undefined;

  const customerError = !customerId ? "Выберите клиента" : undefined;
  const addressError =
    deliveryAddress.trim().length > 255 ? "Не больше 255 символов" : undefined;

  const itemErrors: Record<number, ItemErrors> = {};
  const seenGoods = new Set<string>();

  items.forEach((it) => {
    const e: ItemErrors = {};
    if (!it.goodId) {
      e.goodId = "Выберите блюдо";
    } else if (seenGoods.has(it.goodId)) {
      e.goodId = "Это блюдо уже добавлено в заказ";
    } else {
      seenGoods.add(it.goodId);
    }

    const q = it.quantity.trim();
    const parsed = parseQty(q);
    if (!q) {
      e.quantity = "Укажите количество";
    } else if (parsed === null) {
      e.quantity = "Число, до 3 знаков после запятой";
    } else if (parsed < 0.001) {
      e.quantity = "Не меньше 0,001";
    }

    if (Object.keys(e).length > 0) itemErrors[it.key] = e;
  });

  return {
    numberError,
    customerError,
    addressError,
    itemErrors,
    ok:
      !numberError &&
      !customerError &&
      !addressError &&
      Object.keys(itemErrors).length === 0,
  };
}

export default function NewOrderModal({
  isOpen,
  prefillGoodId,
  onClose,
  onCreated,
  onInspectGood,
}: Props) {
  const { user, isAdmin, isUser } = useAuth();
  const keyCounter = useRef(1);
  const newItem = (goodId = ""): ItemForm => ({
    key: keyCounter.current++,
    goodId,
    quantity: "1",
  });

  const [goods, setGoods] = useState<Good[]>([]);
  const [customers, setCustomers] = useState<Customer[]>([]);
  const [stopList, setStopList] = useState<StopListItem[]>([]);
  const [dataLoading, setDataLoading] = useState(false);
  const [dataError, setDataError] = useState<ApiError | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [number, setNumber] = useState("");
  const [customerId, setCustomerId] = useState("");
  const [deliveryAddress, setDeliveryAddress] = useState("");
  const [items, setItems] = useState<ItemForm[]>([]);

  const [numberError, setNumberError] = useState<string | undefined>();
  const [customerError, setCustomerError] = useState<string | undefined>();
  const [addressError, setAddressError] = useState<string | undefined>();
  const [itemErrors, setItemErrors] = useState<Record<number, ItemErrors>>({});
  const [submitError, setSubmitError] = useState<ApiError | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const errorBoxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (submitError) {
      errorBoxRef.current?.scrollIntoView({ behavior: "smooth", block: "nearest" });
    }
  }, [submitError]);

  // Сброс формы при каждом открытии модалки
  useEffect(() => {
    if (!isOpen) return;

    setNumber(`ORD-${Date.now()}`);
    setCustomerId(isUser && user?.customerId != null ? String(user.customerId) : "");
    setDeliveryAddress("");
    setItems([newItem(prefillGoodId ? String(prefillGoodId) : "")]);
    setNumberError(undefined);
    setCustomerError(undefined);
    setAddressError(undefined);
    setItemErrors({});
    setSubmitError(null);
  }, [isOpen, isUser, user?.customerId, prefillGoodId]);

  // Загрузка справочников при открытии
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setDataLoading(true);
    setDataError(null);

    const loadCustomers = isAdmin
      ? getCustomers()
      : user?.customerId != null
      ? getCustomer(user.customerId).then((c) => [c])
      : Promise.resolve<Customer[]>([]);

    Promise.all([getGoods(), loadCustomers, getStopList().catch(() => [] as StopListItem[])])
      .then(([goodsData, customersData, stopListData]) => {
        if (cancelled) return;
        setGoods(goodsData);
        setCustomers(customersData);
        setStopList(stopListData);

        if (isUser && customersData.length > 0) {
          setCustomerId(String(customersData[0].id));
          setDeliveryAddress(customersData[0].address ?? "");
        }
      })
      .catch((e) => {
        if (!cancelled) {
          setDataError(e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка"));
        }
      })
      .finally(() => {
        if (!cancelled) setDataLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [isOpen, isAdmin, isUser, user?.customerId, reloadTick]);

  const stopMap = useMemo(() => {
    const map = new Map<number, StopListItem>();
    stopList.forEach((s) => map.set(s.goodId, s));
    return map;
  }, [stopList]);

  const selectedCustomer = useMemo(
    () => customers.find((c) => String(c.id) === customerId) ?? null,
    [customers, customerId]
  );

  const estimatedTotal = useMemo(() => {
    return items.reduce((sum, it) => {
      const good = goods.find((g) => String(g.id) === it.goodId);
      const qty = parseQty(it.quantity);
      if (!good || qty === null) return sum;
      return sum + good.price * qty;
    }, 0);
  }, [items, goods]);

  function handleCustomerChange(nextId: string) {
    const prevCustomer = customers.find((c) => String(c.id) === customerId);
    const nextCustomer = customers.find((c) => String(c.id) === nextId);

    setCustomerId(nextId);
    setCustomerError(undefined);

    const prevDefault = prevCustomer?.address ?? "";
    if (!deliveryAddress.trim() || deliveryAddress === prevDefault) {
      setDeliveryAddress(nextCustomer?.address ?? "");
      setAddressError(undefined);
    }
  }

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

  async function handleSubmit(ev: FormEvent) {
    ev.preventDefault();
    const v = validateOrder(number, customerId, deliveryAddress, items);
    setNumberError(v.numberError);
    setCustomerError(v.customerError);
    setAddressError(v.addressError);
    setItemErrors(v.itemErrors);
    setSubmitError(null);
    if (!v.ok) return;

    const trimmedAddress = deliveryAddress.trim();
    const payload: OrderRequest = {
      number: number.trim(),
      customerId: Number(customerId),
      ...(trimmedAddress ? { deliveryAddress: trimmedAddress } : {}),
      items: items.map((it) => ({
        goodId: Number(it.goodId),
        quantity: parseQty(it.quantity) ?? 0,
      })),
    };

    setSubmitting(true);
    try {
      const created = await createOrder(payload);
      onCreated(created);
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка");
      setSubmitError(err);
      if (err.status === 409 && err.message.toLowerCase().includes("номер")) {
        setNumberError("Измените номер заказа");
      }
    } finally {
      setSubmitting(false);
    }
  }

  const chosenGoodIds = new Set(items.map((it) => it.goodId).filter(Boolean));

  return (
    <Modal isOpen={isOpen} onClose={onClose} size="3xl" scrollBehavior="inside">
      <ModalOverlay bg="blackAlpha.400" />
      <ModalContent bg="surface" border="1px solid" borderColor="line" borderRadius="md" mx={4}>
        <ModalHeader fontFamily="heading" borderBottom="1px solid" borderColor="line" pr={10}>
          Новый заказ
        </ModalHeader>
        <ModalCloseButton />

        <ModalBody py={5}>
          {dataLoading && <LoadingState text="Загружаем блюда и данные клиента…" />}

          {!dataLoading && dataError && (
            <ErrorState
              message={dataError.message}
              details={dataError.details}
              onRetry={() => setReloadTick((t) => t + 1)}
            />
          )}

          {!dataLoading && !dataError && goods.length === 0 && (
            <EmptyState
              title="Справочник блюд пуст"
              text="Без готовой продукции заказ оформить нельзя"
            />
          )}

          {!dataLoading && !dataError && goods.length > 0 && (
            <Box as="form" id="new-order-form" noValidate onSubmit={handleSubmit}>
              <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={4} mb={5}>
                <FormControl isInvalid={!!numberError} isRequired>
                  <FormLabel>Номер заказа</FormLabel>
                  <Input
                    value={number}
                    maxLength={30}
                    placeholder="ORD-100"
                    onChange={(e) => {
                      setNumber(e.target.value);
                      setNumberError(undefined);
                    }}
                  />
                  <FormErrorMessage>{numberError}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={!!customerError} isRequired>
                  <FormLabel>Клиент</FormLabel>
                  {isAdmin ? (
                    <Select
                      placeholder="Выберите клиента"
                      value={customerId}
                      onChange={(e) => handleCustomerChange(e.target.value)}
                    >
                      {customers.map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.fullName} ({c.phone})
                        </option>
                      ))}
                    </Select>
                  ) : (
                    <Box
                      px={3}
                      py={2}
                      bg="paper"
                      border="1px solid"
                      borderColor="line"
                      borderRadius="md"
                      fontSize="sm"
                    >
                      <Text fontWeight={600}>{selectedCustomer?.fullName ?? user?.name}</Text>
                      {selectedCustomer && (
                        <Text fontSize="xs" color="muted" className="tabular">
                          {selectedCustomer.phone}
                        </Text>
                      )}
                    </Box>
                  )}
                  <FormErrorMessage>{customerError}</FormErrorMessage>
                </FormControl>
              </Grid>

              {isAdmin && selectedCustomer && (
                <Box
                  mb={5}
                  px={3}
                  py={2.5}
                  bg="paper"
                  border="1px solid"
                  borderColor="line"
                  borderRadius="md"
                  fontSize="xs"
                  color="muted"
                >
                  <Flex gap={4} wrap="wrap">
                    <Text>
                      <Box as="span" fontWeight={600} color="ink">
                        Телефон:
                      </Box>{" "}
                      <span className="tabular">{selectedCustomer.phone}</span>
                    </Text>
                    {selectedCustomer.email && (
                      <Text>
                        <Box as="span" fontWeight={600} color="ink">
                          Email:
                        </Box>{" "}
                        {selectedCustomer.email}
                      </Text>
                    )}
                    {selectedCustomer.address && (
                      <Text>
                        <Box as="span" fontWeight={600} color="ink">
                          Адрес по умолчанию:
                        </Box>{" "}
                        {selectedCustomer.address}
                      </Text>
                    )}
                  </Flex>
                </Box>
              )}

              <FormControl isInvalid={!!addressError} mb={6}>
                <FormLabel>Адрес доставки</FormLabel>
                <Input
                  value={deliveryAddress}
                  maxLength={255}
                  placeholder="Если оставить пустым, подставится адрес клиента"
                  onChange={(e) => {
                    setDeliveryAddress(e.target.value);
                    setAddressError(undefined);
                  }}
                />
                <FormErrorMessage>{addressError}</FormErrorMessage>
              </FormControl>

              <Text
                fontSize="xs"
                fontWeight={600}
                textTransform="uppercase"
                letterSpacing="0.05em"
                color="muted"
                mb={3}
              >
                Позиции заказа
              </Text>

              <Flex direction="column" gap={4}>
                {items.map((it, index) => {
                  const errs = itemErrors[it.key] ?? {};
                  const good = goods.find((g) => String(g.id) === it.goodId);
                  const stopInfo = good ? stopMap.get(good.id) : undefined;
                  const parsedQty = parseQty(it.quantity);
                  const lineSum =
                    good && parsedQty !== null ? good.price * parsedQty : null;

                  return (
                    <Box
                      key={it.key}
                      pb={4}
                      borderBottom="1px solid"
                      borderColor="line"
                    >
                      <Grid
                        templateColumns={{ base: "1fr", md: "2fr 0.8fr 1.35fr auto" }}
                        gap={3}
                        alignItems="start"
                      >
                        <FormControl isInvalid={!!errs.goodId}>
                          <FormLabel>Блюдо</FormLabel>
                          <Select
                            placeholder="Выберите блюдо"
                            value={it.goodId}
                            onChange={(e) => updateItem(it.key, "goodId", e.target.value)}
                          >
                            {goods.map((g) => {
                              const alreadyPicked =
                                String(g.id) !== it.goodId &&
                                chosenGoodIds.has(String(g.id));
                              const s = stopMap.get(g.id);
                              const hint = s
                                ? s.stopped
                                  ? " — нет в наличии"
                                  : ` — доступно ${s.portions}`
                                : "";
                              return (
                                <option
                                  key={g.id}
                                  value={g.id}
                                  disabled={alreadyPicked}
                                >
                                  {g.name} ({formatPrice(g.price)}
                                  {hint})
                                </option>
                              );
                            })}
                          </Select>
                          <FormErrorMessage>{errs.goodId}</FormErrorMessage>
                        </FormControl>

                        <FormControl isInvalid={!!errs.quantity}>
                          <FormLabel>Количество</FormLabel>
                          <Input
                            inputMode="decimal"
                            placeholder="1"
                            value={it.quantity}
                            onChange={(e) => updateItem(it.key, "quantity", e.target.value)}
                          />
                          <FormErrorMessage>{errs.quantity}</FormErrorMessage>
                        </FormControl>

                        <Box>
                          <FormLabel>Цена и сумма</FormLabel>
                          <Box
                            px={3}
                            py={2}
                            bg="paper"
                            border="1px solid"
                            borderColor="line"
                            borderRadius="md"
                            fontSize="sm"
                            minH="40px"
                          >
                            {good ? (
                              <Flex justify="space-between" align="center" gap={2} wrap="wrap" className="tabular">
                                <Text color="muted" whiteSpace="nowrap">
                                  {formatPrice(good.price)}
                                </Text>
                                <Text fontWeight={600} whiteSpace="nowrap">
                                  {lineSum !== null ? formatPrice(lineSum) : "—"}
                                </Text>
                              </Flex>
                            ) : (
                              <Text color="muted">—</Text>
                            )}
                          </Box>
                        </Box>

                        <Button
                          variant="outline"
                          alignSelf={{ base: "stretch", md: "end" }}
                          onClick={() => removeItem(it.key)}
                          isDisabled={items.length === 1}
                          type="button"
                          aria-label={`Удалить позицию ${index + 1}`}
                        >
                          Удалить
                        </Button>
                      </Grid>

                      {good && (
                        <Flex mt={2} align="center" gap={3} wrap="wrap" fontSize="xs">
                          <Button
                            size="xs"
                            variant="ghost"
                            px={2}
                            type="button"
                            onClick={() => onInspectGood(good.id)}
                          >
                            Смотреть состав ({good.recipe.length} ингр.)
                          </Button>
                          {stopInfo?.stopped && (
                            <Text color="expired.fg" fontWeight={500}>
                              В стоп-листе
                              {stopInfo.shortages.length > 0
                                ? `: не хватает ${stopInfo.shortages
                                    .map(
                                      (sh) =>
                                        `${sh.productName} (нужно ${formatQty(sh.needed)} ${sh.unit}, есть ${formatQty(sh.available)} ${sh.unit})`
                                    )
                                    .join(", ")}`
                                : ""}
                            </Text>
                          )}
                        </Flex>
                      )}
                    </Box>
                  );
                })}
              </Flex>

              <Button
                variant="outline"
                mt={4}
                type="button"
                onClick={() => setItems((prev) => [...prev, newItem()])}
                isDisabled={items.length >= goods.length}
              >
                + Добавить позицию
              </Button>

              <Flex
                mt={5}
                p={4}
                bg="paper"
                border="1px solid"
                borderColor="line"
                borderRadius="md"
                justify="space-between"
                align="center"
                wrap="wrap"
                gap={2}
              >
                <Box>
                  <Text fontSize="sm" fontWeight={600}>
                    Примерная стоимость
                  </Text>
                  <Text fontSize="xs" color="muted">
                    Итоговую сумму и остатки ингредиентов рассчитывает и проверяет сервер
                  </Text>
                </Box>
                <Text
                  className="tabular"
                  fontFamily="heading"
                  fontSize="2xl"
                  fontWeight={600}
                >
                  {formatPrice(estimatedTotal)}
                </Text>
              </Flex>

              {submitError && (
                <Box mt={4} ref={errorBoxRef}>
                  <ErrorState
                    title="Заказ не оформлен"
                    message={submitError.message}
                    details={submitError.details}
                  />
                </Box>
              )}
            </Box>
          )}
        </ModalBody>

        <ModalFooter borderTop="1px solid" borderColor="line" gap={3}>
          <Button variant="outline" onClick={onClose} isDisabled={submitting}>
            Отмена
          </Button>
          {goods.length > 0 && !dataLoading && !dataError && (
            <Button
              type="submit"
              form="new-order-form"
              isLoading={submitting}
              loadingText="Оформляем…"
            >
              Оформить заказ
            </Button>
          )}
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
