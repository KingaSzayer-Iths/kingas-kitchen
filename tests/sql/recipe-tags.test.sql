\set ON_ERROR_STOP on

-- Körs i en tom, isolerad PostgreSQL-databas med syntetiska roller och recept.
CREATE ROLE anon;
CREATE ROLE authenticated;
CREATE SCHEMA auth;
GRANT USAGE ON SCHEMA public, auth TO anon, authenticated;

-- Simulerar den verifierade administratörskontrollen utan Supabase Auth.
CREATE FUNCTION auth.uid() RETURNS uuid
LANGUAGE sql STABLE
AS $$
    SELECT CASE current_setting('recipe_test.identity', true)
        WHEN 'admin' THEN '5af2b254-8f7a-4dba-a3a8-694f05f40e81'::uuid
        WHEN 'visitor' THEN '00000000-0000-4000-8000-000000000001'::uuid
    END
$$;

CREATE TABLE public.recipes (
    id text PRIMARY KEY,
    slug text NOT NULL UNIQUE,
    title text NOT NULL CHECK (btrim(title) <> ''),
    description text NOT NULL,
    category text NOT NULL,
    subcategory text NOT NULL,
    occasions text[] NOT NULL DEFAULT '{}'::text[],
    prep_time_minutes integer NOT NULL CHECK (prep_time_minutes >= 0),
    cook_time_minutes integer NOT NULL CHECK (cook_time_minutes >= 0),
    total_time_minutes integer NOT NULL CHECK (total_time_minutes = prep_time_minutes + cook_time_minutes),
    servings integer NOT NULL CHECK (servings > 0),
    difficulty text NOT NULL CHECK (difficulty IN ('Lätt', 'Medel', 'Avancerad')),
    image_url text NOT NULL,
    image_alt text NOT NULL,
    is_featured boolean NOT NULL DEFAULT false,
    ingredients jsonb NOT NULL,
    instructions text[] NOT NULL,
    serving_tips text,
    default_rating numeric CHECK (default_rating BETWEEN 1 AND 5),
    created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.recipe_sources (
    recipe_id text PRIMARY KEY REFERENCES public.recipes (id),
    imported_from_url text NOT NULL CHECK (imported_from_url LIKE 'https://%.invalid/%')
);

ALTER TABLE public.recipes ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recipe_sources ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.recipes TO anon, authenticated;
GRANT INSERT, UPDATE ON public.recipes TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.recipe_sources TO authenticated;
CREATE POLICY public_read ON public.recipes FOR SELECT TO anon, authenticated USING (true);
CREATE POLICY admin_insert ON public.recipes FOR INSERT TO authenticated
    WITH CHECK (current_setting('recipe_test.identity', true) = 'admin');
CREATE POLICY admin_update ON public.recipes FOR UPDATE TO authenticated
    USING (current_setting('recipe_test.identity', true) = 'admin')
    WITH CHECK (current_setting('recipe_test.identity', true) = 'admin');
CREATE POLICY admin_sources ON public.recipe_sources TO authenticated
    USING (current_setting('recipe_test.identity', true) = 'admin')
    WITH CHECK (current_setting('recipe_test.identity', true) = 'admin');

\ir ../../supabase/migrations/20261206140000_create_recipe_function.sql
\ir ../../supabase/migrations/20261206150000_update_recipe_function.sql

INSERT INTO public.recipes
SELECT 'recipe-' || n, 'synthetic-' || n, 'Syntetiskt recept ' || n,
    'Syntetisk beskrivning', 'Huvudrätter', 'Nötkött', ARRAY['Sommarfest'],
    5, 10, 15, 2, 'Lätt', '/synthetic.webp', 'Syntetisk bild', false,
    '[{"id":"ingredient-1","name":"Ingrediens"}]'::jsonb,
    ARRAY['Syntetiskt steg'], NULL, NULL, '2026-01-01 00:00:00+00'::timestamptz
FROM generate_series(1, 15) AS n;

INSERT INTO public.recipe_sources VALUES ('recipe-1', 'https://source.invalid/legacy');

CREATE TEMP TABLE recipes_before AS SELECT to_jsonb(recipes) AS data FROM public.recipes;
CREATE TEMP TABLE rpcs_before AS
SELECT oid, proacl, pg_get_functiondef(oid) AS definition
FROM pg_proc
WHERE oid IN ('public.create_recipe(jsonb,text)'::regprocedure,
              'public.update_recipe(text,jsonb,text)'::regprocedure);

CREATE FUNCTION pg_temp.assert_test(assertion boolean, description text) RETURNS void
LANGUAGE plpgsql
AS $$
BEGIN
    IF assertion IS NOT TRUE THEN
        RAISE EXCEPTION 'Test misslyckades: %', description;
    END IF;
    RAISE NOTICE 'OK: %', description;
END;
$$;

-- Framkalla ett DDL-fel sist i migrationen efter kolumnen och CREATE-funktionen.
CREATE FUNCTION pg_temp.fail_update_migration() RETURNS event_trigger
LANGUAGE plpgsql
AS $$
BEGIN
    IF EXISTS (
        SELECT FROM pg_event_trigger_ddl_commands()
        WHERE object_identity LIKE 'public.update_recipe(%'
    ) THEN
        RAISE EXCEPTION 'Avsiktligt fel för test av migrationens återställning';
    END IF;
END;
$$;

CREATE EVENT TRIGGER fail_update_migration ON ddl_command_end
    WHEN TAG IN ('CREATE FUNCTION') EXECUTE FUNCTION pg_temp.fail_update_migration();
\set ON_ERROR_STOP off
\ir ../../supabase/migrations/20261215120000_add_recipe_tag_ids.sql
\set ON_ERROR_STOP on
DROP EVENT TRIGGER fail_update_migration;

SELECT pg_temp.assert_test(
    NOT EXISTS (SELECT FROM pg_attribute WHERE attrelid = 'public.recipes'::regclass
                AND attname = 'tag_ids' AND NOT attisdropped)
    AND to_regnamespace('recipe_tag_internal') IS NULL
    AND (SELECT count(*) = 2 AND bool_and(p.proacl = r.proacl AND pg_get_functiondef(p.oid) = r.definition)
         FROM pg_proc p JOIN rpcs_before r USING (oid)),
    'DDL-fel återställer kolumnen, internschemat och båda RPC-definitionerna'
);

\ir ../../supabase/migrations/20261215120000_add_recipe_tag_ids.sql

SELECT pg_temp.assert_test(
    (SELECT count(*) = 15 AND bool_and(tag_ids = '{}'::text[]) FROM public.recipes)
    AND NOT EXISTS (
        (SELECT to_jsonb(recipes) - 'tag_ids' FROM public.recipes)
        EXCEPT (SELECT data FROM recipes_before)
    ),
    'Alla 15 recept och deras äldre kategori- och tillfällesvärden bevaras'
);
SELECT pg_temp.assert_test(
    (SELECT count(*) = 2 AND bool_and(p.proacl = r.proacl AND NOT p.prosecdef
        AND p.proconfig = ARRAY['search_path=""'])
     FROM pg_proc p JOIN rpcs_before r USING (oid)),
    'RPC-signaturer, ACL, SECURITY INVOKER och search_path bevaras'
);
SELECT pg_temp.assert_test(
    NOT has_schema_privilege('anon', 'recipe_tag_internal', 'USAGE')
    AND has_schema_privilege('authenticated', 'recipe_tag_internal', 'USAGE')
    AND NOT has_function_privilege('anon', 'recipe_tag_internal.normalize_ids(text[])', 'EXECUTE')
    AND NOT has_function_privilege('anon', 'recipe_tag_internal.parse_ids(jsonb)', 'EXECUTE')
    AND NOT has_function_privilege('anon', 'public.create_recipe(jsonb,text)', 'EXECUTE')
    AND NOT has_function_privilege('anon', 'public.update_recipe(text,jsonb,text)', 'EXECUTE')
    AND NOT has_table_privilege('anon', 'public.recipes', 'INSERT, UPDATE')
    AND NOT has_table_privilege('anon', 'public.recipe_sources', 'SELECT')
    AND (SELECT relrowsecurity FROM pg_class WHERE oid = 'public.recipes'::regclass),
    'Publika skrivbehörigheter, skydd för källor och RLS bevaras'
);
SELECT pg_temp.assert_test(
    recipe_tag_internal.normalize_ids(ARRAY[
        'vegetarian', 'quick-and-easy', 'family-friendly', 'kid-friendly',
        'budget-friendly', 'lunchbox', 'freezer-friendly', 'make-ahead',
        'oven', 'air-fryer', 'slow-cooker', 'sous-vide', 'one-pot', 'grilled',
        'no-oven', 'no-cook', 'spring', 'summer', 'autumn', 'winter', 'year-round'
    ]) IS NOT NULL,
    'Den installerade validatorn godtar alla 21 ID:n'
);

SET ROLE anon;
SELECT pg_temp.assert_test(
    (SELECT count(*) = 15 FROM public.recipes),
    'Besökaren kan läsa publika recept'
);
RESET ROLE;

SET ROLE authenticated;
SET recipe_test.identity = 'visitor';
DO $$
DECLARE
    payload jsonb;
BEGIN
    SELECT to_jsonb(recipes) INTO STRICT payload FROM public.recipes WHERE id = 'recipe-1';
    BEGIN
        PERFORM public.create_recipe(payload);
        RAISE EXCEPTION 'CREATE borde kräva administratör';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    BEGIN
        PERFORM public.update_recipe('recipe-1', payload);
        RAISE EXCEPTION 'UPDATE borde kräva administratör';
    EXCEPTION WHEN insufficient_privilege THEN NULL;
    END;
    UPDATE public.recipes SET tag_ids = ARRAY['oven'] WHERE id = 'recipe-1';
    PERFORM pg_temp.assert_test(NOT FOUND, 'RLS blockerar direkt uppdatering för vanlig användare');
    PERFORM pg_temp.assert_test(
        (SELECT count(*) = 0 FROM public.recipe_sources),
        'Vanliga användare kan inte läsa privata källor'
    );
END;
$$;

SET recipe_test.identity = 'admin';
DO $$
DECLARE
    old_payload jsonb;
    bad_tags jsonb;
    saved public.recipes;
BEGIN
    SELECT to_jsonb(recipes) - 'tag_ids' INTO STRICT old_payload
    FROM public.recipes WHERE id = 'recipe-1';

    saved := public.create_recipe(old_payload || '{"id":"legacy-create","slug":"legacy-create"}');
    PERFORM pg_temp.assert_test(saved.tag_ids = '{}'::text[], 'Äldre CREATE får en tom tagglista');

    saved := public.create_recipe(old_payload || '{
        "id":"tagged-create","slug":"tagged-create","tag_ids":["oven","spring","oven","winter","spring"]
    }');
    PERFORM pg_temp.assert_test(
        saved.tag_ids = ARRAY['oven', 'spring', 'winter'],
        'Ny CREATE sparar unika ID:n i första förekomstens ordning'
    );

    saved := public.update_recipe('recipe-1', old_payload || '{"tag_ids":["summer","oven","summer"]}');
    PERFORM pg_temp.assert_test(saved.tag_ids = ARRAY['summer', 'oven'], 'Ny UPDATE normaliserar taggar');

    saved := public.update_recipe('recipe-1', old_payload || '{
        "id":"ignored","created_at":"2000-01-01T00:00:00Z","title":"Äldre klient sparar"
    }');
    PERFORM pg_temp.assert_test(
        saved.tag_ids = ARRAY['summer', 'oven'] AND saved.title = 'Äldre klient sparar'
        AND saved.id = 'recipe-1' AND saved.created_at = '2026-01-01 00:00:00+00'::timestamptz
        AND saved.occasions = ARRAY['Sommarfest'] AND saved.subcategory = 'Nötkött',
        'Äldre UPDATE bevarar senaste taggar, ID, skapelsedatum och klassificering'
    );

    FOR bad_tags IN
        SELECT value FROM jsonb_array_elements(
            '[null, 1, "oven", {}, [null], [1], [true], [{}], [["oven"]], ["unknown"], ["OVEN"]]'
        )
    LOOP
        BEGIN
            PERFORM public.create_recipe(old_payload || jsonb_build_object(
                'id', 'invalid-create', 'slug', 'invalid-create', 'tag_ids', bad_tags
            ));
            RAISE EXCEPTION 'CREATE godtog ogiltiga taggar: %', bad_tags;
        EXCEPTION WHEN invalid_parameter_value THEN NULL;
        END;
        BEGIN
            PERFORM public.update_recipe('recipe-1', old_payload || jsonb_build_object('tag_ids', bad_tags));
            RAISE EXCEPTION 'UPDATE godtog ogiltiga taggar: %', bad_tags;
        EXCEPTION WHEN invalid_parameter_value THEN NULL;
        END;
    END LOOP;
    PERFORM pg_temp.assert_test(
        NOT EXISTS (SELECT FROM public.recipes WHERE id = 'invalid-create')
        AND (SELECT tag_ids = ARRAY['summer', 'oven'] AND title = 'Äldre klient sparar'
             FROM public.recipes WHERE id = 'recipe-1'),
        'Båda RPC avvisar null, felaktiga typer, nästlade listor och okända ID:n'
    );

    BEGIN
        PERFORM public.create_recipe(old_payload || '{
            "id":"atomic-create","slug":"atomic-create","tag_ids":["lunchbox"]
        }', 'invalid-source');
        RAISE EXCEPTION 'Källans avsiktliga CHECK-fel uteblev';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        PERFORM public.update_recipe('recipe-1', old_payload || '{"tag_ids":["winter"]}', 'invalid-source');
        RAISE EXCEPTION 'Källans avsiktliga CHECK-fel uteblev';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    PERFORM pg_temp.assert_test(
        NOT EXISTS (SELECT FROM public.recipes WHERE id = 'atomic-create')
        AND (SELECT tag_ids = ARRAY['summer', 'oven'] AND title = 'Äldre klient sparar'
             FROM public.recipes WHERE id = 'recipe-1')
        AND (SELECT imported_from_url = 'https://source.invalid/legacy'
             FROM public.recipe_sources WHERE recipe_id = 'recipe-1'),
        'Källfel återställer CREATE och UPDATE inklusive taggar och privat källa'
    );

    saved := public.update_recipe('recipe-1', old_payload || '{"tag_ids":[]}', 'https://source.invalid/new');
    PERFORM pg_temp.assert_test(
        saved.tag_ids = '{}'::text[]
        AND (SELECT imported_from_url = 'https://source.invalid/new' FROM public.recipe_sources WHERE recipe_id = 'recipe-1')
        AND NOT (to_jsonb(saved) ? 'imported_from_url'),
        'Uttryckligt tom lista rensar taggar och en sparad källa ligger separat'
    );

    BEGIN
        UPDATE public.recipes SET tag_ids = ARRAY['oven', 'oven'] WHERE id = 'recipe-1';
        RAISE EXCEPTION 'Direkt skrivning godtog dubbletter';
    EXCEPTION WHEN check_violation THEN NULL;
    END;
    BEGIN
        UPDATE public.recipes SET tag_ids = ARRAY[['oven'], ['spring']] WHERE id = 'recipe-1';
        RAISE EXCEPTION 'Direkt skrivning godtog flerdimensionell lista';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        UPDATE public.recipes SET tag_ids = ARRAY['unknown'] WHERE id = 'recipe-1';
        RAISE EXCEPTION 'Direkt skrivning godtog okänt ID';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        UPDATE public.recipes SET tag_ids = ARRAY['oven', NULL] WHERE id = 'recipe-1';
        RAISE EXCEPTION 'Direkt skrivning godtog null i listan';
    EXCEPTION WHEN invalid_parameter_value THEN NULL;
    END;
    BEGIN
        UPDATE public.recipes SET tag_ids = NULL WHERE id = 'recipe-1';
        RAISE EXCEPTION 'Direkt skrivning godtog SQL NULL';
    EXCEPTION WHEN not_null_violation THEN NULL;
    END;
    BEGIN
        UPDATE public.recipes SET tag_ids = ARRAY[1] WHERE id = 'recipe-1';
        RAISE EXCEPTION 'Direkt skrivning godtog ett tal som tagg-ID';
    EXCEPTION WHEN invalid_parameter_value OR datatype_mismatch THEN NULL;
    END;
    UPDATE public.recipes SET tag_ids = ARRAY['spring', 'oven'] WHERE id = 'recipe-1';
    PERFORM pg_temp.assert_test(
        (SELECT tag_ids = ARRAY['spring', 'oven'] FROM public.recipes WHERE id = 'recipe-1'),
        'Direkt skrivning godtar giltiga listor och avvisar ogiltiga värden'
    );
END;
$$;
RESET ROLE;
