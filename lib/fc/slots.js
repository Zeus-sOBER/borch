// The five draft slots. The database has the same list in a CHECK constraint.
// International means national teams only, not clubs from other leagues.
export const SLOTS = [
  { key: 'premier_league', label: 'Premier League' },
  { key: 'spanish', label: 'Spanish' },
  { key: 'german', label: 'German' },
  { key: 'international', label: 'National team' },
  { key: 'wildcard', label: 'Wildcard' },
]
export const SLOT_KEYS = SLOTS.map(s => s.key)
