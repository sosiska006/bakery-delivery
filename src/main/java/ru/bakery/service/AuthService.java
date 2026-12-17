package ru.bakery.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import ru.bakery.dto.LoginRequest;
import ru.bakery.dto.LoginResponse;
import ru.bakery.dto.RegisterRequest;
import ru.bakery.model.Customer;
import ru.bakery.repository.CustomerRepository;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

/**
 * Учебный вход.
 * ADMIN — менеджер пекарни, учётка задаётся в application.properties.
 * USER — клиент, пароль сверяется с bcrypt-хешем в таблице customers.
 * Токен — не JWT, а подписанная строка role:id:name, её достаточно для учебного стенда.
 */
@Service
public class AuthService {

    public static final String ROLE_ADMIN = "ADMIN";
    public static final String ROLE_USER = "USER";

    private final CustomerRepository customers;
    private final CustomerService customerService;
    private final CaptchaService captcha;
    private final PasswordEncoder encoder;
    private final String adminPhone;
    private final String adminPassword;
    private final String adminName;

    public AuthService(CustomerRepository customers, CustomerService customerService,
                       CaptchaService captcha, PasswordEncoder encoder,
                       @Value("${bakery.admin.phone}") String adminPhone,
                       @Value("${bakery.admin.password}") String adminPassword,
                       @Value("${bakery.admin.name}") String adminName) {
        this.customers = customers;
        this.customerService = customerService;
        this.captcha = captcha;
        this.encoder = encoder;
        this.adminPhone = adminPhone;
        this.adminPassword = adminPassword;
        this.adminName = adminName;
    }

    public LoginResponse login(LoginRequest request) {
        checkCaptcha(request.captchaId(), request.captchaAnswer());
        String phone = request.phone().trim();
        if (adminPhone.equals(phone)) {
            if (!adminPassword.equals(request.password())) {
                throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Неверный телефон или пароль");
            }
            return new LoginResponse(token(ROLE_ADMIN, 0L, adminName), ROLE_ADMIN, adminName, null);
        }

        Customer customer = customers.findByPhone(phone).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Неверный телефон или пароль"));
        if (!encoder.matches(request.password(), customer.getPasswordHash())) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Неверный телефон или пароль");
        }
        return new LoginResponse(token(ROLE_USER, customer.getId(), customer.getFullName()),
                ROLE_USER, customer.getFullName(), customer.getId());
    }

    public LoginResponse register(RegisterRequest request) {
        checkCaptcha(request.captchaId(), request.captchaAnswer());
        if (adminPhone.equals(request.phone().trim())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Этот номер телефона зарезервирован для учётной записи администратора");
        }
        var created = customerService.register(request);
        return new LoginResponse(token(ROLE_USER, created.id(), created.fullName()),
                ROLE_USER, created.fullName(), created.id());
    }

    public static String token(String role, Long id, String name) {
        String raw = role + ":" + id + ":" + name;
        return Base64.getUrlEncoder().withoutPadding().encodeToString(raw.getBytes(StandardCharsets.UTF_8));
    }

    private void checkCaptcha(String id, String answer) {
        if (!captcha.verify(id, answer)) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST, "Неверный или просроченный код капчи");
        }
    }
}
