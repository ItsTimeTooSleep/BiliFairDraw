// Keep the chosen local day in the editor, even when its end falls in a new month.
export function endOfDay(seconds: number, daysAhead = 0) {
  const date = new Date(seconds * 1000)
  date.setDate(date.getDate() + daysAhead)
  const part = (n: number) => String(n).padStart(2, '0')
  return `${date.getFullYear()}-${part(date.getMonth() + 1)}-${part(date.getDate())}T24:00`
}

// Validate the calendar day separately before accepting its sole 24-hour spelling.
export function parseMinute(value: string) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d$/.test(value)) return NaN
  const atEnd = value.endsWith('T24:00')
  const check = atEnd ? value.slice(0, 10) + 'T12:00' : value
  const date = new Date(check)
  if (!Number.isFinite(date.getTime())) return NaN
  const wall = new Date(date.getTime() - date.getTimezoneOffset() * 60000)
  if (wall.toISOString().slice(0, 16) !== check) return NaN
  if (atEnd) date.setHours(24, 0, 0, 0)
  return date.getTime() / 1000
}
export function validMinute(seconds: number) {
  return seconds > 0 && seconds < 4102444800
}
