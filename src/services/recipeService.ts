
// src/services/recipeService.ts

import { supabase } from '../lib/supabase';

import {
    mapRowToRecipe,
    mapRecipeToRow,
} from '../utils/recipeMapper';

import type { Recipe } from '../types/recipe';

// READ – Hämtar samtliga recept från Supabase
export async function getRecipes(): Promise<Recipe[]> {
    const { data, error } = await supabase
        .from('recipes')
        .select('*')
        .order('created_at', { ascending: false });

    // Hanterar fel vid hämtning
    if (error) {
        console.error('Fel vid hämtning av recept:', error);
        throw new Error('Det gick inte att hämta recepten.');
    }

    // Konverterar databasrader till applikationens receptmodell
    return (data ?? []).map(mapRowToRecipe);
}

// CREATE – Skapar ett recept och eventuell intern receptkälla
export async function createRecipe(
    recipe: Recipe
): Promise<Recipe> {
    // Konverterar receptet till databasformat
    const recipeRow = mapRecipeToRow(recipe);

    // Förbereder eventuell intern receptkälla
    const sourceUrl = recipe.importedFromUrl?.trim() || null;

    // Sparar recept och eventuell källa i samma transaktion
    const { data, error } = await supabase.rpc('create_recipe', {
        p_recipe: recipeRow,
        p_source_url: sourceUrl,
    });

    // Hanterar fel vid skapande
    if (error) {
        console.error('Fel vid skapande av recept:', error);
        throw new Error('Det gick inte att skapa receptet.');
    }

    // Kontrollerar att databasen returnerade receptet
    if (!data) {
        throw new Error('Det skapade receptet kunde inte hämtas.');
    }

    // Returnerar receptet i applikationens format
    return mapRowToRecipe(data);
}

// UPDATE – Uppdaterar ett befintligt recept och eventuell intern källa
export async function updateRecipe(
    recipe: Recipe
): Promise<Recipe> {
    // Konverterar receptet till databasformat
    const recipeRow = mapRecipeToRow(recipe);

    // Bevarar befintlig källa om ingen ny adress anges
    const sourceUrl = recipe.importedFromUrl?.trim() || null;

    // Uppdaterar recept och eventuell källa i samma transaktion
    const { data, error } = await supabase.rpc('update_recipe', {
        p_recipe_id: recipe.id,
        p_recipe: recipeRow,
        p_source_url: sourceUrl,
    });

    // Hanterar fel vid uppdatering
    if (error) {
        console.error('Fel vid uppdatering av recept:', error);

        if (error.code === 'P0002') {
            throw new Error('Receptet kunde inte hittas.');
        }

        throw new Error('Det gick inte att uppdatera receptet.');
    }

    // Kontrollerar att databasen returnerade receptet
    if (!data) {
        throw new Error('Det uppdaterade receptet kunde inte hämtas.');
    }

    // Returnerar receptet i applikationens format
    return mapRowToRecipe(data);
}
