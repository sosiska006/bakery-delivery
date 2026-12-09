package ru.bakery.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import ru.bakery.dto.SupplyRequest;
import ru.bakery.dto.SupplyResponse;
import ru.bakery.service.SupplyService;

@RestController
@RequestMapping("/api/supplies")
public class SupplyController {

    private final SupplyService service;

    public SupplyController(SupplyService service) {
        this.service = service;
    }

    /** Получение новой поставки. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public SupplyResponse receive(@Valid @RequestBody SupplyRequest request) {
        return service.receive(request);
    }
}
