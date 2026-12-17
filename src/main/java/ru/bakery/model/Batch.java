package ru.bakery.model;

import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;

/** Партия: продукт из конкретной поставки со своим сроком годности. */
@Entity
@Table(name = "batches")
public class Batch {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "supply_id")
    private Supply supply;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id")
    private Product product;

    @Column(nullable = false, precision = 12, scale = 3)
    private BigDecimal quantity;

    @Column(nullable = false, precision = 12, scale = 3)
    private BigDecimal remaining;

    @Column(name = "expires_at", nullable = false)
    private LocalDate expiresAt;

    protected Batch() {}

    public Batch(Product product, BigDecimal quantity, LocalDate expiresAt) {
        this.product = product;
        this.quantity = quantity;
        this.remaining = quantity;
        this.expiresAt = expiresAt;
    }

    void setSupply(Supply supply) { this.supply = supply; }

    public void decrease(BigDecimal amount) {
        remaining = remaining.subtract(amount);
    }

    public void increase(BigDecimal amount) {
        remaining = remaining.add(amount);
    }

    public Long getId() { return id; }
    public Supply getSupply() { return supply; }
    public Product getProduct() { return product; }
    public BigDecimal getQuantity() { return quantity; }
    public BigDecimal getRemaining() { return remaining; }
    public LocalDate getExpiresAt() { return expiresAt; }
}
