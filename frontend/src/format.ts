// Formats a decimal string from the API in its currency, e.g. "£54,000.50".
// The string goes to Intl as is, so the amount is never rounded through a float.
// An unknown currency code falls back to "100.00 XYZ" instead of breaking the page.
export function formatMoney(amount: string, currency: string): string {
  try {
    return new Intl.NumberFormat('en-US', { style: 'currency', currency }).format(
      amount as Intl.StringNumericLiteral,
    )
  } catch {
    return `${amount} ${currency}`
  }
}
