
// src/utils/recipeMapper.ts

import type {
    Recipe,
    Ingredient,
    MainCategory,
    Occasion,
    Difficulty,
} from '../types/recipe';

import type {
    RecipeRow,
    RecipeInsert,
    RecipeSourceInsert,
} from '../types/database';

// Konverterar ett recept från camelCase till snake_case
export function mapRecipeToRow(recipe: Recipe): RecipeInsert {
    return {
        id: recipe.id,
        slug: recipe.slug,
        title: recipe.title,
        description: recipe.description,
        category: recipe.category,
        subcategory: recipe.subcategory,
        occasions: recipe.occasions,
        prep_time_minutes: recipe.prepTimeMinutes,
        cook_time_minutes: recipe.cookTimeMinutes,
        total_time_minutes: recipe.totalTimeMinutes,
        servings: recipe.servings,
        difficulty: recipe.difficulty,
        image_url: recipe.imageUrl,
        image_alt: recipe.imageAlt,
        is_featured: recipe.isFeatured,
        ingredients: recipe.ingredients.map((ingredient) => ({
            ...ingredient,
        })),
        instructions: recipe.instructions,
        serving_tips: recipe.servingTips ?? null,
        default_rating: recipe.defaultRating ?? null,
        created_at: recipe.createdAt,
    };
}

// Förbereder receptets interna källa för den skyddade tabellen
export function mapRecipeSourceToRow(
    recipe: Recipe
): RecipeSourceInsert | null {
    if (!recipe.importedFromUrl?.trim()) {
        return null;
    }

    return {
        recipe_id: recipe.id,
        imported_from_url: recipe.importedFromUrl,
    };
}

// Konverterar ett recept från snake_case till camelCase
export function mapRowToRecipe(row: RecipeRow): Recipe {
    return {
        id: row.id,
        slug: row.slug,
        title: row.title,
        description: row.description,
        category: row.category as MainCategory,
        subcategory: row.subcategory,
        occasions: row.occasions as Occasion[],
        prepTimeMinutes: row.prep_time_minutes,
        cookTimeMinutes: row.cook_time_minutes,
        totalTimeMinutes: row.total_time_minutes,
        servings: row.servings,
        difficulty: row.difficulty as Difficulty,
        imageUrl: row.image_url,
        imageAlt: row.image_alt,
        isFeatured: row.is_featured,
        ingredients: row.ingredients as unknown as Ingredient[],
        instructions: row.instructions,
        servingTips: row.serving_tips ?? undefined,
        defaultRating: row.default_rating ?? undefined,
        createdAt: row.created_at,
    };
}

