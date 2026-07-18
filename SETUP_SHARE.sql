-- SQL script to allow Employees to share the Admin's workspace data
-- Run this script in the Supabase SQL Editor (https://supabase.com/dashboard/project/_/sql/new)

-- 1. Create a helper function to get the Admin's User ID dynamically
CREATE OR REPLACE FUNCTION get_admin_id()
RETURNS uuid
LANGUAGE sql
SECURITY DEFINER
AS $$
  -- Adjust the email below if the admin email ever changes
  SELECT id FROM auth.users WHERE email = 'areebakrami06@gmail.com' LIMIT 1;
$$;


-- 2. Remove admin shared access policies so each user only sees their own data.
-- If you want users to keep separate workspaces, do not grant access to records owned by the admin.

-- CREATE POLICY "Shared Access for Bills" ON public.bills 
-- FOR ALL TO authenticated USING (user_id = get_admin_id() OR user_id = auth.uid()) WITH CHECK (user_id = get_admin_id() OR user_id = auth.uid());

-- CREATE POLICY "Shared Access for Dupattas" ON public.dupattas 
-- FOR ALL TO authenticated USING (user_id = get_admin_id() OR user_id = auth.uid()) WITH CHECK (user_id = get_admin_id() OR user_id = auth.uid());

-- CREATE POLICY "Shared Access for Expenses" ON public.expenses 
-- FOR ALL TO authenticated USING (user_id = get_admin_id() OR user_id = auth.uid()) WITH CHECK (user_id = get_admin_id() OR user_id = auth.uid());

-- CREATE POLICY "Shared Access for Masters" ON public.masters 
-- FOR ALL TO authenticated USING (user_id = get_admin_id() OR auth.uid()) WITH CHECK (user_id = get_admin_id() OR auth.uid());

-- CREATE POLICY "Shared Access for Salaries" ON public.salaries 
-- FOR ALL TO authenticated USING (user_id = get_admin_id() OR auth.uid()) WITH CHECK (user_id = get_admin_id() OR auth.uid());

-- CREATE POLICY "Shared Access for Services" ON public.services 
-- FOR ALL TO authenticated USING (user_id = get_admin_id() OR auth.uid()) WITH CHECK (user_id = get_admin_id() OR auth.uid());

-- CREATE POLICY "Shared Access for Settings" ON public.settings 
-- FOR ALL TO authenticated USING (user_id = get_admin_id() OR auth.uid()) WITH CHECK (user_id = get_admin_id() OR auth.uid());

-- CREATE POLICY "Shared Access for Workers" ON public.workers 
-- FOR ALL TO authenticated USING (user_id = get_admin_id() OR auth.uid()) WITH CHECK (user_id = get_admin_id() OR auth.uid());

-- CREATE POLICY "Shared Access for Worker Skills" ON public.worker_skills 
-- FOR ALL TO authenticated USING (user_id = get_admin_id() OR auth.uid()) WITH CHECK (user_id = get_admin_id() OR auth.uid());

-- NOTE: These policies are now commented out to prevent admin workspace sharing.
-- If these policies were already applied in Supabase, you must delete them manually in the Supabase policy editor.
