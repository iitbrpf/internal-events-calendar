-- ============================================================================
-- Migration 0004: Event Banner Storage Bucket & Policies
-- Institutional Event Calendar & Management System
-- ============================================================================

-- Create public bucket for event banners (published event banners must be readable publicly)
-- Enforces 5 MB max file size and strict image MIME type whitelist at the storage layer.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
  'event-banners',
  'event-banners',
  TRUE,
  5242880, -- 5 MB
  ARRAY['image/jpeg', 'image/png', 'image/webp']
)
ON CONFLICT (id) DO UPDATE
SET public = EXCLUDED.public,
    file_size_limit = EXCLUDED.file_size_limit,
    allowed_mime_types = EXCLUDED.allowed_mime_types;

-- Public read access for event banners
DROP POLICY IF EXISTS event_banners_public_read ON storage.objects;
CREATE POLICY event_banners_public_read
  ON storage.objects
  FOR SELECT
  TO anon, authenticated
  USING (bucket_id = 'event-banners');

-- Authorized upload: active SUPER_ADMIN, HEAD_OF_OFFICE, or MARKETING only
-- Enforces safe file extension in path as additional defense-in-depth
DROP POLICY IF EXISTS event_banners_authorized_upload ON storage.objects;
CREATE POLICY event_banners_authorized_upload
  ON storage.objects
  FOR INSERT
  TO authenticated
  WITH CHECK (
    bucket_id = 'event-banners'
    AND public.get_current_user_role() IN ('SUPER_ADMIN', 'HEAD_OF_OFFICE', 'MARKETING')
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
  );

-- Authorized update: SUPER_ADMIN or original uploader (HEAD_OF_OFFICE / MARKETING)
DROP POLICY IF EXISTS event_banners_authorized_update ON storage.objects;
CREATE POLICY event_banners_authorized_update
  ON storage.objects
  FOR UPDATE
  TO authenticated
  USING (
    bucket_id = 'event-banners'
    AND (
      public.get_current_user_role() = 'SUPER_ADMIN'
      OR (
        public.get_current_user_role() IN ('HEAD_OF_OFFICE', 'MARKETING')
        AND owner = auth.uid()
      )
    )
  )
  WITH CHECK (
    bucket_id = 'event-banners'
    AND lower(storage.extension(name)) IN ('jpg', 'jpeg', 'png', 'webp')
  );

-- Delete restricted strictly to active SUPER_ADMIN
DROP POLICY IF EXISTS event_banners_super_admin_delete ON storage.objects;
CREATE POLICY event_banners_super_admin_delete
  ON storage.objects
  FOR DELETE
  TO authenticated
  USING (
    bucket_id = 'event-banners'
    AND public.get_current_user_role() = 'SUPER_ADMIN'
  );
