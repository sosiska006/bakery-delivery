import { useEffect, useRef, useState } from "react";
import {
  Box,
  Button,
  Flex,
  FormControl,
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
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
} from "@chakra-ui/react";
import {
  ApiError,
  changeOrderStatus,
  getBatches,
  getCustomer,
  getOrder,
  getStock,
  getStopList,
} from "../api";
import { useAuth } from "../context/AuthContext";
import type { Customer, Order, OrderStatus } from "../types/api";
import { formatDateTime, formatPrice, formatQty } from "../utils";
import OrderStatusBadge, {
  ALLOWED_NEXT_STATUSES,
  ORDER_STATUS_CONFIG,
} from "./OrderStatusBadge";
import { ErrorState, LoadingState } from "./States";

interface Props {
  orderId: number | null;
  initialOrder?: Order | null;
  onClose: () => void;
  onOrderUpdated: (updated: Order) => void;
  onInspectGood: (goodId: number) => void;
}

export default function OrderDetailModal({
  orderId,
  initialOrder,
  onClose,
  onOrderUpdated,
  onInspectGood,
}: Props) {
  const { isAdmin, isUser } = useAuth();

  const [order, setOrder] = useState<Order | null>(initialOrder ?? null);
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState<ApiError | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  const [comment, setComment] = useState("");
  const [changingStatus, setChangingStatus] = useState(false);
  const [actionError, setActionError] = useState<ApiError | null>(null);
  const [cancelConfirmOpen, setCancelConfirmOpen] = useState(false);
  const initialOrderRef = useRef<Order | null>(initialOrder ?? null);
  initialOrderRef.current = initialOrder ?? null;

  useEffect(() => {
    if (orderId === null) {
      setOrder(null);
      setCustomer(null);
      setLoadError(null);
      setActionError(null);
      setComment("");
      setCancelConfirmOpen(false);
      return;
    }

    let cancelled = false;
    const init = initialOrderRef.current;
    setOrder(init && init.id === orderId ? init : null);
    setCustomer(null);
    setLoading(true);
    setLoadError(null);
    setActionError(null);
    setComment("");

    getOrder(orderId)
      .then((loaded) => {
        if (cancelled) return;
        setOrder(loaded);
        return getCustomer(loaded.customerId)
          .then((c) => {
            if (!cancelled) setCustomer(c);
          })
          .catch(() => {
            // Если карточка клиента не загрузилась, заказ всё равно отображаем
          });
      })
      .catch((e) => {
        if (!cancelled) {
          setLoadError(e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [orderId, reloadTick]);

  const allowedNext = order ? ALLOWED_NEXT_STATUSES[order.status] : [];
  const visibleActions: OrderStatus[] = isAdmin
    ? allowedNext
    : isUser
    ? allowedNext.filter((st) => st === "CANCELLED")
    : [];

  async function executeStatusChange(nextStatus: OrderStatus) {
    if (!order) return;
    setChangingStatus(true);
    setActionError(null);

    try {
      const trimmedComment = comment.trim();
      const updated = await changeOrderStatus(order.id, {
        status: nextStatus,
        ...(trimmedComment ? { comment: trimmedComment } : {}),
      });
      setOrder(updated);
      setComment("");
      setCancelConfirmOpen(false);
      onOrderUpdated(updated);

      // По брифу после смены статуса обновляем остатки, партии и стоп-лист
      void Promise.allSettled([getStock(), getBatches(), getStopList()]);
    } catch (e) {
      setCancelConfirmOpen(false);
      setActionError(e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка"));
    } finally {
      setChangingStatus(false);
    }
  }

  return (
    <>
      <Modal isOpen={orderId !== null} onClose={onClose} size="3xl" scrollBehavior="inside">
        <ModalOverlay bg="blackAlpha.400" />
        <ModalContent bg="surface" border="1px solid" borderColor="line" borderRadius="md" mx={4}>
          <ModalHeader borderBottom="1px solid" borderColor="line" pr={10}>
            <Flex align="center" gap={3} wrap="wrap">
              <Text fontFamily="heading">
                {order ? `Заказ ${order.number}` : "Карточка заказа"}
              </Text>
              {order && <OrderStatusBadge status={order.status} />}
            </Flex>
          </ModalHeader>
          <ModalCloseButton />

          <ModalBody py={5}>
            {loading && !order && <LoadingState text="Загружаем данные заказа…" />}

            {loadError && !order && (
              <ErrorState
                message={loadError.message}
                details={loadError.details}
                onRetry={() => setReloadTick((t) => t + 1)}
              />
            )}

            {order && (
              <Box>
                {/* Сводка заказа и клиент */}
                <Grid templateColumns={{ base: "1fr", md: "1fr 1fr" }} gap={4} mb={6}>
                  <Box
                    p={4}
                    bg="paper"
                    border="1px solid"
                    borderColor="line"
                    borderRadius="md"
                  >
                    <Text
                      fontSize="xs"
                      fontWeight={600}
                      textTransform="uppercase"
                      letterSpacing="0.05em"
                      color="muted"
                      mb={2}
                    >
                      Информация о заказе
                    </Text>
                    <Flex direction="column" gap={1.5} fontSize="sm">
                      <Text>
                        <Box as="span" color="muted">
                          Оформлен:
                        </Box>{" "}
                        <span className="tabular">{formatDateTime(order.createdAt)}</span>
                      </Text>
                      <Text>
                        <Box as="span" color="muted">
                          Адрес доставки:
                        </Box>{" "}
                        {order.deliveryAddress || "Не указан"}
                      </Text>
                      <Text pt={1}>
                        <Box as="span" color="muted">
                          Итого к оплате:
                        </Box>{" "}
                        <Box
                          as="span"
                          className="tabular"
                          fontFamily="heading"
                          fontSize="lg"
                          fontWeight={600}
                        >
                          {formatPrice(order.total)}
                        </Box>
                      </Text>
                    </Flex>
                  </Box>

                  <Box
                    p={4}
                    bg="paper"
                    border="1px solid"
                    borderColor="line"
                    borderRadius="md"
                  >
                    <Text
                      fontSize="xs"
                      fontWeight={600}
                      textTransform="uppercase"
                      letterSpacing="0.05em"
                      color="muted"
                      mb={2}
                    >
                      Карточка клиента
                    </Text>
                    <Flex direction="column" gap={1.5} fontSize="sm">
                      <Text fontWeight={600}>{customer?.fullName ?? order.customerName}</Text>
                      {customer ? (
                        <>
                          <Text>
                            <Box as="span" color="muted">
                              Телефон:
                            </Box>{" "}
                            <span className="tabular">{customer.phone}</span>
                          </Text>
                          {customer.email && (
                            <Text>
                              <Box as="span" color="muted">
                                Email:
                              </Box>{" "}
                              {customer.email}
                            </Text>
                          )}
                        </>
                      ) : (
                        <Text fontSize="xs" color="muted">
                          ID клиента: {order.customerId}
                        </Text>
                      )}
                    </Flex>
                  </Box>
                </Grid>

                {/* Позиции заказа */}
                <Text
                  fontSize="xs"
                  fontWeight={600}
                  textTransform="uppercase"
                  letterSpacing="0.05em"
                  color="muted"
                  mb={2}
                >
                  Позиции
                </Text>
                <TableContainer border="1px solid" borderColor="line" borderRadius="md" mb={6}>
                  <Table size="sm">
                    <Thead>
                      <Tr>
                        <Th>Блюдо</Th>
                        <Th isNumeric whiteSpace="nowrap">
                          Кол-во
                        </Th>
                        <Th isNumeric display={{ base: "none", sm: "table-cell" }} whiteSpace="nowrap">
                          Цена
                        </Th>
                        <Th isNumeric whiteSpace="nowrap">
                          Сумма
                        </Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {order.items.map((item) => (
                        <Tr key={item.goodId}>
                          <Td>
                            <Button
                              variant="link"
                              size="sm"
                              fontWeight={500}
                              color="brand.600"
                              whiteSpace="normal"
                              textAlign="left"
                              h="auto"
                              py={0.5}
                              lineHeight={1.3}
                              onClick={() => onInspectGood(item.goodId)}
                            >
                              {item.goodName}
                            </Button>
                            <Text
                              display={{ base: "block", sm: "none" }}
                              fontSize="xs"
                              color="muted"
                              className="tabular"
                              mt={0.5}
                            >
                              {formatPrice(item.price)} / шт.
                            </Text>
                          </Td>
                          <Td isNumeric whiteSpace="nowrap">
                            {formatQty(item.quantity)}
                          </Td>
                          <Td
                            isNumeric
                            display={{ base: "none", sm: "table-cell" }}
                            whiteSpace="nowrap"
                          >
                            {formatPrice(item.price)}
                          </Td>
                          <Td isNumeric fontWeight={600} whiteSpace="nowrap">
                            {formatPrice(item.price * item.quantity)}
                          </Td>
                        </Tr>
                      ))}
                      <Tr bg="paper">
                        <Td fontWeight={600}>Итого</Td>
                        <Td display={{ base: "none", sm: "table-cell" }} />
                        <Td />
                        <Td isNumeric fontWeight={700} whiteSpace="nowrap">
                          {formatPrice(order.total)}
                        </Td>
                      </Tr>
                    </Tbody>
                  </Table>
                </TableContainer>

                {/* Управление статусами */}
                {visibleActions.length > 0 && (
                  <Box
                    mb={6}
                    p={4}
                    bg="paper"
                    border="1px solid"
                    borderColor="line"
                    borderRadius="md"
                  >
                    <Text
                      fontSize="xs"
                      fontWeight={600}
                      textTransform="uppercase"
                      letterSpacing="0.05em"
                      color="muted"
                      mb={3}
                    >
                      {isAdmin ? "Смена статуса" : "Действия с заказом"}
                    </Text>

                    <FormControl mb={3}>
                      <FormLabel fontSize="xs" color="muted">
                        Комментарий (необязательно)
                      </FormLabel>
                      <Input
                        size="sm"
                        maxLength={255}
                        value={comment}
                        placeholder={
                          isAdmin
                            ? "Например: Подтверждён менеджером"
                            : "Причина отмены (необязательно)"
                        }
                        onChange={(e) => setComment(e.target.value)}
                      />
                    </FormControl>

                    <Flex gap={2.5} wrap="wrap">
                      {visibleActions.map((next) => {
                        const isCancel = next === "CANCELLED";
                        const label = ORDER_STATUS_CONFIG[next].actionLabel;
                        return (
                          <Button
                            key={next}
                            size="sm"
                            variant={isCancel ? "outline" : "solid"}
                            color={isCancel ? "expired.fg" : undefined}
                            borderColor={isCancel ? "expired.fg" : undefined}
                            _hover={
                              isCancel
                                ? { bg: "expired.bg", borderColor: "expired.fg" }
                                : undefined
                            }
                            isLoading={changingStatus}
                            onClick={() => {
                              if (isCancel) {
                                setCancelConfirmOpen(true);
                              } else {
                                void executeStatusChange(next);
                              }
                            }}
                          >
                            {label}
                          </Button>
                        );
                      })}
                    </Flex>

                    {actionError && (
                      <Box mt={3}>
                        <ErrorState
                          title="Не удалось изменить статус"
                          message={actionError.message}
                          details={actionError.details}
                        />
                      </Box>
                    )}
                  </Box>
                )}

                {/* История статусов вертикальной лентой */}
                <Text
                  fontSize="xs"
                  fontWeight={600}
                  textTransform="uppercase"
                  letterSpacing="0.05em"
                  color="muted"
                  mb={3}
                >
                  История статусов
                </Text>

                {loading && order.history.length === 0 ? (
                  <Text fontSize="sm" color="muted">
                    Загружаем историю статусов…
                  </Text>
                ) : order.history.length === 0 ? (
                  <Text fontSize="sm" color="muted">
                    История переходов пока отсутствует
                  </Text>
                ) : (
                  <Box pl={2}>
                    {order.history.map((entry, idx) => {
                      const isLast = idx === order.history.length - 1;
                      const colorToken =
                        ORDER_STATUS_CONFIG[entry.status]?.color ?? "orderNew";
                      return (
                        <Flex
                          key={`${entry.status}-${entry.changedAt}-${idx}`}
                          gap={3}
                          position="relative"
                          pb={isLast ? 0 : 4}
                        >
                          <Flex direction="column" align="center" w="16px" flexShrink={0}>
                            <Box
                              w="10px"
                              h="10px"
                              mt="5px"
                              borderRadius="full"
                              bg={`${colorToken}.fg`}
                              flexShrink={0}
                            />
                            {!isLast && (
                              <Box w="2px" flex="1" bg="line" mt={1} minH="20px" />
                            )}
                          </Flex>

                          <Box flex="1" pb={1}>
                            <Flex align="center" gap={2.5} wrap="wrap">
                              <OrderStatusBadge status={entry.status} />
                              <Text fontSize="xs" color="muted" className="tabular">
                                {formatDateTime(entry.changedAt)}
                              </Text>
                            </Flex>
                            {entry.comment && (
                              <Text fontSize="sm" mt={1}>
                                {entry.comment}
                              </Text>
                            )}
                          </Box>
                        </Flex>
                      );
                    })}
                  </Box>
                )}
              </Box>
            )}
          </ModalBody>

          <ModalFooter borderTop="1px solid" borderColor="line">
            <Button variant="outline" onClick={onClose}>
              Закрыть
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>

      {/* Модалка подтверждения отмены заказа */}
      <Modal
        isOpen={cancelConfirmOpen}
        onClose={() => !changingStatus && setCancelConfirmOpen(false)}
        isCentered
        size="md"
      >
        <ModalOverlay bg="blackAlpha.500" />
        <ModalContent bg="surface" border="1px solid" borderColor="line" borderRadius="md" mx={4}>
          <ModalHeader fontFamily="heading" borderBottom="1px solid" borderColor="line">
            Вернуть продукты на склад?
          </ModalHeader>
          <ModalCloseButton isDisabled={changingStatus} />

          <ModalBody py={4}>
            <Text fontSize="sm">
              Вы собираетесь отменить заказ{" "}
              <Box as="span" fontWeight={600}>
                {order?.number}
              </Box>
              .
            </Text>
            <Text fontSize="sm" color="muted" mt={2}>
              {order?.status === "COOKING"
                ? "Заказ сейчас готовится — после отмены списанные ингредиенты автоматически вернутся в те же партии на складе."
                : "Заказ ещё не перешёл на производство, но при отмене из производства продукты автоматически возвращаются в исходные партии."}
            </Text>
          </ModalBody>

          <ModalFooter borderTop="1px solid" borderColor="line" gap={3}>
            <Button
              variant="outline"
              onClick={() => setCancelConfirmOpen(false)}
              isDisabled={changingStatus}
            >
              Не отменять
            </Button>
            <Button
              bg="expired.fg"
              color="white"
              _hover={{ bg: "#991B1B" }}
              isLoading={changingStatus}
              loadingText="Отменяем…"
              onClick={() => void executeStatusChange("CANCELLED")}
            >
              Подтвердить отмену
            </Button>
          </ModalFooter>
        </ModalContent>
      </Modal>
    </>
  );
}
