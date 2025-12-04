-- LearnLynk Tech Test - Task 2: RLS Policies on leads

alter table public.leads enable row level security;

-- Example helper: assume JWT has tenant_id, user_id, role.
-- You can use: current_setting('request.jwt.claims', true)::jsonb

-- TODO: write a policy so:
-- - counselors see leads where they are owner_id OR in one of their teams
-- - admins can see all leads of their tenant


-- Example skeleton for SELECT (replace with your own logic):

CREATE POLICY leads_select_policy
ON public.leads
FOR SELECT
USING (
  tenant_id = (current_setting('request.jwt.claims', true)::json ->> 'tenant_id')::uuid
  AND (
    (current_setting('request.jwt.claims', true)::json ->> 'role') = 'admin'
    OR (
      (current_setting('request.jwt.claims', true)::json ->> 'role') = 'counselor'
      AND (
        owner_id = (current_setting('request.jwt.claims', true)::json ->> 'user_id')::uuid
        OR EXISTS (
          SELECT 1
          FROM public.user_teams ut
          JOIN public.lead_teams lt ON lt.team_id = ut.team_id
          WHERE ut.user_id = (current_setting('request.jwt.claims', true)::json ->> 'user_id')::uuid
            AND lt.lead_id = public.leads.id
        )
      )
    )
  )
);


-- TODO: add INSERT policy that:
-- - allows counselors/admins to insert leads for their tenant
-- - ensures tenant_id is correctly set/validated

CREATE POLICY leads_insert_policy
ON public.leads
FOR INSERT
WITH CHECK (
  tenant_id = (current_setting('request.jwt.claims', true)::json ->> 'tenant_id')::uuid
  AND (
    (current_setting('request.jwt.claims', true)::json ->> 'role') = 'admin'
    OR (current_setting('request.jwt.claims', true)::json ->> 'role') = 'counselor'
  )
);