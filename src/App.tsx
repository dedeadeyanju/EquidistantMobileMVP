import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react'
import type { AddressSuggestion, ChosenLocation, PlaceCandidate, SearchFailure, SearchSuccess, Venue } from './searchTypes'

/* ------------------------------------------------------------------ */
/*  Icons                                                              */
/* ------------------------------------------------------------------ */

type IconProps = { className?: string; size?: number; style?: CSSProperties }

const Pin = ({ className, size = 16, style }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} style={style}>
    <path
      d="M12 21s7-5.686 7-11a7 7 0 1 0-14 0c0 5.314 7 11 7 11Z"
      stroke="currentColor"
      strokeWidth="1.6"
      strokeLinejoin="round"
    />
    <circle cx="12" cy="10" r="2.4" stroke="currentColor" strokeWidth="1.6" />
  </svg>
)

const Swap = ({ className, size = 16 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M7 4v13m0 0-3-3m3 3 3-3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M17 20V7m0 0-3 3m3-3 3 3" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const Star = ({ className, size = 14 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className}>
    <path d="M12 2.5l2.9 6 6.6.8-4.9 4.5 1.3 6.5L12 17.9 6.1 20.3l1.3-6.5L2.5 9.3l6.6-.8L12 2.5Z" />
  </svg>
)

const Search = ({ className, size = 18 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <circle cx="11" cy="11" r="7" stroke="currentColor" strokeWidth="1.7" />
    <path d="m20 20-3.2-3.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
)

const Clear = ({ className, size = 16 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <circle cx="12" cy="12" r="9" fill="currentColor" opacity="0.16" />
    <path d="m9 9 6 6m0-6-6 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
  </svg>
)

const Back = ({ className, size = 20 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M15 5l-7 7 7 7" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const Clock = ({ className, size = 16 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.6" />
    <path d="M12 8v4.2l2.6 1.6" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const Sparkle = ({ className, size = 16 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path
      d="M12 3c.4 3.7 1.3 4.6 5 5-3.7.4-4.6 1.3-5 5-.4-3.7-1.3-4.6-5-5 3.7-.4 4.6-1.3 5-5Z"
      stroke="currentColor"
      strokeWidth="1.5"
      strokeLinejoin="round"
    />
    <path d="M18.5 14c.2 1.6.6 2 2.2 2.2-1.6.2-2 .6-2.2 2.2-.2-1.6-.6-2-2.2-2.2 1.6-.2 2-.6 2.2-2.2Z" stroke="currentColor" strokeWidth="1.3" strokeLinejoin="round" />
  </svg>
)

const HomeIcon = ({ className, size = 20 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M4 11.2 12 4l8 7.2" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M6 10v9h12v-9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

const Maps = ({ className, size = 16 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M9 3 3 5v16l6-2 6 2 6-2V3l-6 2-6-2Z" stroke="currentColor" strokeWidth="1.5" strokeLinejoin="round" />
    <path d="M9 3v16M15 5v16" stroke="currentColor" strokeWidth="1.5" />
  </svg>
)

const External = ({ className, size = 15 }: IconProps) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className}>
    <path d="M14 4h6v6M20 4l-8 8" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M18 14v4a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
)

/* ------------------------------------------------------------------ */
/*  Data                                                               */
/* ------------------------------------------------------------------ */

type RecentSearch = { you: string; them: string; at: number }

type Notice =
  | { kind: 'message'; message: string }
  | { kind: 'ambiguous'; field: 'you' | 'them'; message: string; candidates: PlaceCandidate[] }

const RECENT_KEY = 'equidistant.recent.v1'

function loadRecent(): RecentSearch[] {
  try {
    const parsed = JSON.parse(localStorage.getItem(RECENT_KEY) || '[]') as unknown
    if (!Array.isArray(parsed)) return []
    return parsed
      .filter((item): item is RecentSearch => {
        if (!item || typeof item !== 'object') return false
        const row = item as RecentSearch
        return typeof row.you === 'string' && typeof row.them === 'string'
      })
      .slice(0, 8)
  } catch {
    return []
  }
}

function saveRecent(you: string, them: string) {
  const next = [
    { you, them, at: Date.now() },
    ...loadRecent().filter((item) => item.you.toLowerCase() !== you.toLowerCase() || item.them.toLowerCase() !== them.toLowerCase()),
  ].slice(0, 8)
  localStorage.setItem(RECENT_KEY, JSON.stringify(next))
  return next
}

/* ------------------------------------------------------------------ */
/*  Small shared pieces                                                */
/* ------------------------------------------------------------------ */

function Rating({ value, reviews }: { value: number; reviews?: number }) {
  return (
    <span className="inline-flex items-center gap-1 font-mono text-[12px] tracking-tight text-[var(--color-gold)]">
      <Star size={12} />
      <span className="text-[var(--color-cream)]">{value.toFixed(1)}</span>
      {reviews != null && <span className="text-[var(--color-ash)]">({reviews.toLocaleString()})</span>}
    </span>
  )
}

function TypeTag({ type }: { type: Venue['type'] }) {
  const cowork = type === 'Coworking'
  return (
    <span
      className="rounded-full px-2 py-[3px] font-mono text-[10px] uppercase tracking-[0.12em]"
      style={{
        background: cowork ? 'rgba(255,106,77,0.12)' : 'rgba(184,171,156,0.1)',
        color: cowork ? 'var(--color-coral-soft)' : 'var(--color-fog)',
      }}
    >
      {type}
    </span>
  )
}

/* Map preview — endpoints + midpoint drawn with CSS/SVG */
function MapPreview({ from, to }: { from: string; to: string }) {
  return (
    <div className="relative h-40 w-full overflow-hidden rounded-2xl border border-[var(--color-line)]">
      <div
        className="absolute inset-0"
        style={{
          background:
            'radial-gradient(120% 90% at 20% 15%, #2c2620 0%, #211c17 55%, #191510 100%)',
        }}
      />
      {/* faint street grid */}
      <svg className="absolute inset-0 h-full w-full opacity-[0.5]" preserveAspectRatio="none">
        <defs>
          <pattern id="streets" width="34" height="34" patternUnits="userSpaceOnUse" patternTransform="rotate(-18)">
            <path d="M0 0H34M0 0V34" stroke="#3c332a" strokeWidth="1" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#streets)" />
      </svg>
      {/* route line */}
      <svg className="absolute inset-0 h-full w-full" viewBox="0 0 300 160" preserveAspectRatio="none">
        <line x1="52" y1="118" x2="248" y2="42" stroke="var(--color-coral)" strokeWidth="1.6" strokeDasharray="4 5" opacity="0.7" />
      </svg>
      {/* endpoint A */}
      <MapDot x="17%" y="74%" label={from} muted />
      {/* midpoint */}
      <div className="absolute" style={{ left: '50%', top: '50%', transform: 'translate(-50%,-50%)' }}>
        <div className="relative flex items-center justify-center">
          <span className="absolute h-9 w-9 rounded-full bg-[var(--color-coral)]" style={{ animation: 'exy-pulse 2.4s ease-out infinite' }} />
          <span className="relative flex h-5 w-5 items-center justify-center rounded-full bg-[var(--color-coral)] shadow-[0_4px_14px_rgba(255,106,77,0.5)]">
            <Sparkle size={12} className="text-[#2a0f08]" />
          </span>
        </div>
        <span className="mt-1 block whitespace-nowrap rounded-full bg-[var(--color-coral)] px-2 py-[2px] text-center font-mono text-[9px] font-medium uppercase tracking-[0.1em] text-[#2a0f08]">
          Midpoint
        </span>
      </div>
      {/* endpoint B */}
      <MapDot x="83%" y="26%" label={to} muted right />
    </div>
  )
}

function MapDot({ x, y, label, right }: { x: string; y: string; label: string; muted?: boolean; right?: boolean }) {
  return (
    <div className="absolute" style={{ left: x, top: y, transform: 'translate(-50%,-50%)' }}>
      <div className={`flex items-center gap-1.5 ${right ? 'flex-row-reverse' : ''}`}>
        <span className="flex h-4 w-4 items-center justify-center rounded-full border-2 border-[var(--color-cream)] bg-[var(--color-charcoal)]">
          <span className="h-1.5 w-1.5 rounded-full bg-[var(--color-cream)]" />
        </span>
        <span className="max-w-[92px] truncate rounded-full bg-[rgba(14,12,10,0.8)] px-2 py-[2px] font-mono text-[9px] text-[var(--color-fog)]">
          {label}
        </span>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Bottom navigation                                                  */
/* ------------------------------------------------------------------ */

type Tab = 'home' | 'recent' | 'recommend'

function BottomNav({ active, onChange }: { active: Tab; onChange: (t: Tab) => void }) {
  const items: { key: Tab; label: string; icon: ReactNode }[] = [
    { key: 'home', label: 'Home', icon: <HomeIcon /> },
    { key: 'recent', label: 'Recent', icon: <Clock size={20} /> },
    { key: 'recommend', label: 'Recommend', icon: <Sparkle size={20} /> },
  ]
  return (
    <nav className="border-t border-[var(--color-line)] bg-[rgba(23,19,15,0.92)] px-6 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3 backdrop-blur-md">
      <div className="flex items-center justify-between">
        {items.map((it) => {
          const on = active === it.key
          return (
            <button
              key={it.key}
              onClick={() => onChange(it.key)}
              className="flex flex-1 flex-col items-center gap-1 transition-colors"
              style={{ color: on ? 'var(--color-coral)' : 'var(--color-ash)' }}
            >
              {it.icon}
              <span className="text-[10px] font-medium tracking-wide">{it.label}</span>
            </button>
          )
        })}
      </div>
    </nav>
  )
}

function Wordmark() {
  return (
    <div className="font-display text-[17px] font-semibold tracking-tight text-[var(--color-cream)]">
      E<span className="text-[var(--color-ash)]">-</span>
      <span className="text-[var(--color-coral)]">XY</span>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Screen: Home / Search                                              */
/* ------------------------------------------------------------------ */

function HomeScreen({
  you,
  them,
  setYou,
  setThem,
  onSearch,
  onSwap,
  onNav,
  searching,
  notice,
  onPick,
  onSuggest,
  recents,
  onRerun,
}: {
  you: string
  them: string
  setYou: (v: string) => void
  setThem: (v: string) => void
  onSearch: () => void
  onSwap: () => void
  onNav: (t: Tab) => void
  searching: boolean
  notice: Notice | null
  onPick: (field: 'you' | 'them', candidate: PlaceCandidate) => void
  onSuggest: (field: 'you' | 'them', suggestion: AddressSuggestion) => void
  recents: RecentSearch[]
  onRerun: (search: RecentSearch) => void
}) {
  const [activeField, setActiveField] = useState<null | 'you' | 'them'>(null)
  const [suggestions, setSuggestions] = useState<AddressSuggestion[]>([])
  const [lookingUp, setLookingUp] = useState(false)
  const canSearch = you.trim() && them.trim()
  const suggestionQuery = (activeField === 'you' ? you : them).trim()

  useEffect(() => {
    if (!activeField || searching || suggestionQuery.length < 2) {
      setSuggestions([])
      setLookingUp(false)
      return
    }
    const controller = new AbortController()
    const timer = window.setTimeout(() => {
      setLookingUp(true)
      void fetch(`/api/suggest?q=${encodeURIComponent(suggestionQuery)}`, { signal: controller.signal })
        .then(async (response) => {
          const body = (await response.json().catch(() => null)) as { suggestions?: AddressSuggestion[] } | null
          if (!controller.signal.aborted) setSuggestions(body?.suggestions ?? [])
        })
        .catch(() => {
          if (!controller.signal.aborted) setSuggestions([])
        })
        .finally(() => {
          if (!controller.signal.aborted) setLookingUp(false)
        })
    }, 280)
    return () => {
      controller.abort()
      window.clearTimeout(timer)
    }
  }, [activeField, searching, suggestionQuery])

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-5 pb-6 pt-8">
        <div className="flex items-center justify-between">
          <Wordmark />
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--color-ash)]">London</span>
        </div>

        <div className="mt-12" style={{ animation: 'exy-rise 0.5s ease both' }}>
          <h1 className="font-display text-[34px] font-medium leading-[1.05] tracking-[-0.01em] text-[var(--color-cream)]">
            Find the fairest
            <br />
            meeting spot
          </h1>
          <p className="mt-3 max-w-[280px] text-[15px] leading-relaxed text-[var(--color-fog)]">
            Two locations, one perfect midpoint.
          </p>
        </div>

        {/* Search card */}
        <div
          className="relative mt-8 rounded-3xl bg-[var(--color-cream)] p-4 shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)]"
          style={{ animation: 'exy-rise 0.6s ease both' }}
        >
          <Field
            label="Your location"
            placeholder="e.g. Canary Wharf"
            value={you}
            onChange={setYou}
            active={activeField === 'you'}
            onFocus={() => setActiveField('you')}
          />

          {/* swap button */}
          <div className="relative">
            <div className="absolute right-4 top-1/2 z-10 -translate-y-1/2">
              <button
                onClick={onSwap}
                aria-label="Swap locations"
                className="flex h-9 w-9 items-center justify-center rounded-full border border-[#e4dacd] bg-white text-[#1f1a15] shadow-sm transition-transform active:rotate-180"
              >
                <Swap size={16} />
              </button>
            </div>
            <div className="my-2 border-t border-dashed border-[#e4dacd]" />
          </div>

          <Field
            label="Their location"
            placeholder="e.g. King’s Cross"
            value={them}
            onChange={setThem}
            active={activeField === 'them'}
            onFocus={() => setActiveField('them')}
          />

          {/* Autocomplete panel (location search state) */}
          {activeField && !searching && notice?.kind !== 'ambiguous' && (suggestions.length > 0 || lookingUp) && (
            <div className="mt-3 overflow-hidden rounded-2xl border border-[#eadfd0] bg-white" style={{ animation: 'exy-fade 0.18s ease both' }}>
              {lookingUp && suggestions.length === 0 && (
                <p className="px-3.5 py-3 font-mono text-[11px] text-[#a89a88]">Looking up London addresses…</p>
              )}
              {suggestions.map((suggestion, index) => (
                <button
                  key={suggestion.placeId}
                  onClick={() => {
                    onSuggest(activeField, suggestion)
                    setActiveField(null)
                  }}
                  className={`flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-[#faf5ee] ${
                    index > 0 ? 'border-t border-[#f0e7db]' : ''
                  }`}
                >
                  <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[#f3ece2] text-[#8a7c6c]">
                    <Pin size={15} />
                  </span>
                  <span className="min-w-0">
                    <span className="block truncate text-[14px] font-medium text-[#1f1a15]">{suggestion.mainText}</span>
                    <span className="block truncate font-mono text-[11px] text-[#a89a88]">{suggestion.secondaryText}</span>
                  </span>
                </button>
              ))}
            </div>
          )}

          <button
            onClick={onSearch}
            disabled={!canSearch || searching}
            className="mt-4 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-coral)] py-3.5 text-[15px] font-semibold text-[#2a0f08] transition-all disabled:opacity-40"
            style={{ boxShadow: canSearch && !searching ? '0 12px 26px -10px rgba(255,106,77,0.7)' : 'none' }}
          >
            <Search size={17} className="text-[#2a0f08]" />
            {searching ? 'Checking journey times…' : 'Find a fair place'}
          </button>
          {searching && (
            <p className="mt-3 text-center text-[12px] leading-relaxed text-[#8a7c6c]">
              Checking public transport for places near the midpoint. This can take a moment.
            </p>
          )}
        </div>

        {notice && (
          <div className="mt-4">
            <div className="rounded-2xl border border-[rgba(255,106,77,0.25)] bg-[rgba(255,106,77,0.07)] px-4 py-3 text-[13px] leading-relaxed text-[var(--color-cream)]">
              {notice.message}
            </div>
            {notice.kind === 'ambiguous' && (
              <div className="mt-2 overflow-hidden rounded-2xl border border-[var(--color-line)]">
                {notice.candidates.map((candidate, index) => (
                  <button
                    key={`${candidate.lat},${candidate.lng}`}
                    onClick={() => {
                      setActiveField(null)
                      onPick(notice.field, candidate)
                    }}
                    className={`flex w-full items-center gap-3 px-3.5 py-3 text-left transition-colors hover:bg-[var(--color-surface)] ${
                      index > 0 ? 'border-t border-[var(--color-line)]' : ''
                    }`}
                  >
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-[var(--color-surface-2)] text-[var(--color-fog)]">
                      <Pin size={15} />
                    </span>
                    <span className="min-w-0 truncate text-[14px] font-medium text-[var(--color-cream)]">{candidate.label}</span>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Recent searches — quiet empty state */}
        <div className="mt-10">
          <div className="flex items-center gap-2 text-[var(--color-ash)]">
            <Clock size={15} />
            <h2 className="font-mono text-[11px] uppercase tracking-[0.18em]">Recent searches</h2>
          </div>
          {recents.length === 0 ? (
            <div className="mt-3 rounded-2xl border border-dashed border-[var(--color-line)] px-5 py-8 text-center">
              <p className="text-[13px] leading-relaxed text-[var(--color-ash)]">
                No searches yet. Your fair meeting spots
                <br />
                will show up here.
              </p>
            </div>
          ) : (
            <RecentList items={recents} onRerun={onRerun} searching={searching} />
          )}
        </div>
      </div>

      <BottomNav active="home" onChange={onNav} />
    </div>
  )
}

function Field({
  label,
  placeholder,
  value,
  onChange,
  active,
  onFocus,
}: {
  label: string
  placeholder: string
  value: string
  onChange: (v: string) => void
  active: boolean
  onFocus: () => void
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-[#a89a88]">{label}</span>
      <div
        className="flex items-center gap-2.5 rounded-xl px-3 py-2.5 transition-colors"
        style={{
          background: active ? '#fff' : '#faf5ee',
          border: active ? '1.5px solid var(--color-coral)' : '1.5px solid #eee2d3',
        }}
      >
        <Pin size={17} className="shrink-0" style={{ color: active ? '#ff6a4d' : '#b0a291' }} />
        <input
          value={value}
          onFocus={onFocus}
          onChange={(e) => onChange(e.target.value)}
          placeholder={placeholder}
          className="min-w-0 flex-1 bg-transparent text-[15px] text-[#1f1a15] outline-none placeholder:text-[#b7a691]"
        />
        {value && (
          <button onClick={() => onChange('')} aria-label="Clear" className="shrink-0 text-[#b0a291]">
            <Clear size={17} />
          </button>
        )}
      </div>
    </label>
  )
}

/* ------------------------------------------------------------------ */
/*  Screen: Results                                                    */
/* ------------------------------------------------------------------ */

function ResultsScreen({
  you,
  them,
  venues,
  departureLabel,
  emptyReason,
  onBack,
  onOpen,
}: {
  you: string
  them: string
  venues: Venue[]
  departureLabel: string
  emptyReason: 'no_places' | 'no_routes' | null
  onBack: () => void
  onOpen: (v: Venue) => void
}) {
  const [filter, setFilter] = useState<'All' | 'Cafés' | 'Coworking'>('All')
  const list = venues.filter((v) =>
    filter === 'All' ? true : filter === 'Cafés' ? v.type === 'Café' : v.type === 'Coworking',
  )

  return (
    <div className="flex h-full flex-col">
      {/* Header */}
      <div className="border-b border-[var(--color-line)] bg-[rgba(23,19,15,0.9)] px-5 pb-4 pt-8 backdrop-blur-md">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label="Back"
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full border border-[var(--color-line)] text-[var(--color-cream)]"
          >
            <Back />
          </button>
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 text-[13px]">
              <span className="truncate font-medium text-[var(--color-cream)]">{you || 'Your location'}</span>
              <span className="text-[var(--color-ash)]">↔</span>
              <span className="truncate font-medium text-[var(--color-cream)]">{them || 'Their location'}</span>
            </div>
            <p className="mt-0.5 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-coral)]">
              Ranked by journey-time fairness
            </p>
          </div>
        </div>
      </div>

      <div className="flex-1 overflow-y-auto px-5 pb-8 pt-4">
        <MapPreview from={you || 'You'} to={them || 'Them'} />

        {venues.length === 0 ? (
          <div className="mt-4 rounded-2xl border border-dashed border-[var(--color-line)] px-5 py-10 text-center">
            <p className="text-[13px] leading-relaxed text-[var(--color-ash)]">
              {emptyReason === 'no_routes'
                ? 'Places are nearby, but public transport times were not available. Try again in a moment.'
                : 'No cafés or coworking spaces near this midpoint. Try two other locations.'}
            </p>
            <button
              onClick={onBack}
              className="mt-4 rounded-full bg-[var(--color-coral)] px-5 py-2 text-[13px] font-semibold text-[#2a0f08]"
            >
              Try different locations
            </button>
          </div>
        ) : (
          <>
        {/* Filter chips */}
        <div className="mt-4 flex gap-2">
          {(['All', 'Cafés', 'Coworking'] as const).map((f) => {
            const on = filter === f
            return (
              <button
                key={f}
                onClick={() => setFilter(f)}
                className="rounded-full px-4 py-1.5 text-[13px] font-medium transition-colors"
                style={{
                  background: on ? 'var(--color-coral)' : 'transparent',
                  color: on ? '#2a0f08' : 'var(--color-fog)',
                  border: on ? '1px solid var(--color-coral)' : '1px solid var(--color-line)',
                }}
              >
                {f}
              </button>
            )
          })}
        </div>

        <p className="mt-4 text-[13px] text-[var(--color-ash)]">
          {list.length} fair {list.length === 1 ? 'place' : 'places'} found
        </p>
        {departureLabel && (
          <p className="mt-1 font-mono text-[10px] uppercase tracking-[0.14em] text-[var(--color-ash)]">
            Public transport · depart {departureLabel}
          </p>
        )}

        {/* Venue cards */}
        <div className="mt-3 space-y-3">
          {list.length === 0 && (
            <p className="text-[13px] leading-relaxed text-[var(--color-ash)]">Nothing in this category. Try another filter.</p>
          )}
          {list.map((v) => (
            <div
              key={v.id}
              role="button"
              tabIndex={0}
              onClick={() => onOpen(v)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault()
                  onOpen(v)
                }
              }}
              className="block w-full rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] p-4 text-left transition-colors hover:border-[#4d4236]"
            >
              <div className="flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <h3 className="truncate font-display text-[18px] font-medium text-[var(--color-cream)]">{v.name}</h3>
                  <div className="mt-1.5 flex items-center gap-2">
                    <TypeTag type={v.type} />
                    {v.rating > 0 && <Rating value={v.rating} reviews={v.reviews > 0 ? v.reviews : undefined} />}
                  </div>
                </div>
                <span className="shrink-0 rounded-lg bg-[var(--color-surface-2)] px-2 py-1 font-mono text-[10px] text-[var(--color-fog)]">
                  {v.distance.replace(' from midpoint', '')}
                </span>
              </div>
              <p className="mt-3 flex items-center gap-1.5 text-[13px] text-[var(--color-fog)]">
                <Pin size={14} className="shrink-0 text-[var(--color-ash)]" />
                <span className="truncate">{v.address}</span>
              </p>
              <div className="mt-3 flex items-center justify-between border-t border-[var(--color-line)] pt-3">
                <span className="font-mono text-[11px] text-[var(--color-ash)]">
                  ≈ {v.fromYou} min you · {v.fromThem} min them
                </span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation()
                    window.open(v.mapsUrl, '_blank', 'noopener,noreferrer')
                  }}
                  onKeyDown={(e) => e.stopPropagation()}
                  className="flex items-center gap-1.5 text-[12px] font-semibold text-[var(--color-coral)]"
                >
                  <Maps size={15} />
                  Open in Maps
                </button>
              </div>
            </div>
          ))}
        </div>
          </>
        )}
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Venue detail bottom sheet                                          */
/* ------------------------------------------------------------------ */

function VenueSheet({ venue, onClose }: { venue: Venue; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-30 flex flex-col justify-end" style={{ animation: 'exy-fade 0.2s ease both' }}>
      <div className="absolute inset-0 bg-[rgba(8,6,5,0.6)] backdrop-blur-[2px]" onClick={onClose} />
      <div
        className="relative rounded-t-3xl border-t border-[var(--color-line)] bg-[var(--color-surface)] px-5 pb-8 pt-3"
        style={{ animation: 'exy-sheet 0.32s cubic-bezier(0.22,1,0.36,1) both' }}
      >
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-[var(--color-line)]" />

        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-[24px] font-medium leading-tight text-[var(--color-cream)]">{venue.name}</h2>
            <div className="mt-2 flex items-center gap-2">
              <TypeTag type={venue.type} />
              {venue.rating > 0 && <Rating value={venue.rating} reviews={venue.reviews > 0 ? venue.reviews : undefined} />}
            </div>
          </div>
        </div>

        <p className="mt-3 flex items-center gap-1.5 text-[13px] text-[var(--color-fog)]">
          <Pin size={14} className="text-[var(--color-ash)]" />
          {venue.address}
          <span className="text-[var(--color-line)]">·</span>
          <span className="font-mono text-[12px] text-[var(--color-ash)]">{venue.distance}</span>
        </p>

        <p className="mt-4 text-[14px] leading-relaxed text-[var(--color-fog)]">{venue.blurb}</p>

        {/* Why it's fair */}
        <div className="mt-5 rounded-2xl border border-[rgba(255,106,77,0.25)] bg-[rgba(255,106,77,0.07)] p-4">
          <div className="flex items-center gap-2">
            <Sparkle size={15} className="text-[var(--color-coral)]" />
            <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[var(--color-coral)]">Why it&rsquo;s fair</span>
          </div>
          <p className="mt-2 text-[14px] leading-relaxed text-[var(--color-cream)]">
            Approx. <span className="font-semibold text-[var(--color-coral-soft)]">{venue.fromYou} min</span> from you and{' '}
            <span className="font-semibold text-[var(--color-coral-soft)]">{venue.fromThem} min</span> from them
            {venue.fairness === 0 ? ' — the same journey time for both of you.' : ` — ${venue.fairness} min apart.`}
          </p>
        </div>

        <button
          type="button"
          onClick={() => window.open(venue.mapsUrl, '_blank', 'noopener,noreferrer')}
          className="mt-5 flex w-full items-center justify-center gap-2 rounded-2xl bg-[var(--color-coral)] py-3.5 text-[15px] font-semibold text-[#2a0f08] shadow-[0_12px_26px_-10px_rgba(255,106,77,0.7)]"
        >
          <External size={16} className="text-[#2a0f08]" />
          Open in Google Maps
        </button>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  Screen: Recommend                                                  */
/* ------------------------------------------------------------------ */

function RecommendScreen({ onNav }: { onNav: (t: Tab) => void }) {
  const [form, setForm] = useState({ name: '', address: '', type: 'Café', note: '' })
  const [sent, setSent] = useState(false)

  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-5 pb-8 pt-8">
        <div className="flex items-center justify-between">
          <Wordmark />
          <span className="rounded-full border border-[var(--color-line)] px-2.5 py-1 font-mono text-[9px] uppercase tracking-[0.16em] text-[var(--color-ash)]">
            Coming soon
          </span>
        </div>

        <div className="mt-10">
          <h1 className="font-display text-[28px] font-medium leading-[1.1] text-[var(--color-cream)]">
            Know a fair place?
          </h1>
          <p className="mt-2 max-w-[290px] text-[14px] leading-relaxed text-[var(--color-fog)]">
            Help the map grow. Suggest a café or coworking spot worth meeting at — we review every recommendation.
          </p>
        </div>

        {sent ? (
          <div className="mt-8 rounded-3xl border border-[rgba(255,106,77,0.25)] bg-[rgba(255,106,77,0.07)] p-6 text-center" style={{ animation: 'exy-rise 0.4s ease both' }}>
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-coral)] text-[#2a0f08]">
              <Sparkle size={22} />
            </div>
            <h2 className="mt-3 font-display text-[19px] font-medium text-[var(--color-cream)]">Thank you</h2>
            <p className="mt-1 text-[13px] text-[var(--color-fog)]">
              We&rsquo;ve noted <span className="text-[var(--color-coral-soft)]">{form.name || 'your place'}</span>. Our team will take a look.
            </p>
            <button
              onClick={() => {
                setSent(false)
                setForm({ name: '', address: '', type: 'Café', note: '' })
              }}
              className="mt-4 text-[13px] font-semibold text-[var(--color-coral)]"
            >
              Recommend another
            </button>
          </div>
        ) : (
          <div className="mt-8 space-y-4">
            <DarkField label="Venue name" placeholder="e.g. Prufrock Coffee" value={form.name} onChange={(v) => setForm({ ...form, name: v })} />
            <DarkField label="Address" placeholder="e.g. 23–25 Leather Ln, EC1N" value={form.address} onChange={(v) => setForm({ ...form, address: v })} />

            <div>
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--color-ash)]">Type</span>
              <div className="flex gap-2">
                {['Café', 'Coworking'].map((t) => {
                  const on = form.type === t
                  return (
                    <button
                      key={t}
                      onClick={() => setForm({ ...form, type: t })}
                      className="flex-1 rounded-xl py-3 text-[14px] font-medium transition-colors"
                      style={{
                        background: on ? 'rgba(255,106,77,0.12)' : 'var(--color-surface)',
                        color: on ? 'var(--color-coral-soft)' : 'var(--color-fog)',
                        border: on ? '1.5px solid var(--color-coral)' : '1.5px solid var(--color-line)',
                      }}
                    >
                      {t}
                    </button>
                  )
                })}
              </div>
            </div>

            <div>
              <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--color-ash)]">Short note</span>
              <textarea
                value={form.note}
                onChange={(e) => setForm({ ...form, note: e.target.value })}
                placeholder="What makes it a fair, easy place to meet?"
                rows={3}
                className="w-full resize-none rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3.5 py-3 text-[15px] text-[var(--color-cream)] outline-none transition-colors placeholder:text-[var(--color-ash)] focus:border-[var(--color-coral)]"
              />
            </div>

            <button
              onClick={() => form.name.trim() && setSent(true)}
              disabled={!form.name.trim()}
              className="mt-1 w-full rounded-2xl bg-[var(--color-coral)] py-3.5 text-[15px] font-semibold text-[#2a0f08] transition-all disabled:opacity-40"
              style={{ boxShadow: form.name.trim() ? '0 12px 26px -10px rgba(255,106,77,0.7)' : 'none' }}
            >
              Recommend this place
            </button>
          </div>
        )}
      </div>

      <BottomNav active="recommend" onChange={onNav} />
    </div>
  )
}

function DarkField({
  label,
  placeholder,
  value,
  onChange,
}: {
  label: string
  placeholder: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <label className="block">
      <span className="mb-1.5 block font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--color-ash)]">{label}</span>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-xl border border-[var(--color-line)] bg-[var(--color-surface)] px-3.5 py-3 text-[15px] text-[var(--color-cream)] outline-none transition-colors placeholder:text-[var(--color-ash)] focus:border-[var(--color-coral)]"
      />
    </label>
  )
}

/* ------------------------------------------------------------------ */
/*  Screen: Recent (bonus tab target)                                 */
/* ------------------------------------------------------------------ */

function RecentList({
  items,
  onRerun,
  searching,
}: {
  items: RecentSearch[]
  onRerun: (search: RecentSearch) => void
  searching: boolean
}) {
  return (
    <div className="mt-3 space-y-2">
      {items.map((item) => (
        <button
          key={`${item.you}|${item.them}|${item.at}`}
          disabled={searching}
          onClick={() => onRerun(item)}
          className="block w-full rounded-2xl border border-[var(--color-line)] bg-[var(--color-surface)] px-4 py-3 text-left transition-colors disabled:opacity-50"
        >
          <span className="flex items-center gap-2 text-[14px]">
            <span className="min-w-0 truncate font-medium text-[var(--color-cream)]">{item.you}</span>
            <span className="shrink-0 text-[var(--color-ash)]">↔</span>
            <span className="min-w-0 truncate font-medium text-[var(--color-cream)]">{item.them}</span>
          </span>
        </button>
      ))}
    </div>
  )
}

function RecentScreen({
  onNav,
  recents,
  onRerun,
  searching,
}: {
  onNav: (t: Tab) => void
  recents: RecentSearch[]
  onRerun: (search: RecentSearch) => void
  searching: boolean
}) {
  return (
    <div className="flex h-full flex-col">
      <div className="flex-1 overflow-y-auto px-5 pb-8 pt-8">
        <Wordmark />
        <h1 className="mt-10 font-display text-[28px] font-medium text-[var(--color-cream)]">Recent</h1>
        <p className="mt-2 text-[14px] text-[var(--color-fog)]">Your past midpoint searches.</p>
        {recents.length === 0 ? (
          <div className="mt-8 rounded-2xl border border-dashed border-[var(--color-line)] px-5 py-12 text-center">
            <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-[var(--color-surface)] text-[var(--color-ash)]">
              <Clock size={22} />
            </div>
            <p className="mt-3 text-[13px] leading-relaxed text-[var(--color-ash)]">
              No recent searches yet.
              <br />
              Find a fair place to get started.
            </p>
            <button
              onClick={() => onNav('home')}
              className="mt-4 rounded-full bg-[var(--color-coral)] px-5 py-2 text-[13px] font-semibold text-[#2a0f08]"
            >
              Start a search
            </button>
          </div>
        ) : (
          <>
            {searching && (
              <p className="mt-4 text-[13px] leading-relaxed text-[var(--color-ash)]">
                Checking public transport for places near the midpoint. This can take a moment.
              </p>
            )}
            <RecentList items={recents} onRerun={onRerun} searching={searching} />
          </>
        )}
      </div>
      <BottomNav active="recent" onChange={onNav} />
    </div>
  )
}

/* ------------------------------------------------------------------ */
/*  App shell — centered web column                                    */
/* ------------------------------------------------------------------ */

type Screen = 'home' | 'results' | 'recommend' | 'recent'

function locatedQuery(query: string, pin: ChosenLocation | null) {
  if (!pin || pin.label !== query) return { query }
  return {
    query,
    label: pin.label,
    ...(pin.placeId ? { placeId: pin.placeId } : {}),
    ...(typeof pin.lat === 'number' && typeof pin.lng === 'number' ? { lat: pin.lat, lng: pin.lng } : {}),
  }
}

export default function App() {
  const [screen, setScreen] = useState<Screen>('home')
  const [you, setYou] = useState('Canary Wharf')
  const [them, setThem] = useState('King’s Cross Station')
  const [youPin, setYouPin] = useState<ChosenLocation | null>(null)
  const [themPin, setThemPin] = useState<ChosenLocation | null>(null)
  const [openVenue, setOpenVenue] = useState<Venue | null>(null)
  const [venues, setVenues] = useState<Venue[]>([])
  const [departureLabel, setDepartureLabel] = useState('')
  const [emptyReason, setEmptyReason] = useState<'no_places' | 'no_routes' | null>(null)
  const [searching, setSearching] = useState(false)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [recents, setRecents] = useState<RecentSearch[]>(() => loadRecent())
  const [searchId, setSearchId] = useState(0)
  const requestRef = useRef(0)

  const nav = (t: Tab) => setScreen(t)

  const updateYou = (value: string) => {
    setYou(value)
    setYouPin(null)
    setNotice(null)
  }

  const updateThem = (value: string) => {
    setThem(value)
    setThemPin(null)
    setNotice(null)
  }

  const swap = () => {
    setYou(them)
    setThem(you)
    setYouPin(themPin)
    setThemPin(youPin)
    setNotice(null)
  }

  const pick = (field: 'you' | 'them', candidate: PlaceCandidate) => {
    if (field === 'you') {
      setYou(candidate.label)
      setYouPin(candidate)
    } else {
      setThem(candidate.label)
      setThemPin(candidate)
    }
    setNotice(null)
  }

  const chooseSuggestion = (field: 'you' | 'them', suggestion: AddressSuggestion) => {
    const chosen = { label: suggestion.label, placeId: suggestion.placeId }
    if (field === 'you') {
      setYou(suggestion.label)
      setYouPin(chosen)
    } else {
      setThem(suggestion.label)
      setThemPin(chosen)
    }
    setNotice(null)
  }

  const runSearch = async (fromText: string, toText: string, pins: { from: ChosenLocation | null; to: ChosenLocation | null }) => {
    const fromQuery = fromText.trim()
    const toQuery = toText.trim()
    if (!fromQuery || !toQuery || searching) return
    const id = ++requestRef.current
    setSearching(true)
    setNotice(null)
    setOpenVenue(null)
    try {
      const response = await fetch('/api/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          from: locatedQuery(fromQuery, pins.from),
          to: locatedQuery(toQuery, pins.to),
        }),
      })
      const body = (await response.json().catch(() => null)) as SearchSuccess | SearchFailure | null
      if (id !== requestRef.current) return
      if (!response.ok || !body || 'error' in body) {
        const failure = body && 'error' in body ? body : null
        if (failure?.error === 'ambiguous' && failure.field && failure.candidates) {
          setNotice({
            kind: 'ambiguous',
            field: failure.field === 'from' ? 'you' : 'them',
            message: failure.message,
            candidates: failure.candidates,
          })
        } else {
          setNotice({ kind: 'message', message: failure?.message || 'Something went wrong. Try again.' })
        }
        setScreen('home')
        return
      }
      setYou(body.from.label)
      setThem(body.to.label)
      setYouPin(body.from)
      setThemPin(body.to)
      setVenues(body.venues)
      setDepartureLabel(body.departureLabel)
      setEmptyReason(body.emptyReason)
      setRecents(saveRecent(body.from.label, body.to.label))
      setSearchId((value) => value + 1)
      setScreen((current) => (current === 'recommend' ? current : 'results'))
    } catch {
      if (id !== requestRef.current) return
      setNotice({ kind: 'message', message: 'Could not reach the search service. Check that the dev server is running.' })
      setScreen('home')
    } finally {
      if (id === requestRef.current) setSearching(false)
    }
  }

  const rerun = (search: RecentSearch) => {
    setYou(search.you)
    setThem(search.them)
    setYouPin(null)
    setThemPin(null)
    void runSearch(search.you, search.them, { from: null, to: null })
  }

  return (
    <div className="flex h-dvh items-center justify-center bg-[#0e0c0a] sm:p-8">
      <div className="relative flex h-dvh w-full max-w-[430px] flex-col overflow-hidden bg-[var(--color-charcoal)] sm:h-[min(844px,calc(100dvh-4rem))] sm:rounded-[36px] sm:border sm:border-[var(--color-line)] sm:shadow-[0_30px_80px_-28px_rgba(0,0,0,0.9)]">
        <div className="relative h-full w-full">
          {screen === 'home' && (
            <HomeScreen
              you={you}
              them={them}
              setYou={updateYou}
              setThem={updateThem}
              onSearch={() => void runSearch(you, them, { from: youPin, to: themPin })}
              onSwap={swap}
              onNav={nav}
              searching={searching}
              notice={notice}
              onPick={pick}
              onSuggest={chooseSuggestion}
              recents={recents}
              onRerun={rerun}
            />
          )}
          {screen === 'results' && (
            <ResultsScreen
              key={searchId}
              you={you}
              them={them}
              venues={venues}
              departureLabel={departureLabel}
              emptyReason={emptyReason}
              onBack={() => setScreen('home')}
              onOpen={setOpenVenue}
            />
          )}
          {screen === 'recommend' && <RecommendScreen onNav={nav} />}
          {screen === 'recent' && <RecentScreen onNav={nav} recents={recents} onRerun={rerun} searching={searching} />}

          {openVenue && <VenueSheet venue={openVenue} onClose={() => setOpenVenue(null)} />}
        </div>
      </div>
    </div>
  )
}
