
-- Skapar en säker RPC-funktion för uppdatering av recept
-- Bevarar receptets ID, skapelsedatum och befintliga privata källa

BEGIN;

-- Uppdaterar ett befintligt recept och eventuell intern källa
CREATE FUNCTION public.update_recipe(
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
BEGIN
    -- Kontrollerar administratörsbehörighet
    IF auth.uid() IS DISTINCT FROM
        '5af2b254-8f7a-4dba-a3a8-694f05f40e81'::uuid
    THEN
        RAISE EXCEPTION 'Administratörsbehörighet krävs.'
            USING ERRCODE = '42501';
    END IF;

    -- Konverterar inkommande JSON till databasformat
    v_input := jsonb_populate_record(
        NULL::public.recipes,
        p_recipe
    );

    -- Uppdaterar receptet utan att ändra ID eller skapelsedatum
    UPDATE public.recipes
    SET
        slug = v_input.slug,
        title = v_input.title,
        description = v_input.description,
        category = v_input.category,
        subcategory = v_input.subcategory,
        occasions = v_input.occasions,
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

    -- Kontrollerar att receptet finns
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Receptet kunde inte hittas.'
            USING ERRCODE = 'P0002';
    END IF;

    -- Uppdaterar eller skapar en intern källa vid behov
    IF p_source_url IS NOT NULL
        AND btrim(p_source_url) <> ''
    THEN
        INSERT INTO public.recipe_sources (
            recipe_id,
            imported_from_url
        )
        VALUES (
            v_recipe.id,
            btrim(p_source_url)
        )
        ON CONFLICT (recipe_id)
        DO UPDATE SET
            imported_from_url = EXCLUDED.imported_from_url;
    END IF;

    -- Returnerar endast publik receptinformation
    RETURN v_recipe;
END;
$$;

-- Tar bort offentlig åtkomst till funktionen
REVOKE ALL ON FUNCTION
    public.update_recipe(text, jsonb, text)
    FROM PUBLIC, anon, authenticated;

-- Tillåter anrop från autentiserade användare
GRANT EXECUTE ON FUNCTION
    public.update_recipe(text, jsonb, text)
    TO authenticated;

COMMIT;
