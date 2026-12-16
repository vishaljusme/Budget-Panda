-- Standalone only. These narrowly scoped functions belong to the identity service role.
SET LOCAL ROLE bp_auth;
CREATE OR REPLACE FUNCTION auth.bp_devices()
RETURNS TABLE(device_id uuid,started timestamptz,device_name text,current_device boolean)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path='' AS $$
 SELECT s.id,s.created_at,
   CASE WHEN s.user_agent ILIKE '%Android%' THEN 'Android'
        WHEN s.user_agent ILIKE '%iPhone%' OR s.user_agent ILIKE '%iPad%' THEN 'iOS'
        WHEN s.user_agent ILIKE '%Windows%' THEN 'Windows'
        WHEN s.user_agent ILIKE '%Macintosh%' THEN 'Mac'
        WHEN s.user_agent ILIKE '%Linux%' THEN 'Linux' ELSE 'Browser or app' END,
   s.id::text=(current_setting('request.jwt.claims',true)::jsonb->>'session_id')
 FROM auth.sessions s WHERE s.user_id=auth.uid() AND (s.not_after IS NULL OR s.not_after>now())
 ORDER BY s.created_at DESC LIMIT 100
$$;
CREATE OR REPLACE FUNCTION auth.bp_close(p_device uuid) RETURNS boolean
LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 DELETE FROM auth.sessions s WHERE s.id=p_device AND s.user_id=auth.uid()
 AND s.id::text<>(current_setting('request.jwt.claims',true)::jsonb->>'session_id');
 RETURN FOUND;
END $$;
REVOKE ALL ON FUNCTION auth.bp_devices(),auth.bp_close(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION auth.bp_devices(),auth.bp_close(uuid) TO authenticated,bp_owner;
RESET ROLE;
SET LOCAL ROLE bp_owner;
CREATE OR REPLACE FUNCTION public.bp_devices()
RETURNS TABLE(device_id uuid,started timestamptz,device_name text,current_device boolean)
LANGUAGE sql STABLE SECURITY INVOKER SET search_path='' AS $$ SELECT * FROM auth.bp_devices() $$;
CREATE OR REPLACE FUNCTION public.bp_close(p_device uuid) RETURNS boolean
LANGUAGE sql SECURITY INVOKER SET search_path='' AS $$ SELECT auth.bp_close(p_device) $$;
REVOKE ALL ON FUNCTION public.bp_devices(),public.bp_close(uuid) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bp_devices(),public.bp_close(uuid) TO authenticated;
RESET ROLE;
