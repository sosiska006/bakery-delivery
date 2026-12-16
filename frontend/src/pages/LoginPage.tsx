import { useCallback, useEffect, useRef, useState } from "react";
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
import { ApiError, getCaptcha, login, register } from "../api";
import { ErrorState } from "../components/States";
import { useAuth } from "../context/AuthContext";
import type { CaptchaResponse } from "../types/api";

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

  // --- Капча (общая для обеих вкладок, обновляется при переключении и ошибках) ---
  const [captcha, setCaptcha] = useState<CaptchaResponse | null>(null);
  const [captchaAnswer, setCaptchaAnswer] = useState("");
  const [captchaLoading, setCaptchaLoading] = useState(false);
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const [captchaFieldError, setCaptchaFieldError] = useState<string | undefined>(undefined);
  const captchaSeqRef = useRef(0);

  const [apiError, setApiError] = useState<ApiError | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const loadCaptcha = useCallback(async () => {
    const seq = ++captchaSeqRef.current;
    setCaptchaLoading(true);
    setCaptchaError(null);
    setCaptchaFieldError(undefined);
    setCaptchaAnswer("");
    try {
      const next = await getCaptcha();
      if (seq === captchaSeqRef.current) {
        setCaptcha(next);
      }
    } catch (e) {
      if (seq === captchaSeqRef.current) {
        setCaptcha(null);
        setCaptchaError(
          e instanceof ApiError && e.status === 0
            ? "Не удалось загрузить капчу: нет связи с сервером."
            : "Не удалось загрузить капчу. Попробуйте ещё раз."
        );
      }
    } finally {
      if (seq === captchaSeqRef.current) {
        setCaptchaLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    if (!isAuthenticated) {
      void loadCaptcha();
    }
  }, [isAuthenticated, loadCaptcha]);

  if (isAuthenticated) {
    const requested = state?.from?.pathname;
    const canVisit =
      requested &&
      requested !== "/login" &&
      (!isUser || !ADMIN_ROUTES.has(requested));
    return <Navigate to={canVisit ? requested : "/orders"} replace />;
  }

  function switchMode(next: Mode) {
    if (next === mode) return;
    setMode(next);
    setApiError(null);
    setLoginErrors({});
    setRegErrors({});
    void loadCaptcha();
  }

  function navigateAfterAuth(role: "ADMIN" | "USER") {
    const requested = state?.from?.pathname;
    const canVisit =
      requested &&
      requested !== "/login" &&
      (role === "ADMIN" || !ADMIN_ROUTES.has(requested));
    navigate(canVisit ? requested : "/orders", { replace: true });
  }

  function validateCaptchaInput(): {
    error?: string;
    validCaptcha?: CaptchaResponse;
    answer?: string;
  } {
    if (!captcha) {
      return {
        error: captchaLoading
          ? "Дождитесь загрузки капчи"
          : "Капча не загружена — нажмите «Другая капча»",
      };
    }
    const ans = captchaAnswer.trim();
    if (!ans) {
      return { error: "Введите ответ на пример" };
    }
    if (!/^-?\d+$/.test(ans)) {
      return { error: "Введите целое число" };
    }
    return { validCaptcha: captcha, answer: ans };
  }

  async function handleLoginSubmit(ev: FormEvent) {
    ev.preventDefault();
    const errors: { phone?: string; password?: string } = {};
    if (!phone.trim()) errors.phone = "Укажите телефон";
    if (!password) errors.password = "Введите пароль";

    const capCheck = validateCaptchaInput();
    setLoginErrors(errors);
    setCaptchaFieldError(capCheck.error);
    setApiError(null);

    if (Object.keys(errors).length > 0 || !capCheck.validCaptcha || !capCheck.answer) {
      return;
    }

    setSubmitting(true);
    try {
      const session = await login({
        phone: phone.trim(),
        password,
        captchaId: capCheck.validCaptcha.id,
        captchaAnswer: capCheck.answer,
      });
      loginWithSession(session);
      navigateAfterAuth(session.role);
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка");
      setApiError(err);
      // Капча одноразовая и удаляется на сервере при любой проверке (400 / 401 / и т.д.)
      if (err.status >= 400) {
        void loadCaptcha();
      }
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

    const capCheck = validateCaptchaInput();
    setRegErrors(errors);
    setCaptchaFieldError(capCheck.error);
    setApiError(null);

    if (Object.keys(errors).length > 0 || !capCheck.validCaptcha || !capCheck.answer) {
      return;
    }

    setSubmitting(true);
    try {
      const session = await register({
        fullName: trimmedName,
        phone: trimmedPhone,
        ...(trimmedEmail ? { email: trimmedEmail } : {}),
        ...(trimmedAddress ? { address: trimmedAddress } : {}),
        password: regPassword,
        captchaId: capCheck.validCaptcha.id,
        captchaAnswer: capCheck.answer,
      });
      loginWithSession(session);
      navigateAfterAuth(session.role);
    } catch (e) {
      const err = e instanceof ApiError ? e : new ApiError(0, "Неожиданная ошибка");
      setApiError(err);
      // Капча одноразовая и сгорает даже при 409 (дубликат телефона) или 400
      if (err.status >= 400) {
        void loadCaptcha();
      }
    } finally {
      setSubmitting(false);
    }
  }

  const captchaControl = (
    <FormControl isInvalid={!!captchaFieldError} isRequired>
      <FormLabel>Капча</FormLabel>
      <Flex
        align="center"
        justify="space-between"
        gap={2}
        mb={2}
        px={3}
        py={2}
        bg="paper"
        border="1px solid"
        borderColor="line"
        borderRadius="md"
        wrap="wrap"
      >
        <Text fontWeight={600} fontSize="sm" className="tabular">
          {captchaLoading && !captcha
            ? "Загрузка…"
            : captcha
            ? captcha.question
            : "Пример не загружен"}
        </Text>
        <Button
          size="xs"
          variant="outline"
          type="button"
          onClick={() => void loadCaptcha()}
          isLoading={captchaLoading}
          isDisabled={submitting}
        >
          Другая капча
        </Button>
      </Flex>
      <Input
        value={captchaAnswer}
        placeholder="Ответ"
        inputMode="numeric"
        autoComplete="off"
        isDisabled={submitting}
        onChange={(e) => {
          setCaptchaAnswer(e.target.value);
          setCaptchaFieldError(undefined);
        }}
      />
      <FormErrorMessage>{captchaFieldError}</FormErrorMessage>
      {captchaError && !captchaFieldError && (
        <Text color="expired.fg" fontSize="xs" mt={1.5}>
          {captchaError}
        </Text>
      )}
    </FormControl>
  );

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

                {captchaControl}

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

                {captchaControl}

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
