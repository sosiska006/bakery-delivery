package ru.bakery.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import ru.bakery.dto.CaptchaResponse;

import java.security.SecureRandom;
import java.time.Instant;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

/**
 * Простая математическая капча для входа и регистрации.
 * Хранится в памяти: id -> пример, ответ и срок жизни.
 * Одна капча проверяется один раз, потом удаляется.
 */
@Service
public class CaptchaService {

    private static final int MAX_STORED = 10_000;

    private final Map<String, Challenge> challenges = new ConcurrentHashMap<>();
    private final SecureRandom random = new SecureRandom();
    private final long ttlSeconds;

    public CaptchaService(@Value("${bakery.captcha.ttl-seconds:300}") long ttlSeconds) {
        this.ttlSeconds = ttlSeconds;
    }

    /** Выдать новый пример. */
    public CaptchaResponse create() {
        if (challenges.size() >= MAX_STORED) {
            purgeExpired();
            if (challenges.size() >= MAX_STORED) {
                evictOldest();
            }
        }
        int a = 1 + random.nextInt(9);
        int b = 1 + random.nextInt(9);
        String id = UUID.randomUUID().toString();
        challenges.put(id, new Challenge(a + b, Instant.now().plusSeconds(ttlSeconds)));
        return new CaptchaResponse(id, "Сколько будет " + a + " + " + b + "?");
    }

    /** Проверить ответ. При любом исходе запись удаляется. */
    public boolean verify(String id, String answer) {
        if (id == null || answer == null) return false;
        Challenge challenge = challenges.remove(id);
        if (challenge == null || challenge.expiresAt().isBefore(Instant.now())) return false;
        try {
            return Integer.parseInt(answer.trim()) == challenge.answer();
        } catch (NumberFormatException e) {
            return false;
        }
    }

    private void purgeExpired() {
        Instant now = Instant.now();
        challenges.entrySet().removeIf(e -> e.getValue().expiresAt().isBefore(now));
    }

    private void evictOldest() {
        challenges.entrySet().stream()
                .min(java.util.Comparator.comparing(e -> e.getValue().expiresAt()))
                .ifPresent(oldest -> challenges.remove(oldest.getKey()));
    }

    private record Challenge(int answer, Instant expiresAt) {}
}
