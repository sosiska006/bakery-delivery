package ru.bakery.repository;

import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.bakery.model.BakeryOrder;
import ru.bakery.model.OrderStatus;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface OrderRepository extends JpaRepository<BakeryOrder, Long> {

    boolean existsByNumber(String number);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select o from BakeryOrder o where o.id = :id")
    Optional<BakeryOrder> findByIdForUpdate(@Param("id") Long id);

    @Query("select distinct o from BakeryOrder o join fetch o.customer left join fetch o.items i left join fetch i.good "
            + "where o.id = :id")
    Optional<BakeryOrder> findDetailedById(@Param("id") Long id);

    @Query("select distinct o from BakeryOrder o join fetch o.customer left join fetch o.items i left join fetch i.good "
            + "where (:status is null or o.status = :status) "
            + "and (:query is null or lower(o.number) like lower(concat('%', cast(:query as string), '%')) "
            + "or lower(o.customer.fullName) like lower(concat('%', cast(:query as string), '%')) "
            + "or o.customer.phone like concat('%', cast(:query as string), '%')) "
            + "order by o.createdAt desc")
    List<BakeryOrder> search(String query, OrderStatus status);

    /** Заказы с указанными статусами (например, открытые: NEW, CONFIRMED). */
    @Query("select distinct o from BakeryOrder o join fetch o.customer left join fetch o.items i left join fetch i.good "
            + "where o.status in :statuses")
    List<BakeryOrder> findByStatusIn(@Param("statuses") Collection<OrderStatus> statuses);
}
