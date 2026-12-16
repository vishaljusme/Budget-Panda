-- A fresh server-generated key for each record lifetime prevents replay after delete and ID reuse.
BEGIN;
CREATE TABLE IF NOT EXISTS public.bp_receipts (
 record_id uuid PRIMARY KEY REFERENCES public.records(id) ON DELETE CASCADE,
 object_id uuid NOT NULL UNIQUE DEFAULT gen_random_uuid()
);
REVOKE ALL ON public.bp_receipts FROM PUBLIC,anon,authenticated;
GRANT SELECT ON public.bp_receipts TO authenticated;
ALTER TABLE public.bp_receipts ENABLE ROW LEVEL SECURITY;
DROP POLICY IF EXISTS own_receipts ON public.bp_receipts;
CREATE POLICY own_receipts ON public.bp_receipts FOR SELECT TO authenticated USING (
 EXISTS (SELECT 1 FROM public.records r WHERE r.id=record_id AND r.kind='expense' AND
 (r.member_id=hearth_private.member_id() OR r.family_id=hearth_private.master_family_id()))
);
CREATE OR REPLACE FUNCTION hearth_private.bp_new_receipt() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path='' AS $$
BEGIN
 INSERT INTO public.bp_receipts(record_id) VALUES(NEW.id);
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION hearth_private.bp_new_receipt() FROM PUBLIC,anon,authenticated;
DROP TRIGGER IF EXISTS bp_receipt_added ON public.records;
CREATE TRIGGER bp_receipt_added AFTER INSERT ON public.records FOR EACH ROW EXECUTE FUNCTION hearth_private.bp_new_receipt();
INSERT INTO public.bp_receipts(record_id) SELECT id FROM public.records ON CONFLICT(record_id) DO NOTHING;
NOTIFY pgrst,'reload schema';
COMMIT;
