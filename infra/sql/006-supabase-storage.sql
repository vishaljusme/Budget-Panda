-- Managed or self-hosted Supabase only, after 005. Requires Storage RLS. Review existing policies first.
BEGIN;
INSERT INTO storage.buckets(id,name,public,file_size_limit,allowed_mime_types)
VALUES ('bp-receipts','bp-receipts',false,5242880,ARRAY['image/jpeg'])
ON CONFLICT (id) DO UPDATE SET public=false,file_size_limit=5242880,allowed_mime_types=ARRAY['image/jpeg'];
DROP POLICY IF EXISTS bp_receipt_select ON storage.objects;
DROP POLICY IF EXISTS bp_receipt_insert ON storage.objects;
DROP POLICY IF EXISTS bp_receipt_delete ON storage.objects;
DROP POLICY IF EXISTS bp_receipt_limit ON storage.objects;
DROP POLICY IF EXISTS bp_private_bucket ON storage.objects;
DROP POLICY IF EXISTS bp_no_replacement ON storage.objects;
CREATE POLICY bp_private_bucket ON storage.objects AS RESTRICTIVE FOR ALL TO anon
 USING(bucket_id <> 'bp-receipts') WITH CHECK(bucket_id <> 'bp-receipts');
CREATE POLICY bp_no_replacement ON storage.objects AS RESTRICTIVE FOR UPDATE TO authenticated
 USING(bucket_id <> 'bp-receipts') WITH CHECK(bucket_id <> 'bp-receipts');
CREATE POLICY bp_receipt_limit ON storage.objects AS RESTRICTIVE FOR ALL TO authenticated
 USING(bucket_id <> 'bp-receipts' OR EXISTS(SELECT 1 FROM public.bp_receipts b WHERE name=b.object_id::text||'.jpg'))
 WITH CHECK(bucket_id <> 'bp-receipts' OR EXISTS(SELECT 1 FROM public.bp_receipts b WHERE name=b.object_id::text||'.jpg'));
CREATE POLICY bp_receipt_select ON storage.objects FOR SELECT TO authenticated USING(bucket_id='bp-receipts');
CREATE POLICY bp_receipt_insert ON storage.objects FOR INSERT TO authenticated WITH CHECK(bucket_id='bp-receipts');
CREATE POLICY bp_receipt_delete ON storage.objects FOR DELETE TO authenticated USING(bucket_id='bp-receipts');
COMMIT;
