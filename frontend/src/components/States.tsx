import { Box, Button, Center, ListItem, Spinner, Text, UnorderedList } from "@chakra-ui/react";
import type { ReactNode } from "react";

export function LoadingState({ text = "Загружаем данные…" }: { text?: string }) {
  return (
    <Center py={16} flexDirection="column" gap={3}>
      <Spinner size="lg" color="brand.500" thickness="3px" />
      <Text color="muted" fontSize="sm">
        {text}
      </Text>
    </Center>
  );
}

export function EmptyState({
  title,
  text,
  children,
}: {
  title: string;
  text?: string;
  children?: ReactNode;
}) {
  return (
    <Box
      py={14}
      px={6}
      textAlign="center"
      bg="surface"
      border="1px dashed"
      borderColor="line"
      borderRadius="md"
    >
      <Text fontFamily="heading" fontSize="lg" fontWeight={600}>
        {title}
      </Text>
      {text && (
        <Text color="muted" fontSize="sm" mt={1}>
          {text}
        </Text>
      )}
      {children && <Box mt={4}>{children}</Box>}
    </Box>
  );
}

export function ErrorState({
  title = "Не удалось выполнить запрос",
  message,
  details,
  onRetry,
}: {
  title?: string;
  message: string;
  details?: string[];
  onRetry?: () => void;
}) {
  return (
    <Box
      role="alert"
      p={4}
      bg="expired.bg"
      border="1px solid"
      borderColor="expired.fg"
      borderRadius="md"
      color="expired.fg"
    >
      <Text fontWeight={600}>{title}</Text>
      <Text fontSize="sm" mt={1}>
        {message}
      </Text>
      {details && details.length > 0 && (
        <UnorderedList fontSize="sm" mt={2} ml={5}>
          {details.map((d, i) => (
            <ListItem key={i}>{d}</ListItem>
          ))}
        </UnorderedList>
      )}
      {onRetry && (
        <Button mt={3} size="sm" variant="outline" onClick={onRetry}>
          Повторить
        </Button>
      )}
    </Box>
  );
}