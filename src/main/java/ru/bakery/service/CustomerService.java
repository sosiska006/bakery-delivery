package ru.bakery.service;

import org.springframework.http.HttpStatus;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;
import ru.bakery.dto.CustomerView;
import ru.bakery.dto.RegisterRequest;
import ru.bakery.model.Customer;
import ru.bakery.repository.CustomerRepository;

import java.util.List;

@Service
public class CustomerService {

    private final CustomerRepository customers;

    public CustomerService(CustomerRepository customers) {
        this.customers = customers;
    }

    @Transactional(readOnly = true)
    public List<CustomerView> list() {
        return customers.findAll().stream().map(this::toView).toList();
    }

    @Transactional(readOnly = true)
    public CustomerView get(Long id) {
        return toView(require(id));
    }

    /** Регистрация нового клиента. Пароль в БД не пишется открытым текстом. */
    @Transactional
    public CustomerView register(RegisterRequest request, PasswordEncoder encoder) {
        if (customers.existsByPhone(request.phone())) {
            throw new ResponseStatusException(HttpStatus.CONFLICT,
                    "Клиент с телефоном " + request.phone() + " уже зарегистрирован");
        }
        Customer customer = new Customer();
        // поля задаются через рефлексию-сеттеры ниже через package-видимый конструктор не нужен:
        // используем существующую схему и нативный insert через JPA, поэтому сеттеры добавлены в модель.
        apply(customer, request, encoder);
        return toView(customers.save(customer));
    }

    public Customer require(Long id) {
        return customers.findById(id).orElseThrow(() ->
                new ResponseStatusException(HttpStatus.NOT_FOUND, "Клиент с id " + id + " не найден"));
    }

    public CustomerView toView(Customer customer) {
        return new CustomerView(customer.getId(), customer.getFullName(), customer.getPhone(),
                customer.getEmail(), customer.getAddress());
    }

    private void apply(Customer customer, RegisterRequest request, PasswordEncoder encoder) {
        customer.fill(request.fullName(), request.phone(), blankToNull(request.email()),
                blankToNull(request.address()), encoder.encode(request.password()));
    }

    private String blankToNull(String value) {
        return value == null || value.isBlank() ? null : value;
    }
}
