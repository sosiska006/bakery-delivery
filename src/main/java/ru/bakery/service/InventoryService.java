package ru.bakery.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.web.server.ResponseStatusException;
import ru.bakery.model.Batch;
import ru.bakery.model.BakeryOrder;
import ru.bakery.model.Recipe;
import ru.bakery.model.StockMovement;
import ru.bakery.repository.BatchRepository;
import ru.bakery.repository.StockMovementRepository;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Collection;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.TreeMap;

/**
 * Складские движения по партиям.
 * Списание идёт по FEFO: сначала партия с самым ранним сроком годности.
 * Просроченные партии в расчёт не берутся.
 */
@Service
public class InventoryService {

    private static final Logger log = LoggerFactory.getLogger(InventoryService.class);
    private static final BigDecimal ZERO = BigDecimal.ZERO;

    private final BatchRepository batches;
    private final StockMovementRepository movements;

    public InventoryService(BatchRepository batches, StockMovementRepository movements) {
        this.batches = batches;
        this.movements = movements;
    }

    /** Сводка годных остатков и ближайшего срока по всем продуктам за 1 SQL-запрос. */
    public Map<Long, BatchRepository.ProductUsableSummary> usableSummary() {
        Map<Long, BatchRepository.ProductUsableSummary> map = new LinkedHashMap<>();
        for (var row : batches.summarizeUsable(ZERO, LocalDate.now())) {
            map.put(row.getProductId(), row);
        }
        return map;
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
    public Map<Long, BigDecimal> shortages(List<Recipe> recipe, BigDecimal portions,
                                           Map<Long, BatchRepository.ProductUsableSummary> summary) {
        Map<Long, BigDecimal> missing = new LinkedHashMap<>();
        for (Recipe line : recipe) {
            BigDecimal need = line.getQuantity().multiply(portions);
            var row = summary.get(line.getProduct().getId());
            BigDecimal have = row != null && row.getTotalRemaining() != null ? row.getTotalRemaining() : ZERO;
            if (have.compareTo(need) < 0) {
                missing.put(line.getProduct().getId(), need.subtract(have));
            }
        }
        return missing;
    }

    public Map<Long, BigDecimal> shortages(List<Recipe> recipe, BigDecimal portions) {
        return shortages(recipe, portions, usableSummary());
    }

    /**
     * Списать суммарные потребности заказа по FEFO с блокировкой строк партий.
     * Продукты обходятся в детерминированном порядке по id, чтобы исключить deadlock.
     */
    public void writeOffTotals(BakeryOrder order, Map<Long, BigDecimal> needByProduct) {
        LocalDate today = LocalDate.now();
        Map<Long, BigDecimal> sortedNeed = new TreeMap<>(needByProduct);
        for (Map.Entry<Long, BigDecimal> entry : sortedNeed.entrySet()) {
            Long productId = entry.getKey();
            BigDecimal left = entry.getValue();
            if (left.signum() <= 0) continue;

            for (Batch batch : batches.findUsableForUpdate(productId, ZERO, today)) {
                if (left.signum() <= 0) break;
                BigDecimal take = batch.getRemaining().min(left);
                batch.decrease(take);
                movements.save(new StockMovement(order, batch, take, StockMovement.WRITE_OFF));
                left = left.subtract(take);
            }
            if (left.signum() > 0) {
                throw new ResponseStatusException(HttpStatus.CONFLICT,
                        "Недостаточно годного остатка продукта id=" + productId + " для списания");
            }
        }
    }

    /** Списать ингредиенты рецепта под заказ. Вызывать только после проверки shortages. */
    public void writeOff(BakeryOrder order, List<Recipe> recipe, BigDecimal portions) {
        Map<Long, BigDecimal> need = new LinkedHashMap<>();
        for (Recipe line : recipe) {
            need.merge(line.getProduct().getId(), line.getQuantity().multiply(portions), BigDecimal::add);
        }
        writeOffTotals(order, need);
    }

    /**
     * Вернуть ранее списанное по заказу в те же партии.
     * В уже просроченные партии остаток не возвращается, чтобы не «воскрешать» просрочку.
     */
    public void restore(BakeryOrder order) {
        LocalDate today = LocalDate.now();
        List<StockMovement> written = movements.findByOrderId(order.getId()).stream()
                .filter(m -> StockMovement.WRITE_OFF.equals(m.getKind()))
                .toList();
        for (StockMovement movement : written) {
            Batch batch = movement.getBatch();
            if (batch.getExpiresAt().isBefore(today)) {
                log.info("Заказ {}: партия id={} уже просрочена ({}), возврат {} пропущен",
                        order.getNumber(), batch.getId(), batch.getExpiresAt(), movement.getQuantity());
                continue;
            }
            batch.increase(movement.getQuantity());
            movements.save(new StockMovement(order, batch, movement.getQuantity(), StockMovement.RETURN));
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

    public List<Batch> usableBatchesByProducts(Collection<Long> productIds) {
        if (productIds.isEmpty()) return List.of();
        return batches.findUsableByProductIds(productIds, ZERO, LocalDate.now());
    }
}
