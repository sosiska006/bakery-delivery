package ru.bakery.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDateTime;

/**
 * Движение склада по конкретной партии.
 * WRITE_OFF — списание под заказ, RETURN — возврат при отмене.
 * Нужно, чтобы при отмене вернуть продукт именно в те партии, откуда он списан.
 */
@Entity
@Table(name = "stock_movements")
public class StockMovement {
    public static final String WRITE_OFF = "WRITE_OFF";
    public static final String RETURN = "RETURN";
    public static final String AUTO = "AUTO";

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = true)
    @JoinColumn(name = "order_id")
    private BakeryOrder order;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "batch_id")
    private Batch batch;

    @Column(nullable = false, precision = 12, scale = 3)
    private BigDecimal quantity;

    @Column(nullable = false, length = 20)
    private String kind;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected StockMovement() {}

    public StockMovement(BakeryOrder order, Batch batch, BigDecimal quantity, String kind) {
        this.order = order;
        this.batch = batch;
        this.quantity = quantity;
        this.kind = kind;
    }

    public Long getId() { return id; }
    public BakeryOrder getOrder() { return order; }
    public Batch getBatch() { return batch; }
    public BigDecimal getQuantity() { return quantity; }
    public String getKind() { return kind; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
