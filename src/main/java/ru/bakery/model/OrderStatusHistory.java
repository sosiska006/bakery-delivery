package ru.bakery.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/** Запись истории статусов заказа. Нельзя удалить или изменить из приложения. */
@Entity
@Table(name = "order_status_history")
public class OrderStatusHistory {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id")
    private BakeryOrder order;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private OrderStatus status;

    @Column(name = "changed_at", nullable = false)
    private LocalDateTime changedAt = LocalDateTime.now();

    private String comment;

    protected OrderStatusHistory() {}

    public OrderStatusHistory(BakeryOrder order, OrderStatus status, String comment) {
        this.order = order;
        this.status = status;
        this.comment = comment;
    }

    public Long getId() { return id; }
    public BakeryOrder getOrder() { return order; }
    public OrderStatus getStatus() { return status; }
    public LocalDateTime getChangedAt() { return changedAt; }
    public String getComment() { return comment; }
}
