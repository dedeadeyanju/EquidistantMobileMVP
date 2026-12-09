export type VenueCategory = 'Café' | 'Coworking'

export type Venue = {
  id: string
  name: string
  type: VenueCategory
  rating: number
  reviews: number
  address: string
  distance: string
  fromYou: number
  fromThem: number
  fairness: number
  blurb: string
  mapsUrl: string
}

export type LatLng = { lat: number; lng: number }

export type PlaceCandidate = LatLng & { label: string }

export type AddressSuggestion = {
  label: string
  mainText: string
  secondaryText: string
  placeId: string
}

export type ChosenLocation = {
  label: string
  placeId?: string
  lat?: number
  lng?: number
}

export type SearchSuccess = {
  from: PlaceCandidate
  to: PlaceCandidate
  midpoint: LatLng
  departureLabel: string
  emptyReason: 'no_places' | 'no_routes' | null
  venues: Venue[]
}

export type SearchFailure = {
  error: 'ambiguous' | 'not_found' | 'invalid' | 'config' | 'rate_limit' | 'upstream'
  field?: 'from' | 'to'
  message: string
  candidates?: PlaceCandidate[]
}
