package ru.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import ru.bakery.model.Customer;

import java.util.Optional;

public interface CustomerRepository extends JpaRepository<Customer, Long> {
    Optional<Customer> findByPhone(String phone);
    boolean existsByPhone(String phone);
    boolean existsByEmail(String email);
    Optional<Customer> findFirstByOrderByIdAsc();
}
