import { Box, Button, Flex, Image, Link, Text } from "@chakra-ui/react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import logo from "../assets/logo.png";
import { useAuth } from "../context/AuthContext";

interface NavItem {
  to: string;
  label: string;
}

const warehouseItems: NavItem[] = [
  { to: "/supply", label: "Новая поставка" },
  { to: "/stock", label: "Остатки" },
  { to: "/batches", label: "Партии" },
];

const adminOrderItems: NavItem[] = [
  { to: "/orders", label: "Заказы" },
  { to: "/stoplist", label: "Стоп-лист" },
  { to: "/offers", label: "Горячие предложения" },
];

const userOrderItems: NavItem[] = [
  { to: "/orders", label: "Заказы" },
  { to: "/offers", label: "Горячие предложения" },
];

function SidebarNavLink({ item }: { item: NavItem }) {
  return (
    <Link
      as={NavLink}
      to={item.to}
      px={{ base: 3, md: 5 }}
      py={{ base: 2, md: 2.5 }}
      fontSize={{ base: "xs", md: "sm" }}
      whiteSpace="nowrap"
      color="ink"
      borderLeftWidth={{ base: 0, md: "3px" }}
      borderLeftColor="transparent"
      borderBottomWidth={{ base: "2px", md: 0 }}
      borderBottomColor="transparent"
      _hover={{ textDecoration: "none", bg: "paper" }}
      sx={{
        "&.active": {
          bg: "paper",
          fontWeight: 600,
          borderLeftColor: { base: "transparent", md: "brand.500" },
          borderBottomColor: { base: "brand.500", md: "transparent" },
        },
      }}
    >
      {item.label}
    </Link>
  );
}

export default function Layout() {
  const { user, isAdmin, logout } = useAuth();
  const navigate = useNavigate();

  const orderItems = isAdmin ? adminOrderItems : userOrderItems;
  const mobileItems = isAdmin ? [...orderItems, ...warehouseItems] : orderItems;

  function handleLogout() {
    logout();
    navigate("/login", { replace: true });
  }

  return (
    <Flex minH="100vh" direction={{ base: "column", md: "row" }}>
      <Box
        as="aside"
        w={{ base: "100%", md: "220px", xl: "260px" }}
        flexShrink={0}
        bg="surface"
        borderStyle="solid"
        borderColor="line"
        borderRightWidth={{ base: 0, md: "1px" }}
        borderBottomWidth={{ base: "1px", md: 0 }}
      >
        <Box px={5} py={4} borderBottom="1px solid" borderColor="line">
          <Image
            src={logo}
            alt="Пекарня Мякиш"
            w={{ base: "150px", md: "168px", xl: "188px" }}
            maxW="100%"
            h="auto"
            objectFit="contain"
            display="block"
            userSelect="none"
          />
          <Text fontSize="xs" color="muted" mt={2}>
            {isAdmin ? "Склад, заказы и доставка" : "Заказы и доставка на дом"}
          </Text>
        </Box>

        <Box as="nav" py={{ base: 0, md: 3 }}>
          {/* Мобильное меню с переносом строк, чтобы все пункты оставались видны */}
          <Flex
            display={{ base: "flex", md: "none" }}
            direction="row"
            wrap="wrap"
            px={2}
            py={1}
            gap={1}
          >
            {mobileItems.map((item) => (
              <SidebarNavLink key={item.to} item={item} />
            ))}
          </Flex>

          {/* Десктопное меню по группам */}
          <Box display={{ base: "none", md: "block" }}>
            {isAdmin && (
              <Box mb={3}>
                <Text
                  px={5}
                  pb={2}
                  fontSize="xs"
                  fontWeight={600}
                  letterSpacing="0.05em"
                  textTransform="uppercase"
                  color="muted"
                >
                  Склад
                </Text>
                <Flex direction="column">
                  {warehouseItems.map((item) => (
                    <SidebarNavLink key={item.to} item={item} />
                  ))}
                </Flex>
              </Box>
            )}

            <Box
              pt={isAdmin ? 3 : 0}
              borderTop={isAdmin ? "1px solid" : "none"}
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
                {isAdmin ? "Заказы и витрина" : "Личный кабинет"}
              </Text>
              <Flex direction="column">
                {orderItems.map((item) => (
                  <SidebarNavLink key={item.to} item={item} />
                ))}
              </Flex>
            </Box>
          </Box>
        </Box>
      </Box>

      <Flex flex="1" minW={0} direction="column">
        <Flex
          as="header"
          bg="surface"
          borderBottom="1px solid"
          borderColor="line"
          px={{ base: 4, md: 6, xl: 10 }}
          py={3}
          justify="flex-end"
          align="center"
          gap={3}
          wrap="wrap"
        >
          {user && (
            <>
              <Flex align="center" gap={2} wrap="wrap">
                <Text fontSize="sm" fontWeight={600}>
                  {user.name}
                </Text>
                <Box
                  as="span"
                  px={2}
                  py={0.5}
                  fontSize="xs"
                  fontWeight={600}
                  borderRadius="sm"
                  border="1px solid"
                  bg={isAdmin ? "brand.50" : "paper"}
                  color={isAdmin ? "brand.700" : "muted"}
                  borderColor={isAdmin ? "brand.300" : "line"}
                >
                  {isAdmin ? "Менеджер (ADMIN)" : "Клиент (USER)"}
                </Box>
              </Flex>
              <Button size="sm" variant="outline" onClick={handleLogout}>
                Выйти
              </Button>
            </>
          )}
        </Flex>

        <Box
          as="main"
          flex="1"
          px={{ base: 4, md: 6, xl: 10 }}
          py={{ base: 6, md: 8 }}
        >
          <Box maxW="1100px" mx="auto">
            <Outlet />
          </Box>
        </Box>
      </Flex>
    </Flex>
  );
}
