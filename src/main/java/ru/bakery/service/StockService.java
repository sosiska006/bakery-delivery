package ru.bakery.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.bakery.dto.BatchView;
import ru.bakery.dto.StockItem;
import ru.bakery.model.Batch;
import ru.bakery.repository.BatchRepository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

@Service
public class StockService {

    public static final String OK = "OK";
    public static final String EXPIRING = "EXPIRING";
    public static final String EXPIRED = "EXPIRED";

    private final BatchRepository batches;
    private final int expiringDays;

    public StockService(BatchRepository batches, @Value("${bakery.expiring-days:2}") int expiringDays) {
        this.batches = batches;
        this.expiringDays = expiringDays;
    }

    /** Остатки по партиям, отсортированные по сроку годности (раньше истекает - выше в списке). */
    @Transactional(readOnly = true)
    public List<BatchView> batchStock() {
        LocalDate today = LocalDate.now();
        return batches.findAllWithRemaining(BigDecimal.ZERO).stream()
                .map(b -> toView(b, today))
                .toList();
    }

    /** Сводные остатки по продуктам: годные / истекающие / просроченные. */
    @Transactional(readOnly = true)
    public List<StockItem> stock() {
        LocalDate today = LocalDate.now();
        Map<Long, BigDecimal[]> sums = new LinkedHashMap<>(); // [годные, истекающие, просроченные]
        Map<Long, Batch> sample = new LinkedHashMap<>();

        for (Batch b : batches.findAllWithRemaining(BigDecimal.ZERO)) {
            long id = b.getProduct().getId();
            sums.computeIfAbsent(id, k -> new BigDecimal[]{BigDecimal.ZERO, BigDecimal.ZERO, BigDecimal.ZERO});
            sample.putIfAbsent(id, b);
            switch (status(b, today)) {
                case EXPIRED -> sums.get(id)[2] = sums.get(id)[2].add(b.getRemaining());
                case EXPIRING -> {
                    sums.get(id)[0] = sums.get(id)[0].add(b.getRemaining());
                    sums.get(id)[1] = sums.get(id)[1].add(b.getRemaining());
                }
                default -> sums.get(id)[0] = sums.get(id)[0].add(b.getRemaining());
            }
        }

        return sums.entrySet().stream()
                .map(e -> new StockItem(e.getKey(), sample.get(e.getKey()).getProduct().getName(),
                        sample.get(e.getKey()).getProduct().getUnit(),
                        e.getValue()[0], e.getValue()[1], e.getValue()[2]))
                .toList();
    }

    private BatchView toView(Batch b, LocalDate today) {
        long daysLeft = ChronoUnit.DAYS.between(today, b.getExpiresAt());
        return new BatchView(b.getId(), b.getSupply().getNumber(), b.getProduct().getId(),
                b.getProduct().getName(), b.getProduct().getUnit(), b.getRemaining(),
                b.getExpiresAt(), daysLeft, status(b, today));
    }

    private String status(Batch b, LocalDate today) {
        long daysLeft = ChronoUnit.DAYS.between(today, b.getExpiresAt());
        if (daysLeft < 0) return EXPIRED;
        if (daysLeft <= expiringDays) return EXPIRING;
        return OK;
    }
}
