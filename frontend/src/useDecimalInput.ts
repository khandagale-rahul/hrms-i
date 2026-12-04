import { useState } from 'react'
import { isDecimalInput } from './inputRules'

export const DECIMAL_HINT = 'Use digits and one decimal point, with up to 2 decimals (e.g. 54000.50)'

// An amount field that takes only a decimal number. A refused keystroke or paste leaves the
// value as it was and shows `hint`, so a dropped comma or minus never goes unnoticed.
export function useDecimalInput(onValid: (value: string) => void) {
  const [refused, setRefused] = useState(false)

  function change(value: string) {
    const valid = isDecimalInput(value)
    setRefused(!valid)
    if (valid) onValid(value)
  }

  return { change, hint: refused ? DECIMAL_HINT : undefined, reset: () => setRefused(false) }
}
