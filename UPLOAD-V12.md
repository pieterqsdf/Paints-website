# V12

## Supabase
Run `supabase/schema-v12.sql` after V11.

## Replace
- src/pages/admin/QuoteWorkspace.jsx
- src/pages/admin/RentalWorkspace.jsx
- src/pages/admin/Invoices.jsx

## Add
- src/v12.css
- supabase/schema-v12.sql

## Main changes
- Delivery information and admin delivery price in quote workspace.
- Quote actions become state-based: Ready -> Send -> Sent -> Confirm -> Confirmed.
- Confirmation timestamps kept visibly.
- Rental workflow uses accordions and re-opening confirmation.
- Per-item accept/alternative value confirmation plus confirm-all.
- Deposit inputs move into rental workspace and must be completed before collection.
- Deposit amount printed on rental handover PDF.
- Invoice versions, send tracking and payment confirmation.
