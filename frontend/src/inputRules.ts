// Rules that keep form inputs close to what Rails accepts. Rails still validates everything;
// these only stop HR from picking or typing something it would refuse.

// Rails reads "today" in this zone (config.time_zone in backend/config/application.rb).
const APP_TIME_ZONE = 'Asia/Kolkata'

// Today's date in the app's time zone as "YYYY-MM-DD", for a date input's `max`.
export function today(): string {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: APP_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(new Date())
  const part = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value
  return `${part('year')}-${part('month')}-${part('day')}`
}

// An amount being typed: up to 10 digits, then optionally a point and up to 2 decimals,
// matching decimal(12,2). Kept as a string, so it is never rounded through a float.
const DECIMAL_INPUT = /^\d{0,10}(\.\d{0,2})?$/

export function isDecimalInput(value: string): boolean {
  return DECIMAL_INPUT.test(value)
}
