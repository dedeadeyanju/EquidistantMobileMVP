import type { AddressSuggestion, LatLng, PlaceCandidate, SearchFailure, SearchSuccess, Venue, VenueCategory } from '../src/searchTypes'
import { createLimiter, formatMiles, inLondonBbox, londonDeparture, midpoint, milesBetween } from './geo.js'

export type ApiKeys = {
  googleMapsApiKey: string
  tflAppId: string
  tflAppKey: string
}

type EndpointInput = {
  query?: string
  lat?: number
  lng?: number
  label?: string
  placeId?: string
}

type SearchInput = {
  from: EndpointInput
  to: EndpointInput
}

type GeocodeResult = {
  formatted_address: string
  partial_match?: boolean
  address_components?: { long_name: string }[]
  geometry: {
    location: { lat: number; lng: number }
    location_type: string
  }
}

type PlaceResult = {
  id?: string
  displayName?: { text?: string }
  formattedAddress?: string
  location?: { latitude?: number; longitude?: number }
  rating?: number
  userRatingCount?: number
  primaryType?: string
  types?: string[]
  businessStatus?: string
}

const cache = new Map<string, { exp: number; value: unknown }>()
const recentHits: number[] = []
const suggestHits: number[] = []
const PRECISE = new Set(['ROOFTOP', 'RANGE_INTERPOLATED', 'GEOMETRIC_CENTER'])
const FIELD_MASK = [
  'places.id',
  'places.displayName',
  'places.formattedAddress',
  'places.location',
  'places.rating',
  'places.userRatingCount',
  'places.primaryType',
  'places.types',
  'places.businessStatus',
].join(',')

export class SearchError extends Error {
  readonly failure: SearchFailure

  constructor(failure: SearchFailure) {
    super(failure.message)
    this.failure = failure
  }
}

export async function searchPlaces(input: SearchInput, keys: ApiKeys): Promise<SearchSuccess> {
  if (!keys.googleMapsApiKey) {
    throw new SearchError({
      error: 'config',
      message: 'Add GOOGLE_MAPS_API_KEY to .env, then restart the dev server.',
    })
  }
  if (!allowSearch()) {
    throw new SearchError({
      error: 'rate_limit',
      message: 'Too many searches in the last minute. Wait a moment and try again.',
    })
  }

  const from = await resolveEndpoint(input.from, 'from', keys.googleMapsApiKey)
  const to = await resolveEndpoint(input.to, 'to', keys.googleMapsApiKey)
  const center = midpoint(from, to)
  const departure = londonDeparture()
  const discovered = await discoverVenues(center, keys.googleMapsApiKey)

  if (discovered.length === 0) {
    return { from, to, midpoint: center, departureLabel: departure.label, emptyReason: 'no_places', venues: [] }
  }

  const limit = createLimiter(4)
  const timed = await Promise.all(
    discovered.map((place) =>
      limit(async () => {
        const [fromYou, fromThem] = await Promise.all([
          journeyMinutes(from, place, departure, keys),
          journeyMinutes(to, place, departure, keys),
        ])
        if (fromYou == null || fromThem == null) return null
        const fairness = Math.abs(fromYou - fromThem)
        const venue: Venue = {
          id: place.id,
          name: place.name,
          type: place.type,
          rating: place.rating,
          reviews: place.reviews,
          address: place.address,
          distance: formatMiles(milesBetween(center, place)),
          fromYou,
          fromThem,
          fairness,
          blurb:
            place.type === 'Café'
              ? 'A café close to the midpoint of both locations.'
              : 'A coworking space close to the midpoint of both locations.',
          mapsUrl: mapsSearchUrl(place.name, place.id),
        }
        return venue
      }),
    ),
  )

  const venues = timed
    .filter((venue): venue is Venue => venue != null)
    .sort((a, b) => a.fairness - b.fairness || a.fromYou + a.fromThem - (b.fromYou + b.fromThem) || a.name.localeCompare(b.name))

  return {
    from,
    to,
    midpoint: center,
    departureLabel: departure.label,
    emptyReason: venues.length === 0 ? 'no_routes' : null,
    venues,
  }
}

async function resolveEndpoint(input: EndpointInput | undefined, field: 'from' | 'to', apiKey: string): Promise<PlaceCandidate> {
  if (!input || typeof input !== 'object') {
    throw new SearchError({ error: 'invalid', field, message: 'Enter both locations.' })
  }

  const query = typeof input.query === 'string' ? normalizeQuery(input.query) : ''
  const label = typeof input.label === 'string' ? normalizeQuery(input.label) : ''
  const placeId = typeof input.placeId === 'string' ? input.placeId.trim() : ''
  if (placeId && /^[A-Za-z0-9_-]{8,200}$/.test(placeId)) {
    const located = (await geocodeByPlaceId(placeId, apiKey)).filter(isLondon)
    if (located.length === 0) {
      throw new SearchError({ error: 'not_found', field, message: 'Choose a place inside London.' })
    }
    return toCandidate(located[0])
  }
  if (typeof input.lat === 'number' || typeof input.lng === 'number') {
    if (!Number.isFinite(input.lat) || !Number.isFinite(input.lng) || !inLondonBbox(input.lat!, input.lng!)) {
      throw new SearchError({ error: 'not_found', field, message: 'Choose a place inside London.' })
    }
    return { lat: input.lat!, lng: input.lng!, label: label || query || 'Pinned location' }
  }

  if (query.length < 2) {
    throw new SearchError({ error: 'invalid', field, message: 'Enter a fuller London address.' })
  }
  if (query.length > 180) {
    throw new SearchError({ error: 'invalid', field, message: 'That address is too long.' })
  }

  const results = await geocode(query, apiKey)
  const london = results.filter(isLondon)
  if (london.length === 0) {
    throw new SearchError({
      error: 'not_found',
      field,
      message: `We couldn’t find “${query}” in London. Try a station, neighbourhood or postcode.`,
    })
  }

  const top = london[0]
  const precise = PRECISE.has(top.geometry.location_type)
  if ((london.length === 1 && !top.partial_match) || (!top.partial_match && precise)) {
    return toCandidate(top)
  }

  throw new SearchError({
    error: 'ambiguous',
    field,
    message: `“${query}” matches more than one place in London. Choose one.`,
    candidates: london.slice(0, 5).map(toCandidate),
  })
}

export async function suggestAddresses(input: string, apiKey: string): Promise<AddressSuggestion[]> {
  if (!apiKey) {
    throw new SearchError({
      error: 'config',
      message: 'Add GOOGLE_MAPS_API_KEY to .env, then restart the dev server.',
    })
  }
  const query = normalizeQuery(input)
  if (query.length < 2 || query.length > 120) return []
  if (!allowSuggest()) return []

  try {
    return await cached(`suggest:${query.toLowerCase()}`, 10 * 60 * 1000, async () => {
    const response = await fetch('https://places.googleapis.com/v1/places:autocomplete', {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask':
          'suggestions.placePrediction.placeId,suggestions.placePrediction.text,suggestions.placePrediction.structuredFormat',
      },
      body: JSON.stringify({
        input: query,
        languageCode: 'en',
        regionCode: 'GB',
        includedRegionCodes: ['gb'],
        includeQueryPredictions: false,
        locationRestriction: {
          rectangle: {
            low: { latitude: 51.2868, longitude: -0.5103 },
            high: { latitude: 51.6919, longitude: 0.334 },
          },
        },
      }),
    })
    if (!response.ok) {
      console.error('[search] suggest', response.status)
      throw new Error('suggest_failed')
    }
    const body = (await response.json()) as {
      suggestions?: {
        placePrediction?: {
          placeId?: string
          text?: { text?: string }
          structuredFormat?: { mainText?: { text?: string }; secondaryText?: { text?: string } }
        }
      }[]
    }
    const seen = new Set<string>()
    const suggestions: AddressSuggestion[] = []
    for (const item of body.suggestions ?? []) {
      const prediction = item.placePrediction
      const id = prediction?.placeId?.trim()
      const label = prediction?.text?.text?.trim()
      if (!id || !label || seen.has(id)) continue
      seen.add(id)
      suggestions.push({
        placeId: id,
        label,
        mainText: prediction?.structuredFormat?.mainText?.text?.trim() || label,
        secondaryText: prediction?.structuredFormat?.secondaryText?.text?.trim() || 'London',
      })
      if (suggestions.length === 5) break
    }
    return suggestions
    })
  } catch (error) {
    if (error instanceof SearchError) throw error
    return []
  }
}

async function geocodeByPlaceId(placeId: string, apiKey: string): Promise<GeocodeResult[]> {
  return cached(`pid:${placeId}`, 12 * 60 * 60 * 1000, async () => {
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json')
    url.searchParams.set('place_id', placeId)
    url.searchParams.set('key', apiKey)
    const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw googleFailure(response.status)
    const body = (await response.json()) as { status?: string; error_message?: string; results?: GeocodeResult[] }
    if (body.status === 'OK' || body.status === 'ZERO_RESULTS') return body.results ?? []
    throw geocodeStatus(body.status, body.error_message)
  })
}

async function geocode(query: string, apiKey: string): Promise<GeocodeResult[]> {
  const key = `geo:${query.toLowerCase()}`
  return cached(key, 12 * 60 * 60 * 1000, async () => {
    const url = new URL('https://maps.googleapis.com/maps/api/geocode/json')
    url.searchParams.set('address', query)
    url.searchParams.set('components', 'country:GB')
    url.searchParams.set('region', 'uk')
    url.searchParams.set('bounds', '51.2868,-0.5103|51.6919,0.3340')
    url.searchParams.set('key', apiKey)

    const response = await fetch(url, { signal: AbortSignal.timeout(8000) })
    if (!response.ok) throw googleFailure(response.status)
    const body = (await response.json()) as { status?: string; error_message?: string; results?: GeocodeResult[] }
    if (body.status === 'OK' || body.status === 'ZERO_RESULTS') return body.results ?? []
    throw geocodeStatus(body.status, body.error_message)
  })
}

function geocodeStatus(status: string | undefined, detail: string | undefined) {
  if (status === 'REQUEST_DENIED' || status === 'INVALID_REQUEST') {
    return new SearchError({
      error: 'config',
      message: 'Google rejected the API key. Enable Geocoding API and Places API (New), then restart the dev server.',
    })
  }
  if (status === 'OVER_QUERY_LIMIT' || status === 'RESOURCE_EXHAUSTED') {
    return new SearchError({ error: 'rate_limit', message: 'Google’s geocoding quota was reached. Try again shortly.' })
  }
  console.error('[search] geocode', status, detail ?? '')
  return new SearchError({ error: 'upstream', message: 'Address lookup failed. Try again.' })
}

function isLondon(result: GeocodeResult) {
  const { lat, lng } = result.geometry.location
  if (!inLondonBbox(lat, lng)) return false
  const names = (result.address_components ?? []).map((part) => part.long_name)
  return names.includes('Greater London') || names.includes('City of London') || names.includes('London') || /London/i.test(result.formatted_address)
}

function toCandidate(result: GeocodeResult): PlaceCandidate {
  return {
    label: result.formatted_address,
    lat: result.geometry.location.lat,
    lng: result.geometry.location.lng,
  }
}

type Discovered = PlaceCandidate & {
  id: string
  name: string
  type: VenueCategory
  rating: number
  reviews: number
  address: string
}

async function discoverVenues(center: LatLng, apiKey: string): Promise<Discovered[]> {
  const first = await collectVenues(center, 2000, apiKey)
  if (first.failed && first.places.length === 0) {
    throw new SearchError({ error: 'upstream', message: 'Venue search failed. Try again.' })
  }
  let places = first.places
  if (places.length < 6) {
    const wider = await collectVenues(center, 4000, apiKey)
    if (wider.failed && places.length === 0) {
      throw new SearchError({ error: 'upstream', message: 'Venue search failed. Try again.' })
    }
    places = dedupePlaces([...places, ...wider.places], center)
  }
  return places.slice(0, 12)
}

async function collectVenues(center: LatLng, radius: number, apiKey: string) {
  const groups = [['cafe', 'coffee_shop'], ['coworking_space']]
  const settled = await Promise.all(
    groups.map(async (types) => {
      try {
        return { places: await nearbySearch(center, radius, types, apiKey), failed: false }
      } catch (error) {
        if (error instanceof SearchError && error.failure.error !== 'upstream') throw error
        console.error('[search] places group skipped', types.join('+'))
        return { places: [] as Discovered[], failed: true }
      }
    }),
  )
  return {
    places: dedupePlaces(
      settled.flatMap((item) => item.places),
      center,
    ),
    failed: settled.every((item) => item.failed),
  }
}

async function nearbySearch(center: LatLng, radius: number, types: string[], apiKey: string): Promise<Discovered[]> {
  const key = `places:${center.lat.toFixed(3)},${center.lng.toFixed(3)}:${radius}:${types.join('+')}`
  return cached(key, 15 * 60 * 1000, async () => {
    const response = await fetch('https://places.googleapis.com/v1/places:searchNearby', {
      method: 'POST',
      signal: AbortSignal.timeout(8000),
      headers: {
        'Content-Type': 'application/json',
        'X-Goog-Api-Key': apiKey,
        'X-Goog-FieldMask': FIELD_MASK,
      },
      body: JSON.stringify({
        includedTypes: types,
        maxResultCount: 10,
        languageCode: 'en',
        regionCode: 'GB',
        rankPreference: 'DISTANCE',
        locationRestriction: {
          circle: {
            center: { latitude: center.lat, longitude: center.lng },
            radius,
          },
        },
      }),
    })

    if (!response.ok) {
      const detail = await response.text()
      if (response.status === 403 || /API key|permission|billing/i.test(detail)) {
        throw new SearchError({
          error: 'config',
          message: 'Google rejected the API key. Enable Places API (New) and billing, then restart the dev server.',
        })
      }
      console.error('[search] places', response.status)
      throw new SearchError({ error: 'upstream', message: 'Venue search failed. Try again.' })
    }

    const body = (await response.json()) as { places?: PlaceResult[] }
    return (body.places ?? []).flatMap((place) => normalizePlace(place))
  })
}

function normalizePlace(place: PlaceResult): Discovered[] {
  const lat = place.location?.latitude
  const lng = place.location?.longitude
  const name = place.displayName?.text?.trim()
  const id = place.id?.replace(/^places\//, '').trim()
  if (!id || !name || lat == null || lng == null || place.businessStatus === 'CLOSED_PERMANENTLY') return []
  const types = place.types ?? []
  const type: VenueCategory = place.primaryType === 'coworking_space' || types.includes('coworking_space') ? 'Coworking' : 'Café'
  return [
    {
      id,
      name,
      type,
      lat,
      lng,
      label: name,
      rating: typeof place.rating === 'number' ? place.rating : 0,
      reviews: typeof place.userRatingCount === 'number' ? place.userRatingCount : 0,
      address: place.formattedAddress?.replace(/, UK$/, '') || 'London',
    },
  ]
}

function dedupePlaces(places: Discovered[], center: LatLng) {
  const byId = new Map<string, Discovered>()
  for (const place of places) {
    const existing = byId.get(place.id)
    if (!existing || (existing.type === 'Café' && place.type === 'Coworking')) byId.set(place.id, place)
  }
  return [...byId.values()].sort((a, b) => milesBetween(center, a) - milesBetween(center, b))
}

async function journeyMinutes(
  origin: PlaceCandidate,
  destination: PlaceCandidate,
  departure: { date: string; time: string },
  keys: ApiKeys,
) {
  const from = coord(origin)
  const to = coord(destination)
  const key = `tfl:${departure.date}:${departure.time}:${from}:${to}`
  const hit = fresh(key)
  if (typeof hit === 'number') return hit

  const params = new URLSearchParams({
    date: departure.date,
    time: departure.time,
    timeIs: 'Departing',
    journeyPreference: 'LeastTime',
    mode: 'tube,overground,elizabeth-line,dlr,bus,national-rail,tram,walking',
    nationalSearch: 'false',
  })
  if (keys.tflAppKey) params.set('app_key', keys.tflAppKey)
  if (keys.tflAppId) params.set('app_id', keys.tflAppId)

  try {
    const response = await fetch(`https://api.tfl.gov.uk/Journey/JourneyResults/${from}/to/${to}?${params}`, {
      signal: AbortSignal.timeout(8000),
    })
    if (response.status === 300 || response.status === 404) return null
    if (!response.ok) {
      console.error('[search] tfl', response.status)
      return null
    }
    const body = (await response.json()) as { journeys?: { duration?: number }[] }
    const duration = body.journeys?.[0]?.duration
    if (typeof duration !== 'number') return null
    cache.set(key, { exp: Date.now() + 30 * 60 * 1000, value: duration })
    return duration
  } catch (error) {
    console.error('[search] tfl', error instanceof Error ? error.name : 'error')
    return null
  }
}

function mapsSearchUrl(name: string, placeId: string) {
  const params = new URLSearchParams({
    api: '1',
    query: name,
    query_place_id: placeId,
  })
  return `https://www.google.com/maps/search/?${params}`
}

function coord(point: PlaceCandidate) {
  return `${point.lat.toFixed(5)},${point.lng.toFixed(5)}`
}

function normalizeQuery(value: string) {
  return value.trim().replace(/\s+/g, ' ').replace(/’/g, "'")
}

function googleFailure(status: number) {
  console.error('[search] google http', status)
  if (status === 429) return new SearchError({ error: 'rate_limit', message: 'Google’s quota was reached. Try again shortly.' })
  return new SearchError({ error: 'upstream', message: 'Address lookup failed. Try again.' })
}

function allowSuggest() {
  const now = Date.now()
  while (suggestHits.length > 0 && now - suggestHits[0] > 60_000) suggestHits.shift()
  if (suggestHits.length >= 90) return false
  suggestHits.push(now)
  return true
}

function allowSearch() {
  const now = Date.now()
  while (recentHits.length > 0 && now - recentHits[0] > 60_000) recentHits.shift()
  if (recentHits.length >= 20) return false
  recentHits.push(now)
  return true
}

async function cached<T>(key: string, ttlMs: number, load: () => Promise<T>): Promise<T> {
  const hit = fresh(key)
  if (hit !== undefined) return hit as T
  const value = await load()
  cache.set(key, { exp: Date.now() + ttlMs, value })
  return value
}

function fresh(key: string) {
  const hit = cache.get(key)
  if (!hit || hit.exp <= Date.now()) return undefined
  return hit.value
}
