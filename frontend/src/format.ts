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

// Formats an ISO date from the API ("2024-03-01") as "1 March 2024". It is read and shown
// in UTC, so the day never shifts with the browser's time zone. Anything else, including
// an impossible date like 2024-02-30 (which Date would roll over), is returned as is.
export function formatDate(date: string): string {
  const parsed = new Date(`${date}T00:00:00Z`)
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== date) return date
  return new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' }).format(parsed)
}
