# V14

## Supabase
Run `supabase/schema-v14-invoicing.sql` after V13/V12.

## Replace
- src/App.jsx
- src/components/PublicLayout.jsx
- src/pages/admin/Invoices.jsx

## Add
- src/pages/admin/InvoiceWorkspace.jsx
- src/v14.css

## Important
InvoiceWorkspace imports v14.css itself. If the invoice list status styling does not appear, add `import '../../v14.css';` to Invoices.jsx.

## Workflow
1. Return completion creates or updates invoice draft.
2. Open Facturatie and select Open werkruimte.
3. Herbereken vanuit retour creates invoice lines:
   - consumables = collected minus returned
   - rental items = collected quantity, with a warning if returned quantity differs
4. Set unit prices and customer billing details.
5. Deposit is deducted from invoice total.
6. Create invoice versions, mark sent, confirm payment.
