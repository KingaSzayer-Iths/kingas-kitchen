BEGIN;

SET LOCAL lock_timeout = '5s';
LOCK TABLE public.recipes IN ACCESS EXCLUSIVE MODE;
LOCK TABLE recipe_image_internal.paths, recipe_image_internal.detachments IN SHARE MODE;

-- En tillagd kolumn ändrar granskningsfingeravtrycket för hela receptraden.
DO $$
BEGIN
    IF EXISTS (SELECT 1 FROM recipe_image_internal.detachments WHERE verified_at IS NULL)
       OR EXISTS (SELECT 1 FROM recipe_image_internal.paths WHERE state IN ('uploading', 'reserved', 'deleting')) THEN
        RAISE EXCEPTION 'Bildhantering pågår eller väntar på verifiering.';
    END IF;
END;
$$;

ALTER TABLE public.recipes ADD COLUMN tips text;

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

    -- Kontrollera JSON-typen innan PostgreSQL konverterar värdet till text.
    IF p_recipe ? 'tips' AND pg_catalog.jsonb_typeof(p_recipe -> 'tips') NOT IN ('string', 'null') THEN
        RAISE EXCEPTION 'Tips måste anges som text.' USING ERRCODE = '22023';
    END IF;
    v_input := pg_catalog.jsonb_populate_record(
        NULL::public.recipes,
        p_recipe - 'tag_ids' - 'tips'
    );
    v_input.tips := NULLIF(pg_catalog.regexp_replace(p_recipe ->> 'tips', '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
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

    -- Kontrollera JSON-typen innan PostgreSQL konverterar värdet till text.
    IF p_recipe ? 'tips' AND pg_catalog.jsonb_typeof(p_recipe -> 'tips') NOT IN ('string', 'null') THEN
        RAISE EXCEPTION 'Tips måste anges som text.' USING ERRCODE = '22023';
    END IF;
    v_input := pg_catalog.jsonb_populate_record(
        NULL::public.recipes,
        p_recipe - 'tag_ids' - 'tips'
    );
    v_input.tips := NULLIF(pg_catalog.regexp_replace(p_recipe ->> 'tips', '^[[:space:]]+|[[:space:]]+$', '', 'g'), '');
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
        -- En klient som utelämnar tips bevarar befintligt innehåll.
        tips = CASE WHEN p_recipe ? 'tips' THEN v_input.tips ELSE recipes.tips END,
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
