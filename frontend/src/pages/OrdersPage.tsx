import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Flex,
  Heading,
  Input,
  InputGroup,
  InputRightElement,
  Table,
  TableContainer,
  Tbody,
  Td,
  Text,
  Th,
  Thead,
  Tr,
} from "@chakra-ui/react";
import { ApiError, getOrders } from "../api";
import GoodRecipeModal from "../components/GoodRecipeModal";
import NewOrderModal from "../components/NewOrderModal";
import OrderDetailModal from "../components/OrderDetailModal";
import OrderStatusBadge, {
  ORDER_STATUS_CONFIG,
  ORDER_STATUS_LIST,
} from "../components/OrderStatusBadge";
import { EmptyState, ErrorState, LoadingState } from "../components/States";
import { useAuth } from "../context/AuthContext";
import type { Order, OrderStatus } from "../types/api";
import { formatDateTime, formatPrice } from "../utils";

interface OrdersLocationState {
  prefillGoodId?: number;
}

export default function OrdersPage() {
  const { user, isAdmin, isUser } = useAuth();
  const location = useLocation();
  const navigate = useNavigate();

  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<OrderStatus | "">("");

  const [orders, setOrders] = useState<Order[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<ApiError | null>(null);

  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [newOrderOpen, setNewOrderOpen] = useState(false);
  const [prefillGoodId, setPrefillGoodId] = useState<number | null>(null);
  const [inspectGoodId, setInspectGoodId] = useState<number | null>(null);
  const requestSeqRef = useRef(0);

  // Открытие формы заказа при переходе с экрана «Горячие предложения»
  useEffect(() => {
    const state = location.state as OrdersLocationState | null;
    if (typeof state?.prefillGoodId === "number") {
      setPrefillGoodId(state.prefillGoodId);
      setNewOrderOpen(true);
      navigate(location.pathname, { replace: true, state: null });
    }
  }, [location.pathname, location.state, navigate]);

  // Небольшая задержка при вводе поискового запроса
  useEffect(() => {
    const timer = window.setTimeout(() => {
      setDebouncedQuery(searchInput.trim());
    }, 250);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  const loadOrders = useCallback(() => {
    const seq = ++requestSeqRef.current;
    setLoading(true);
    setError(null);
    getOrders({ q: debouncedQuery || undefined, status: statusFilter || undefined })
      .then((res) => {
        if (seq === requestSeqRef.current) setOrders(res);
      })
      .catch((e) => {
        if (seq === requestSeqRef.current) {
          setError(e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка"));
        }
      })
      .finally(() => {
        if (seq === requestSeqRef.current) setLoading(false);
      });
  }, [debouncedQuery, statusFilter]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  // USER видит только свои заказы (фильтр по customerId на клиенте)
  const visibleOrders = useMemo(() => {
    if (!orders) return null;
    if (isUser && user?.customerId != null) {
      return orders.filter((o) => o.customerId === user.customerId);
    }
    return orders;
  }, [orders, isUser, user?.customerId]);

  const hasFilters = Boolean(debouncedQuery || statusFilter);

  function resetFilters() {
    setSearchInput("");
    setDebouncedQuery("");
    setStatusFilter("");
  }

  function handleCreatedOrder(created: Order) {
    setNewOrderOpen(false);
    setPrefillGoodId(null);
    setSelectedOrder(created);
    loadOrders();
  }

  function handleOrderUpdated(updated: Order) {
    setSelectedOrder(updated);
    loadOrders();
  }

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
            Заказы
          </Heading>
          <Text color="muted" mt={1}>
            {isAdmin
              ? "Управление заказами на доставку, статусами и составом"
              : "Ваши заказы на доставку и история их выполнения"}
          </Text>
        </Box>

        <Button
          onClick={() => {
            setPrefillGoodId(null);
            setNewOrderOpen(true);
          }}
          flexShrink={0}
        >
          + Новый заказ
        </Button>
      </Flex>

      {/* Поиск и фильтр по статусу */}
      <Box
        bg="surface"
        border="1px solid"
        borderColor="line"
        borderRadius="md"
        p={4}
        mb={6}
      >
        <Flex direction="column" gap={3}>
          <InputGroup maxW={{ base: "100%", md: "440px" }}>
            <Input
              value={searchInput}
              placeholder={
                isAdmin
                  ? "Поиск по номеру заказа, имени или телефону…"
                  : "Поиск по номеру заказа…"
              }
              onChange={(e) => setSearchInput(e.target.value)}
            />
            {searchInput && (
              <InputRightElement width="4.5rem">
                <Button
                  size="xs"
                  variant="ghost"
                  onClick={() => {
                    setSearchInput("");
                    setDebouncedQuery("");
                  }}
                >
                  Очистить
                </Button>
              </InputRightElement>
            )}
          </InputGroup>

          <Flex gap={2} wrap="wrap" align="center">
            <Text fontSize="xs" fontWeight={600} color="muted" mr={1}>
              Статус:
            </Text>
            <Button
              size="xs"
              variant={statusFilter === "" ? "solid" : "outline"}
              onClick={() => setStatusFilter("")}
            >
              Все
            </Button>
            {ORDER_STATUS_LIST.map((st) => (
              <Button
                key={st}
                size="xs"
                variant={statusFilter === st ? "solid" : "outline"}
                onClick={() => setStatusFilter(st)}
              >
                {ORDER_STATUS_CONFIG[st].label}
              </Button>
            ))}
          </Flex>
        </Flex>
      </Box>

      {loading && <LoadingState text="Загружаем заказы…" />}

      {!loading && error && (
        <ErrorState
          message={error.message}
          details={error.details}
          onRetry={loadOrders}
        />
      )}

      {!loading && !error && visibleOrders && visibleOrders.length === 0 && (
        <EmptyState
          title={hasFilters ? "Заказы не найдены" : "Заказов пока нет"}
          text={
            hasFilters
              ? "Попробуйте изменить строку поиска или выбрать другой статус"
              : "Оформите первый заказ на доставку"
          }
        >
          {hasFilters ? (
            <Button variant="outline" onClick={resetFilters}>
              Сбросить фильтры
            </Button>
          ) : (
            <Button
              onClick={() => {
                setPrefillGoodId(null);
                setNewOrderOpen(true);
              }}
            >
              Новый заказ
            </Button>
          )}
        </EmptyState>
      )}

      {!loading && !error && visibleOrders && visibleOrders.length > 0 && (
        <>
          {/* Мобильные карточки вместо широкой таблицы */}
          <Flex display={{ base: "flex", md: "none" }} direction="column" gap={3}>
            {visibleOrders.map((order) => (
              <Box
                key={order.id}
                bg="surface"
                border="1px solid"
                borderColor="line"
                borderRadius="md"
                p={4}
                cursor="pointer"
                onClick={() => setSelectedOrder(order)}
              >
                <Flex justify="space-between" align="center" gap={2} mb={2} wrap="wrap">
                  <Text fontWeight={600} className="tabular">
                    {order.number}
                  </Text>
                  <OrderStatusBadge status={order.status} />
                </Flex>
                <Text fontSize="sm" mb={1}>
                  {order.customerName}
                </Text>
                <Flex justify="space-between" align="center" gap={2} mt={3} pt={2.5} borderTop="1px solid" borderColor="line">
                  <Box>
                    <Text fontSize="xs" color="muted" className="tabular">
                      {formatDateTime(order.createdAt)}
                    </Text>
                    <Text fontWeight={600} fontSize="sm" className="tabular">
                      {formatPrice(order.total)}
                    </Text>
                  </Box>
                  <Button
                    size="xs"
                    variant="outline"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedOrder(order);
                    }}
                  >
                    Открыть
                  </Button>
                </Flex>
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
                  <Th>Номер</Th>
                  <Th>Клиент</Th>
                  <Th>Статус</Th>
                  <Th isNumeric>Сумма</Th>
                  <Th>Дата</Th>
                  <Th textAlign="right">Действия</Th>
                </Tr>
              </Thead>
              <Tbody>
                {visibleOrders.map((order) => (
                  <Tr
                    key={order.id}
                    cursor="pointer"
                    _hover={{ bg: "paper" }}
                    onClick={() => setSelectedOrder(order)}
                  >
                    <Td fontWeight={600} whiteSpace="nowrap">
                      {order.number}
                    </Td>
                    <Td>{order.customerName}</Td>
                    <Td>
                      <OrderStatusBadge status={order.status} />
                    </Td>
                    <Td isNumeric fontWeight={600} whiteSpace="nowrap">
                      {formatPrice(order.total)}
                    </Td>
                    <Td whiteSpace={{ md: "normal", xl: "nowrap" }}>
                      {formatDateTime(order.createdAt)}
                    </Td>
                    <Td textAlign="right">
                      <Button
                        size="xs"
                        variant="outline"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedOrder(order);
                        }}
                      >
                        Открыть
                      </Button>
                    </Td>
                  </Tr>
                ))}
              </Tbody>
            </Table>
          </TableContainer>
        </>
      )}

      <NewOrderModal
        isOpen={newOrderOpen}
        prefillGoodId={prefillGoodId}
        onClose={() => {
          setNewOrderOpen(false);
          setPrefillGoodId(null);
        }}
        onCreated={handleCreatedOrder}
        onInspectGood={(id) => setInspectGoodId(id)}
      />

      <OrderDetailModal
        orderId={selectedOrder?.id ?? null}
        initialOrder={selectedOrder}
        onClose={() => setSelectedOrder(null)}
        onOrderUpdated={handleOrderUpdated}
        onInspectGood={(id) => setInspectGoodId(id)}
      />

      <GoodRecipeModal
        goodId={inspectGoodId}
        onClose={() => setInspectGoodId(null)}
      />
    </Box>
  );
}
