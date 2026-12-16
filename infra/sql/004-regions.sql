-- Optional extension on an existing Supabase project. Does not rewrite ledger amounts.
BEGIN;
CREATE TABLE IF NOT EXISTS public.bp_workspace (
 family_id uuid PRIMARY KEY REFERENCES public.families(id) ON DELETE CASCADE,
 base_currency text NOT NULL DEFAULT 'INR' CHECK(base_currency IN ('INR','USD','EUR','GBP','AUD','CAD','SGD','MYR','AED','CHF','NZD','ZAR','PHP','LKR','BDT','THB','CNY','BRL','MXN','JPY')),
 region text NOT NULL DEFAULT 'IN' CHECK(region ~ '^[A-Z]{2}$'),
 fiscal_start smallint NOT NULL DEFAULT 4 CHECK(fiscal_start BETWEEN 1 AND 12),
 timezone text NOT NULL DEFAULT 'Asia/Kolkata' CHECK(length(timezone) BETWEEN 1 AND 70),
 workspace_kind text NOT NULL DEFAULT 'family' CHECK(workspace_kind IN ('family','personal','group'))
);
ALTER TABLE public.bp_workspace ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.bp_workspace FROM PUBLIC, anon, authenticated;
GRANT SELECT ON public.bp_workspace TO authenticated;
DROP POLICY IF EXISTS bp_workspace_read ON public.bp_workspace;
CREATE POLICY bp_workspace_read ON public.bp_workspace FOR SELECT TO authenticated USING(family_id=(select hearth_private.family_id()));
CREATE OR REPLACE FUNCTION public.bp_set_region(p_family uuid,p_currency text,p_region text,p_fiscal int,p_zone text,p_kind text)
RETURNS void LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 IF p_family IS DISTINCT FROM hearth_private.master_family_id() OR auth.uid() IS NULL OR p_family IS NULL THEN RAISE EXCEPTION 'Access denied'; END IF;
 PERFORM 1 FROM public.families WHERE id=p_family FOR UPDATE;
 IF NOT EXISTS(SELECT 1 FROM pg_catalog.pg_timezone_names WHERE name=p_zone) THEN RAISE EXCEPTION 'Invalid time zone'; END IF;
 IF EXISTS(SELECT 1 FROM public.bp_workspace WHERE family_id=p_family AND base_currency<>p_currency)
 OR (p_currency<>'INR' AND NOT EXISTS(SELECT 1 FROM public.bp_workspace WHERE family_id=p_family)
 AND (EXISTS(SELECT 1 FROM public.records WHERE family_id=p_family) OR EXISTS(SELECT 1 FROM public.hearth_series WHERE family_id=p_family)
 OR EXISTS(SELECT 1 FROM public.hearth_organizer_docs WHERE family_id=p_family))) THEN
   RAISE EXCEPTION 'Existing ledger currency cannot be relabelled';
 END IF;
 INSERT INTO public.bp_workspace VALUES(p_family,p_currency,p_region,p_fiscal,p_zone,p_kind)
 ON CONFLICT (family_id) DO UPDATE SET fiscal_start=excluded.fiscal_start,region=excluded.region,timezone=excluded.timezone,workspace_kind=excluded.workspace_kind;
END $$;
REVOKE ALL ON FUNCTION public.bp_set_region(uuid,text,text,int,text,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bp_set_region(uuid,text,text,int,text,text) TO authenticated;
NOTIFY pgrst,'reload schema';
COMMIT;
