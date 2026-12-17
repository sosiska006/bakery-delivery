package ru.bakery.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Заказ на доставку. Имя таблицы orders — зарезервированное слово SQL, поэтому класс назван иначе. */
@Entity
@Table(name = "orders")
public class BakeryOrder {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 30)
    private String number;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "customer_id")
    private Customer customer;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private OrderStatus status = OrderStatus.NEW;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "delivery_address", length = 255)
    private String deliveryAddress;

    @Column(nullable = false, precision = 12, scale = 2)
    private BigDecimal total = BigDecimal.ZERO;

    @OneToMany(mappedBy = "order", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<OrderItem> items = new ArrayList<>();

    protected BakeryOrder() {}

    public BakeryOrder(String number, Customer customer, String deliveryAddress) {
        this.number = number;
        this.customer = customer;
        this.deliveryAddress = deliveryAddress;
    }

    public void addItem(OrderItem item) {
        item.setOrder(this);
        items.add(item);
        BigDecimal lineTotal = item.getPrice().multiply(item.getQuantity()).setScale(2, RoundingMode.HALF_UP);
        total = total.add(lineTotal);
    }

    public Long getId() { return id; }
    public String getNumber() { return number; }
    public Customer getCustomer() { return customer; }
    public OrderStatus getStatus() { return status; }
    public void setStatus(OrderStatus status) { this.status = status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public String getDeliveryAddress() { return deliveryAddress; }
    public BigDecimal getTotal() { return total; }
    public List<OrderItem> getItems() { return items; }
}
