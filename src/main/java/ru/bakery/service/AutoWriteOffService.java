package ru.bakery.service;

import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.bakery.model.Batch;
import ru.bakery.model.StockMovement;
import ru.bakery.repository.BatchRepository;
import ru.bakery.repository.StockMovementRepository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 * Автосписание просроченной продукции.
 * Раз в сутки (2:00) находит партии, срок годности которых истёк,
 * но остаток ещё не списан, списывает весь оставшийся остаток
 * и фиксирует движение в stock_movements с типом AUTO.
 */
@Service
public class AutoWriteOffService {

    private final BatchRepository batchRepository;
    private final StockMovementRepository movementRepository;

    public AutoWriteOffService(BatchRepository batchRepository, StockMovementRepository movementRepository) {
        this.batchRepository = batchRepository;
        this.movementRepository = movementRepository;
    }

    @Scheduled(cron = "0 0 2 * * ?")
    @Transactional
    public void autoWriteOff() {
        List<Batch> expired = batchRepository.findExpiredWithRemaining(LocalDate.now(), BigDecimal.ZERO);
        for (Batch batch : expired) {
            BigDecimal remaining = batch.getRemaining();
            if (remaining.signum() <= 0) continue;
            batch.decrease(remaining); // остаток обнуляется
            movementRepository.save(new StockMovement(null, batch, remaining, StockMovement.AUTO));
        }
    }
}
