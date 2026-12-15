import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Box, Button, Flex, Grid, Heading, Text } from "@chakra-ui/react";
import { getHotOffers } from "../api";
import GoodRecipeModal from "../components/GoodRecipeModal";
import { EmptyState, ErrorState, LoadingState } from "../components/States";
import { formatPrice, useRequest } from "../utils";

export default function HotOffersPage() {
  const { data, error, loading, reload } = useRequest(getHotOffers);
  const navigate = useNavigate();
  const [inspectGoodId, setInspectGoodId] = useState<number | null>(null);

  return (
    <Box>
      <Heading as="h1" size="lg">
        Горячие предложения
      </Heading>
      <Text color="muted" mt={1} mb={6}>
        Блюда, которые можно приготовить прямо сейчас с ингредиентами скорого срока годности
      </Text>

      {loading && <LoadingState text="Подбираем горячие предложения…" />}

      {!loading && error && (
        <ErrorState message={error.message} details={error.details} onRetry={reload} />
      )}

      {!loading && !error && data && data.length === 0 && (
        <EmptyState
          title="Сейчас срочных предложений нет"
          text="Блюда появятся здесь, когда в рецепте доступного изделия будет ингредиент со сроком годности не более 2 дней"
        />
      )}

      {!loading && !error && data && data.length > 0 && (
        <Grid templateColumns={{ base: "1fr", md: "repeat(2, 1fr)" }} gap={5}>
          {data.map((offer) => (
            <Flex
              key={offer.goodId}
              direction="column"
              justify="space-between"
              bg="surface"
              border="1px solid"
              borderColor="line"
              borderLeft="4px solid"
              borderLeftColor="brand.500"
              borderRadius="md"
              p={5}
              gap={4}
            >
              <Box>
                <Flex justify="space-between" align="center" wrap="wrap" gap={2} mb={3}>
                  <Flex align="center" gap={2} wrap="wrap">
                    <Box
                      as="span"
                      px={2}
                      py={0.5}
                      fontSize="xs"
                      fontWeight={600}
                      borderRadius="sm"
                      border="1px solid"
                      bg="brand.50"
                      color="brand.700"
                      borderColor="brand.400"
                    >
                      Горячее предложение
                    </Box>
                    <Text fontSize="xs" color="muted" fontWeight={500}>
                      {offer.category}
                    </Text>
                  </Flex>

                  <Box
                    as="span"
                    px={2}
                    py={0.5}
                    fontSize="xs"
                    fontWeight={600}
                    borderRadius="sm"
                    bg="paper"
                    border="1px solid"
                    borderColor="line"
                    color="muted"
                    className="tabular"
                  >
                    Приоритет {offer.priority}
                  </Box>
                </Flex>

                <Flex justify="space-between" align="baseline" gap={3} wrap="wrap">
                  <Heading as="h2" size="md">
                    {offer.goodName}
                  </Heading>
                  <Text
                    className="tabular"
                    fontFamily="heading"
                    fontSize="xl"
                    fontWeight={600}
                    color="brand.600"
                  >
                    {formatPrice(offer.price)}
                  </Text>
                </Flex>

                <Box
                  mt={3}
                  px={3}
                  py={2.5}
                  bg="expiring.bg"
                  border="1px solid"
                  borderColor="expiring.fg"
                  borderRadius="md"
                >
                  <Text fontSize="sm" fontWeight={500} color="expiring.fg">
                    {offer.reason}
                  </Text>
                </Box>

                {offer.expiringIngredients.length > 0 && (
                  <Box mt={3}>
                    <Text
                      fontSize="xs"
                      fontWeight={600}
                      textTransform="uppercase"
                      letterSpacing="0.05em"
                      color="muted"
                      mb={1.5}
                    >
                      Истекающие ингредиенты
                    </Text>
                    <Flex gap={2} wrap="wrap">
                      {offer.expiringIngredients.map((ing) => (
                        <Box
                          key={ing}
                          as="span"
                          px={2}
                          py={0.5}
                          fontSize="xs"
                          bg="paper"
                          border="1px solid"
                          borderColor="line"
                          borderRadius="sm"
                        >
                          {ing}
                        </Box>
                      ))}
                    </Flex>
                  </Box>
                )}
              </Box>

              <Flex gap={2.5} pt={3} borderTop="1px solid" borderColor="line" wrap="wrap">
                <Button
                  size="sm"
                  onClick={() =>
                    navigate("/orders", { state: { prefillGoodId: offer.goodId } })
                  }
                >
                  Оформить заказ
                </Button>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setInspectGoodId(offer.goodId)}
                >
                  Состав
                </Button>
              </Flex>
            </Flex>
          ))}
        </Grid>
      )}

      <GoodRecipeModal
        goodId={inspectGoodId}
        onClose={() => setInspectGoodId(null)}
      />
    </Box>
  );
}
