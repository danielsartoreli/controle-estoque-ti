-- Supabase security hardening script (PostgreSQL + RLS)
-- Execute in Supabase SQL editor for project dmjpusotvnnmeftmexjg

-- 1) Enable Row Level Security (RLS) on sensitive tables
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.assets ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.activities ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.comodatos ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transfers ENABLE ROW LEVEL SECURITY;

-- 2) Avoid exposing plaintext sensitive fields via public APIs (e.g. password hash)
-- Ensure the application stores hashed passwords only.

-- 3) Policy for user records (each user can read/modify own user row; admin can manage all)
CREATE POLICY "users_select_own" ON public.users
    FOR SELECT USING (
        auth.role() = 'authenticated' AND auth.uid() = id::text
        OR auth.role() = 'service_role'
    );

CREATE POLICY "users_update_own" ON public.users
    FOR UPDATE USING (
        auth.role() = 'authenticated' AND auth.uid() = id::text
        OR auth.role() = 'service_role'
    ) WITH CHECK (
        auth.role() = 'authenticated' AND auth.uid() = id::text
        OR auth.role() = 'service_role'
    );

CREATE POLICY "users_insert" ON public.users
    FOR INSERT WITH CHECK (
        auth.role() = 'service_role'
    );

CREATE POLICY "users_delete" ON public.users
    FOR DELETE USING (
        auth.role() = 'service_role'
    );

-- 4) Policies for domain data: only authenticated users can access (adjust as needed)
CREATE POLICY "authenticated_read" ON public.assets
    FOR SELECT USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');
CREATE POLICY "authenticated_write" ON public.assets
    FOR INSERT, UPDATE, DELETE USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "activities_read" ON public.activities
    FOR SELECT USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');
CREATE POLICY "activities_write" ON public.activities
    FOR INSERT, UPDATE, DELETE USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "comodatos_read" ON public.comodatos
    FOR SELECT USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');
CREATE POLICY "comodatos_write" ON public.comodatos
    FOR INSERT, UPDATE, DELETE USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

CREATE POLICY "transfers_read" ON public.transfers
    FOR SELECT USING (auth.role() = 'authenticated' OR auth.role() = 'service_role');
CREATE POLICY "transfers_write" ON public.transfers
    FOR INSERT, UPDATE, DELETE USING (auth.role() = 'service_role') WITH CHECK (auth.role() = 'service_role');

-- 5) Revoke anonymous public table privileges
REVOKE ALL ON public.users FROM PUBLIC;
REVOKE ALL ON public.assets FROM PUBLIC;
REVOKE ALL ON public.activities FROM PUBLIC;
REVOKE ALL ON public.comodatos FROM PUBLIC;
REVOKE ALL ON public.transfers FROM PUBLIC;

-- 6) Set additional protection: use `select` permissions on views and functions only
-- (Create API views to expose non-sensitive subset if needed)

-- 7) Optional: disable direct anon access globally
-- In Supabase UI; go to Authentication -> Policies -> uncheck "Enable API access for unauthenticated users" (if not needed)
