
-- Skapar en säker databasfunktion för nya recept
-- Recept och eventuell intern källa sparas i samma transaktion

BEGIN;

CREATE FUNCTION public.create_recipe(
    p_recipe jsonb,
    p_source_url text DEFAULT NULL
)
RETURNS public.recipes
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_recipe public.recipes;
BEGIN
    -- Kontrollerar administratörsbehörighet
    IF auth.uid() IS DISTINCT FROM
        '5af2b254-8f7a-4dba-a3a8-694f05f40e81'::uuid
    THEN
        RAISE EXCEPTION 'Administratörsbehörighet krävs.'
            USING ERRCODE = '42501';
    END IF;

    -- Sparar receptet och returnerar den skapade raden
    INSERT INTO public.recipes
    SELECT *
    FROM jsonb_populate_record(
        NULL::public.recipes,
        p_recipe
    )
    RETURNING * INTO v_recipe;

    -- Sparar eventuell intern receptkälla separat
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
        );
    END IF;

    -- Returnerar endast publik receptinformation
    RETURN v_recipe;
END;
$$;

-- Tar bort offentlig åtkomst till funktionen
REVOKE ALL ON FUNCTION
    public.create_recipe(jsonb, text)
    FROM PUBLIC, anon, authenticated;

-- Tillåter anrop från autentiserade användare
GRANT EXECUTE ON FUNCTION
    public.create_recipe(jsonb, text)
    TO authenticated;

COMMIT;
