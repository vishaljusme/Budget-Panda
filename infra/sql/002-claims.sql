-- These objects exist only in the standalone database.
SET ROLE bp_auth;
CREATE OR REPLACE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE SET search_path='' AS $$
 SELECT nullif(nullif(current_setting('request.jwt.claims',true),'')::jsonb->>'sub','')::uuid
$$;
REVOKE ALL ON FUNCTION auth.uid() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION auth.uid() TO authenticated,anon,bp_owner;
GRANT SELECT (id,email,email_confirmed_at),DELETE,UPDATE(id) ON auth.users TO bp_owner;
GRANT SELECT(id,user_id,not_after) ON auth.sessions TO bp_owner;
RESET ROLE;
SET ROLE bp_auth; GRANT REFERENCES(id) ON auth.users TO bp_owner; RESET ROLE;
-- The non-login function owner can use the limited columns above. Never grant either table to client roles.
SET ROLE bp_auth;
DROP POLICY IF EXISTS bp_policy_sessions ON auth.sessions;
CREATE POLICY bp_policy_sessions ON auth.sessions FOR SELECT TO bp_owner USING (true);
DROP POLICY IF EXISTS bp_policy_users ON auth.users;
CREATE POLICY bp_policy_users ON auth.users FOR ALL TO bp_owner USING (true) WITH CHECK (false);
RESET ROLE;
SET ROLE bp_auth;
GRANT SELECT(user_id,status,factor_type) ON auth.mfa_factors TO bp_owner;
DROP POLICY IF EXISTS bp_factor_assurance ON auth.mfa_factors;
CREATE POLICY bp_factor_assurance ON auth.mfa_factors FOR SELECT TO bp_owner USING (true);
RESET ROLE;
