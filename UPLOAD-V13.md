# V13 profile and customer portal

## Supabase
Run `supabase/schema-v13-profiles.sql` after V12.

## Replace
- src/App.jsx
- src/lib/date.js
- src/components/PublicLayout.jsx
- src/pages/RentalRequest.jsx
- src/pages/admin/AdminLayout.jsx

## Add
- src/pages/Profile.jsx
- src/pages/CustomerQuote.jsx
- src/pages/admin/Users.jsx
- src/v13.css
- SETUP-GOOGLE-AUTH.md

## Important
Configure Google OAuth using SETUP-GOOGLE-AUTH.md.
Run a full UI date review after upload; all new date rendering uses formatDateBE/formatDateTimeBE. Native HTML date inputs may still display according to the browser locale while values are stored as ISO.

## Customer visibility rule
- Request is visible to the linked verified account.
- Quote revision is visible only when status is sent or accepted.
- Customer acceptance requires all three confirmations.
- Acceptance sets the request to deposit_open. Reservation remains non-final until Paints records the deposit.
