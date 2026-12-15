import { useState } from "react";
import type { FormEvent } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import {
  Box,
  Button,
  Center,
  Flex,
  FormControl,
  FormErrorMessage,
  FormLabel,
  Heading,
  Input,
  Text,
} from "@chakra-ui/react";
import { ApiError, login, register } from "../api";
import { ErrorState } from "../components/States";
import { useAuth } from "../context/AuthContext";

type Mode = "login" | "register";

const ADMIN_ROUTES = new Set(["/supply", "/stock", "/batches", "/stoplist"]);

interface LoginLocationState {
  from?: { pathname?: string };
}

export default function LoginPage() {
  const { isAuthenticated, isUser, loginWithSession } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const state = location.state as LoginLocationState | null;

  const [mode, setMode] = useState<Mode>("login");

  // --- Поля входа ---
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [loginErrors, setLoginErrors] = useState<{ phone?: string; password?: string }>({});

  // --- Поля регистрации ---
  const [fullName, setFullName] = useState("");
  const [regPhone, setRegPhone] = useState("");
  const [email, setEmail] = useState("");
  const [address, setAddress] = useState("");
  const [regPassword, setRegPassword] = useState("");
  const [regErrors, setRegErrors] = useState<{
    fullName?: string;
    phone?: string;
    email?: string;
    address?: string;
    password?: string;
  }>({});

  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (isAuthenticated) {
    const requested = state?.from?.pathname;
    const canVisit =
      requested &&
      requested !== "/login" &&
      (!isUser || !ADMIN_ROUTES.has(requested));
    return <Navigate to={canVisit ? requested : "/orders"} replace />;
  }

  function switchMode(next: Mode) {
    setMode(next);
    setApiError(null);
    setLoginErrors({});
    setRegErrors({});
  }

  function navigateAfterAuth(role: "ADMIN" | "USER") {
    const requested = state?.from?.pathname;
    const canVisit =
      requested &&
      requested !== "/login" &&
      (role === "ADMIN" || !ADMIN_ROUTES.has(requested));
    navigate(canVisit ? requested : "/orders", { replace: true });
  }

  async function handleLoginSubmit(ev: FormEvent) {
    ev.preventDefault();
    const errors: { phone?: string; password?: string } = {};
    if (!phone.trim()) errors.phone = "Укажите телефон";
    if (!password) errors.password = "Введите пароль";
    setLoginErrors(errors);
    setApiError(null);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const session = await login({ phone: phone.trim(), password });
      loginWithSession(session);
      navigateAfterAuth(session.role);
    } catch (e) {
      setApiError(e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка"));
    } finally {
      setSubmitting(false);
    }
  }

  async function handleRegisterSubmit(ev: FormEvent) {
    ev.preventDefault();
    const errors: typeof regErrors = {};
    const trimmedName = fullName.trim();
    const trimmedPhone = regPhone.trim();
    const trimmedEmail = email.trim();
    const trimmedAddress = address.trim();

    if (!trimmedName) errors.fullName = "Укажите ФИО";
    else if (trimmedName.length > 120) errors.fullName = "Не больше 120 символов";

    if (!trimmedPhone) errors.phone = "Укажите телефон";
    else if (trimmedPhone.length > 20) errors.phone = "Не больше 20 символов";

    if (trimmedEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail)) {
      errors.email = "Укажите корректный email";
    } else if (trimmedEmail.length > 120) {
      errors.email = "Не больше 120 символов";
    }
    if (trimmedAddress.length > 255) errors.address = "Не больше 255 символов";

    if (!regPassword) errors.password = "Придумайте пароль";
    else if (regPassword.length < 6) errors.password = "Минимум 6 символов";
    else if (regPassword.length > 72) errors.password = "Не больше 72 символов";

    setRegErrors(errors);
    setApiError(null);
    if (Object.keys(errors).length > 0) return;

    setSubmitting(true);
    try {
      const session = await register({
        fullName: trimmedName,
        phone: trimmedPhone,
        ...(trimmedEmail ? { email: trimmedEmail } : {}),
        ...(trimmedAddress ? { address: trimmedAddress } : {}),
        password: regPassword,
      });
      loginWithSession(session);
      navigateAfterAuth(session.role);
    } catch (e) {
      setApiError(e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка"));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Center minH="100vh" bg="paper" px={4} py={8}>
      <Box w="100%" maxW="440px">
        <Box textAlign="center" mb={6}>
          <Heading as="h1" size="lg">
            Пекарня
          </Heading>
          <Text color="muted" fontSize="sm" mt={1}>
            Склад, заказы и доставка на дом
          </Text>
        </Box>

        <Box bg="surface" border="1px solid" borderColor="line" borderRadius="md" p={{ base: 5, md: 6 }}>
          <Flex gap={2} mb={6} pb={4} borderBottom="1px solid" borderColor="line">
            <Button
              flex={1}
              variant={mode === "login" ? "solid" : "outline"}
              onClick={() => switchMode("login")}
              type="button"
            >
              Вход
            </Button>
            <Button
              flex={1}
              variant={mode === "register" ? "solid" : "outline"}
              onClick={() => switchMode("register")}
              type="button"
            >
              Регистрация
            </Button>
          </Flex>

          {mode === "login" ? (
            <Box as="form" noValidate onSubmit={handleLoginSubmit}>
              <Flex direction="column" gap={4}>
                <FormControl isInvalid={!!loginErrors.phone} isRequired>
                  <FormLabel>Телефон</FormLabel>
                  <Input
                    value={phone}
                    placeholder="+7-900-000-00-00"
                    autoComplete="username"
                    onChange={(e) => {
                      setPhone(e.target.value);
                      setLoginErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
                  />
                  <FormErrorMessage>{loginErrors.phone}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={!!loginErrors.password} isRequired>
                  <FormLabel>Пароль</FormLabel>
                  <Input
                    type="password"
                    value={password}
                    placeholder="Введите пароль"
                    autoComplete="current-password"
                    onChange={(e) => {
                      setPassword(e.target.value);
                      setLoginErrors((prev) => ({ ...prev, password: undefined }));
                    }}
                  />
                  <FormErrorMessage>{loginErrors.password}</FormErrorMessage>
                </FormControl>

                <Button type="submit" isLoading={submitting} loadingText="Входим…" mt={1}>
                  Войти
                </Button>
              </Flex>

              {apiError && (
                <Box mt={4}>
                  <ErrorState
                    title="Не удалось войти"
                    message={apiError.message}
                    details={apiError.details}
                  />
                </Box>
              )}

              <Box mt={6} pt={4} borderTop="1px solid" borderColor="line">
                <Text
                  fontSize="xs"
                  fontWeight={600}
                  textTransform="uppercase"
                  letterSpacing="0.05em"
                  color="muted"
                  mb={2}
                >
                  Учебные учётные записи
                </Text>
                <Flex direction="column" gap={2}>
                  <Flex justify="space-between" align="center" gap={2} fontSize="xs">
                    <Box>
                      <Text fontWeight={600}>Менеджер (ADMIN)</Text>
                      <Text color="muted" className="tabular">
                        +7-900-000-00-00 / admin123
                      </Text>
                    </Box>
                    <Button
                      size="xs"
                      variant="outline"
                      type="button"
                      onClick={() => {
                        setPhone("+7-900-000-00-00");
                        setPassword("admin123");
                        setLoginErrors({});
                        setApiError(null);
                      }}
                    >
                      Подставить
                    </Button>
                  </Flex>

                  <Flex justify="space-between" align="center" gap={2} fontSize="xs">
                    <Box>
                      <Text fontWeight={600}>Клиент (USER)</Text>
                      <Text color="muted" className="tabular">
                        +7-900-101-01-01 / client123
                      </Text>
                    </Box>
                    <Button
                      size="xs"
                      variant="outline"
                      type="button"
                      onClick={() => {
                        setPhone("+7-900-101-01-01");
                        setPassword("client123");
                        setLoginErrors({});
                        setApiError(null);
                      }}
                    >
                      Подставить
                    </Button>
                  </Flex>
                </Flex>
              </Box>
            </Box>
          ) : (
            <Box as="form" noValidate onSubmit={handleRegisterSubmit}>
              <Flex direction="column" gap={3.5}>
                <FormControl isInvalid={!!regErrors.fullName} isRequired>
                  <FormLabel>ФИО</FormLabel>
                  <Input
                    value={fullName}
                    maxLength={120}
                    placeholder="Иванов Иван Иванович"
                    onChange={(e) => {
                      setFullName(e.target.value);
                      setRegErrors((prev) => ({ ...prev, fullName: undefined }));
                    }}
                  />
                  <FormErrorMessage>{regErrors.fullName}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={!!regErrors.phone} isRequired>
                  <FormLabel>Телефон</FormLabel>
                  <Input
                    value={regPhone}
                    maxLength={20}
                    placeholder="+7-900-777-77-77"
                    onChange={(e) => {
                      setRegPhone(e.target.value);
                      setRegErrors((prev) => ({ ...prev, phone: undefined }));
                    }}
                  />
                  <FormErrorMessage>{regErrors.phone}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={!!regErrors.email}>
                  <FormLabel>Email</FormLabel>
                  <Input
                    type="email"
                    value={email}
                    maxLength={120}
                    placeholder="client@example.ru (необязательно)"
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setRegErrors((prev) => ({ ...prev, email: undefined }));
                    }}
                  />
                  <FormErrorMessage>{regErrors.email}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={!!regErrors.address}>
                  <FormLabel>Адрес доставки</FormLabel>
                  <Input
                    value={address}
                    maxLength={255}
                    placeholder="г. Ростов-на-Дону, ул. Садовая, 12"
                    onChange={(e) => {
                      setAddress(e.target.value);
                      setRegErrors((prev) => ({ ...prev, address: undefined }));
                    }}
                  />
                  <FormErrorMessage>{regErrors.address}</FormErrorMessage>
                </FormControl>

                <FormControl isInvalid={!!regErrors.password} isRequired>
                  <FormLabel>Пароль</FormLabel>
                  <Input
                    type="password"
                    value={regPassword}
                    maxLength={72}
                    placeholder="Минимум 6 символов"
                    autoComplete="new-password"
                    onChange={(e) => {
                      setRegPassword(e.target.value);
                      setRegErrors((prev) => ({ ...prev, password: undefined }));
                    }}
                  />
                  <FormErrorMessage>{regErrors.password}</FormErrorMessage>
                </FormControl>

                <Button type="submit" isLoading={submitting} loadingText="Регистрируем…" mt={1}>
                  Зарегистрироваться
                </Button>
              </Flex>

              {apiError && (
                <Box mt={4}>
                  <ErrorState
                    title="Не удалось зарегистрироваться"
                    message={apiError.message}
                    details={apiError.details}
                  />
                </Box>
              )}
            </Box>
          )}
        </Box>
      </Box>
    </Center>
  );
}
