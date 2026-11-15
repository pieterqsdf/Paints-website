# Google login setup

1. Supabase Dashboard > Authentication > Providers > Google.
2. Create OAuth credentials in Google Cloud Console.
3. Add Supabase callback URL shown in the Google provider screen as Authorized redirect URI.
4. Add the Vercel production domain under Supabase Authentication > URL Configuration > Redirect URLs:
   - https://YOUR-DOMAIN.vercel.app/profiel
5. Add localhost redirect for development if needed:
   - http://localhost:5173/profiel
6. Paste Google Client ID and Client Secret into Supabase Google Provider and enable it.
7. Configure Google OAuth consent screen branding as Paints / FieldOps.

Never place the Google Client Secret in Vercel frontend variables or GitHub.
