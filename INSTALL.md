# v3 overlay instructions

1. Copy all files and folders from this patch over the matching paths in your GitHub repository.
2. Append the contents of `src/styles-v3-additions.css` to the END of `src/styles.css`.
3. The file `src/styles-v3-additions.css` may then be deleted, or left unused.
4. Commit and push. Vercel redeploys automatically.
5. In Supabase Authentication > Users, create your admin user if it does not exist.
6. In Supabase SQL Editor, run `supabase/admin-setup.sql` after replacing `YOUR_EMAIL_HERE`.
7. Visit `/admin/login`, log in, and then test Product > Add > Save.

Important: Do not disable RLS and never use the secret/service-role key in Vercel frontend variables.
