package ru.bakery.service;

import org.springframework.stereotype.Service;
import ru.bakery.model.Batch;
import ru.bakery.model.BakeryOrder;
import ru.bakery.model.Recipe;
import ru.bakery.model.StockMovement;
import ru.bakery.repository.BatchRepository;
import ru.bakery.repository.StockMovementRepository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;

/**
 * Складские движения по партиям.
 * Списание идёт по FEFO: сначала партия с самым ранним сроком годности.
 * Просроченные партии в расчёт не берутся.
 */
@Service
public class InventoryService {

    private static final BigDecimal ZERO = BigDecimal.ZERO;

    private final BatchRepository batches;
    private final StockMovementRepository movements;

    public InventoryService(BatchRepository batches, StockMovementRepository movements) {
        this.batches = batches;
        this.movements = movements;
    }

    /** Сколько годного продукта сейчас на складе (срок не истёк). */
    public BigDecimal usableQuantity(Long productId) {
        return batches.findUsable(productId, ZERO, LocalDate.now()).stream()
                .map(Batch::getRemaining)
                .reduce(ZERO, BigDecimal::add);
    }

    /**
     * Хватает ли ингредиентов на указанные порции.
     * Ключ карты — id продукта, значение — нехватка (нужно минус есть). Пустая карта = всё есть.
     */
    public Map<Long, BigDecimal> shortages(List<Recipe> recipe, BigDecimal portions) {
        Map<Long, BigDecimal> missing = new LinkedHashMap<>();
        for (Recipe line : recipe) {
            BigDecimal need = line.getQuantity().multiply(portions);
            BigDecimal have = usableQuantity(line.getProduct().getId());
            if (have.compareTo(need) < 0) {
                missing.put(line.getProduct().getId(), need.subtract(have));
            }
        }
        return missing;
    }

    /** Списать ингредиенты рецепта под заказ. Вызывать только после проверки shortages. */
    public void writeOff(BakeryOrder order, List<Recipe> recipe, BigDecimal portions) {
        LocalDate today = LocalDate.now();
        for (Recipe line : recipe) {
            BigDecimal left = line.getQuantity().multiply(portions);
            for (Batch batch : batches.findUsable(line.getProduct().getId(), ZERO, today)) {
                if (left.signum() <= 0) break;
                BigDecimal take = batch.getRemaining().min(left);
                batch.decrease(take);
                movements.save(new StockMovement(order, batch, take, StockMovement.WRITE_OFF));
                left = left.subtract(take);
            }
        }
    }

    /** Вернуть ранее списанное по заказу в те же партии. */
    public void restore(BakeryOrder order) {
        List<StockMovement> written = movements.findByOrderId(order.getId()).stream()
                .filter(m -> StockMovement.WRITE_OFF.equals(m.getKind()))
                .toList();
        for (StockMovement movement : written) {
            movement.getBatch().increase(movement.getQuantity());
            movements.save(new StockMovement(order, movement.getBatch(),
                    movement.getQuantity(), StockMovement.RETURN));
        }
    }

    /** Ближайший срок годности годной партии продукта. null, если годных партий нет. */
    public LocalDate nearestExpiry(Long productId) {
        return batches.findUsable(productId, ZERO, LocalDate.now()).stream()
                .map(Batch::getExpiresAt)
                .findFirst()
                .orElse(null);
    }

    public List<Batch> usableBatches(Long productId) {
        return new ArrayList<>(batches.findUsable(productId, ZERO, LocalDate.now()));
    }
}
