package ru.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ru.bakery.model.OrderStatusHistory;

import java.util.List;

public interface OrderStatusHistoryRepository extends JpaRepository<OrderStatusHistory, Long> {
    List<OrderStatusHistory> findByOrderIdOrderByChangedAtAsc(Long orderId);
}
