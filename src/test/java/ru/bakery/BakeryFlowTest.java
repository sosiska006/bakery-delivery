package ru.bakery;

import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.http.MediaType;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.MvcResult;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import ru.bakery.model.Batch;
import ru.bakery.model.Customer;
import ru.bakery.model.Good;
import ru.bakery.model.Product;
import ru.bakery.model.Recipe;
import ru.bakery.model.Supply;
import ru.bakery.repository.BatchRepository;
import ru.bakery.repository.CustomerRepository;
import ru.bakery.repository.GoodRepository;
import ru.bakery.repository.ProductRepository;
import ru.bakery.repository.RecipeRepository;
import ru.bakery.repository.SupplyRepository;

import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.jsonPath;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

/**
 * Ключевые сценарии пекарни: поставка, заказ, списание по раннему сроку,
 * отказ при нехватке, запрет перехода статуса, возврат при отмене, стоп-лист и вход.
 */
@SpringBootTest
@AutoConfigureMockMvc
@Transactional
class BakeryFlowTest {

    @Autowired MockMvc mvc;
    @Autowired ProductRepository products;
    @Autowired GoodRepository goods;
    @Autowired RecipeRepository recipes;
    @Autowired CustomerRepository customers;
    @Autowired SupplyRepository supplies;
    @Autowired BatchRepository batches;
    @Autowired ObjectMapper json;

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
    void supplyCreatesBatchesWithExpiry() throws Exception {
        mvc.perform(post("/api/supplies")
                        .contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"number":"SUP-T-1","items":[{"productId":%d,"quantity":10,"shelfLifeDays":5}]}
                                """.formatted(flourId)))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.batches[0].expiresAt").value(LocalDate.now().plusDays(5).toString()));
    }

    @Test
    void duplicateSupplyNumberIsConflict() throws Exception {
        String body = """
                {"number":"SUP-T-2","items":[{"productId":%d,"quantity":1}]}
                """.formatted(flourId);
        mvc.perform(post("/api/supplies").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isCreated());
        mvc.perform(post("/api/supplies").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isConflict());
    }

    @Test
    void emptySupplyIsRejected() throws Exception {
        mvc.perform(post("/api/supplies").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"number\":\"\",\"items\":[]}"))
                .andExpect(status().isBadRequest());
    }

    @Test
    void unknownProductIsNotFound() throws Exception {
        mvc.perform(post("/api/supplies").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"number\":\"SUP-T-3\",\"items\":[{\"productId\":99999,\"quantity\":1}]}"))
                .andExpect(status().isNotFound());
    }

    @Test
    void orderWritesOffEarliestBatchAndRejectsShortage() throws Exception {
        stock(flourId, "5.000", 1);   // ранняя партия
        stock(flourId, "5.000", 30);  // поздняя партия
        stock(milkId, "5.000", 10);

        MvcResult created = mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON)
                        .content(order("ORD-T-1", "2")))
                .andExpect(status().isCreated())
                .andExpect(jsonPath("$.status").value("NEW"))
                .andExpect(jsonPath("$.total").value(200.0))
                .andReturn();
        String id = idOf(created);

        // в производство: 2 булочки * 0.2 кг муки = 0.4, снимается с ранней партии
        mvc.perform(post("/api/orders/" + id + "/status").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CONFIRMED\"}"))
                .andExpect(status().isOk());
        mvc.perform(post("/api/orders/" + id + "/status").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"COOKING\",\"comment\":\"в печь\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("COOKING"));

        Batch earliest = batches.findAll().stream()
                .filter(b -> b.getProduct().getId().equals(flourId) && b.getExpiresAt().equals(LocalDate.now().plusDays(1)))
                .findFirst().orElseThrow();
        org.junit.jupiter.api.Assertions.assertEquals(0, new BigDecimal("4.600").compareTo(earliest.getRemaining()));

        // на 100 булочек муки уже не хватит
        mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON)
                        .content(order("ORD-T-2", "100")))
                .andExpect(status().isConflict());
    }

    @Test
    void illegalStatusTransitionIsRejected() throws Exception {
        stock(flourId, "5", 10);
        stock(milkId, "5", 10);
        MvcResult created = mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON)
                        .content(order("ORD-T-3", "1")))
                .andExpect(status().isCreated())
                .andReturn();
        mvc.perform(post("/api/orders/" + idOf(created) + "/status").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"DONE\"}"))
                .andExpect(status().isConflict());
    }

    @Test
    void cancelAfterCookingReturnsStock() throws Exception {
        stock(flourId, "1.000", 10);
        stock(milkId, "1.000", 10);
        MvcResult created = mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON)
                        .content(order("ORD-T-4", "1")))
                .andExpect(status().isCreated())
                .andReturn();
        String id = idOf(created);
        mvc.perform(post("/api/orders/" + id + "/status").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CONFIRMED\"}")).andExpect(status().isOk());
        mvc.perform(post("/api/orders/" + id + "/status").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"COOKING\"}")).andExpect(status().isOk());
        mvc.perform(post("/api/orders/" + id + "/status").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"status\":\"CANCELLED\",\"comment\":\"клиент передумал\"}"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.status").value("CANCELLED"));

        Batch flour = batches.findAll().stream()
                .filter(b -> b.getProduct().getId().equals(flourId)).findFirst().orElseThrow();
        org.junit.jupiter.api.Assertions.assertEquals(0, new BigDecimal("1.000").compareTo(flour.getRemaining()));
    }

    @Test
    void stopListAndLogin() throws Exception {
        stock(flourId, "0.050", 1); // меньше, чем 0.2 на булочку
        stock(milkId, "1.000", 1);

        mvc.perform(get("/api/stoplist"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].stopped").value(true))
                .andExpect(jsonPath("$[0].portions").value(0));

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody("+7-900-000-00-00", "admin123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("ADMIN"));

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody("+7-900-111-11-11", "client123")))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.role").value("USER"));

        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content(loginBody("+7-900-111-11-11", "wrong")))
                .andExpect(status().isUnauthorized());
    }

    @Test
    void loginWithoutCaptchaIsRejected() throws Exception {
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON)
                        .content("{\"phone\":\"+7-900-000-00-00\",\"password\":\"admin123\"}"))
                .andExpect(status().isBadRequest());

        // повторное использование уже проверенной капчи не проходит
        Captcha captcha = captcha();
        String body = "{\"phone\":\"+7-900-111-11-11\",\"password\":\"client123\",\"captchaId\":\""
                + captcha.id() + "\",\"captchaAnswer\":\"" + captcha.answer() + "\"}";
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isOk());
        mvc.perform(post("/api/auth/login").contentType(MediaType.APPLICATION_JSON).content(body))
                .andExpect(status().isBadRequest());
    }

    @Test
    void registerRejectsDuplicateEmailAdminPhoneAndInvalidEmail() throws Exception {
        // невалидный email -> 400
        Captcha c0 = captcha();
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Тест","phone":"+7-900-222-00-01","email":"not-an-email",
                                "password":"password123","captchaId":"%s","captchaAnswer":"%d"}
                                """.formatted(c0.id(), c0.answer())))
                .andExpect(status().isBadRequest());

        // телефон администратора -> 409
        Captcha c1 = captcha();
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Фейк Админ","phone":"+7-900-000-00-00","email":"fake@example.ru",
                                "password":"password123","captchaId":"%s","captchaAnswer":"%d"}
                                """.formatted(c1.id(), c1.answer())))
                .andExpect(status().isConflict());

        // успешная регистрация + дубликат email -> 409 (не 500)
        Captcha c2 = captcha();
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Клиент 1","phone":"+7-900-222-00-02","email":"dup@example.ru",
                                "password":"password123","captchaId":"%s","captchaAnswer":"%d"}
                                """.formatted(c2.id(), c2.answer())))
                .andExpect(status().isCreated());

        Captcha c3 = captcha();
        mvc.perform(post("/api/auth/register").contentType(MediaType.APPLICATION_JSON)
                        .content("""
                                {"fullName":"Клиент 2","phone":"+7-900-222-00-03","email":"dup@example.ru",
                                "password":"password123","captchaId":"%s","captchaAnswer":"%d"}
                                """.formatted(c3.id(), c3.answer())))
                .andExpect(status().isConflict());
    }

    @Test
    void unavailableGoodIsRejectedInOrderAndHiddenFromOffers() throws Exception {
        stock(flourId, "5.000", 1); // истекает завтра -> должно быть в offers, если доступно
        stock(milkId, "5.000", 10);

        mvc.perform(get("/api/offers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].goodId").value(goodId));

        Good bun = goods.findById(goodId).orElseThrow();
        bun.setAvailable(false);
        goods.save(bun);

        mvc.perform(post("/api/orders").contentType(MediaType.APPLICATION_JSON)
                        .content(order("ORD-UNAVAIL", "1")))
                .andExpect(status().isConflict());

        mvc.perform(get("/api/offers"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.length()").value(0));

        mvc.perform(get("/api/stoplist"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$[0].stopped").value(true));
    }

    private String loginBody(String phone, String password) throws Exception {
        Captcha captcha = captcha();
        return String.format(
                "{\"phone\":\"%s\",\"password\":\"%s\",\"captchaId\":\"%s\",\"captchaAnswer\":\"%d\"}",
                phone, password, captcha.id(), captcha.answer());
    }

    private Captcha captcha() throws Exception {
        MvcResult result = mvc.perform(get("/api/auth/captcha"))
                .andExpect(status().isOk())
                .andReturn();
        JsonNode node = json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
        Matcher matcher = Pattern.compile("(\\d+) \\+ (\\d+)").matcher(node.get("question").asText());
        if (!matcher.find()) throw new IllegalStateException("Не разобрать пример капчи");
        int answer = Integer.parseInt(matcher.group(1)) + Integer.parseInt(matcher.group(2));
        return new Captcha(node.get("id").asText(), answer);
    }

    private record Captcha(String id, int answer) {}

    private String idOf(MvcResult result) throws Exception {
        JsonNode node = json.readTree(result.getResponse().getContentAsString(StandardCharsets.UTF_8));
        return node.get("id").asText();
    }

    private String order(String number, String qty) {
        return """
                {"number":"%s","customerId":%d,"items":[{"goodId":%d,"quantity":%s}]}
                """.formatted(number, customerId, goodId, qty);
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
        return recipe;
    }
}
