package ru.bakery.model;

import jakarta.persistence.*;
import java.math.BigDecimal;

/** Строка рецепта: сколько ингредиента нужно на одну порцию готовой продукции. */
@Entity
@Table(name = "recipes")
public class Recipe {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "good_id")
    private Good good;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "product_id")
    private Product product;

    @Column(nullable = false, precision = 12, scale = 3)
    private BigDecimal quantity;

    public void fill(Good good, Product product, BigDecimal quantity) {
        this.good = good;
        this.product = product;
        this.quantity = quantity;
    }

    public Long getId() { return id; }
    public Good getGood() { return good; }
    public Product getProduct() { return product; }
    public BigDecimal getQuantity() { return quantity; }
}
