-- PostgREST invokes this function after checking the token signature and switching roles.
CREATE TABLE IF NOT EXISTS hearth_private.platform_policy(
 singleton boolean primary key default true check(singleton),require_mfa boolean not null default false,
 guests boolean not null default true, families boolean not null default true
);
REVOKE ALL ON hearth_private.platform_policy FROM PUBLIC,anon,authenticated;
INSERT INTO hearth_private.platform_policy DEFAULT VALUES ON CONFLICT DO NOTHING;
CREATE OR REPLACE FUNCTION hearth_private.check_session() RETURNS void
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
DECLARE c jsonb:=nullif(current_setting('request.jwt.claims',true),'')::jsonb;
 policy hearth_private.platform_policy;
 path text:=current_setting('request.path',true);
BEGIN
 IF c->>'role'='anon' THEN RETURN; END IF;
 SELECT * INTO STRICT policy FROM hearth_private.platform_policy WHERE singleton;
 IF c->>'role' IS DISTINCT FROM 'authenticated' OR auth.uid() IS NULL
   OR NOT EXISTS (SELECT 1 FROM auth.sessions WHERE id=(c->>'session_id')::uuid AND user_id=auth.uid()
                   AND (not_after IS NULL OR not_after>now())) THEN
   RAISE SQLSTATE 'PT401' USING MESSAGE='Session inactive';
 END IF;
 IF (policy.require_mfa OR EXISTS(SELECT 1 FROM auth.mfa_factors WHERE user_id=auth.uid() AND status='verified' AND factor_type='totp')) AND c->>'aal' IS DISTINCT FROM 'aal2' THEN
   RAISE SQLSTATE 'PT403' USING MESSAGE='Second factor required';
 END IF;
 IF (NOT policy.guests AND (path LIKE '%/hearth_guest_by_code' OR path LIKE '%/bp_guest_region')) OR
    (NOT policy.families AND (path LIKE '%/hearth_join_family' OR path LIKE '%/hearth_add_member' OR path LIKE '%/hearth_edit_member')) THEN
    RAISE SQLSTATE 'PT403' USING MESSAGE='Feature unavailable';
 END IF;
END $$;
REVOKE ALL ON FUNCTION hearth_private.check_session() FROM PUBLIC;
GRANT USAGE ON SCHEMA hearth_private TO authenticated,anon;
GRANT EXECUTE ON FUNCTION hearth_private.check_session() TO authenticated,anon;
