package ru.bakery.model;

import jakarta.persistence.*;

@Entity
@Table(name = "products")
public class Product {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String name;

    @Column(nullable = false)
    private String unit;

    @Column(name = "shelf_life_days", nullable = false)
    private int shelfLifeDays;

    public void fill(String name, String unit, int shelfLifeDays) {
        this.name = name;
        this.unit = unit;
        this.shelfLifeDays = shelfLifeDays;
    }

    public Long getId() { return id; }
    public String getName() { return name; }
    public String getUnit() { return unit; }
    public int getShelfLifeDays() { return shelfLifeDays; }
}
