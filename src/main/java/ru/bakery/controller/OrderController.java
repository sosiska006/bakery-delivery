package ru.bakery.controller;

import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import ru.bakery.dto.OrderRequest;
import ru.bakery.dto.OrderView;
import ru.bakery.dto.StatusChangeRequest;
import ru.bakery.model.OrderStatus;
import ru.bakery.service.OrderService;

import java.util.List;

@RestController
@RequestMapping("/api/orders")
public class OrderController {

    private final OrderService orders;

    public OrderController(OrderService orders) {
        this.orders = orders;
    }

    /** Оформить заказ. При нехватке ингредиентов вернётся 409. */
    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public OrderView create(@Valid @RequestBody OrderRequest request) {
        return orders.create(request);
    }

    /** Поиск заказов по номеру, имени или телефону клиента и по статусу. */
    @GetMapping
    public List<OrderView> list(@RequestParam(required = false) String q,
                                @RequestParam(required = false) OrderStatus status) {
        return orders.search(q, status);
    }

    @GetMapping("/{id}")
    public OrderView one(@PathVariable Long id) {
        return orders.get(id);
    }

    /** Сменить статус. Недопустимый переход отклоняется с 409. */
    @PostMapping("/{id}/status")
    public OrderView status(@PathVariable Long id, @Valid @RequestBody StatusChangeRequest request) {
        return orders.changeStatus(id, request.status(), request.comment());
    }
}
