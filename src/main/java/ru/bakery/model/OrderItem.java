package ru.bakery.model;

import jakarta.persistence.*;
import java.math.BigDecimal;

/** Позиция заказа: готовая продукция, количество и цена на момент оформления. */
@Entity
@Table(name = "order_items")
public class OrderItem {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "order_id")
    private BakeryOrder order;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "good_id")
    private Good good;

    @Column(nullable = false, precision = 12, scale = 3)
    private BigDecimal quantity;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal price;

    protected OrderItem() {}

    public OrderItem(Good good, BigDecimal quantity, BigDecimal price) {
        this.good = good;
        this.quantity = quantity;
        this.price = price;
    }

    void setOrder(BakeryOrder order) { this.order = order; }

    public Long getId() { return id; }
    public BakeryOrder getOrder() { return order; }
    public Good getGood() { return good; }
    public BigDecimal getQuantity() { return quantity; }
    public BigDecimal getPrice() { return price; }
}
