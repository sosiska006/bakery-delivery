package ru.bakery.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "supplies")
public class Supply {
    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private String number;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @OneToMany(mappedBy = "supply", cascade = CascadeType.ALL)
    private List<Batch> batches = new ArrayList<>();

    protected Supply() {}

    public Supply(String number) { this.number = number; }

    public void addBatch(Batch batch) {
        batch.setSupply(this);
        batches.add(batch);
    }

    public Long getId() { return id; }
    public String getNumber() { return number; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public List<Batch> getBatches() { return batches; }
}
