# Paints V15: complete cleaned project

This ZIP is a **complete repository snapshot** rebuilt from the supplied Paints-broncode.txt.

## GitHub deployment (safest)
1. Download and extract the ZIP. The inner `Paints-website-V15` folder is the repository root.
2. In GitHub, create a **new branch** `v15-test` from main. Do not delete main.
3. Upload the **contents** of the inner folder to the repository root on that branch. GitHub web upload does not automatically delete obsolete files: delete legacy duplicates separately, or use GitHub Desktop to replace the entire working tree.
4. Check changed files and commit to the test branch. Set Vercel preview deployment for this branch.
5. Back up Supabase before running `supabase/schema-v15.sql`. Run it only after earlier migrations.
6. Test sign-up, Google OAuth configuration, quote, rental, invoice PDF and role protections before merging.

## Clean-up
- Removed duplicate old root-level components and `src/` components with invalid import paths.
- Kept active components under `src/pages`, `src/pages/admin`, `src/components`, `src/lib`.
- Kept SQL migrations as history; do NOT delete previously executed migrations from production history.
- Kept unused legacy pages in source if their removal could break unknown links; review before deleting.

## External storage
- Cloudflare R2 is the intended file store; Supabase keeps metadata in `document_references`.
- `api/storage-url.js` is a server-only authenticated signed URL endpoint scaffold. Configure Vercel server environment variables shown in `.env.example`.
- Existing file flows still download locally or use Supabase Storage; **migration to R2 is not yet complete**. Do not delete old buckets/files.
- Signed URLs alone do not register document metadata or implement customer-specific permissions.

## Known limitations
- Invoice PDF button downloads a draft-style PDF; official numbering, credit note workflow, VAT treatment and automatic archive require further implementation and review.
- Legacy invoice version database table remains for historical compatibility, but the UI no longer offers new versions.
- Quote availability is refreshed after saving edited quantities, not before.
- Email/Google registration depends on Supabase provider, SMTP and redirect configuration.
- The supplied text export may not include non-text assets or .env configuration.
