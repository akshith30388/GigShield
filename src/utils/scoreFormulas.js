import {
  emailRegex,
  getPartnerIdRegex,
  nameRegex,
  phoneRegex
} from './validation'

const DAY_MS = 24 * 60 * 60 * 1000

const TRUST_EXPERIENCE_POINTS = {
  'Less than 1 year': 3,
  '1-2 years': 6,
  '2-5 years': 8,
  '5+ years': 10
}

const TRUST_PLATFORM_POINTS = {
  Zomato: 5,
  Swiggy: 5,
  Amazon: 5,
  Flipkart: 5,
  Zepto: 5,
  Blinkit: 5,
  Dunzo: 5
}

const GIG_SCORE_WEIGHTS = {
  consistency: 40,
  hours: 35,
  distance: 25
}

const GIG_TARGETS = {
  activeDays: 5,
  hours: 42,
  distance: 180
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const round = (value, decimals = 1) => {
  const factor = Math.pow(10, decimals)
  return Math.round(value * factor) / factor
}

const normalizeText = (value) => String(value || '').trim()

const startOfDay = (value) => {
  const date = value instanceof Date ? value : new Date(value)
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

const toDate = (value) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  return Number.isNaN(date.getTime()) ? null : date
}

const toDayKey = (value) => {
  const date = toDate(value)
  if (!date) return null
  const yyyy = date.getFullYear()
  const mm = String(date.getMonth() + 1).padStart(2, '0')
  const dd = String(date.getDate()).padStart(2, '0')
  return `${yyyy}-${mm}-${dd}`
}

const calculateAge = (dob) => {
  const parsedDob = toDate(dob)
  if (!parsedDob) return null

  const now = new Date()
  let age = now.getFullYear() - parsedDob.getFullYear()
  const monthDiff = now.getMonth() - parsedDob.getMonth()

  if (monthDiff < 0 || (monthDiff === 0 && now.getDate() < parsedDob.getDate())) {
    age -= 1
  }

  return age
}

const getSessionDurationHours = (session = {}) => {
  if (Number.isFinite(toNumber(session?.durationHours, NaN))) {
    return toNumber(session.durationHours, 0)
  }

  if (Number.isFinite(toNumber(session?.durationSeconds, NaN))) {
    return toNumber(session.durationSeconds, 0) / 3600
  }

  const durationText = String(session?.duration || '')
  const hourMatch = durationText.match(/(\d+(?:\.\d+)?)\s*h/i)
  const minuteMatch = durationText.match(/(\d+(?:\.\d+)?)\s*m/i)

  const hours = hourMatch ? toNumber(hourMatch[1], 0) : 0
  const minutes = minuteMatch ? toNumber(minuteMatch[1], 0) : 0

  return hours + minutes / 60
}

const scoreByTarget = (value, target, maxPoints) => {
  if (target <= 0 || maxPoints <= 0) return 0
  return round(clamp((value / target) * maxPoints, 0, maxPoints), 1)
}

export const calculateTrustScore = (input = {}) => {
  const fullName = normalizeText(input?.fullName)
  const phone = normalizeText(input?.phone)
  const email = normalizeText(input?.email).toLowerCase()
  const dob = normalizeText(input?.dob)
  const city = normalizeText(input?.city)
  const state = normalizeText(input?.state)
  const address = normalizeText(input?.address)
  const platform = normalizeText(input?.platform)
  const partnerId = normalizeText(input?.partnerId)
  const experience = normalizeText(input?.experience)
  const hasIdProof = Boolean(input?.hasIdProof)
  const hasLocation = Boolean(input?.hasLocation)
  const locationLabel = normalizeText(input?.locationLabel).toLowerCase()

  const age = calculateAge(dob)
  const isAdult = typeof age === 'number' && age >= 18
  const partnerRegex = getPartnerIdRegex(platform)
  const isPartnerIdValid = partnerRegex.test(partnerId)
  const hasKnownPlatform = Boolean(TRUST_PLATFORM_POINTS[platform])

  const identityScore =
    (nameRegex.test(fullName) ? 8 : 0) +
    (phoneRegex.test(phone) ? 8 : 0) +
    (emailRegex.test(email) ? 8 : 0) +
    (isAdult ? 6 : 0)

  const workProfileScore =
    (hasKnownPlatform ? TRUST_PLATFORM_POINTS[platform] : 0) +
    (isPartnerIdValid ? 15 : 0) +
    (TRUST_EXPERIENCE_POINTS[experience] || 0) +
    (hasIdProof ? 5 : 0)

  const locationScore =
    (hasLocation ? 10 : 0) +
    (city.length > 1 ? 5 : 0) +
    (state.length > 1 ? 5 : 0)

  const addressScore = address.length >= 12 ? 5 : address.length >= 6 ? 3 : 0
  const geoMatchScore = city && locationLabel.includes(city.toLowerCase()) ? 5 : 0
  const verificationBonus = hasLocation && hasIdProof && isPartnerIdValid ? 5 : 0
  const consistencyScore = addressScore + geoMatchScore + verificationBonus

  const rawScore = identityScore + workProfileScore + locationScore + consistencyScore
  const score = clamp(Math.round(rawScore), 0, 100)

  return {
    score,
    components: {
      identity: identityScore,
      workProfile: workProfileScore,
      location: locationScore,
      consistency: consistencyScore
    },
    max: {
      identity: 30,
      workProfile: 35,
      location: 20,
      consistency: 15
    }
  }
}

export const calculateGigScoreForWindow = (
  sessions = [],
  { endDate = new Date(), windowDays = 7 } = {}
) => {
  const validDays = Math.max(1, Math.floor(toNumber(windowDays, 7)))
  const end = startOfDay(endDate)
  const start = new Date(end.getTime() - (validDays - 1) * DAY_MS)
  const windowEnd = new Date(end)
  windowEnd.setHours(23, 59, 59, 999)

  const windowSessions = (sessions || []).filter((session) => {
    const endedAt = toDate(session?.endedAt || session?.date)
    return endedAt ? endedAt >= start && endedAt <= windowEnd : false
  })

  const activeDaySet = new Set()
  let totalHours = 0
  let totalDistance = 0

  windowSessions.forEach((session) => {
    const endedAt = toDate(session?.endedAt || session?.date)
    if (endedAt) {
      activeDaySet.add(toDayKey(endedAt))
    }

    totalHours += Math.max(0, toNumber(getSessionDurationHours(session), 0))
    totalDistance += Math.max(0, toNumber(session?.distance ?? session?.distanceKm, 0))
  })

  const activeDays = activeDaySet.size
  const consistency = scoreByTarget(
    activeDays,
    GIG_TARGETS.activeDays,
    GIG_SCORE_WEIGHTS.consistency
  )
  const hours = scoreByTarget(totalHours, GIG_TARGETS.hours, GIG_SCORE_WEIGHTS.hours)
  const distance = scoreByTarget(
    totalDistance,
    GIG_TARGETS.distance,
    GIG_SCORE_WEIGHTS.distance
  )

  const gigScore = round(consistency + hours + distance, 1)

  return {
    gigScore,
    components: {
      consistency,
      hours,
      distance,
      movement: distance,
      patterns: consistency
    },
    totals: {
      totalHours: round(totalHours, 2),
      totalDistance: round(totalDistance, 2),
      activeDays,
      sessionCount: windowSessions.length
    }
  }
}
