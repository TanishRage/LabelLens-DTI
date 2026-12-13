# Supabase setup

1. Create a Supabase project and copy its project URL and publishable key into `.env.local` using `.env.example`.
2. Apply `migrations/20261213160000_initial_label_lens_schema.sql` to that project using the Supabase CLI or SQL editor. The migration is additive; it creates LabelLens tables, policies, functions, and the private `product-labels` bucket. It does not remove existing data. If a bucket with that ID already exists but does not have compatible private access and MIME/size limits, the migration stops and requires an administrator to review it; it does not change the existing bucket configuration.
3. Configure Supabase Auth email/password sign-in and add the local and deployed `/auth/callback` URLs to the allowed redirect URLs.
4. Configure the Gemini key as the server-only `GEMINI_API_KEY` environment variable in local development and Vercel. Do not add a service-role key; application requests use the authenticated user session and RLS.
5. Redeploy after setting production environment variables.

The migration has not been applied to a project by this repository. FSSAI numbers and AI-extracted product facts remain unverified unless an authorized verification workflow is added.
