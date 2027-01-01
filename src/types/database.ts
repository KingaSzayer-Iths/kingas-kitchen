
// src/types/database.ts

// Beskriver JSON-värden som kan lagras i databasen
export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[];

// Beskriver ett recept som hämtas från databasen
export type RecipeRow = {
    id: string;
    slug: string;
    title: string;
    description: string;
    category: string;
    subcategory: string;
    occasions: string[];
    tag_ids: string[];
    prep_time_minutes: number;
    cook_time_minutes: number;
    total_time_minutes: number;
    servings: number;
    difficulty: string;
    image_url: string;
    image_alt: string;
    is_featured: boolean;
    ingredients: Json;
    instructions: string[];
    serving_tips: string | null;
    tips: string | null;
    default_rating: number | null;
    created_at: string;
};

// Kolumner som är valfria när ett nytt recept skapas
type OptionalRecipeFields =
    | 'occasions'
    | 'tag_ids'
    | 'is_featured'
    | 'serving_tips'
    | 'tips'
    | 'default_rating'
    | 'created_at';

// Beskriver data när ett nytt recept skapas
export type RecipeInsert =
    Omit<RecipeRow, OptionalRecipeFields> &
    Partial<Pick<RecipeRow, OptionalRecipeFields>>;

// Beskriver data när ett befintligt recept uppdateras
export type RecipeUpdate = Partial<RecipeRow>;

// Beskriver en intern receptkälla
export type RecipeSourceRow = {
    recipe_id: string;
    imported_from_url: string;
};

// Typer för att skapa och uppdatera receptkällor
export type RecipeSourceInsert = RecipeSourceRow;
export type RecipeSourceUpdate = Partial<RecipeSourceRow>;

// Beskriver databasens struktur för Supabase-klienten
export type Database = {
    public: {
        Tables: {
            recipes: {
                Row: RecipeRow;
                Insert: RecipeInsert;
                Update: RecipeUpdate;
                Relationships: [];
            };
            recipe_sources: {
                Row: RecipeSourceRow;
                Insert: RecipeSourceInsert;
                Update: RecipeSourceUpdate;
                Relationships: [
                    {
                        foreignKeyName: 'recipe_sources_recipe_id_fkey';
                        columns: ['recipe_id'];
                        isOneToOne: true;
                        referencedRelation: 'recipes';
                        referencedColumns: ['id'];
                    },
                ];
            };
        };
        Views: Record<never, never>;



        Functions: {
            create_recipe: {
                Args: {
                    p_recipe: Json;
                    p_source_url?: string | null;
                };
                Returns: RecipeRow;
            };

            update_recipe: {
                Args: {
                    p_recipe_id: string;
                    p_recipe: Json;
                    p_source_url?: string | null;
                };
                Returns: RecipeRow;
            };

            delete_recipe: {
                Args: {
                    p_recipe_id: string;
                };
                Returns: string;
            };
        };


        Enums: Record<never, never>;
        CompositeTypes: Record<never, never>;
    };
};
