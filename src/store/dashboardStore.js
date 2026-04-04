import { create } from 'zustand'
import { classifyArea, calculateRiskScore } from '../utils/areaClassification'
import { generatePlansForUser } from '../utils/planConfig'
import { calculateGigScoreForWindow } from '../utils/scoreFormulas'
import { useAuthStore } from './authStore'
import { eventBus, EVENT_NAMES } from '../utils/eventBus'
import { getAllWeatherData, getWeatherSeverity } from '../api/client'
import { strictSyncEngine, useStrictSync } from '../utils/strictSync'

const USERS_KEY = 'users'
const CURRENT_USER_KEY = 'currentUser'
const WORKER_SESSION_KEY = 'workerSession'
const STORAGE_UPDATE_EVENT = 'storageUpdate'
const SYNC_TIMESTAMP_KEY = 'gigshieldSyncTimestamp'
const PLAN_BLOCK_MESSAGE =
  'You already have an active plan. You can purchase again after expiry.'
const PLAN_DURATION_MONTHS = 6

const DEFAULT_RISK_ZONES = [
  {
    id: 'zone-hitech',
    name: 'Hitech City',
    level: 'High',
    note: 'Heavy traffic and frequent weather disruption'
  },
  {
    id: 'zone-gachibowli',
    name: 'Gachibowli',
    level: 'Medium',
    note: 'Moderate surge traffic during peak hours'
  },
  {
    id: 'zone-madhapur',
    name: 'Madhapur',
    level: 'High',
    note: 'Dense delivery cluster and road bottlenecks'
  },
  {
    id: 'zone-kondapur',
    name: 'Kondapur',
    level: 'Low',
    note: 'Stable flow and lower disruption probability'
  },
  {
    id: 'zone-kukatpally',
    name: 'Kukatpally',
    level: 'Medium',
    note: 'Intermittent weather and traffic spikes'
  }
]

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const readUsersFromStorage = () => {
  try {
    const users = JSON.parse(localStorage.getItem('users')) || []
    return Array.isArray(users) ? users : []
  } catch {
    return []
  }
}

const writeUsersToStorage = (users) => {
  localStorage.setItem(USERS_KEY, JSON.stringify(Array.isArray(users) ? users : []))
}

const dispatchStorageUpdate = () => {
  if (typeof window === 'undefined') {
    return
  }

  const timestamp = `${Date.now()}_${Math.random().toString(36).slice(2, 7)}`

  try {
    localStorage.setItem(SYNC_TIMESTAMP_KEY, String(timestamp))
  } catch {
    // Ignore localStorage sync timestamp failures.
  }

  try {
    window.dispatchEvent(
      new CustomEvent(STORAGE_UPDATE_EVENT, {
        detail: { timestamp }
      })
    )
  } catch {
    try {
      window.dispatchEvent(new Event(STORAGE_UPDATE_EVENT))
    } catch {
      // Ignore dispatch failures in unsupported environments.
    }
  }
}

const readWorkerUser = () => {
  let authUser = {}
  try {
    authUser = JSON.parse(localStorage.getItem(CURRENT_USER_KEY) || '{}') || {}
  } catch {
    authUser = {}
  }

  let workerKey = ''

  if (authUser?.role === 'worker') {
    workerKey = String(authUser?.id || authUser?.phone || '').trim()
  }

  if (!workerKey) {
    try {
      const workerSession =
        JSON.parse(localStorage.getItem(WORKER_SESSION_KEY) || '{}') || {}
      workerKey = String(workerSession?.id || workerSession?.phone || '').trim()
    } catch {
      workerKey = ''
    }
  }

  if (!workerKey) {
    const authState = useAuthStore.getState?.()
    if (authState?.role === 'worker' && authState?.user) {
      const workerFromAuth = authState.user
      return {
        ...workerFromAuth,
        id: workerFromAuth?.id || workerFromAuth?.phone || '',
        phone: workerFromAuth?.phone || workerFromAuth?.id || '',
        name: workerFromAuth?.name || 'Worker',
        role: 'worker'
      }
    }

    return {}
  }

  const users = readUsersFromStorage()
  const workerRecord = users.find((entry) => {
    const phone = String(entry?.phone || '').trim()
    const id = String(entry?.id || '').trim()
    return phone === workerKey || id === workerKey
  })

  return {
    ...(workerRecord || {}),
    id: workerRecord?.id || workerKey,
    name: workerRecord?.name || authUser?.name || 'Worker',
    phone: workerRecord?.phone || workerKey,
    role: 'worker'
  }
}

const getWorkerKey = (user = {}) => String(user?.phone || user?.id || '').trim()

const pad2 = (value) => String(value).padStart(2, '0')

const toValidDate = (value) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date
}

const addMonths = (dateValue, months) => {
  const date = toValidDate(dateValue) || new Date()
  const next = new Date(date)
  next.setMonth(next.getMonth() + months)
  return next
}

const formatDuration = (seconds) => {
  const safeSeconds = Math.max(0, Math.floor(toNumber(seconds)))
  const hours = Math.floor(safeSeconds / 3600)
  const minutes = Math.floor((safeSeconds % 3600) / 60)
  return `${hours}h ${minutes}m`
}

const toDayKey = (value) => {
  const date = toValidDate(value)
  if (!date) return null
  return `${date.getFullYear()}-${pad2(date.getMonth() + 1)}-${pad2(
    date.getDate()
  )}`
}

const startOfDay = (value) => {
  const date = toValidDate(value) || new Date()
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

const getShortDay = (date) =>
  date.toLocaleDateString('en-US', {
    weekday: 'short'
  })

const formatPlanCountdown = (expiryDate) => {
  const validExpiry = toValidDate(expiryDate)
  if (!validExpiry) return null

  const diff = validExpiry.getTime() - Date.now()
  if (diff <= 0) return 'Expired'

  const dayMs = 24 * 60 * 60 * 1000
  const hourMs = 60 * 60 * 1000
  const days = Math.floor(diff / dayMs)
  const hours = Math.floor((diff % dayMs) / hourMs)

  return `${days}d ${hours}h`
}

const extractPlanName = (plan) => {
  if (typeof plan === 'string' && plan.trim()) return plan.trim()
  if (plan && typeof plan === 'object' && plan.name) return String(plan.name)
  return null
}

const normalizePlanObject = (plan) => {
  if (!plan) return null

  if (typeof plan === 'string' && plan.trim()) {
    return {
      name: plan.trim(),
      price: 0,
      dailyCoverage: 0,
      status: 'active'
    }
  }

  if (plan && typeof plan === 'object') {
    return {
      ...plan,
      name: plan.name || 'GigShield',
      price: toNumber(plan.price ?? plan.weeklyPremium, 0),
      dailyCoverage: toNumber(plan.dailyCoverage ?? plan.coverage, 0),
      status: plan.status || 'active'
    }
  }

  return null
}

const getSessionDurationHours = (session) => {
  if (toNumber(session?.durationHours, null) !== null) {
    return toNumber(session?.durationHours)
  }

  if (toNumber(session?.durationSeconds, null) !== null) {
    return toNumber(session?.durationSeconds) / 3600
  }

  const durationText = String(session?.duration || '')
  const hourMatch = durationText.match(/(\d+(?:\.\d+)?)\s*h/i)
  const minuteMatch = durationText.match(/(\d+(?:\.\d+)?)\s*m/i)
  const hours = hourMatch ? toNumber(hourMatch[1]) : 0
  const minutes = minuteMatch ? toNumber(minuteMatch[1]) : 0

  return hours + minutes / 60
}

const normalizeSession = (session = {}) => {
  const fallbackDate =
    toValidDate(
      session?.endedAt || session?.endTime || session?.createdAt || session?.date
    ) || new Date()
  const startedAt =
    toValidDate(session?.startedAt || session?.startTime) ||
    toValidDate(`${toDayKey(fallbackDate)} ${session?.start || ''}`) ||
    fallbackDate
  const endedAt =
    toValidDate(session?.endedAt || session?.endTime) ||
    toValidDate(`${toDayKey(fallbackDate)} ${session?.end || ''}`) ||
    fallbackDate

  const durationHours = Math.max(0, toNumber(getSessionDurationHours(session), 0))
  const durationSeconds = Math.max(0, Math.round(durationHours * 3600))
  const distance = toNumber(session?.distanceKm ?? session?.distance, 0)
  const scoreImpact = toNumber(
    session?.scoreImpact,
    Number((durationHours * 2 + distance * 1.5).toFixed(1))
  )

  return {
    id:
      session?.id || `SES-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    startedAt: startedAt.toISOString(),
    endedAt: endedAt.toISOString(),
    date: session?.date || toDayKey(endedAt),
    start:
      session?.start ||
      startedAt.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
      }),
    end:
      session?.end ||
      endedAt.toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit'
      }),
    durationHours: Number(durationHours.toFixed(2)),
    durationSeconds,
    duration: session?.duration || formatDuration(durationSeconds),
    distance,
    distanceKm: distance,
    zone: session?.zone || 'Central Zone',
    scoreImpact
  }
}

const normalizeClaim = (claim = {}) => {
  const statusText = String(claim?.status || 'Pending').toLowerCase()
  const status =
    statusText === 'paid'
      ? 'Paid'
      : statusText.includes('fraud')
      ? 'Fraud Review'
      : 'Pending'
  const amount = toNumber(claim?.amount ?? claim?.payout ?? claim?.calculated, 0)
  const evidenceSource =
    claim?.evidence && typeof claim.evidence === 'object' ? claim.evidence : null

  const gps =
    evidenceSource?.gps && typeof evidenceSource.gps === 'object'
      ? {
          latitude: toNumber(evidenceSource.gps.latitude, 0),
          longitude: toNumber(evidenceSource.gps.longitude, 0),
          accuracy: toNumber(evidenceSource.gps.accuracy, 0),
          capturedAt:
            toValidDate(evidenceSource.gps.capturedAt)?.toISOString() ||
            new Date().toISOString()
        }
      : null

  const evidence = evidenceSource
    ? {
        fileName: String(evidenceSource.fileName || ''),
        mimeType: String(evidenceSource.mimeType || 'image/jpeg'),
        imageData:
          typeof evidenceSource.imageData === 'string'
            ? evidenceSource.imageData
            : null,
        gps,
        capturedAt:
          toValidDate(evidenceSource.capturedAt)?.toISOString() ||
          new Date().toISOString()
      }
    : null

  return {
    id: claim?.id || `CLM-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    amount,
    reason: claim?.reason || claim?.disruption || 'Disruption claim',
    disruption: claim?.disruption || claim?.reason || 'Disruption claim',
    status,
    date: toValidDate(claim?.date)?.toISOString() || new Date().toISOString(),
    evidence
  }
}

const normalizeRiskAlert = (alert = {}) => {
  const severityText = String(alert?.severity || alert?.level || 'Medium')
  const severity =
    severityText.toLowerCase() === 'high'
      ? 'High'
      : severityText.toLowerCase() === 'low'
      ? 'Low'
      : 'Medium'

  return {
    id: alert?.id || `RISK-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    zone: alert?.zone || 'Hitech City',
    severity,
    message: alert?.message || `${severity} disruption probability detected`,
    action:
      alert?.action ||
      (severity === 'High'
        ? 'Pause trips in this zone for the next 20-30 minutes.'
        : severity === 'Medium'
        ? 'Proceed with caution and monitor route updates.'
        : 'No action required.'),
    date: toValidDate(alert?.date)?.toISOString() || new Date().toISOString()
  }
}

const normalizePayment = (payment = {}) => {
  return {
    id: payment?.id || `txn_${Date.now()}`,
    type: payment?.type || 'plan_payment',
    amount: toNumber(payment?.amount, 0),
    status: payment?.status || 'success',
    date: payment?.date || new Date().toISOString(),
    plan: payment?.plan || null,
    description: payment?.description || ''
  }
}

const calculateTotals = (sessions = []) => {
  return sessions.reduce(
    (acc, session) => {
      acc.totalHours += toNumber(session?.durationHours, 0)
      acc.totalDistance += toNumber(session?.distance, 0)
      return acc
    },
    { totalHours: 0, totalDistance: 0 }
  )
}

const buildWeeklyActivity = (sessions = []) => {
  const now = new Date()
  const days = []
  const dayHoursMap = {}

  for (let index = 6; index >= 0; index -= 1) {
    const date = startOfDay(now)
    date.setDate(date.getDate() - index)
    const key = toDayKey(date)
    days.push({ key, day: getShortDay(date), date })
    dayHoursMap[key] = 0
  }

  sessions.forEach((session) => {
    const key = toDayKey(session?.endedAt || session?.date)
    if (key && Object.prototype.hasOwnProperty.call(dayHoursMap, key)) {
      dayHoursMap[key] += toNumber(session?.durationHours, 0)
    }
  })

  return days.map((entry) => ({
    day: entry.day,
    hours: Number(dayHoursMap[entry.key].toFixed(1))
  }))
}

const calculateScoreBundle = (sessions = []) => {
  const normalizedSessions = (sessions || []).map((session) => normalizeSession(session))
  const totals = calculateTotals(normalizedSessions)
  const currentWindow = calculateGigScoreForWindow(normalizedSessions, {
    endDate: new Date(),
    windowDays: 7
  })

  const scoreHistory = []
  for (let index = 6; index >= 0; index -= 1) {
    const day = startOfDay(new Date())
    day.setDate(day.getDate() - index)
    const rollingWindow = calculateGigScoreForWindow(normalizedSessions, {
      endDate: day,
      windowDays: 7
    })

    scoreHistory.push({
      week: getShortDay(day),
      score: Number(rollingWindow.gigScore.toFixed(1))
    })
  }

  return {
    totalHours: Number(totals.totalHours.toFixed(2)),
    totalDistance: Number(totals.totalDistance.toFixed(2)),
    gigScore: currentWindow.gigScore,
    scoreComponents: {
      consistency: currentWindow.components.consistency,
      hours: currentWindow.components.hours,
      distance: currentWindow.components.distance,
      movement: currentWindow.components.movement,
      patterns: currentWindow.components.patterns
    },
    weeklyActivity: buildWeeklyActivity(normalizedSessions),
    scoreHistory
  }
}

const buildRiskSummary = (riskLogs = [], weatherData = null) => {
  const highCount = riskLogs.filter(
    (log) => String(log?.severity).toLowerCase() === 'high'
  ).length
  const mediumCount = riskLogs.filter(
    (log) => String(log?.severity).toLowerCase() === 'medium'
  ).length

  let weatherStatus = highCount > 0 ? 'Severe' : mediumCount > 0 ? 'Moderate' : 'Clear'
  let aqiValue = `${Math.max(90, 120 + highCount * 20 + mediumCount * 10)}`

  // Override with real weather data if available
  if (weatherData?.weather) {
    const temp = toNumber(weatherData.weather?.temperature, 25)
    const humidity = toNumber(weatherData.weather?.humidity, 50)
    const windSpeed = toNumber(weatherData.weather?.windSpeed, 5)
    const description = String(weatherData.weather?.description || '').toLowerCase()

    // Map weather conditions to risk level
    if (description.includes('thunder') || description.includes('storm') || windSpeed > 40) {
      weatherStatus = 'Severe'
    } else if (description.includes('rain') || description.includes('drizzle') || windSpeed > 25) {
      weatherStatus = 'Moderate'
    } else if (description.includes('cloud') || humidity > 80) {
      weatherStatus = 'Moderate'
    } else {
      weatherStatus = 'Clear'
    }
  }

  if (weatherData?.aqi) {
    const level = toNumber(weatherData.aqi?.level, 100)
    aqiValue = `${Math.min(500, Math.max(0, level))}`
  }

  return {
    weather: weatherStatus,
    aqi: aqiValue,
    alerts: `${riskLogs.length} active logs`
  }
}

const chooseRandom = (items = []) => items[Math.floor(Math.random() * items.length)]

const createRandomRiskAlert = () => {
  const pick = Math.random()
  const severity = pick < 0.3 ? 'High' : pick < 0.7 ? 'Medium' : 'Low'
  const matchingZones = DEFAULT_RISK_ZONES.filter((zone) => zone.level === severity)
  const zone = chooseRandom(matchingZones.length > 0 ? matchingZones : DEFAULT_RISK_ZONES)

  const messages = {
    High: [
      'Heavy rainfall cluster detected. Ride slow and avoid underpasses.',
      'Network outage risk elevated. Confirm trip details before accepting.',
      'Traffic choke-point detected with long delays in this zone.'
    ],
    Medium: [
      'Moderate congestion building around major pickup points.',
      'Air quality is deteriorating. Keep protective gear ready.',
      'Weather fluctuations detected. Keep route flexibility.'
    ],
    Low: [
      'Zone stable. Operations can continue normally.',
      'No major disruptions expected in this area.',
      'Low-risk mobility window available for deliveries.'
    ]
  }

  return {
    id: `RISK-${Date.now()}`,
    zone: zone?.name || 'Hitech City',
    severity,
    message: chooseRandom(messages[severity]),
    action:
      severity === 'High'
        ? 'Avoid this zone for 20-30 minutes and monitor updates.'
        : severity === 'Medium'
        ? 'Proceed cautiously and prefer safer alternate routes.'
        : 'No action required. Continue regular operations.',
    date: new Date().toISOString()
  }
}

const createPolicyFromPlan = (plan) => {
  const normalizedPlan = normalizePlanObject(plan)
  if (!normalizedPlan) return null

  return {
    coverage: toNumber(normalizedPlan?.dailyCoverage, 0),
    premium: toNumber(normalizedPlan?.price, 0),
    status: normalizedPlan?.status || 'active',
    planName: normalizedPlan?.name || 'GigShield'
  }
}

const getPlanMeta = (userRecord = {}) => {
  const expiryDate = toValidDate(userRecord?.planExpiryDate)
  const hasPlan = Boolean(
    userRecord?.plan || userRecord?.planStartDate || userRecord?.planExpiryDate
  )
  const isActive = Boolean(expiryDate && expiryDate.getTime() > Date.now())

  return {
    status: hasPlan ? (isActive ? 'Active' : 'Expired') : 'None',
    isActive,
    expiryDateIso: expiryDate ? expiryDate.toISOString() : null,
    countdown: isActive ? formatPlanCountdown(expiryDate) : null,
    daysRemaining:
      isActive && expiryDate
        ? Math.max(
            0,
            Math.ceil((expiryDate.getTime() - Date.now()) / (1000 * 60 * 60 * 24))
          )
        : 0
  }
}

const ensureWorkerRecord = (record = {}, sessionUser = {}, workerKey = '') => {
  const safeKey = workerKey || getWorkerKey(sessionUser)
  const normalizedPlan = normalizePlanObject(record?.activePlan || record?.plan)
  const planName =
    (typeof record?.plan === 'string' && record.plan.trim()) || normalizedPlan?.name || null
  const activePlan = normalizePlanObject(record?.activePlan) || normalizedPlan || null
  const sessions = Array.isArray(record?.sessions)
    ? record.sessions.map((session) => normalizeSession(session))
    : []
  const claims = Array.isArray(record?.claims)
    ? record.claims.map((claim) => normalizeClaim(claim))
    : []
  const payments = Array.isArray(record?.payments)
    ? record.payments.map((payment) => normalizePayment(payment))
    : []
  const riskLogs = Array.isArray(record?.riskLogs)
    ? record.riskLogs.map((alert) => normalizeRiskAlert(alert))
    : []
  const totals = calculateTotals(sessions)

  const planStartDate =
    toValidDate(record?.planStartDate || activePlan?.activatedAt)?.toISOString() ||
    null
  const planExpiryDate =
    toValidDate(record?.planExpiryDate || activePlan?.nextRenewal)?.toISOString() ||
    null

  const next = {
    ...record,
    id: record?.id || sessionUser?.id || safeKey,
    name: record?.name || sessionUser?.name || 'Worker',
    role: 'worker',
    phone: record?.phone || sessionUser?.phone || safeKey,
    gigScore: toNumber(record?.gigScore, 0),
    totalHours: Number(toNumber(record?.totalHours, totals.totalHours).toFixed(2)),
    totalDistance: Number(
      toNumber(record?.totalDistance, totals.totalDistance).toFixed(2)
    ),
    sessions,
    claims,
    payments,
    plan: planName,
    activePlan,
    planStartDate,
    planExpiryDate,
    riskLogs,
    activeSession: record?.activeSession || null,
    city: record?.city || sessionUser?.city || '',
    state: record?.state || sessionUser?.state || '',
    areaType: record?.areaType || sessionUser?.areaType || 'urban',
    riskScore: toNumber(record?.riskScore ?? sessionUser?.riskScore, 0),
    platform: record?.platform || sessionUser?.platform || 'Unknown',
    partnerId: record?.partnerId || sessionUser?.partnerId || '',
    status: record?.status || (planName ? 'insured' : 'active'),
    planActivated: Boolean(record?.planActivated),
    registeredOn:
      record?.registeredOn || sessionUser?.registeredOn || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }

  next.planActivated = getPlanMeta(next).isActive
  return next
}

const findWorkerIndex = (users, workerKey) =>
  users.findIndex((entry) => {
    const entryKey = String(entry?.phone || entry?.id || '').trim()
    const entryId = String(entry?.id || '').trim()
    return entryKey === workerKey || entryId === workerKey
  })

const syncSessionUser = (workerRecord) => {
  const sessionUser = readWorkerUser()
  if (!getWorkerKey(sessionUser)) {
    return
  }

  localStorage.setItem(
    CURRENT_USER_KEY,
    JSON.stringify({
      id: workerRecord?.id || sessionUser?.id,
      name: workerRecord?.name || sessionUser?.name,
      role: 'worker'
    })
  )
}

const updateCurrentWorkerInUsers = (mutator, broadcast = true) => {
  const sessionUser = readWorkerUser()
  const workerKey = getWorkerKey(sessionUser)
  if (!workerKey) {
    return null
  }

  const users = readUsersFromStorage()
  const workerIndex = findWorkerIndex(users, workerKey)
  const currentRaw = workerIndex === -1 ? {} : users[workerIndex]
  const currentRecord = ensureWorkerRecord(currentRaw, sessionUser, workerKey)

  const nextCandidate =
    typeof mutator === 'function' ? mutator(currentRecord, sessionUser) : currentRecord
  const nextRecord = ensureWorkerRecord(nextCandidate || currentRecord, sessionUser, workerKey)

  const updatedUsers =
    workerIndex === -1
      ? [...users, nextRecord]
      : users.map((entry, entryIndex) => (entryIndex === workerIndex ? nextRecord : entry))

  console.log('UPDATED USERS:', updatedUsers)
  writeUsersToStorage(updatedUsers)
  syncSessionUser(nextRecord)

  if (broadcast) {
    dispatchStorageUpdate()
  }

  return nextRecord
}

const defaultDashboardState = {
  gigScore: 0,
  scoreComponents: {
    consistency: 0,
    movement: 0,
    patterns: 0,
    hours: 0,
    distance: 0
  },
  scoreHistory: [],
  weeklyActivity: [],
  sessions: [],
  totalHours: 0,
  totalDistance: 0,
  claims: [],
  policy: null,
  alerts: [],
  risk: { weather: 'Clear', aqi: '--', alerts: '0 active logs' },
  riskZones: DEFAULT_RISK_ZONES,
  totalPayouts: 0,
  currentSession: null,
  sessionActive: false,
  sessionStart: null,
  loading: false,
  error: null,
  activePlan: null,
  availablePlans: [],
  city: '',
  state: '',
  areaType: 'urban',
  riskScore: 0,
  locationLoading: false,
  planActivating: false,
  planStatus: 'None',
  planStartDate: null,
  planExpiryDate: null,
  planCountdown: null,
  planRestrictionMessage: '',
  weather: {
    temperature: 0,
    humidity: 0,
    windSpeed: 0,
    description: 'Clear',
    severity: 'Low',
    lastUpdated: null
  },
  aqi: {
    level: 0,
    pm25: 0,
    pm10: 0,
    no2: 0,
    o3: 0,
    so2: 0,
    co: 0,
    category: 'Good'
  },
  forecast: [],
  weatherAlert: {
    type: 'Normal',
    message: 'All systems normal',
    severity: 'Low'
  },
  weatherLoading: false
}

export const useDashboardStore = create((set, get) => ({
  ...defaultDashboardState,

  hydrate: async () => {
    set({ loading: true, error: null })

    try {
      const currentRecord = updateCurrentWorkerInUsers(
        (current, sessionUser) => ({
          ...current,
          name: current?.name || sessionUser?.name || 'Worker',
          city: current?.city || sessionUser?.city || '',
          state: current?.state || sessionUser?.state || '',
          areaType: current?.areaType || sessionUser?.areaType || 'urban',
          riskScore: toNumber(current?.riskScore, toNumber(sessionUser?.riskScore, 0))
        }),
        false
      )

      if (!currentRecord) {
        set({ loading: false, error: 'Worker session not found.' })
        return
      }

      const sessions = (currentRecord?.sessions || []).map((session) =>
        normalizeSession(session)
      )
      const claims = (currentRecord?.claims || []).map((claim) => normalizeClaim(claim))
      const riskLogs = (currentRecord?.riskLogs || []).map((alert) =>
        normalizeRiskAlert(alert)
      )
      const payments = (currentRecord?.payments || []).map((payment) =>
        normalizePayment(payment)
      )
      const scoreBundle = calculateScoreBundle(sessions)

      const syncedRecord =
        updateCurrentWorkerInUsers(
          (current) => ({
            ...current,
            sessions,
            claims,
            riskLogs,
            payments,
            gigScore: scoreBundle.gigScore,
            totalHours: scoreBundle.totalHours,
            totalDistance: scoreBundle.totalDistance
          }),
          false
        ) || currentRecord

      const planMeta = getPlanMeta(syncedRecord)
      const activePlan = planMeta.isActive
        ? normalizePlanObject(syncedRecord?.activePlan || syncedRecord?.plan)
        : null
      const policy = activePlan ? createPolicyFromPlan(activePlan) : null

      const payoutTotal = claims
        .filter((claim) => String(claim?.status).toLowerCase() === 'paid')
        .reduce((sum, claim) => sum + toNumber(claim?.amount, 0), 0)

      const activeSession = syncedRecord?.activeSession || null

      set({
        gigScore: scoreBundle.gigScore,
        scoreComponents: scoreBundle.scoreComponents,
        scoreHistory: scoreBundle.scoreHistory,
        weeklyActivity: scoreBundle.weeklyActivity,
        sessions,
        totalHours: scoreBundle.totalHours,
        totalDistance: scoreBundle.totalDistance,
        claims,
        policy,
        alerts: riskLogs,
        risk: buildRiskSummary(riskLogs),
        totalPayouts: Number(payoutTotal.toFixed(2)),
        currentSession: activeSession
          ? {
              zone: activeSession?.zone || 'Central Zone',
              distance: toNumber(activeSession?.distance, 0)
            }
          : null,
        sessionActive: Boolean(activeSession?.startTime),
        sessionStart: activeSession?.startTime || null,
        activePlan,
        city: syncedRecord?.city || '',
        state: syncedRecord?.state || '',
        areaType: syncedRecord?.areaType || 'urban',
        riskScore: toNumber(syncedRecord?.riskScore, 0),
        planStatus: planMeta.status,
        planStartDate: syncedRecord?.planStartDate || null,
        planExpiryDate: planMeta.expiryDateIso,
        planCountdown: planMeta.countdown,
        planRestrictionMessage: planMeta.isActive ? PLAN_BLOCK_MESSAGE : '',
        loading: false,
        error: null
      })

      // Fetch weather data asynchronously after dashboard loads
      await get().fetchWeatherAlerts(
        toNumber(syncedRecord?.latitude, 17.3850),
        toNumber(syncedRecord?.longitude, 78.4867)
      )
    } catch {
      set({
        loading: false,
        error: 'Unable to load dashboard data. Please refresh and try again.'
      })
    }
  },

  fetchGigScore: async () => {
    const sessions = (get().sessions || []).map((session) => normalizeSession(session))
    const scoreBundle = calculateScoreBundle(sessions)

    const updatedRecord = updateCurrentWorkerInUsers(
      (current) => ({
        ...current,
        sessions,
        gigScore: scoreBundle.gigScore,
        totalHours: scoreBundle.totalHours,
        totalDistance: scoreBundle.totalDistance
      }),
      true
    )

    const planMeta = getPlanMeta(updatedRecord || {})

    set({
      gigScore: scoreBundle.gigScore,
      scoreComponents: scoreBundle.scoreComponents,
      scoreHistory: scoreBundle.scoreHistory,
      weeklyActivity: scoreBundle.weeklyActivity,
      totalHours: scoreBundle.totalHours,
      totalDistance: scoreBundle.totalDistance,
      planStatus: planMeta.status,
      planExpiryDate: planMeta.expiryDateIso,
      planCountdown: planMeta.countdown
    })

    return {
      success: true,
      gigScore: scoreBundle.gigScore
    }
  },

  updateGigScore: async () => get().fetchGigScore(),

  startSession: async () => {
    if (get().sessionActive) {
      return { success: false, message: 'Session already active.' }
    }

    const startedAt = new Date().toISOString()
    const zone = chooseRandom(DEFAULT_RISK_ZONES)?.name || 'Hitech City'

    const updatedRecord = updateCurrentWorkerInUsers(
      (current) => ({
        ...current,
        activeSession: {
          startTime: startedAt,
          zone,
          distance: 0
        }
      }),
      true
    )

    const planMeta = getPlanMeta(updatedRecord || {})

    set({
      sessionActive: true,
      sessionStart: startedAt,
      currentSession: {
        zone,
        distance: 0
      },
      planStatus: planMeta.status,
      planExpiryDate: planMeta.expiryDateIso,
      planCountdown: planMeta.countdown,
      error: null
    })

    const worker = readWorkerUser()
    eventBus.emit(EVENT_NAMES.SESSION_STARTED, {
      workerId: worker?.phone || worker?.id,
      session: {
        id: `SES-${Date.now()}`,
        startTime: startedAt,
        status: 'active'
      }
    })

    return { success: true }
  },

  endSession: async () => {
    const state = get()
    if (!state.sessionActive || !state.sessionStart) {
      return { success: false, message: 'No active session to stop.' }
    }

    const workerSnapshot = updateCurrentWorkerInUsers((current) => current, false)
    const endTime = new Date()
    const startTime =
      toValidDate(state.sessionStart) ||
      toValidDate(workerSnapshot?.activeSession?.startTime) ||
      endTime

    const elapsedSeconds = Math.max(
      1,
      Math.floor((endTime.getTime() - startTime.getTime()) / 1000)
    )
    const durationHours = Number((elapsedSeconds / 3600).toFixed(2))
    const distance = Number((Math.max(0.25, durationHours) * (6 + Math.random() * 8)).toFixed(2))

    const session = normalizeSession({
      id: `SES-${Date.now()}`,
      startedAt: startTime.toISOString(),
      endedAt: endTime.toISOString(),
      durationHours,
      durationSeconds: elapsedSeconds,
      duration: formatDuration(elapsedSeconds),
      distance,
      zone: state.currentSession?.zone || workerSnapshot?.activeSession?.zone || 'Hitech City'
    })

    const existingSessions = (workerSnapshot?.sessions || []).map((item) =>
      normalizeSession(item)
    )
    const updatedSessions = [session, ...existingSessions]
    const scoreBundle = calculateScoreBundle(updatedSessions)

    const updatedRecord = updateCurrentWorkerInUsers(
      (current) => ({
        ...current,
        sessions: updatedSessions,
        activeSession: null,
        gigScore: scoreBundle.gigScore,
        totalHours: scoreBundle.totalHours,
        totalDistance: scoreBundle.totalDistance
      }),
      true
    )

    const planMeta = getPlanMeta(updatedRecord || {})

    set({
      sessionActive: false,
      sessionStart: null,
      currentSession: null,
      sessions: updatedSessions,
      totalHours: scoreBundle.totalHours,
      totalDistance: scoreBundle.totalDistance,
      gigScore: scoreBundle.gigScore,
      scoreComponents: scoreBundle.scoreComponents,
      scoreHistory: scoreBundle.scoreHistory,
      weeklyActivity: scoreBundle.weeklyActivity,
      planStatus: planMeta.status,
      planExpiryDate: planMeta.expiryDateIso,
      planCountdown: planMeta.countdown,
      error: null
    })

    const worker = readWorkerUser()
    eventBus.emit(EVENT_NAMES.SESSION_ENDED, {
      workerId: worker?.phone || worker?.id,
      session: {
        id: session.id,
        startTime: session.startedAt,
        endTime: session.endedAt,
        status: 'completed'
      },
      gigScore: scoreBundle.gigScore
    })

    return { success: true, session }
  },

  submitClaim: async ({ amount, reason, evidence = null }) => {
    const claimAmount = toNumber(amount, 0)
    const claimReason = String(reason || '').trim()

    // Validate basic requirements
    if (claimAmount <= 0 || !claimReason) {
      return {
        success: false,
        message: 'Enter a valid claim amount and reason.'
      }
    }

    // Normalize evidence with strict validation
    const normalizedEvidence =
      evidence && typeof evidence === 'object'
        ? {
            fileName: String(evidence.fileName || ''),
            mimeType: String(evidence.mimeType || 'image/jpeg'),
            imageData:
              typeof evidence.imageData === 'string' ? evidence.imageData : null,
            gps:
              evidence.gps && typeof evidence.gps === 'object'
                ? {
                    latitude: toNumber(evidence.gps.latitude, 0),
                    longitude: toNumber(evidence.gps.longitude, 0),
                    accuracy: toNumber(evidence.gps.accuracy, 0),
                    capturedAt:
                      toValidDate(evidence.gps.capturedAt)?.toISOString() ||
                      new Date().toISOString()
                  }
                : null,
            capturedAt:
              toValidDate(evidence.capturedAt)?.toISOString() ||
              new Date().toISOString()
          }
        : null

    // Create normalized claim
    const claim = normalizeClaim({
      id: `CLM-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      amount: claimAmount,
      reason: claimReason,
      status: 'Pending',
      date: new Date().toISOString(),
      evidence: normalizedEvidence
    })

    try {
      // Get worker identity
      const worker = readWorkerUser()
      const workerId = worker?.phone || worker?.id

      if (!workerId) {
        return {
          success: false,
          message: 'Worker identity not found. Please log in again.'
        }
      }

      // USE STRICT SYNC: Add claim with atomic transaction and acknowledgment
      const syncResult = await useStrictSync.submitClaimWithSync(workerId, claim)

      // Update local state
      const updatedRecord = updateCurrentWorkerInUsers(
        (current) => {
          const existingClaims = (current?.claims || []).map((item) => normalizeClaim(item))
          return {
            ...current,
            claims: [claim, ...existingClaims]
          }
        },
        true
      )

      const updatedClaims = (updatedRecord?.claims || []).map((item) => normalizeClaim(item))
      const totalPayouts = Number(
        updatedClaims
          .filter((item) => String(item?.status).toLowerCase() === 'paid')
          .reduce((sum, item) => sum + toNumber(item?.amount, 0), 0)
          .toFixed(2)
      )

      set({
        claims: updatedClaims,
        totalPayouts,
        error: null
      })

      // Emit event for admin sync
      eventBus.emit(EVENT_NAMES.CLAIM_TRIGGERED, {
        id: claim.id,
        workerId: workerId,
        workerPhone: workerId,
        workerName: worker?.name,
        amount: claim.amount,
        disruption: claim.reason,
        reason: claim.reason,
        status: 'pending',
        fraudRiskScore: toNumber(updatedRecord?.riskScore, toNumber(worker?.riskScore, 0)),
        timestamp: claim.date,
        date: claim.date,
        zone: get().currentSession?.zone || 'Hitech City',
        evidence: claim.evidence || null,
        transactionId: syncResult.transactionId
      })

      return {
        success: true,
        claim,
        transactionId: syncResult.transactionId,
        message: 'Claim submitted successfully.'
      }
    } catch (error) {
      console.error('[CLAIM_ERROR]', error.message)
      set({ error: error.message })

      return {
        success: false,
        message: error.message || 'Failed to submit claim. Please try again.'
      }
    }
  },

  generateRiskAlert: async () => {
    const alert = createRandomRiskAlert()

    const severityRiskScore =
      alert.severity === 'High' ? 72 : alert.severity === 'Medium' ? 52 : 30

    const updatedRecord = updateCurrentWorkerInUsers(
      (current) => {
        const existingLogs = (current?.riskLogs || []).map((item) =>
          normalizeRiskAlert(item)
        )
        return {
          ...current,
          riskLogs: [alert, ...existingLogs].slice(0, 30),
          riskScore: Math.max(toNumber(current?.riskScore, 0), severityRiskScore)
        }
      },
      true
    )

    const updatedLogs = (updatedRecord?.riskLogs || []).map((item) =>
      normalizeRiskAlert(item)
    )

    set({
      alerts: updatedLogs,
      risk: buildRiskSummary(updatedLogs),
      riskScore: toNumber(updatedRecord?.riskScore, 0),
      error: null
    })

    const worker = readWorkerUser()
    eventBus.emit(EVENT_NAMES.FRAUD_ALERT, {
      id: alert.id,
      workerId: worker?.phone || worker?.id,
      name: worker?.name,
      claimId: null,
      fraudScore: severityRiskScore,
      flags: [alert.zone, alert.severity],
      status: 'monitoring',
      type: 'Risk alert',
      reason: alert.message,
      timestamp: alert.date
    })

    return { success: true, alert }
  },

  detectLocationAndGeneratePlans: async () => {
    set({ locationLoading: true, error: null })

    try {
      const sessionUser = readWorkerUser()
      const workerRecord = updateCurrentWorkerInUsers((current) => current, false)

      const resolvedCity = workerRecord?.city || sessionUser?.city || 'Hyderabad'
      const resolvedState = workerRecord?.state || sessionUser?.state || ''
      const areaType = classifyArea(resolvedCity)

      const derivedRiskScore = calculateRiskScore({
        weatherSeverity:
          areaType === 'urban' ? 22 : areaType === 'semi-urban' ? 18 : 14,
        aqi: areaType === 'urban' ? 240 : areaType === 'semi-urban' ? 180 : 120,
        zoneDensity: areaType === 'urban' ? 85 : areaType === 'semi-urban' ? 65 : 45,
        gigActivity: areaType === 'urban' ? 78 : areaType === 'semi-urban' ? 62 : 48
      })

      const riskScore = toNumber(workerRecord?.riskScore, derivedRiskScore)
      const generated = generatePlansForUser({ city: resolvedCity, riskScore })

      const updatedRecord = updateCurrentWorkerInUsers(
        (current) => ({
          ...current,
          city: resolvedCity,
          state: resolvedState,
          areaType: generated?.areaType || areaType,
          riskScore
        }),
        false
      )

      const planMeta = getPlanMeta(updatedRecord || {})
      const activePlan = planMeta.isActive
        ? normalizePlanObject(updatedRecord?.activePlan || updatedRecord?.plan)
        : null

      set({
        city: resolvedCity,
        state: resolvedState,
        areaType: generated?.areaType || areaType,
        riskScore,
        availablePlans: generated?.plans || [],
        activePlan,
        policy: createPolicyFromPlan(activePlan),
        planStatus: planMeta.status,
        planStartDate: updatedRecord?.planStartDate || null,
        planExpiryDate: planMeta.expiryDateIso,
        planCountdown: planMeta.countdown,
        planRestrictionMessage: planMeta.isActive ? PLAN_BLOCK_MESSAGE : '',
        locationLoading: false,
        error: null
      })

      return {
        success: true,
        city: resolvedCity,
        areaType: generated?.areaType || areaType,
        riskScore
      }
    } catch {
      set({
        locationLoading: false,
        error: 'Unable to detect location and generate plans.'
      })
      return { success: false, message: 'Unable to detect location' }
    }
  },

  selectPlan: async (plan, paymentDetails = {}) => {
    set({ planActivating: true, error: null })

    try {
      await new Promise((resolve) => setTimeout(resolve, 900))

      const currentRecord = updateCurrentWorkerInUsers((current) => current, false)
      const currentPlanMeta = getPlanMeta(currentRecord || {})

      if (currentPlanMeta.isActive) {
        set({
          planActivating: false,
          error: PLAN_BLOCK_MESSAGE,
          planStatus: currentPlanMeta.status,
          planExpiryDate: currentPlanMeta.expiryDateIso,
          planCountdown: currentPlanMeta.countdown,
          planRestrictionMessage: PLAN_BLOCK_MESSAGE
        })
        return {
          success: false,
          message: PLAN_BLOCK_MESSAGE
        }
      }

      const paymentAmount = toNumber(
        paymentDetails?.amount,
        toNumber(plan?.price, 0)
      )
      const selectedPlanName = plan?.name || 'GigShield'
      const planStartDate = new Date().toISOString()
      const planExpiryDate = addMonths(new Date(), PLAN_DURATION_MONTHS).toISOString()

      const activePlan = {
        ...normalizePlanObject(plan),
        name: selectedPlanName,
        price: toNumber(plan?.price, 0),
        dailyCoverage: toNumber(plan?.dailyCoverage, 0),
        activatedAt: planStartDate,
        nextRenewal: planExpiryDate,
        status: 'active',
        payment: {
          amount: paymentAmount,
          currency: paymentDetails?.currency || 'INR',
          method: paymentDetails?.method || 'upi',
          status: 'success',
          paidAt: paymentDetails?.paidAt || new Date().toISOString()
        }
      }

      const paymentRecord = normalizePayment({
        id: `txn_${Date.now()}`,
        type: 'plan_payment',
        amount: paymentAmount,
        plan: selectedPlanName,
        date: new Date().toISOString(),
        status: 'success',
        description: `${selectedPlanName} Plan UPI payment`
      })

      const updatedRecord = updateCurrentWorkerInUsers(
        (current) => ({
          ...current,
          plan: selectedPlanName,
          activePlan,
          planStartDate,
          planExpiryDate,
          payments: [paymentRecord, ...(current?.payments || [])],
          status: 'insured',
          planActivated: true
        }),
        true
      )

      const planMeta = getPlanMeta(updatedRecord || {})

      set({
        activePlan,
        policy: createPolicyFromPlan(activePlan),
        planStatus: planMeta.status,
        planStartDate,
        planExpiryDate,
        planCountdown: planMeta.countdown,
        planRestrictionMessage: planMeta.isActive ? PLAN_BLOCK_MESSAGE : '',
        planActivating: false,
        error: null
      })

      const worker = readWorkerUser()
      const workerId = worker?.phone || worker?.id

      eventBus.emit(EVENT_NAMES.PLAN_SELECTED, {
        workerId,
        plan: {
          name: selectedPlanName,
          weeklyPremium: toNumber(plan?.price, 0),
          coverage: toNumber(plan?.dailyCoverage, 0),
          status: 'active',
          selectedAt: new Date().toISOString()
        },
        workerData: {
          name: updatedRecord?.name,
          phone: updatedRecord?.phone,
          city: updatedRecord?.city,
          areaType: updatedRecord?.areaType,
          riskScore: updatedRecord?.riskScore
        }
      })

      eventBus.emit(EVENT_NAMES.WORKER_UPDATED, {
        workerId,
        workerData: {
          name: updatedRecord?.name,
          phone: updatedRecord?.phone,
          city: updatedRecord?.city,
          areaType: updatedRecord?.areaType,
          plan: selectedPlanName,
          planActivated: true,
          riskScore: updatedRecord?.riskScore
        }
      })

      return { success: true, activePlan }
    } catch {
      set({
        planActivating: false,
        error: 'Failed to activate selected plan.'
      })
      return { success: false, message: 'Failed to activate plan' }
    }
  },

  purchasePlan: async (plan, paymentDetails = {}) =>
    get().selectPlan(plan, paymentDetails),

  getActivePlanDisplay: () => {
    const activePlan = get().activePlan
    if (!activePlan) return null

    return {
      ...activePlan,
      displayPrice: `₹${toNumber(activePlan?.price, 0)}`,
      displayCoverage: `₹${toNumber(activePlan?.dailyCoverage, 0)}/day`,
      displayMonthly: `₹${Math.round(toNumber(activePlan?.price, 0) * 4.33)}`
    }
  },

  hasActivePlan: () => get().planStatus === 'Active',

  resetPlan: () => {
    const updatedRecord = updateCurrentWorkerInUsers(
      (current) => ({
        ...current,
        plan: null,
        activePlan: null,
        planStartDate: null,
        planExpiryDate: null,
        planActivated: false,
        status: 'active'
      }),
      true
    )

    const planMeta = getPlanMeta(updatedRecord || {})

    set({
      activePlan: null,
      policy: null,
      planStatus: planMeta.status,
      planStartDate: null,
      planExpiryDate: null,
      planCountdown: null,
      planRestrictionMessage: ''
    })
  },

  fetchWeatherAlerts: async (latitude = 17.3850, longitude = 78.4867) => {
    set({ weatherLoading: true, error: null })

    try {
      const weatherData = await getAllWeatherData(latitude, longitude, 'Hyderabad')

      if (weatherData?.weather) {
        const severity = getWeatherSeverity(weatherData.weather)
        const aqiLevel = toNumber(weatherData?.aqi?.level, 0)

        set({
          weather: {
            temperature: toNumber(weatherData.weather?.temperature, 0),
            humidity: toNumber(weatherData.weather?.humidity, 0),
            windSpeed: toNumber(weatherData.weather?.windSpeed, 0),
            description: weatherData.weather?.description || 'Clear',
            severity,
            lastUpdated: weatherData.timestamp || new Date().toISOString()
          },
          aqi: {
            level: aqiLevel,
            pm25: toNumber(weatherData?.aqi?.pm25, 0),
            pm10: toNumber(weatherData?.aqi?.pm10, 0),
            no2: toNumber(weatherData?.aqi?.no2, 0),
            o3: toNumber(weatherData?.aqi?.o3, 0),
            so2: toNumber(weatherData?.aqi?.so2, 0),
            co: toNumber(weatherData?.aqi?.co, 0),
            category: aqiLevel <= 50 ? 'Good' : aqiLevel <= 100 ? 'Satisfactory' : aqiLevel <= 200 ? 'Moderately Polluted' : aqiLevel <= 300 ? 'Poor' : aqiLevel <= 400 ? 'Very Poor' : 'Severe'
          },
          forecast: (weatherData?.forecast || []).map((day) => ({
            date: day?.date || '',
            tempMax: toNumber(day?.maxTemp, 0),
            tempMin: toNumber(day?.minTemp, 0),
            description: day?.description || '',
            humidity: toNumber(day?.humidity, 0)
          })),
          weatherAlert: weatherData?.alert || {
            type: 'Normal',
            message: 'All systems normal',
            severity: 'Low'
          },
          risk: buildRiskSummary(get().alerts || [], {
            weather: weatherData.weather,
            aqi: weatherData.aqi
          }),
          weatherLoading: false,
          error: null
        })
      } else {
        throw new Error('Invalid weather data')
      }
    } catch (error) {
      console.error('Weather fetch error:', error)
      set({
        weatherLoading: false,
        error: 'Unable to fetch weather data. Using cached information.'
      })
    }
  }
}))
