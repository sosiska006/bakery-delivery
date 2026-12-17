package ru.bakery.repository;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import ru.bakery.model.Recipe;

import java.util.Collection;
import java.util.List;

public interface RecipeRepository extends JpaRepository<Recipe, Long> {

    @Query("select r from Recipe r join fetch r.good join fetch r.product where r.good.id = :goodId")
    List<Recipe> findByGoodId(@Param("goodId") Long goodId);

    @Query("select r from Recipe r join fetch r.good join fetch r.product where r.good.id in :goodIds")
    List<Recipe> findByGoodIdIn(@Param("goodIds") Collection<Long> goodIds);

    @Query("select r from Recipe r join fetch r.good join fetch r.product")
    List<Recipe> findAllFetched();
}
