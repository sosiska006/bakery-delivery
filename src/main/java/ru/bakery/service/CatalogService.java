package ru.bakery.service;

import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import ru.bakery.dto.GoodView;
import ru.bakery.model.Good;
import ru.bakery.model.Recipe;
import ru.bakery.repository.GoodRepository;
import ru.bakery.repository.RecipeRepository;

import java.util.List;

@Service
public class CatalogService {

    private final GoodRepository goods;
    private final RecipeRepository recipes;

    public CatalogService(GoodRepository goods, RecipeRepository recipes) {
        this.goods = goods;
        this.recipes = recipes;
    }

    @Transactional(readOnly = true)
    public List<GoodView> list() {
        MapByGood grouped = new MapByGood(recipes.findAllFetched());
        return goods.findAll().stream()
                .map(g -> toView(g, grouped.of(g.getId())))
                .toList();
    }

    @Transactional(readOnly = true)
    public GoodView get(Long id) {
        Good good = goods.findById(id).orElseThrow(() ->
                new org.springframework.web.server.ResponseStatusException(
                        org.springframework.http.HttpStatus.NOT_FOUND, "Продукция с id " + id + " не найдена"));
        return toView(good, recipes.findByGoodId(id));
    }

    private GoodView toView(Good good, List<Recipe> recipe) {
        return new GoodView(good.getId(), good.getName(), good.getCategory(), good.getPrice(),
                good.isAvailable(),
                recipe.stream()
                        .map(r -> new GoodView.Ingredient(r.getProduct().getId(), r.getProduct().getName(),
                                r.getProduct().getUnit(), r.getQuantity()))
                        .toList());
    }

    /** Группировка строк рецепта по id продукции без лишних запросов. */
    private record MapByGood(List<Recipe> all) {
        List<Recipe> of(Long goodId) {
            return all.stream().filter(r -> r.getGood().getId().equals(goodId)).toList();
        }
    }
}
