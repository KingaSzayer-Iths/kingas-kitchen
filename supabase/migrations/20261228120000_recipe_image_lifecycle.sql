-- Ange och granska projektets publika origin i samma SQL-session före installation.
-- SET kingas.recipe_image_origin = 'https://<project>.supabase.co';
BEGIN;

CREATE SCHEMA recipe_image_internal;
REVOKE ALL ON SCHEMA recipe_image_internal FROM PUBLIC, anon, authenticated, service_role;

CREATE TABLE recipe_image_internal.coordination (
    id integer PRIMARY KEY CHECK (id = 1),
    origin text NOT NULL CHECK (origin ~ '^https?://[a-zA-Z0-9.-]+(:[0-9]+)?$'),
    revision bigint NOT NULL DEFAULT 0
);
INSERT INTO recipe_image_internal.coordination (id, origin)
VALUES (1, current_setting('kingas.recipe_image_origin', true));

CREATE TABLE recipe_image_internal.paths (
    path text PRIMARY KEY CHECK (path ~ '^recipes/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.]webp$'),
    state text NOT NULL CHECK (state IN ('uploading', 'available', 'reserved', 'deleting', 'deleted')),
    object_id uuid,
    operation_id uuid,
    changed_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    CHECK (state = 'uploading' OR object_id IS NOT NULL OR state = 'deleted')
);

CREATE TABLE recipe_image_internal.detachments (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    path text NOT NULL REFERENCES recipe_image_internal.paths(path),
    recipe_id text NOT NULL,
    recipe_title text NOT NULL,
    expected_image_hash text,
    detached_at timestamptz NOT NULL DEFAULT clock_timestamp(),
    verified_at timestamptz
);
CREATE INDEX recipe_image_detachments_path_idx ON recipe_image_internal.detachments(path);

LOCK TABLE public.recipes IN SHARE ROW EXCLUSIVE MODE;

-- Registrera enbart befintliga objekt i den verifierade namnstrukturen. Lagringsmetadata ändras inte.
INSERT INTO recipe_image_internal.paths(path, state, object_id, changed_at)
SELECT name, 'available', id, coalesce(updated_at, created_at, clock_timestamp())
FROM storage.objects
WHERE bucket_id = 'recipe-images'
  AND name ~ '^recipes/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.]webp$';

-- En verklig radändring serialiserar även äldre transaktionssnapshots.
CREATE FUNCTION recipe_image_internal.lock_references() RETURNS void
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' SET row_security = off AS $$
BEGIN
    UPDATE recipe_image_internal.coordination SET revision = revision + 1 WHERE id = 1;
    IF NOT FOUND THEN RAISE EXCEPTION 'Bildhanteringen är inte konfigurerad.'; END IF;
END $$;

CREATE FUNCTION recipe_image_internal.canonical_path(p_url text) RETURNS text
LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT CASE WHEN p_url = c.origin || '/storage/v1/object/public/recipe-images/' || x.path
                 AND x.path ~ '^recipes/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.]webp$'
           THEN x.path END
    FROM recipe_image_internal.coordination c
    CROSS JOIN LATERAL (SELECT substring(p_url FROM char_length(c.origin || '/storage/v1/object/public/recipe-images/') + 1) AS path) x
    WHERE c.id = 1;
$$;

-- Konservativ ASCII-normalisering för alternativa och kodade Storage-referenser.
CREATE FUNCTION recipe_image_internal.reference_text(p_url text) RETURNS text
LANGUAGE plpgsql IMMUTABLE SET search_path = '' AS $$
DECLARE v text := lower(p_url); previous text; part text; i integer;
BEGIN
    IF v IS NULL OR char_length(v) > 16000 THEN RETURN NULL; END IF;
    FOR i IN 1..4 LOOP
        previous := v;
        FOR part IN SELECT DISTINCT m[1] FROM regexp_matches(v, '%([0-7][0-9a-f])', 'g') m LOOP
            IF part = '00' THEN RETURN NULL; END IF;
            v := replace(v, '%' || part, lower(chr(get_byte(decode(part, 'hex'), 0))));
        END LOOP;
        EXIT WHEN previous = v;
    END LOOP;
    IF v ~ '%[0-7][0-9a-f]' THEN RETURN NULL; END IF;
    RETURN replace(replace(replace(replace(v, chr(92), '/'), chr(9), ''), chr(10), ''), chr(13), '');
END $$;

CREATE FUNCTION recipe_image_internal.ambiguous_reference(p_url text) RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT recipe_image_internal.reference_text(p_url) IS NULL OR
      (position('recipe-images' IN recipe_image_internal.reference_text(p_url)) > 0 AND recipe_image_internal.canonical_path(p_url) IS NULL);
$$;

CREATE FUNCTION recipe_image_internal.references_path(p_url text, p_path text) RETURNS boolean
LANGUAGE sql STABLE SET search_path = '' AS $$
    SELECT p_path ~ '^recipes/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.]webp$'
      AND (coalesce(recipe_image_internal.canonical_path(p_url) = p_path, false)
      OR coalesce(position(substring(p_path FROM 9 FOR 36) IN recipe_image_internal.reference_text(p_url)) > 0, true));
$$;

CREATE FUNCTION recipe_image_internal.guard_statement() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' SET row_security = off AS $$
BEGIN
    PERFORM recipe_image_internal.lock_references();
    RETURN NULL;
END $$;

CREATE FUNCTION recipe_image_internal.guard_row() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = '' SET row_security = off AS $$
DECLARE old_path text; new_path text; current_path recipe_image_internal.paths%ROWTYPE;
BEGIN
    IF TG_OP = 'UPDATE' AND NEW.image_url IS NOT DISTINCT FROM OLD.image_url THEN RETURN NEW; END IF;
    IF TG_OP <> 'DELETE' THEN
        new_path := recipe_image_internal.canonical_path(NEW.image_url);
        IF recipe_image_internal.ambiguous_reference(NEW.image_url) THEN
            RAISE EXCEPTION 'Bildadressen behöver granskas. Använd den bekräftade bildadressen.' USING ERRCODE = 'P0001';
        END IF;
        IF EXISTS (SELECT 1 FROM recipe_image_internal.paths p
                   WHERE p.state IN ('reserved','deleting','deleted','uploading')
                     AND recipe_image_internal.references_path(NEW.image_url, p.path)) THEN
            RAISE EXCEPTION 'Bilden är inte tillgänglig för nya receptreferenser.' USING ERRCODE = 'P0001';
        END IF;
        IF new_path IS NOT NULL THEN
            SELECT * INTO current_path FROM recipe_image_internal.paths WHERE path = new_path;
            IF NOT FOUND OR current_path.state <> 'available' OR NOT EXISTS (
                SELECT 1 FROM storage.objects o WHERE o.bucket_id = 'recipe-images' AND o.name = new_path AND o.id = current_path.object_id
            ) THEN RAISE EXCEPTION 'Bildens uppladdning kunde inte verifieras.' USING ERRCODE = 'P0001'; END IF;
        END IF;
    END IF;
    IF TG_OP <> 'INSERT' THEN
        old_path := recipe_image_internal.canonical_path(OLD.image_url);
        IF old_path IS NOT NULL AND old_path IS DISTINCT FROM new_path THEN
            -- Skyddet registreras i samma transaktion, även när klienten tappar svaret.
            IF NOT EXISTS (SELECT 1 FROM recipe_image_internal.paths WHERE path = old_path) THEN
                -- En trasig äldre referens får ersättas, men sökvägen får aldrig återanvändas.
                INSERT INTO recipe_image_internal.paths(path,state) VALUES(old_path,'deleted');
            END IF;
            INSERT INTO recipe_image_internal.detachments(path, recipe_id, recipe_title, expected_image_hash)
            VALUES (old_path, OLD.id, OLD.title,
              CASE WHEN TG_OP <> 'DELETE' THEN encode(sha256(convert_to(NEW.image_url,'UTF8')), 'hex') END);
        END IF;
    END IF;
    IF TG_OP = 'DELETE' THEN RETURN OLD; END IF;
    RETURN NEW;
END $$;

CREATE TRIGGER recipe_image_guard_statement BEFORE INSERT OR UPDATE OR DELETE ON public.recipes
FOR EACH STATEMENT EXECUTE FUNCTION recipe_image_internal.guard_statement();
CREATE TRIGGER recipe_image_guard_row BEFORE INSERT OR UPDATE OF image_url OR DELETE ON public.recipes
FOR EACH ROW EXECUTE FUNCTION recipe_image_internal.guard_row();

CREATE FUNCTION recipe_image_internal.review_token(p_recipe_id text) RETURNS text
LANGUAGE sql STABLE SET search_path = '' SET row_security = off AS $$
    SELECT encode(sha256(convert_to(jsonb_build_object(
        'recipe', (SELECT to_jsonb(r) FROM public.recipes r WHERE r.id = p_recipe_id),
        'source', (SELECT to_jsonb(s) FROM public.recipe_sources s WHERE s.recipe_id = p_recipe_id)
    )::text,'UTF8')), 'hex');
$$;

CREATE FUNCTION recipe_image_internal.inventory() RETURNS jsonb
LANGUAGE sql STABLE SET search_path = '' SET row_security = off AS $$
    WITH objects AS (
        SELECT id, name, created_at, updated_at, metadata FROM storage.objects WHERE bucket_id = 'recipe-images'
    ), items AS (
        SELECT coalesce(o.name,p.path) AS path, o.id AS object_id, p.object_id AS registered_id, p.state, p.changed_at,
          o.created_at, o.updated_at, o.metadata,
          CASE WHEN o.metadata->>'size' ~ '^[0-9]{1,12}$' THEN (o.metadata->>'size')::bigint END AS size,
          coalesce((SELECT jsonb_agg(jsonb_build_object('id',r.id,'title',r.title,'slug',r.slug) ORDER BY r.title,r.id)
            FROM public.recipes r WHERE recipe_image_internal.references_path(r.image_url,coalesce(o.name,p.path))), '[]'::jsonb) AS recipes,
          coalesce((SELECT jsonb_agg(jsonb_build_object('id',d.id,'recipeId',d.recipe_id,'title',d.recipe_title,
            'token',recipe_image_internal.review_token(d.recipe_id),'recipeExists',EXISTS(SELECT 1 FROM public.recipes r WHERE r.id=d.recipe_id),
            'matchesExpected', CASE WHEN d.expected_image_hash IS NULL THEN NOT EXISTS(SELECT 1 FROM public.recipes r WHERE r.id=d.recipe_id)
              ELSE EXISTS(SELECT 1 FROM public.recipes r WHERE r.id=d.recipe_id AND encode(sha256(convert_to(r.image_url,'UTF8')),'hex')=d.expected_image_hash) END)
            ORDER BY d.detached_at,d.id) FROM recipe_image_internal.detachments d WHERE d.path=coalesce(o.name,p.path) AND d.verified_at IS NULL),'[]'::jsonb) AS reviews,
          (SELECT max(d.detached_at) FROM recipe_image_internal.detachments d WHERE d.path=coalesce(o.name,p.path)) AS detached_at
        FROM objects o FULL JOIN recipe_image_internal.paths p ON p.path=o.name
        WHERE o.id IS NOT NULL OR p.state IN ('uploading','reserved','deleting')
    ), classified AS (
        SELECT i.*, CASE
          WHEN i.state IN ('reserved','deleting') THEN 'reserved'
          WHEN i.state = 'uploading' THEN 'uploading'
          WHEN jsonb_array_length(i.recipes)>0 THEN 'used'
          WHEN jsonb_array_length(i.reviews)>0 THEN 'review'
          WHEN i.state IS DISTINCT FROM 'available' OR i.object_id IS DISTINCT FROM i.registered_id OR i.created_at IS NULL
             OR i.size IS NULL OR i.size NOT BETWEEN 1 AND 1000000 OR i.metadata->>'mimetype' IS DISTINCT FROM 'image/webp'
             OR EXISTS (SELECT 1 FROM public.recipes r WHERE recipe_image_internal.ambiguous_reference(r.image_url)) THEN 'blocked'
          WHEN greatest(i.created_at,i.updated_at,i.changed_at,i.detached_at) > now()-interval '24 hours' THEN 'protected'
          ELSE 'ready' END AS status FROM items i
    )
    SELECT jsonb_build_object('total',count(*) FILTER(WHERE object_id IS NOT NULL),
        'used',count(*) FILTER(WHERE object_id IS NOT NULL AND jsonb_array_length(recipes)>0),
        'unused',count(*) FILTER(WHERE object_id IS NOT NULL AND jsonb_array_length(recipes)=0),
        'totalBytes',coalesce(sum(size) FILTER(WHERE object_id IS NOT NULL),0),
        'sizeComplete',count(*) FILTER(WHERE object_id IS NOT NULL AND size IS NULL)=0,
        'images',coalesce(jsonb_agg(jsonb_build_object('path',path,'objectId',object_id,'registeredId',registered_id,
          'size',size,'status',status,'recipes',recipes,'reviews',reviews,'createdAt',created_at,
          'protectionUntil',greatest(created_at,updated_at,changed_at,detached_at)+interval '24 hours',
          'canResume',state='reserved' OR (state='deleting' AND changed_at<=now()-interval '5 minutes'),
          'canRecoverUpload',state='uploading' AND changed_at<=now()-interval '24 hours') ORDER BY created_at DESC NULLS LAST,path),'[]'::jsonb))
    FROM classified;
$$;

-- Endast Edge Functions får exekvera den avgränsade RPC:n. Inga breda tabell-GRANT.
CREATE FUNCTION public.recipe_image_manage(p_action text, p_payload jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
LANGUAGE plpgsql VOLATILE SECURITY DEFINER SET search_path = '' SET row_security = off AS $$
DECLARE
    v_path text := p_payload->>'path';
    v_id uuid;
    v_operation uuid;
    v_row recipe_image_internal.paths%ROWTYPE;
    v_object storage.objects%ROWTYPE;
    v_event recipe_image_internal.detachments%ROWTYPE;
    v_event_count integer;
    v_hash text;
    v_status text;
BEGIN
    IF p_action = 'list' THEN RETURN recipe_image_internal.inventory(); END IF;
    PERFORM recipe_image_internal.lock_references();

    IF p_action = 'review' THEN
        SELECT * INTO v_event FROM recipe_image_internal.detachments WHERE id = (p_payload->>'eventId')::uuid;
        IF NOT FOUND OR v_event.verified_at IS NOT NULL OR p_payload->>'token' IS DISTINCT FROM recipe_image_internal.review_token(v_event.recipe_id) THEN
            RETURN jsonb_build_object('ok',false,'code','REVIEW_CHANGED'); END IF;
        UPDATE recipe_image_internal.detachments SET verified_at=clock_timestamp() WHERE id=v_event.id;
        RETURN jsonb_build_object('ok',true);
    END IF;

    IF v_path IS NULL OR v_path !~ '^recipes/[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}[.]webp$' THEN
        RETURN jsonb_build_object('ok',false,'code','INVALID_PATH'); END IF;

    IF p_action = 'claim' THEN
        IF EXISTS(SELECT 1 FROM storage.objects WHERE bucket_id='recipe-images' AND name=v_path) THEN
            RETURN jsonb_build_object('ok',false); END IF;
        INSERT INTO recipe_image_internal.paths(path,state) VALUES(v_path,'uploading') ON CONFLICT DO NOTHING;
        RETURN jsonb_build_object('ok',FOUND);
    END IF;

    SELECT * INTO v_row FROM recipe_image_internal.paths WHERE path=v_path;
    IF NOT FOUND THEN RETURN jsonb_build_object('ok',false,'code','UNKNOWN_OBJECT'); END IF;
    SELECT * INTO v_object FROM storage.objects WHERE bucket_id='recipe-images' AND name=v_path;

    IF p_action = 'complete_upload' THEN
        IF v_row.state <> 'uploading' OR v_object.id IS NULL
          OR v_object.metadata->>'mimetype' IS DISTINCT FROM 'image/webp'
          OR v_object.metadata->>'size' IS DISTINCT FROM p_payload->>'size' THEN
            RETURN jsonb_build_object('ok',false,'code','UPLOAD_UNCONFIRMED'); END IF;
        UPDATE recipe_image_internal.paths SET state='available',object_id=v_object.id,changed_at=clock_timestamp() WHERE path=v_path;
        RETURN jsonb_build_object('ok',true);
    END IF;

    IF p_action = 'confirm_detachment' THEN
        v_hash := CASE WHEN p_payload->>'deleted' = 'true' THEN NULL ELSE encode(sha256(convert_to(p_payload->>'imageUrl','UTF8')),'hex') END;
        IF (v_hash IS NULL AND (p_payload->>'deleted' IS DISTINCT FROM 'true' OR EXISTS(SELECT 1 FROM public.recipes WHERE id=p_payload->>'recipeId')))
          OR (v_hash IS NOT NULL AND NOT EXISTS(SELECT 1 FROM public.recipes WHERE id=p_payload->>'recipeId' AND encode(sha256(convert_to(image_url,'UTF8')),'hex')=v_hash)) THEN
            RETURN jsonb_build_object('ok',false,'code','REVIEW_CHANGED'); END IF;
        SELECT count(*) INTO v_event_count FROM recipe_image_internal.detachments WHERE path=v_path AND recipe_id=p_payload->>'recipeId'
          AND expected_image_hash IS NOT DISTINCT FROM v_hash AND verified_at IS NULL;
        IF v_event_count > 1 THEN RETURN jsonb_build_object('ok',false,'code','REVIEW_CHANGED'); END IF;
        UPDATE recipe_image_internal.detachments SET verified_at=clock_timestamp() WHERE path=v_path AND recipe_id=p_payload->>'recipeId'
          AND expected_image_hash IS NOT DISTINCT FROM v_hash AND verified_at IS NULL;
        RETURN jsonb_build_object('ok',true);
    END IF;

    IF p_action = 'recover_upload' THEN
        IF v_row.state <> 'uploading' OR v_row.changed_at>now()-interval '24 hours' OR v_object.id IS DISTINCT FROM (p_payload->>'objectId')::uuid THEN
            RETURN jsonb_build_object('ok',false,'code','OBJECT_CHANGED'); END IF;
        IF v_object.id IS NULL THEN
            UPDATE recipe_image_internal.paths SET state='deleted',changed_at=clock_timestamp() WHERE path=v_path;
        ELSE
            IF v_object.metadata->>'mimetype' IS DISTINCT FROM 'image/webp' OR NOT coalesce(v_object.metadata->>'size' ~ '^[0-9]{1,7}$',false) THEN
                RETURN jsonb_build_object('ok',false,'code','OBJECT_CHANGED'); END IF;
            IF (v_object.metadata->>'size')::bigint NOT BETWEEN 1 AND 1000000 THEN RETURN jsonb_build_object('ok',false,'code','OBJECT_CHANGED'); END IF;
            UPDATE recipe_image_internal.paths SET state='available',object_id=v_object.id,changed_at=clock_timestamp() WHERE path=v_path;
        END IF;
        RETURN jsonb_build_object('ok',true);
    END IF;

    v_id := (p_payload->>'objectId')::uuid;
    IF v_id IS NULL OR v_row.object_id IS DISTINCT FROM v_id THEN RETURN jsonb_build_object('ok',false,'code','OBJECT_CHANGED'); END IF;

    IF p_action = 'reconcile' OR p_action = 'finish_delete' THEN
        IF v_row.state NOT IN ('reserved','deleting','deleted') THEN RETURN jsonb_build_object('ok',false,'code','OBJECT_CHANGED'); END IF;
        IF p_action='finish_delete' AND v_row.operation_id IS DISTINCT FROM (p_payload->>'operationId')::uuid THEN
            RETURN jsonb_build_object('ok',false,'code','OBJECT_CHANGED'); END IF;
        IF v_object.id IS NULL THEN
            UPDATE recipe_image_internal.paths SET state='deleted',changed_at=clock_timestamp() WHERE path=v_path;
            RETURN jsonb_build_object('ok',true,'deleted',true);
        END IF;
        RETURN jsonb_build_object('ok',false,'code',CASE WHEN v_object.id=v_id THEN 'DELETE_UNCONFIRMED' ELSE 'OBJECT_CHANGED' END);
    END IF;

    IF v_object.id IS DISTINCT FROM v_id OR EXISTS (SELECT 1 FROM public.recipes r WHERE recipe_image_internal.references_path(r.image_url,v_path) OR recipe_image_internal.ambiguous_reference(r.image_url))
      OR EXISTS(SELECT 1 FROM recipe_image_internal.detachments d WHERE d.path=v_path AND d.verified_at IS NULL) THEN
        RETURN jsonb_build_object('ok',false,'code','PROTECTED'); END IF;
    IF v_object.created_at IS NULL OR greatest(v_object.created_at,v_object.updated_at,
        (SELECT max(detached_at) FROM recipe_image_internal.detachments WHERE path=v_path)) > now()-interval '24 hours'
        OR v_object.metadata->>'mimetype' IS DISTINCT FROM 'image/webp'
        OR NOT coalesce(v_object.metadata->>'size' ~ '^[0-9]{1,7}$',false) THEN
        RETURN jsonb_build_object('ok',false,'code','PROTECTED'); END IF;
    IF (v_object.metadata->>'size')::bigint NOT BETWEEN 1 AND 1000000 THEN RETURN jsonb_build_object('ok',false,'code','PROTECTED'); END IF;

    IF p_action = 'reserve' THEN
        SELECT x->>'status' INTO v_status FROM jsonb_array_elements(recipe_image_internal.inventory()->'images') x WHERE x->>'path'=v_path;
        IF v_row.state <> 'available' OR v_status IS DISTINCT FROM 'ready' THEN RETURN jsonb_build_object('ok',false,'code','PROTECTED'); END IF;
    ELSIF p_action = 'resume' THEN
        -- En uttrycklig återhämtning får endast avse samma permanent spärrade objekt.
        IF NOT (v_row.state='reserved' OR (v_row.state='deleting' AND v_row.changed_at<=now()-interval '5 minutes')) THEN
            RETURN jsonb_build_object('ok',false,'code','PROTECTED'); END IF;
    ELSIF p_action = 'begin_delete' THEN
        v_operation := (p_payload->>'operationId')::uuid;
        IF v_row.state <> 'reserved' OR v_operation IS NULL OR v_row.operation_id IS DISTINCT FROM v_operation THEN
            RETURN jsonb_build_object('ok',false,'code','PROTECTED'); END IF;
        UPDATE recipe_image_internal.paths SET state='deleting',changed_at=clock_timestamp() WHERE path=v_path;
        RETURN jsonb_build_object('ok',true);
    ELSE RETURN jsonb_build_object('ok',false,'code','INVALID_ACTION'); END IF;

    v_operation := gen_random_uuid();
    UPDATE recipe_image_internal.paths SET state='reserved',operation_id=v_operation,changed_at=clock_timestamp() WHERE path=v_path;
    RETURN jsonb_build_object('ok',true,'operationId',v_operation);
END $$;

REVOKE ALL ON ALL TABLES IN SCHEMA recipe_image_internal FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA recipe_image_internal FROM PUBLIC, anon, authenticated, service_role;
REVOKE ALL ON FUNCTION public.recipe_image_manage(text,jsonb) FROM PUBLIC, anon, authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.recipe_image_manage(text,jsonb) TO service_role;

COMMIT;
