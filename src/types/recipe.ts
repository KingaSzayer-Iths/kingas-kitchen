// src/types/recipe.ts
// TypeScript-modeller för Kingas Kitchen

import type { MainCategory } from '../data/categories';
import type { Occasion } from '../data/occasions';
import type { RecipeTagId } from '../data/tags';
export type { MainCategory } from '../data/categories';
export type { Occasion } from '../data/occasions';

// Svårighetsgrad
export type Difficulty = 'Lätt' | 'Medel' | 'Avancerad';

// Enskild ingrediens med stöd för portionsomräkning
export interface Ingredient {
  id: string;
  name: string;
  amount?: number; // Kan vara undefined för t.ex. "Salt och peppar"
  unit?: string;   // t.ex. "g", "dl", "msk", "krm", "st"
}

// Fullständig receptmodell
export interface Recipe {
  id: string;
  slug: string; // Unik URL-vänlig text, t.ex. "kramig-kycklingpasta"
  title: string;
  description: string;
  category: MainCategory;
  subcategory: string;
  occasions: Occasion[];
  tagIds?: RecipeTagId[];
  prepTimeMinutes: number;
  cookTimeMinutes: number;
  totalTimeMinutes: number;
  servings: number;
  difficulty: Difficulty;
  imageUrl: string;
  imageAlt: string;
  isFeatured: boolean;
  ingredients: Ingredient[];
  instructions: string[];
  servingTips?: string; // Valfritt serveringstips för rätten
  tips?: string; // Valfria praktiska matlagningsråd
  createdAt: string;
  defaultRating?: number; // Startbetyg mellan 1-5
}

// Privat skrivdata får aldrig läggas in i den publika receptlistan.
export type RecipeWriteData = Omit<Recipe, 'id' | 'createdAt' | 'tips'> & {
  tips?: string | null; // Utelämnat bevarar, null rensar.
  importedFromUrl?: string;
};

export type RecipeWriteInput = RecipeWriteData & Pick<Recipe, 'id' | 'createdAt'>;

export type RecipeClassification = Pick<Recipe, 'category' | 'subcategory' | 'occasions'>;

// Separat typ för administratörens privata receptkällor
export interface RecipeSource {
  recipeId: string;
  importedFromUrl: string;
}
