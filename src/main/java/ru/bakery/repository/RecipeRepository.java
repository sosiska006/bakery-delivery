package ru.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import ru.bakery.model.Recipe;

import java.util.List;

public interface RecipeRepository extends JpaRepository<Recipe, Long> {

    @Query("select r from Recipe r join fetch r.good join fetch r.product where r.good.id = :goodId")
    List<Recipe> findByGoodId(Long goodId);

    @Query("select r from Recipe r join fetch r.good join fetch r.product")
    List<Recipe> findAllFetched();
}
