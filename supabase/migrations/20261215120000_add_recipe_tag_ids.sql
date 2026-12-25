BEGIN;

CREATE SCHEMA recipe_tag_internal;
REVOKE ALL ON SCHEMA recipe_tag_internal FROM PUBLIC, anon, authenticated;
GRANT USAGE ON SCHEMA recipe_tag_internal TO authenticated;

CREATE FUNCTION recipe_tag_internal.normalize_ids(p_ids text[])
RETURNS text[]
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    allowed_ids CONSTANT text[] := ARRAY[
        'vegetarian', 'quick-and-easy', 'family-friendly', 'kid-friendly',
        'budget-friendly', 'lunchbox', 'freezer-friendly', 'make-ahead',
        'oven', 'air-fryer', 'slow-cooker', 'sous-vide', 'one-pot', 'grilled',
        'no-oven', 'no-cook', 'spring', 'summer', 'autumn', 'winter', 'year-round'
    ];
    tag_id text;
    normalized_ids text[] := '{}'::text[];
BEGIN
    IF p_ids IS NULL OR pg_catalog.array_ndims(p_ids) > 1 THEN
        RAISE EXCEPTION 'Recepttaggar måste vara en endimensionell lista.'
            USING ERRCODE = '22023';
    END IF;

    FOREACH tag_id IN ARRAY p_ids LOOP
        IF tag_id IS NULL THEN
            RAISE EXCEPTION 'Recepttaggar får inte innehålla null.'
                USING ERRCODE = '22023';
        END IF;
        IF NOT (tag_id COLLATE pg_catalog."C" = ANY (allowed_ids)) THEN
            RAISE EXCEPTION 'Listan innehåller ett okänt tagg-ID.'
                USING ERRCODE = '22023';
        END IF;
        IF NOT (tag_id COLLATE pg_catalog."C" = ANY (normalized_ids)) THEN
            normalized_ids := pg_catalog.array_append(normalized_ids, tag_id);
        END IF;
    END LOOP;

    RETURN normalized_ids;
END;
$$;

CREATE FUNCTION recipe_tag_internal.parse_ids(p_ids jsonb)
RETURNS text[]
LANGUAGE plpgsql
IMMUTABLE
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    element jsonb;
    tag_ids text[] := '{}'::text[];
BEGIN
    IF pg_catalog.jsonb_typeof(p_ids) IS DISTINCT FROM 'array' THEN
        RAISE EXCEPTION 'Recepttaggar måste anges som en lista med tagg-ID:n.'
            USING ERRCODE = '22023';
    END IF;

    -- Kontrollera JSON-typen innan PostgreSQL konverterar värdet till text.
    FOR element IN SELECT value FROM pg_catalog.jsonb_array_elements(p_ids) LOOP
        IF pg_catalog.jsonb_typeof(element) IS DISTINCT FROM 'string' THEN
            RAISE EXCEPTION 'Varje tagg-ID måste vara en textsträng.'
                USING ERRCODE = '22023';
        END IF;
        tag_ids := pg_catalog.array_append(tag_ids, element #>> '{}');
    END LOOP;

    RETURN recipe_tag_internal.normalize_ids(tag_ids);
END;
$$;

REVOKE ALL ON FUNCTION recipe_tag_internal.normalize_ids(text[]) FROM PUBLIC, anon, authenticated;
REVOKE ALL ON FUNCTION recipe_tag_internal.parse_ids(jsonb) FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION recipe_tag_internal.normalize_ids(text[]) TO authenticated;
GRANT EXECUTE ON FUNCTION recipe_tag_internal.parse_ids(jsonb) TO authenticated;

ALTER TABLE public.recipes
    ADD COLUMN tag_ids text[] NOT NULL DEFAULT '{}'::text[],
    ADD CONSTRAINT recipes_tag_ids_valid
        CHECK ((tag_ids = recipe_tag_internal.normalize_ids(tag_ids)) IS TRUE);

CREATE OR REPLACE FUNCTION public.create_recipe(
    p_recipe jsonb,
    p_source_url text DEFAULT NULL
)
RETURNS public.recipes
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_input public.recipes;
    v_recipe public.recipes;
BEGIN
    IF auth.uid() IS DISTINCT FROM
        '5af2b254-8f7a-4dba-a3a8-694f05f40e81'::uuid
    THEN
        RAISE EXCEPTION 'Administratörsbehörighet krävs.'
            USING ERRCODE = '42501';
    END IF;

    v_input := pg_catalog.jsonb_populate_record(
        NULL::public.recipes,
        p_recipe - 'tag_ids'
    );
    -- En hel receptrad använder inte kolumnens standardvärde vid INSERT.
    v_input.tag_ids := CASE WHEN p_recipe ? 'tag_ids'
        THEN recipe_tag_internal.parse_ids(p_recipe -> 'tag_ids')
        ELSE '{}'::text[]
    END;

    INSERT INTO public.recipes
    SELECT (v_input).*
    RETURNING * INTO v_recipe;

    IF p_source_url IS NOT NULL AND btrim(p_source_url) <> '' THEN
        INSERT INTO public.recipe_sources (recipe_id, imported_from_url)
        VALUES (v_recipe.id, btrim(p_source_url));
    END IF;

    RETURN v_recipe;
END;
$$;

CREATE OR REPLACE FUNCTION public.update_recipe(
    p_recipe_id text,
    p_recipe jsonb,
    p_source_url text DEFAULT NULL
)
RETURNS public.recipes
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_input public.recipes;
    v_recipe public.recipes;
    v_tag_ids text[];
BEGIN
    IF auth.uid() IS DISTINCT FROM
        '5af2b254-8f7a-4dba-a3a8-694f05f40e81'::uuid
    THEN
        RAISE EXCEPTION 'Administratörsbehörighet krävs.'
            USING ERRCODE = '42501';
    END IF;

    v_input := pg_catalog.jsonb_populate_record(
        NULL::public.recipes,
        p_recipe - 'tag_ids'
    );
    IF p_recipe ? 'tag_ids' THEN
        v_tag_ids := recipe_tag_internal.parse_ids(p_recipe -> 'tag_ids');
    END IF;

    UPDATE public.recipes
    SET
        slug = v_input.slug,
        title = v_input.title,
        description = v_input.description,
        category = v_input.category,
        subcategory = v_input.subcategory,
        occasions = v_input.occasions,
        -- Behåll radens aktuella taggar när klienten utelämnar fältet.
        tag_ids = COALESCE(v_tag_ids, recipes.tag_ids),
        prep_time_minutes = v_input.prep_time_minutes,
        cook_time_minutes = v_input.cook_time_minutes,
        total_time_minutes = v_input.total_time_minutes,
        servings = v_input.servings,
        difficulty = v_input.difficulty,
        image_url = v_input.image_url,
        image_alt = v_input.image_alt,
        is_featured = v_input.is_featured,
        ingredients = v_input.ingredients,
        instructions = v_input.instructions,
        serving_tips = v_input.serving_tips,
        default_rating = v_input.default_rating
    WHERE id = p_recipe_id
    RETURNING * INTO v_recipe;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Receptet kunde inte hittas.'
            USING ERRCODE = 'P0002';
    END IF;

    IF p_source_url IS NOT NULL AND btrim(p_source_url) <> '' THEN
        INSERT INTO public.recipe_sources (recipe_id, imported_from_url)
        VALUES (v_recipe.id, btrim(p_source_url))
        ON CONFLICT (recipe_id)
        DO UPDATE SET imported_from_url = EXCLUDED.imported_from_url;
    END IF;

    RETURN v_recipe;
END;
$$;

COMMIT;
