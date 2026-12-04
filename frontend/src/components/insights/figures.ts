import type { PayFigures } from '../../api/insights'

// The six pay figures, with a full label and a short one for wide tables.
export const FIGURES: { key: keyof PayFigures; label: string; short: string }[] = [
  { key: 'min', label: 'Min', short: 'Min' },
  { key: 'p25', label: '25th percentile', short: '25th pct' },
  { key: 'median', label: 'Median', short: 'Median' },
  { key: 'average', label: 'Average', short: 'Average' },
  { key: 'p75', label: '75th percentile', short: '75th pct' },
  { key: 'max', label: 'Max', short: 'Max' },
]
