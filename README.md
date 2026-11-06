# Paintball Rental Starter

GitHub-ready starter for a public paintball rental website with three customer flows and a basic backoffice.

## Included
- Public landing page with 3 choices
- Standard package selection
- Custom package builder with rental/consumable separation
- Event request form
- Customer portal placeholder
- Admin dashboard placeholder
- Supabase starter schema for items, products, packages, dossiers, stock movements and signatures
- Netlify SPA redirect configuration

## Local start
1. Install Node.js 20 or newer.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and add Supabase values when ready.
4. Run `npm run dev`.

## Deploy
Push the folder to GitHub, import the repository in Netlify and add the two values from `.env.example` as Netlify environment variables.

## Important model choices
- `items` are the stock basis.
- `products` contain one or more items.
- `packages` contain products.
- `stock_type = rental` is checked for availability by period without automatic permanent stock reduction.
- `stock_type = consumable` receives stock movements and can be reduced at collection/closure.
- Reserve quantities can be calculated using `reserve_ratio` and `reserve_minimum` in `package_products`.

## Next implementation step
Connect forms to Supabase, add authentication/roles, date-based availability calculation and admin CRUD. Before public launch, complete and test all RLS policies; never expose a Supabase service-role key in the browser.
