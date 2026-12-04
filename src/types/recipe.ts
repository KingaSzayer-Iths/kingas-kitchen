// src/types/recipe.ts
// TypeScript-modeller för Kingas Kitchen

// De 8 officiella huvudkategorierna
export type MainCategory =
  | 'Förrätter'
  | 'Huvudrätter'
  | 'Efterrätter'
  | 'Grytor'
  | 'Soppor'
  | 'Grillat'
  | 'Buffé'
  | 'Bakning';

// Officiella tillfällen
export type Occasion =
  | 'Frukost'
  | 'Brunch'
  | 'Buffé'
  | 'Födelsedag'
  | 'Jul'
  | 'Påsk'
  | 'Midsommar'
  | 'Nyår'
  | 'Sommarfest'
  | 'Vardagsmiddag'
  | 'Helgmiddag';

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
  importedFromUrl?: string; // Intern metadata från receptimport (visas ej i UI, används för dubblettkontroll)
  createdAt: string;
  defaultRating?: number; // Startbetyg mellan 1-5
}

// Informationsstruktur för kategorier i menyer och karuseller
export interface CategoryInfo {
  id: MainCategory;
  slug: string;
  name: MainCategory;
  description: string;
  imageUrl: string;
  subcategories: readonly string[];
}

// Informationsstruktur för tillfällen
export interface OccasionInfo {
  id: Occasion;
  slug: string;
  name: Occasion;
  description: string;
  imageUrl: string;
}
