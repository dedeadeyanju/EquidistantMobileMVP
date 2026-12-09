import type { LatLng } from '../src/searchTypes'

/** Loose Greater London box. Geocoding also requires a London address component. */
const LONDON = { minLat: 51.2868, maxLat: 51.6919, minLng: -0.5103, maxLng: 0.334 }

export function inLondonBbox(lat: number, lng: number) {
  return lat >= LONDON.minLat && lat <= LONDON.maxLat && lng >= LONDON.minLng && lng <= LONDON.maxLng
}

export function midpoint(a: LatLng, b: LatLng): LatLng {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const lat1 = toRad(a.lat)
  const lng1 = toRad(a.lng)
  const lat2 = toRad(b.lat)
  const dLng = toRad(b.lng - a.lng)
  const bx = Math.cos(lat2) * Math.cos(dLng)
  const by = Math.cos(lat2) * Math.sin(dLng)
  const lat3 = Math.atan2(Math.sin(lat1) + Math.sin(lat2), Math.sqrt((Math.cos(lat1) + bx) ** 2 + by ** 2))
  const lng3 = lng1 + Math.atan2(by, Math.cos(lat1) + bx)
  return { lat: (lat3 * 180) / Math.PI, lng: (lng3 * 180) / Math.PI }
}

export function milesBetween(a: LatLng, b: LatLng) {
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const earthMiles = 3958.8
  const dLat = toRad(b.lat - a.lat)
  const dLng = toRad(b.lng - a.lng)
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * Math.sin(dLng / 2) ** 2
  return 2 * earthMiles * Math.asin(Math.min(1, Math.sqrt(h)))
}

export function formatMiles(miles: number) {
  if (miles < 0.1) return '<0.1 mi from midpoint'
  return `${miles.toFixed(1)} mi from midpoint`
}

/** Same 09:00 London departure for every journey in a search. After 09:00, use the next morning. */
export function londonDeparture(now = new Date()) {
  const timeZone = 'Europe/London'
  const partsOf = (date: Date) => {
    const bag: Record<string, string> = {}
    for (const part of new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      hourCycle: 'h23',
    }).formatToParts(date)) {
      if (part.type !== 'literal') bag[part.type] = part.value
    }
    return bag
  }

  const today = partsOf(now)
  let year = Number(today.year)
  let month = Number(today.month)
  let day = Number(today.day)
  const hour = Number(today.hour)
  const minute = Number(today.minute)
  if (hour > 9 || (hour === 9 && minute > 0)) {
    const next = new Date(Date.UTC(year, month - 1, day, 12))
    next.setUTCDate(next.getUTCDate() + 1)
    const shifted = partsOf(next)
    year = Number(shifted.year)
    month = Number(shifted.month)
    day = Number(shifted.day)
  }

  const labelDate = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    day: 'numeric',
    month: 'short',
  }).format(new Date(Date.UTC(year, month - 1, day, 12)))

  return {
    date: `${year}${String(month).padStart(2, '0')}${String(day).padStart(2, '0')}`,
    time: '0900',
    label: `${labelDate} 09:00`,
  }
}

export function createLimiter(max: number) {
  let active = 0
  const waiting: (() => void)[] = []
  return async function limit<T>(task: () => Promise<T>): Promise<T> {
    if (active >= max) {
      await new Promise<void>((resolve) => waiting.push(resolve))
    }
    active += 1
    try {
      return await task()
    } finally {
      active -= 1
      waiting.shift()?.()
    }
  }
}
