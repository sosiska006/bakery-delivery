import { Box, Flex, Heading, Link, Text } from "@chakra-ui/react";
import { NavLink, Outlet } from "react-router-dom";

const activeItems = [
  { to: "/supply", label: "Новая поставка" },
  { to: "/stock", label: "Остатки" },
  { to: "/batches", label: "Партии" },
];

// Разделы следующих этапов: в меню есть, но пока не кликаются
const soonItems = ["Заказы", "Стоп-лист", "Горячие предложения"];

export default function Layout() {
  return (
    <Flex minH="100vh" direction={{ base: "column", md: "row" }}>
      <Box
        as="aside"
        w={{ base: "100%", md: "260px" }}
        flexShrink={0}
        bg="surface"
        borderStyle="solid"
        borderColor="line"
        borderRightWidth={{ base: 0, md: "1px" }}
        borderBottomWidth={{ base: "1px", md: 0 }}
      >
        <Box px={5} py={5} borderBottom="1px solid" borderColor="line">
          <Heading as="div" size="md">
            Пекарня
          </Heading>
          <Text fontSize="sm" color="muted" mt={1}>
            Склад и сроки годности
          </Text>
        </Box>

        <Box as="nav" py={3}>
          <Text
            px={5}
            pb={2}
            fontSize="xs"
            fontWeight={600}
            letterSpacing="0.05em"
            textTransform="uppercase"
            color="muted"
            display={{ base: "none", md: "block" }}
          >
            Склад
          </Text>

          <Flex
            direction={{ base: "row", md: "column" }}
            overflowX={{ base: "auto", md: "visible" }}
          >
            {activeItems.map((item) => (
              <Link
                key={item.to}
                as={NavLink}
                to={item.to}
                px={5}
                py={2.5}
                fontSize="sm"
                whiteSpace="nowrap"
                color="ink"
                borderLeft="3px solid transparent"
                _hover={{ textDecoration: "none", bg: "paper" }}
                sx={{
                  "&.active": {
                    bg: "paper",
                    fontWeight: 600,
                    borderLeftColor: "brand.500",
                  },
                }}
              >
                {item.label}
              </Link>
            ))}
          </Flex>

          <Box
            display={{ base: "none", md: "block" }}
            mt={3}
            pt={3}
            borderTop="1px solid"
            borderColor="line"
          >
            <Text
              px={5}
              pb={2}
              fontSize="xs"
              fontWeight={600}
              letterSpacing="0.05em"
              textTransform="uppercase"
              color="muted"
            >
              Скоро
            </Text>
            {soonItems.map((label) => (
              <Flex
                key={label}
                px={5}
                py={2.5}
                fontSize="sm"
                color="muted"
                cursor="not-allowed"
                justify="space-between"
                align="center"
                aria-disabled="true"
              >
                {label}
              </Flex>
            ))}
          </Box>
        </Box>
      </Box>

      <Box
        as="main"
        flex="1"
        minW={0}
        px={{ base: 4, md: 10 }}
        py={{ base: 6, md: 8 }}
      >
        <Box maxW="1100px" mx="auto">
          <Outlet />
        </Box>
      </Box>
    </Flex>
  );
}