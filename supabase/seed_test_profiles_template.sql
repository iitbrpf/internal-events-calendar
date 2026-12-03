-- ============================================================================
-- Template: Link Pre-Created Supabase Auth Users to public.profiles
--
-- Instructions:
-- 1. In Supabase Dashboard -> Authentication -> Providers -> Email:
--    - Enable Email provider
--    - Disable "Allow new users to sign up" (no public signup)
-- 2. In Supabase Dashboard -> Authentication -> Users -> Add user:
--    - Create one test user per role with strong passwords.
-- 3. Copy their Auth UUIDs into the INSERT statement below and run it in the
--    Supabase SQL Editor.
-- ============================================================================


INSERT INTO public.profiles (id, full_name, email, role, department, is_active)
VALUES
  ('74579a93-e935-4f7e-884e-fd7651e6ff36', 'System Administrator', 'mayank@iitbresearchpark.com',     'SUPER_ADMIN',    'IT',         TRUE),
  ('a2b6f8dc-2512-49e3-ac61-a446414c0aee',         'Chief Executive Officer',      'ceo@iitbresearchpark.com',       'CEO',            'Executive',  TRUE),
  ('415d38f0-5352-456f-b663-3c29a346091e',         'Prof-in-charge',       'pic@iitbresearchpark.com',       'HEAD_OF_OFFICE', 'Operations', TRUE),
  ('e223caeb-39d8-40a9-818d-afffe4259b01',   'Marketing Lead',       'marcom.team@iitbresearchpark.com', 'MARKETING',      'MarCom',     TRUE)
ON CONFLICT (id) DO UPDATE
SET full_name  = EXCLUDED.full_name,
    role       = EXCLUDED.role,
    department = EXCLUDED.department,
    is_active  = EXCLUDED.is_active;

