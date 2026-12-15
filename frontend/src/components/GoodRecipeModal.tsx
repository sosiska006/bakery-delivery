import { useEffect, useState } from "react";
import {
  Box,
  Button,
  Flex,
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
import { ApiError, getGood } from "../api";
import type { Good } from "../types/api";
import { formatPrice, formatQty } from "../utils";
import { EmptyState, ErrorState, LoadingState } from "./States";

interface Props {
  goodId: number | null;
  onClose: () => void;
}

export default function GoodRecipeModal({ goodId, onClose }: Props) {
  const [good, setGood] = useState<Good | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const [reloadTick, setReloadTick] = useState(0);

  useEffect(() => {
    if (goodId === null) {
      setGood(null);
      setError(null);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setError(null);
    getGood(goodId)
      .then((res) => {
        if (!cancelled) setGood(res);
      })
      .catch((e) => {
        if (!cancelled) {
          setError(e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка"));
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [goodId, reloadTick]);

  return (
    <Modal isOpen={goodId !== null} onClose={onClose} size="lg" isCentered>
      <ModalOverlay bg="blackAlpha.400" />
      <ModalContent bg="surface" border="1px solid" borderColor="line" borderRadius="md" mx={4}>
        <ModalHeader fontFamily="heading" borderBottom="1px solid" borderColor="line" pr={10}>
          {good ? good.name : "Карточка блюда"}
        </ModalHeader>
        <ModalCloseButton />

        <ModalBody py={5}>
          {loading && <LoadingState text="Загружаем состав блюда…" />}

          {!loading && error && (
            <ErrorState
              message={error.message}
              details={error.details}
              onRetry={() => setReloadTick((t) => t + 1)}
            />
          )}

          {!loading && !error && good && (
            <Box>
              <Flex
                justify="space-between"
                align="center"
                wrap="wrap"
                gap={2}
                mb={4}
                p={3}
                bg="paper"
                border="1px solid"
                borderColor="line"
                borderRadius="md"
              >
                <Box>
                  <Text fontSize="xs" textTransform="uppercase" color="muted" fontWeight={600}>
                    Категория
                  </Text>
                  <Text fontSize="sm" fontWeight={500}>
                    {good.category}
                  </Text>
                </Box>
                <Box textAlign={{ base: "left", sm: "right" }}>
                  <Text fontSize="xs" textTransform="uppercase" color="muted" fontWeight={600}>
                    Цена за порцию
                  </Text>
                  <Text className="tabular" fontFamily="heading" fontSize="lg" fontWeight={600}>
                    {formatPrice(good.price)}
                  </Text>
                </Box>
              </Flex>

              <Text
                fontSize="xs"
                fontWeight={600}
                textTransform="uppercase"
                letterSpacing="0.05em"
                color="muted"
                mb={2}
              >
                Состав (рецептура на 1 порцию)
              </Text>

              {good.recipe.length === 0 ? (
                <EmptyState title="Рецепт не указан" text="Для этого блюда пока нет ингредиентов" />
              ) : (
                <TableContainer border="1px solid" borderColor="line" borderRadius="md">
                  <Table size="sm">
                    <Thead>
                      <Tr>
                        <Th>Ингредиент</Th>
                        <Th isNumeric>Количество</Th>
                      </Tr>
                    </Thead>
                    <Tbody>
                      {good.recipe.map((r) => (
                        <Tr key={r.productId}>
                          <Td fontWeight={500}>{r.productName}</Td>
                          <Td isNumeric>
                            {formatQty(r.quantity)} {r.unit}
                          </Td>
                        </Tr>
                      ))}
                    </Tbody>
                  </Table>
                </TableContainer>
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
  );
}
