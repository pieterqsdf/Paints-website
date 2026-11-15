# V13.1

## Replace
- src/pages/RentalRequest.jsx
- src/pages/Profile.jsx

## Add
- src/v13-1.css

## Important
Add `import '../v13-1.css';` to RentalRequest.jsx and Profile.jsx if styling is not loaded. The supplied files intentionally rely on v13.css too.

No SQL migration required; V13 already added the profile contact fields.

Changes:
- visible rental/pickup/return dates rendered DD/MM/JJJJ while underlying HTML input remains ISO/date-picker compatible.
- pickup defaults to rental date minus one day.
- return defaults to rental date plus one day.
- pickup may equal rental date but cannot exceed it.
- return may equal rental date but cannot precede it.
- profile contains editable contact information.
- logged-in request form pre-fills those profile contact fields, but they remain editable for the individual request.
- submitting while logged in also refreshes the saved profile contact information.
