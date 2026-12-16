package ru.bakery.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;
import ru.bakery.dto.CaptchaResponse;
import ru.bakery.dto.LoginRequest;
import ru.bakery.dto.LoginResponse;
import ru.bakery.dto.RegisterRequest;
import ru.bakery.service.AuthService;
import ru.bakery.service.CaptchaService;

@RestController
@RequestMapping("/api/auth")
public class AuthController {

    private final AuthService auth;
    private final CaptchaService captcha;

    public AuthController(AuthService auth, CaptchaService captcha) {
        this.auth = auth;
        this.captcha = captcha;
    }

    /** Получить пример капчи перед входом или регистрацией. */
    @GetMapping("/captcha")
    public CaptchaResponse captcha() {
        return captcha.create();
    }

    @PostMapping("/login")
    public LoginResponse login(@Valid @RequestBody LoginRequest request) {
        return auth.login(request);
    }

    @PostMapping("/register")
    @ResponseStatus(HttpStatus.CREATED)
    public LoginResponse register(@Valid @RequestBody RegisterRequest request) {
        return auth.register(request);
    }
}
