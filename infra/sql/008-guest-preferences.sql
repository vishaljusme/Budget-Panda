-- Optional alongside 004. Derive the workspace from an authorized trip read only.
BEGIN;
CREATE OR REPLACE FUNCTION public.bp_guest_region(p_code text)
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path='' AS $$
DECLARE family uuid;
BEGIN
 family:=(public.hearth_guest_by_code('guestTrip',p_code)->>'family')::uuid;
 RETURN (SELECT jsonb_build_object('region',w.region,'timezone',w.timezone,'fiscal',w.fiscal_start)
   FROM public.bp_workspace w WHERE w.family_id=family);
END $$;
REVOKE ALL ON FUNCTION public.bp_guest_region(text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bp_guest_region(text) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
