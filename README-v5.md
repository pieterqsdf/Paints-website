# V5 uploadstructuur

De mappen en bestandsnamen in deze ZIP zijn reeds de doelpaden. Je hoeft dus niets te hernoemen.

## GitHub
Upload de map `src` over de bestaande `src` structuur. Nieuwe bestanden kunnen rechtstreeks toegevoegd worden.

LET OP: `src/styles.css` in dit pakket bevat alleen de V5-toevoegingen. Als jouw repository al een `src/styles.css` bevat, overschrijf dat bestaande bestand niet blindelings. Zonder jouw actuele repository kan ik de bestaande CSS niet veilig samenvoegen.

## Supabase
Voer `supabase/paintball-v5-category-intelligence-patch.sql` uit in Supabase SQL Editor. De eerdere fout door de niet-bestaande kolom `category` is hierin verwijderd. Ook de riskante COMMENT-regels op mogelijk niet-bestaande oude productkolommen zijn verwijderd.

## Structuur
- src/components/AudienceField.jsx
- src/components/AudienceTabs.jsx
- src/components/IntelligencePanel.jsx
- src/components/PackageGrid.jsx
- src/lib/paintballIntelligence.js
- src/pages/IntelligenceSettingsPage.jsx
- src/pages/PackagesPage.jsx
- src/styles.css
- supabase/paintball-v5-category-intelligence-patch.sql
