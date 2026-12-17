package ru.bakery;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import org.springframework.transaction.annotation.Transactional;
import ru.bakery.model.Batch;
import ru.bakery.model.Customer;
import ru.bakery.model.Good;
import ru.bakery.model.Product;
import ru.bakery.model.Recipe;
import ru.bakery.model.Supply;
import ru.bakery.repository.BatchRepository;
import ru.bakery.repository.CustomerRepository;
import ru.bakery.repository.GoodRepository;
import ru.bakery.repository.OrderRepository;
import ru.bakery.repository.ProductRepository;
import ru.bakery.repository.RecipeRepository;
import ru.bakery.repository.SupplyRepository;
import ru.bakery.service.AutoWriteOffService;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

import static org.hamcrest.Matchers.hasSize;
import static org.junit.jupiter.api.Assertions.assertTrue;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Тесты новых эндпоинтов:
 * - дефицит продуктов (GET /api/statistics/deficit) и прогноз (GET /api/forecast/stoplist);
 * - статистика списаний (GET /api/statistics/write-offs);
 * - генератор событий (POST /api/events/generate).
 * Сценарий: два заказа по 20 порций одного блюда, второй переводится в COOKING,
 * из-за этого у открытого первого заказа не хватает муки.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class ExtraEndpointsTest {

    @Autowired MockMvc mvc;
    @Autowired ProductRepository products;
    @Autowired GoodRepository goods;
    @Autowired RecipeRepository recipes;
    @Autowired CustomerRepository customers;
    @Autowired SupplyRepository supplies;
    @Autowired BatchRepository batches;
    @Autowired OrderRepository orders;
    @Autowired AutoWriteOffService autoWriteOffService;

    private long flourId;
    private long milkId;
    private long goodId;
    private long customerId;

    @BeforeEach
    void data() {
        Product flour = product("Мука", "кг", 180);
        Product milk = product("Молоко", "л", 7);
        flourId = flour.getId();
        milkId = milk.getId();

        Good bun = new Good();
        bun.fill("Булочка", "Выпечка", new BigDecimal("100.00"));
        bun = goods.save(bun);
        goodId = bun.getId();

        recipes.save(recipe(bun, flour, "0.200"));
        recipes.save(recipe(bun, milk, "0.100"));

        Customer customer = new Customer();
        customer.fill("Иванова Анна", "+7-900-111-11-11", null, "ул. Садовая, 1",
                new org.springframework.security.crypto.bcrypt.BCryptPasswordEncoder().encode("client123"));
        customerId = customers.save(customer).getId();
    }

    @Test
    void deficitAppearsAfterWriteOff() throws Exception {
        // достаточно муки (5) и молока (5) для двух заказов по 20 порций
        // (каждый заказ требует 4 муки и 2 молока)
        stock(flourId, "5.000", 30);
        stock(milkId, "5.000", 30);

        // заказ 1: 20 порций (требует 4 муки, 2 молока)
        mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON)
                        .content(order("ORD-T-1", "20")))
                .andExpect(status().isCreated());

        // заказ 2: 20 порций
        mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON)
                        .content(order("ORD-T-2", "20")))
                .andExpect(status().isCreated());

        // переводим второй заказ в COOKING: сначала CONFIRMED, затем COOKING
        long secondId = orderIdByNumber("ORD-T-2");
        mvc.perform(post("/api/orders/" + secondId + "/status").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CONFIRMED\"}"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/orders/" + secondId + "/status").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"COOKING\"}"))
                .andExpect(status().isOk());

        // у открытого первого заказа нехватает муки: требуется 4, доступно 1
        mvc.perform(get("/api/statistics/deficit"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].productId").value(flourId));

        // прогноз для этого дефицита: тот же продукт, дата = сегодня (дефицит уже есть)
        mvc.perform(get("/api/forecast/stoplist"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].productId").value(flourId))
                .andExpect(jsonPath("$[0].forecastDate").value(LocalDate.now().toString()));
    }

    @Test
    void writeOffsEndpointReturnsMovements() throws Exception {
        stock(flourId, "5.000", 30);
        stock(milkId, "5.000", 30);

        mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON)
                        .content(order("ORD-T-1", "20")))
                .andExpect(status().isCreated());

        // заказ 2: 20 порций
        mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON)
                        .content(order("ORD-T-2", "20")))
                .andExpect(status().isCreated());

        // переводим второй заказ в COOKING: сначала CONFIRMED, затем COOKING
        long secondId = orderIdByNumber("ORD-T-2");
        mvc.perform(post("/api/orders/" + secondId + "/status").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CONFIRMED\"}"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/orders/" + secondId + "/status").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"COOKING\"}"))
                .andExpect(status().isOk());

        // списания второго заказа: мука 4, молока 2
        mvc.perform(get("/api/statistics/write-offs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(2)))
                .andExpect(jsonPath("$[0].kind").value("WRITE_OFF"))
                .andExpect(jsonPath("$[0].orderNumber").value("ORD-T-2"))
                .andExpect(jsonPath("$[1].kind").value("WRITE_OFF"))
                .andExpect(jsonPath("$[1].orderNumber").value("ORD-T-2"));
    }

    @Test
    void eventGeneratorCreatesSupplyAndOrder() throws Exception {
        mvc.perform(post("/api/events/generate"))
                .andExpect(status().isOk());

        // проверяем через репозиторий: появился заказ с номером, начинающимся с ORD-EVENT-
        org.junit.jupiter.api.Assertions.assertTrue(
                orders.findAll().stream().anyMatch(o -> o.getNumber().startsWith("ORD-EVENT-")));
    }

    @Test
    void stockStreamSendsCurrentStock() throws Exception {
        MvcResult result = mvc.perform(get("/api/stock/stream"))
                .andExpect(request().asyncStarted())
                .andReturn();
        String body = result.getResponse().getContentAsString();
        assertTrue(body.contains("event:stock"), "SSE-стрим должен отдать событие stock, тело: " + body);
    }

    @Test
    void writeOffsDateValidationAndAutoWriteOff() throws Exception {
        // просроченная партия со вчерашним сроком (0.005 проверяет scale=3)
        stock(flourId, "0.005", -1);
        autoWriteOffService.autoWriteOff();

        mvc.perform(get("/api/statistics/write-offs"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$", hasSize(1)))
                .andExpect(jsonPath("$[0].kind").value("AUTO"))
                .andExpect(jsonPath("$[0].quantity").value(0.005));

        // если задан только from в будущем — должно вернуться 400 (from > to=now)
        LocalDateTime future = LocalDateTime.now().plusDays(1);
        mvc.perform(get("/api/statistics/write-offs").param("from", future.toString()))
                .andExpect(status().isBadRequest());
    }

    private void stock(long productId, String quantity, int days) {
        Supply supply = supplies.save(new Supply("SUP-" + productId + "-" + days + "-" + quantity));
        Product product = products.findById(productId).orElseThrow();
        supply.addBatch(new Batch(product, new BigDecimal(quantity), LocalDate.now().plusDays(days)));
        supplies.save(supply);
    }

    private Product product(String name, String unit, int days) {
        Product product = new Product();
        product.fill(name, unit, days);
        return products.save(product);
    }

    private Recipe recipe(Good good, Product product, String quantity) {
        Recipe recipe = new Recipe();
        recipe.fill(good, product, new BigDecimal(quantity));
        return recipes.save(recipe);
    }

    private String order(String number, String qty) {
        return """
                {"number":"%s","customerId":%d,"items":[{"goodId":%d,"quantity":%s}]}
                """.formatted(number, customerId, goodId, qty);
    }

    private long orderIdByNumber(String number) {
        return orders.findAll().stream()
                .filter(o -> o.getNumber().equals(number))
                .map(o -> o.getId())
                .findFirst()
                .orElseThrow();
    }
}
