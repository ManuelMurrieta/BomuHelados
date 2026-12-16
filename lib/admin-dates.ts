const PERU_TIME_ZONE = 'America/Lima'

export function peruDateString(date: Date) {
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: PERU_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)

  const year = parts.find((part) => part.type === 'year')?.value ?? '1970'
  const month = parts.find((part) => part.type === 'month')?.value ?? '01'
  const day = parts.find((part) => part.type === 'day')?.value ?? '01'

  return `${year}-${month}-${day}`
}

export function peruTimeString(date: Date) {
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: PERU_TIME_ZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

export function peruShortDateTime(date: Date) {
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: PERU_TIME_ZONE,
    day: '2-digit',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).format(date)
}

export function peruLongDate(date: Date) {
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: PERU_TIME_ZONE,
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(date)
}

export function calendarDate(year: number, month: number, day: number) {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

export function daysInMonth(year: number, month: number) {
  return new Date(Date.UTC(year, month, 0)).getUTCDate()
}

export function addDaysToDateString(dateString: string, deltaDays: number) {
  const [year, month, day] = dateString.split('-').map(Number)
  const utc = new Date(Date.UTC(year, month - 1, day + deltaDays))
  return calendarDate(utc.getUTCFullYear(), utc.getUTCMonth() + 1, utc.getUTCDate())
}

export function peruWeekRange(anchorDateString: string) {
  const [year, month, day] = anchorDateString.split('-').map(Number)
  const utc = new Date(Date.UTC(year, month - 1, day))
  // Convert Sunday (0) to 7 so weeks run Monday (1) -> Sunday (7)
  const isoDay = utc.getUTCDay() === 0 ? 7 : utc.getUTCDay()
  const start = addDaysToDateString(anchorDateString, -(isoDay - 1))
  const end = addDaysToDateString(start, 6)
  return { start, end }
}

export function formatShortDateLabel(dateString: string) {
  const [year, month, day] = dateString.split('-').map(Number)
  const utc = new Date(Date.UTC(year, month - 1, day, 12))
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: 'UTC',
    day: '2-digit',
    month: 'short',
  }).format(utc)
}
