
-- Skapar en säker funktion för borttagning av recept
-- Tillhörande privata receptkällor raderas genom ON DELETE CASCADE

BEGIN;

-- Raderar ett befintligt recept
CREATE FUNCTION public.delete_recipe(
    p_recipe_id text
)
RETURNS text
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = ''
AS $$
DECLARE
    v_deleted_id text;
BEGIN
    -- Kontrollerar administratörsbehörighet
    IF auth.uid() IS DISTINCT FROM
        '5af2b254-8f7a-4dba-a3a8-694f05f40e81'::uuid
    THEN
        RAISE EXCEPTION 'Administratörsbehörighet krävs.'
            USING ERRCODE = '42501';
    END IF;

    -- Raderar receptet och returnerar dess ID
    -- Eventuell privat källa raderas genom ON DELETE CASCADE
    DELETE FROM public.recipes
    WHERE id = p_recipe_id
    RETURNING id INTO v_deleted_id;

    -- Kontrollerar att receptet finns
    IF NOT FOUND THEN
        RAISE EXCEPTION 'Receptet kunde inte hittas.'
            USING ERRCODE = 'P0002';
    END IF;

    -- Returnerar ID för det raderade receptet
    RETURN v_deleted_id;
END;
$$;

-- Tar bort offentlig åtkomst till funktionen
REVOKE ALL ON FUNCTION
    public.delete_recipe(text)
    FROM PUBLIC, anon, authenticated;

-- Tillåter anrop från autentiserade användare
GRANT EXECUTE ON FUNCTION
    public.delete_recipe(text)
    TO authenticated;

COMMIT;
