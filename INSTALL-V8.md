# V8 installation
1. Add `"pdf-lib": "^1.17.1"` to dependencies in package.json. Keep the comma valid.
2. Run `supabase/schema-v8-offertecyclus.sql` in Supabase SQL Editor.
3. Replace: `src/App.jsx`, `src/pages/RentalRequest.jsx`, `src/pages/admin/AdminLayout.jsx`, `src/pages/admin/Requests.jsx`.
4. Add: `src/lib/date.js`, `src/lib/quotePdf.js`, `src/pages/admin/Settings.jsx`, `Terms.jsx`, `QuoteWorkspace.jsx`, and `src/v8.css`.
5. The new pages import v8.css themselves. If Vercel reports missing styles, import `./v8.css` once in `src/main.jsx`.
6. In Admin > Paints gegevens, complete company details, 14-day validity and fixed deposit.
7. In Admin > Algemene voorwaarden, upload a PDF and activate it.
8. Open a request, create revision _00, download PDF and terms, send manually, then mark sent. This sets semi reservation until valid_until.
9. New revisions become _01, _02, etc. Old snapshots remain unchanged.

Limitations intentionally left for next version: customer portal feedback/acceptance UI, automatic expiry scheduler, email sending, and storing the generated browser PDF back into Supabase Storage. V8 creates and downloads the PDF locally and logs quote revisions/statuses.
