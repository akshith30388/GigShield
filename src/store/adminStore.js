import { create } from 'zustand'
import { eventBus, EVENT_NAMES } from '../utils/eventBus'
import { useStrictSync } from '../utils/strictSync'

const ADMIN_CREDENTIALS = {
  phone: '9999999999',
  email: 'admin@gigshield.in',
  password: 'admin@shield2026',
  name: 'Admin',
  role: 'admin'
}

const DEFAULT_STATS = {
  totalWorkers: 0,
  activePolicies: 0,
  claimsThisWeek: 0,
  payoutsThisWeek: 0,
  fraudFlags: 0,
  systemStatus: 'operational'
}

const USERS_KEY = 'users'
const CURRENT_USER_KEY = 'currentUser'
const STORAGE_UPDATE_EVENT = 'storageUpdate'
const SYNC_TIMESTAMP_KEY = 'gigshieldSyncTimestamp'

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const dispatchStorageUpdate = () => {
  if (typeof window === 'undefined') return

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

const extractPlanName = (plan, activePlan) => {
  if (typeof plan === 'string' && plan.trim()) {
    return plan.trim()
  }

  if (plan && typeof plan === 'object' && plan.name) {
    return String(plan.name)
  }

  if (activePlan?.name) {
    return String(activePlan.name)
  }

  return null
}

const isPlanExpiryActive = (planExpiryDate) => {
  if (!planExpiryDate) return false
  const expiryDate = new Date(planExpiryDate)
  if (Number.isNaN(expiryDate.getTime())) return false
  return expiryDate.getTime() > Date.now()
}

const getPlanLifecycleStatus = (planExpiryDate, fallbackActive = false) => {
  if (!planExpiryDate) {
    return fallbackActive ? 'active' : 'pending'
  }

  const expiryDate = new Date(planExpiryDate)
  if (Number.isNaN(expiryDate.getTime())) {
    return fallbackActive ? 'active' : 'expired'
  }

  return expiryDate.getTime() > Date.now() ? 'active' : 'expired'
}

const normalizePaymentRecord = (payment = {}) => {
  return {
    id: payment.id || `txn_${Date.now()}`,
    type: payment.type || 'plan_payment',
    amount: toNumber(payment.amount, 0),
    status: payment.status || 'success',
    date: payment.date || new Date().toISOString(),
    plan: payment.plan || null,
    description: payment.description || ''
  }
}

const normalizeClaimRecord = (claim = {}, user = {}) => {
  const statusText = String(claim.status || 'pending').toLowerCase()
  const normalizedStatus = statusText === 'paid' ? 'paid' : statusText.includes('fraud') ? 'fraud' : 'pending'
  const amount = toNumber(claim.amount ?? claim.payout ?? claim.calculated, 0)
  const timestamp = claim.timestamp || claim.date || new Date().toISOString()
  const userKey = String(user.phone || user.id || claim.workerId || claim.phone || '').trim()
  const evidenceSource =
    claim?.evidence && typeof claim.evidence === 'object' ? claim.evidence : null
  const evidenceGps =
    evidenceSource?.gps && typeof evidenceSource.gps === 'object'
      ? {
          latitude: toNumber(evidenceSource.gps.latitude, 0),
          longitude: toNumber(evidenceSource.gps.longitude, 0),
          accuracy: toNumber(evidenceSource.gps.accuracy, 0),
          capturedAt: evidenceSource.gps.capturedAt || timestamp
        }
      : null
  const evidence = evidenceSource
    ? {
        fileName: String(evidenceSource.fileName || ''),
        mimeType: String(evidenceSource.mimeType || 'image/jpeg'),
        imageData:
          typeof evidenceSource.imageData === 'string' ? evidenceSource.imageData : null,
        gps: evidenceGps,
        capturedAt: evidenceSource.capturedAt || timestamp
      }
    : null

  return {
    id: claim.id || `CLM-${userKey || 'GEN'}-${new Date(timestamp).getTime() || Date.now()}`,
    workerId: user.id || claim.workerId || userKey || 'Unknown',
    workerName: user.name || claim.workerName || 'Unknown Worker',
    workerPhone: user.phone || claim.workerPhone || claim.phone || userKey || '',
    amount,
    payout: amount,
    calculated: amount,
    disruption: claim.disruption || claim.reason || 'Disruption claim',
    reason: claim.reason || claim.disruption || 'Disruption claim',
    status: normalizedStatus,
    fraudRiskScore: toNumber(claim.fraudRiskScore ?? user.riskScore, 0),
    timestamp,
    date: claim.date || timestamp,
    zone: claim.zone || user.city || 'Hyderabad',
    evidence
  }
}

const toPlanObjectFromUser = (user = {}) => {
  const planStatus = getPlanLifecycleStatus(user?.planExpiryDate, Boolean(user?.planActivated))

  if (user?.activePlan && typeof user.activePlan === 'object') {
    return {
      name: user.activePlan.name || extractPlanName(user.plan, user.activePlan) || 'GigShield',
      weeklyPremium: toNumber(user.activePlan.price ?? user.activePlan.weeklyPremium, 0),
      coverage: toNumber(user.activePlan.dailyCoverage ?? user.activePlan.coverage, 0),
      status: user.activePlan.status || planStatus
    }
  }

  if (typeof user?.plan === 'string' && user.plan.trim()) {
    return {
      name: user.plan.trim(),
      weeklyPremium: 0,
      coverage: 0,
      status: planStatus
    }
  }

  if (user?.plan && typeof user.plan === 'object' && user.plan.name) {
    return {
      name: user.plan.name,
      weeklyPremium: toNumber(user.plan.weeklyPremium, 0),
      coverage: toNumber(user.plan.coverage, 0),
      status: user.plan.status || planStatus
    }
  }

  return null
}

const normalizeUserRecord = (user = {}, fallback = {}) => {
  const merged = { ...fallback, ...user }
  const workerKey = String(merged.phone || merged.id || '').trim()
  if (!workerKey) {
    return null
  }

  const role = merged?.role === 'admin' ? 'admin' : 'worker'

  const sessions = Array.isArray(merged.sessions) ? merged.sessions : []
  const claims = Array.isArray(merged.claims)
    ? merged.claims.map((claim) => normalizeClaimRecord(claim, merged))
    : []
  const payments = Array.isArray(merged.payments)
    ? merged.payments.map((payment) => normalizePaymentRecord(payment))
    : []
  const fraudAlerts = Array.isArray(merged.fraudAlerts) ? [...merged.fraudAlerts] : []

  const derivedTotals = sessions.reduce(
    (acc, session) => {
      const durationHours =
        toNumber(session?.durationHours, null) ??
        (toNumber(session?.durationSeconds, null) ?? 0) / 3600
      const distance = toNumber(session?.distanceKm ?? session?.distance, 0)
      acc.totalHours += toNumber(durationHours, 0)
      acc.totalDistance += distance
      return acc
    },
    { totalHours: 0, totalDistance: 0 }
  )

  const activePlan =
    merged.activePlan && typeof merged.activePlan === 'object' ? merged.activePlan : null
  const planName = extractPlanName(merged.plan, activePlan)
  const planStartDate =
    merged.planStartDate || activePlan?.activatedAt || fallback.planStartDate || null
  const planExpiryDate =
    merged.planExpiryDate || activePlan?.nextRenewal || fallback.planExpiryDate || null
  const isPlanActive = isPlanExpiryActive(planExpiryDate)
  const hasPlanDetails = Boolean(planName || activePlan || planStartDate || planExpiryDate)
  const resolvedStatus =
    merged.status ||
    fallback.status ||
    (hasPlanDetails && isPlanActive ? 'insured' : 'active')

  return {
    ...merged,
    id: merged.id || workerKey,
    name: merged.name || 'Unknown Worker',
    role,
    phone: merged.phone || workerKey,
    city: merged.city || '',
    state: merged.state || '',
    areaType: merged.areaType || 'urban',
    platform: merged.platform || 'Unknown',
    partnerId: merged.partnerId || '',
    plan: planName,
    activePlan,
    planStartDate,
    planExpiryDate,
    planActivated: hasPlanDetails ? isPlanActive : false,
    status: resolvedStatus,
    gigScore: toNumber(merged.gigScore, 0),
    riskScore: toNumber(merged.riskScore ?? merged.fraudRiskScore, 0),
    totalHours: Number(toNumber(merged.totalHours, derivedTotals.totalHours).toFixed(2)),
    totalDistance: Number(toNumber(merged.totalDistance, derivedTotals.totalDistance).toFixed(2)),
    sessions,
    claims,
    payments,
    fraudAlerts,
    fraudFlags: toNumber(merged.fraudFlags, toNumber(merged.riskScore, 0) > 60 ? 1 : 0),
    registeredOn: merged.registeredOn || merged.joinDate || fallback.registeredOn || new Date().toISOString(),
    updatedAt: merged.updatedAt || new Date().toISOString()
  }
}

const readUsersFromStorage = () => {
  try {
    const users = JSON.parse(localStorage.getItem(USERS_KEY)) || []
    return Array.isArray(users) ? users : []
  } catch {
    return []
  }
}

const writeUsersToStorage = (users) => {
  localStorage.setItem(USERS_KEY, JSON.stringify(Array.isArray(users) ? users : []))
}

const findUserIndexByWorkerId = (users, workerId) => {
  const normalizedWorkerId = String(workerId || '').trim()
  if (!normalizedWorkerId) return -1

  return users.findIndex((user) => {
    const phone = String(user?.phone || '').trim()
    const id = String(user?.id || '').trim()
    return normalizedWorkerId === phone || normalizedWorkerId === id
  })
}

const findUserIndex = findUserIndexByWorkerId

const upsertUserInUsers = (workerId, updater) => {
  const normalizedWorkerId = String(workerId || '').trim()
  if (!normalizedWorkerId) return null

  const users = readUsersFromStorage()
  const userIndex = findUserIndexByWorkerId(users, normalizedWorkerId)
  const currentRaw =
    userIndex !== -1
      ? users[userIndex]
      : {
          id: normalizedWorkerId,
          phone: normalizedWorkerId,
          name: 'Unknown Worker',
          gigScore: 0,
          totalHours: 0,
          totalDistance: 0,
          sessions: [],
          claims: [],
          payments: [],
          plan: null,
          planStartDate: null,
          planExpiryDate: null,
          registeredOn: new Date().toISOString()
        }

  const current = normalizeUserRecord(currentRaw) || currentRaw
  const candidate =
    typeof updater === 'function' ? updater(current) : { ...current, ...(updater || {}) }
  const next = normalizeUserRecord(candidate, current)
  if (!next) return null

  const updatedUsers =
    userIndex === -1
      ? [...users, next]
      : users.map((entry, entryIndex) => (entryIndex === userIndex ? next : entry))

  writeUsersToStorage(updatedUsers)
  return next
}

const toWorkerRecordFromUser = (user = {}) => {
  const normalizedUser = normalizeUserRecord(user) || null
  if (!normalizedUser) {
    return null
  }

  const normalizedPlan = toPlanObjectFromUser(normalizedUser)
  const totalPayouts = normalizedUser.claims
    .filter((claim) => String(claim?.status || '').toLowerCase() === 'paid')
    .reduce((sum, claim) => sum + toNumber(claim?.amount, 0), 0)

  return {
    id: normalizedUser.id,
    name: normalizedUser.name,
    phone: normalizedUser.phone,
    city: normalizedUser.city || 'Unknown',
    state: normalizedUser.state || '',
    areaType: normalizedUser.areaType || 'urban',
    platform: normalizedUser.platform || 'Unknown',
    partnerId: normalizedUser.partnerId || '',
    plan: normalizedPlan,
    planActivated: Boolean(normalizedUser.planActivated),
    status: normalizedUser.status || (normalizedPlan ? 'insured' : 'active'),
    gigScore: toNumber(normalizedUser.gigScore, 0),
    riskScore: toNumber(normalizedUser.riskScore, 0),
    totalEarningsProtected: toNumber(normalizedUser.totalEarningsProtected, 0),
    totalPayouts: Number(totalPayouts.toFixed(2)),
    claims: normalizedUser.claims,
    sessions: Array.isArray(normalizedUser.sessions) ? normalizedUser.sessions : [],
    fraudFlags: toNumber(normalizedUser.fraudFlags, 0),
    joinDate: normalizedUser.registeredOn || new Date().toISOString()
  }
}

const collectTransactionsFromUsers = (users = []) => {
  return (Array.isArray(users) ? users : []).flatMap((user) =>
    (Array.isArray(user?.payments) ? user.payments : []).map((payment) =>
      normalizePaymentRecord({
        ...payment,
        phone: user?.phone || user?.id || payment?.phone || ''
      })
    )
  )
}

const buildStats = (workers, claims, fraudAlerts) => {
  const now = Date.now()
  const weekAgo = now - 7 * 24 * 60 * 60 * 1000

  const claimsThisWeek = claims.filter((claim) => {
    const ts = new Date(claim.timestamp || claim.date || 0).getTime()
    return ts >= weekAgo
  })

  const payoutsThisWeek = claimsThisWeek.reduce((sum, claim) => {
    const amount = Number(claim.amount ?? claim.payout ?? claim.calculated ?? 0)
    return sum + amount
  }, 0)

  const workerFraudFlags = workers.reduce((sum, worker) => sum + Number(worker.fraudFlags || 0), 0)

  return {
    totalWorkers: workers.length,
    activePolicies: workers.filter((worker) => Boolean(worker?.planActivated)).length,
    claimsThisWeek: claimsThisWeek.length,
    payoutsThisWeek,
    fraudFlags: workerFraudFlags + fraudAlerts.length,
    systemStatus: 'operational'
  }
}

const buildSnapshotFromStorage = () => {
  const storedUsers = readUsersFromStorage()

  const users = (Array.isArray(storedUsers) ? storedUsers : [])
    .map((user) => normalizeUserRecord(user))
    .filter(Boolean)
    .map((user) => {
      const claims = (Array.isArray(user?.claims) ? user.claims : []).map((claim) =>
        normalizeClaimRecord(claim, user)
      )
      const payments = (Array.isArray(user?.payments) ? user.payments : []).map((payment) =>
        normalizePaymentRecord(payment)
      )
      return normalizeUserRecord({
        ...user,
        claims,
        payments
      })
    })
    .filter(Boolean)

  const workerUsers = users.filter((user) => user?.role !== 'admin')

  const workers = workerUsers
    .map((user) => toWorkerRecordFromUser(user))
    .filter(Boolean)

  const claimsById = new Map()
  workerUsers.forEach((user) => {
    ;(Array.isArray(user?.claims) ? user.claims : []).forEach((claim) => {
      const normalizedClaim = normalizeClaimRecord(claim, user)
      claimsById.set(normalizedClaim.id, normalizedClaim)
    })
  })
  const claims = Array.from(claimsById.values())

  const persistedFraudAlerts = workerUsers.flatMap((user) =>
    (Array.isArray(user?.fraudAlerts) ? user.fraudAlerts : []).map((alert, index) => ({
      id:
        alert?.id ||
        `FRAUD-${user?.id || user?.phone || 'USER'}-${index}-${Date.now()}`,
      workerId: alert?.workerId || user?.id || user?.phone || '',
      name: alert?.name || user?.name || 'Unknown Worker',
      claimId: alert?.claimId || null,
      fraudScore: toNumber(alert?.fraudScore ?? alert?.score ?? user?.riskScore, 0),
      flags: Array.isArray(alert?.flags) ? alert.flags : [],
      status: alert?.status || 'monitoring',
      reason: alert?.reason || '',
      timestamp: alert?.timestamp || alert?.date || new Date().toISOString()
    }))
  )

  const derivedFraudAlerts = claims
    .filter(
      (claim) =>
        String(claim?.status || '').toLowerCase() === 'fraud' ||
        toNumber(claim?.fraudRiskScore, 0) > 60
    )
    .map((claim) => ({
      id: `FRAUD-${claim.id}`,
      workerId: claim?.workerId || claim?.workerPhone || '',
      name: claim?.workerName || 'Unknown Worker',
      claimId: claim?.id || null,
      fraudScore: toNumber(claim?.fraudRiskScore, 0),
      flags: [claim?.zone || 'zone-risk'],
      status: String(claim?.status || 'monitoring').toLowerCase(),
      reason: claim?.reason || claim?.disruption || '',
      timestamp: claim?.timestamp || claim?.date || new Date().toISOString()
    }))

  const fraudAlertsById = new Map()
  ;[...persistedFraudAlerts, ...derivedFraudAlerts].forEach((alert) => {
    const id = String(alert?.id || `${alert?.workerId}-${alert?.timestamp}`)
    fraudAlertsById.set(id, alert)
  })
  const fraudAlerts = Array.from(fraudAlertsById.values())

  const allUsers = workerUsers.map((user) => ({
    ...user,
    fraudRiskScore: toNumber(user?.riskScore, 0)
  }))

  writeUsersToStorage(users)

  const stats = buildStats(workers, claims, fraudAlerts)

  return {
    workers,
    allUsers,
    claims,
    disruptions: [],
    fraudAlerts,
    stats
  }
}

export const useAdminStore = create((set, get) => ({
  adminUser: null,
  isAdminLoggedIn: false,
  loading: false,
  stats: DEFAULT_STATS,
  allUsers: [],
  workers: [],
  claims: [],
  disruptions: [],
  fraudAlerts: [],
  syncListenersActive: false,
  syncUnsubscribers: [],
  simulationActive: false,
  simulationStep: 0,
  simulationData: null,

  hydrate: () => {
    set({ loading: true })
    try {
      const snapshot = buildSnapshotFromStorage()
      set({
        ...snapshot,
        loading: false
      })

      get().initializeSyncListeners()
      return snapshot
    } catch (error) {
      console.error('Error hydrating admin store:', error)
      set({ loading: false })
      return {
        workers: [],
        allUsers: [],
        claims: [],
        disruptions: [],
        fraudAlerts: [],
        stats: DEFAULT_STATS
      }
    }
  },

  adminLogin: async (credentials) => {
    try {
      const { phone, email, password } = credentials
      const isPhoneMatch = phone && phone === ADMIN_CREDENTIALS.phone
      const isEmailMatch = email && email === ADMIN_CREDENTIALS.email
      const isPasswordMatch = password === ADMIN_CREDENTIALS.password

      if (!(isPhoneMatch || isEmailMatch) || !isPasswordMatch) {
        return { success: false, message: 'Invalid admin credentials' }
      }

      const adminUser = {
        id: 'admin',
        phone: ADMIN_CREDENTIALS.phone,
        email: ADMIN_CREDENTIALS.email,
        name: ADMIN_CREDENTIALS.name,
        role: 'admin'
      }

      localStorage.setItem(
        CURRENT_USER_KEY,
        JSON.stringify({
          id: adminUser.id,
          name: adminUser.name,
          role: 'admin'
        })
      )

      set({ adminUser, isAdminLoggedIn: true })
      get().hydrate()
      dispatchStorageUpdate()
      return { success: true, message: 'Admin login successful' }
    } catch (error) {
      console.error('Admin login error:', error)
      return { success: false, message: 'Login failed' }
    }
  },

  adminLogout: () => {
    localStorage.removeItem(CURRENT_USER_KEY)
    dispatchStorageUpdate()

    set({ adminUser: null, isAdminLoggedIn: false })
  },

  getAllUsers: () => {
    const snapshot = get().hydrate()
    return snapshot.allUsers || []
  },

  getUserByPhone: (phone) => {
    return get().allUsers.find((user) => user.phone === phone) || null
  },

  addUser: (userPayload) => {
    try {
      const userPhone = String(userPayload?.phone || '').trim()
      if (!userPhone) {
        return { success: false, message: 'Phone is required' }
      }

      const users = readUsersFromStorage()
      const existingIndex = findUserIndex(users, userPhone)
      if (existingIndex !== -1) {
        return { success: false, message: 'User already exists' }
      }

      upsertUserInUsers(userPhone, (current) => ({
        ...current,
        id: current?.id || userPhone,
        role: 'worker',
        phone: current?.phone || userPhone,
        name: userPayload?.name || current?.name || 'Unknown Worker',
        city: userPayload?.city || current?.city || '',
        state: userPayload?.state || current?.state || '',
        areaType: userPayload?.areaType || current?.areaType || 'urban',
        platform: userPayload?.platform || current?.platform || 'Unknown',
        partnerId: userPayload?.partnerId || current?.partnerId || '',
        gigScore: toNumber(userPayload?.gigScore, toNumber(current?.gigScore, 0)),
        riskScore: toNumber(userPayload?.riskScore, toNumber(current?.riskScore, 0)),
        totalHours: toNumber(userPayload?.totalHours, toNumber(current?.totalHours, 0)),
        totalDistance: toNumber(userPayload?.totalDistance, toNumber(current?.totalDistance, 0)),
        sessions: Array.isArray(current?.sessions) ? current.sessions : [],
        claims: Array.isArray(current?.claims) ? current.claims : [],
        payments: Array.isArray(current?.payments) ? current.payments : [],
        plan: current?.plan || null,
        planStartDate: current?.planStartDate || null,
        planExpiryDate: current?.planExpiryDate || null,
        status: userPayload?.status || current?.status || 'active',
        registeredOn: current?.registeredOn || new Date().toISOString()
      }))

      get().hydrate()
      dispatchStorageUpdate()

      return { success: true, message: 'User added successfully' }
    } catch (error) {
      console.error('Error adding user:', error)
      return { success: false, message: 'Failed to add user' }
    }
  },

  updateUser: (phone, updates) => {
    try {
      const users = readUsersFromStorage()
      if (findUserIndex(users, phone) === -1) {
        return { success: false, message: 'User not found' }
      }

      get().syncWorkerProfile(phone, updates)
      dispatchStorageUpdate()

      return { success: true, message: 'User updated successfully' }
    } catch (error) {
      console.error('Error updating user:', error)
      return { success: false, message: 'Failed to update user' }
    }
  },

  deleteUser: (phone) => {
    try {
      const users = readUsersFromStorage()
      writeUsersToStorage(
        (Array.isArray(users) ? users : []).filter((user) => user?.phone !== phone && user?.id !== phone)
      )

      get().hydrate()
      dispatchStorageUpdate()
      return { success: true, message: 'User deleted successfully' }
    } catch (error) {
      console.error('Error deleting user:', error)
      return { success: false, message: 'Failed to delete user' }
    }
  },

  toggleUserStatus: (phone) => {
    try {
      const users = readUsersFromStorage()
      const userIndex = findUserIndex(users, phone)
      if (userIndex === -1) {
        return { success: false, message: 'User not found' }
      }

      const nextStatus = users[userIndex]?.status === 'inactive' ? 'active' : 'inactive'
      get().syncWorkerProfile(phone, {
        status: nextStatus
      })
      dispatchStorageUpdate()

      return { success: true, message: 'User status updated' }
    } catch (error) {
      console.error('Error updating user status:', error)
      return { success: false, message: 'Failed to update user status' }
    }
  },

  getAnalytics: () => {
    const { allUsers } = get().hydrate()
    const transactions = collectTransactionsFromUsers(allUsers)

    const totalUsers = allUsers.length
    const activeUsers = allUsers.filter((user) => user.planActivated).length
    const totalRevenue = transactions
      .filter((transaction) => transaction.type === 'plan_payment' && transaction.status === 'success')
      .reduce((sum, transaction) => sum + Number(transaction.amount || 0), 0)
    const fraudFlags = allUsers.filter((user) => Number(user.fraudRiskScore || 0) > 30).length

    return {
      totalUsers,
      activeUsers,
      inactiveUsers: totalUsers - activeUsers,
      totalRevenue,
      fraudFlags,
      totalTransactions: transactions.length,
      successfulPayments: transactions.filter((transaction) => transaction.type === 'plan_payment' && transaction.status === 'success').length,
      failedPayments: transactions.filter((transaction) => transaction.type === 'plan_payment' && transaction.status === 'failed').length
    }
  },

  updateFraudScore: (phone, score) => {
    if (score < 0 || score > 100) {
      return { success: false, message: 'Fraud score must be between 0 and 100' }
    }

    try {
      const users = readUsersFromStorage()
      if (findUserIndex(users, phone) === -1) {
        return { success: false, message: 'User not found' }
      }

      get().syncWorkerProfile(phone, { riskScore: score })
      dispatchStorageUpdate()

      return { success: true, message: 'Fraud score updated' }
    } catch (error) {
      console.error('Error updating fraud score:', error)
      return { success: false, message: 'Failed to update fraud score' }
    }
  },

  getAllTransactions: () => {
    const { allUsers } = get().hydrate()
    return collectTransactionsFromUsers(allUsers)
  },

  initializeSyncListeners: () => {
    if (get().syncListenersActive) {
      return
    }

    const syncUnsubscribers = []

    const registerEvent = (eventName, handler) => {
      const unsubscribe = eventBus.on(eventName, handler)
      if (typeof unsubscribe === 'function') {
        syncUnsubscribers.push(unsubscribe)
      }
    }

    registerEvent(EVENT_NAMES.WORKER_REGISTERED, (worker) => {
      get().addWorkerFromEvent(worker)
    })

    registerEvent(EVENT_NAMES.WORKER_UPDATED, (data) => {
      if (data?.workerId) {
        get().syncWorkerProfile(data.workerId, data.workerData || {})
      }
    })

    registerEvent(EVENT_NAMES.WORKER_DATA_SYNC, (data) => {
      if (data?.workerId) {
        get().syncWorkerProfile(data.workerId, data.workerData || {})
      }
    })

    registerEvent(EVENT_NAMES.PLAN_SELECTED, (data) => {
      if (data?.workerId) {
        get().updateWorkerPlan(data.workerId, data.plan || null)
      }
    })

    registerEvent(EVENT_NAMES.SESSION_STARTED, (data) => {
      if (data?.workerId) {
        get().addSessionToWorker(data.workerId, data.session || {})
      }
    })

    registerEvent(EVENT_NAMES.SESSION_ENDED, (data) => {
      if (data?.workerId) {
        get().updateWorkerGigScore(data.workerId, data.gigScore || 0)
      }
    })

    registerEvent(EVENT_NAMES.CLAIM_TRIGGERED, (claim) => {
      get().handleClaimTrigger(claim || {})
    })

    registerEvent(EVENT_NAMES.DISRUPTION_TRIGGERED, (disruption) => {
      get().addDisruption(disruption || {})
    })

    registerEvent(EVENT_NAMES.FRAUD_ALERT, (alert) => {
      get().addFraudAlert(alert || {})
    })

    set({
      syncListenersActive: true,
      syncUnsubscribers
    })
  },

  teardownSyncListeners: () => {
    const { syncUnsubscribers } = get()

    if (Array.isArray(syncUnsubscribers)) {
      syncUnsubscribers.forEach((unsubscribe) => {
        if (typeof unsubscribe === 'function') {
          unsubscribe()
        }
      })
    }

    set({
      syncListenersActive: false,
      syncUnsubscribers: []
    })
  },

  addWorkerFromEvent: (workerData) => {
    try {
      const key = String(workerData?.phone || workerData?.id || '').trim()
      if (!key) return

      const planName = extractPlanName(workerData?.plan, workerData?.activePlan)
      const nextUser = upsertUserInUsers(key, (current) => ({
        ...current,
        id: current?.id || workerData?.id || key,
        phone: current?.phone || workerData?.phone || key,
        name: workerData?.name || current?.name || 'Unknown Worker',
        city: workerData?.city || current?.city || 'Unknown',
        state: workerData?.state || current?.state || '',
        areaType: workerData?.areaType || current?.areaType || 'urban',
        platform: workerData?.platform || current?.platform || 'Unknown',
        partnerId: workerData?.partnerId || current?.partnerId || '',
        plan: planName || current?.plan || null,
        activePlan: workerData?.activePlan || current?.activePlan || null,
        planStartDate: workerData?.planStartDate ?? current?.planStartDate ?? null,
        planExpiryDate: workerData?.planExpiryDate ?? current?.planExpiryDate ?? null,
        status: workerData?.status || current?.status || 'active',
        riskScore: toNumber(workerData?.riskScore, toNumber(current?.riskScore, 0)),
        gigScore: toNumber(workerData?.gigScore, toNumber(current?.gigScore, 0)),
        registeredOn: current?.registeredOn || new Date().toISOString()
      }))

      void nextUser

      get().hydrate()
      dispatchStorageUpdate()
    } catch (error) {
      console.error('Error adding worker from event:', error)
    }
  },

  syncWorkerProfile: (workerId, workerData) => {
    try {
      const incomingPlanName = extractPlanName(workerData?.plan, workerData?.activePlan)
      const updatedUser = upsertUserInUsers(workerId, (current) => ({
        ...current,
        ...workerData,
        id: current?.id || workerId,
        phone: current?.phone || workerData?.phone || workerId,
        plan:
          incomingPlanName ||
          (typeof workerData?.plan === 'string' ? workerData.plan : current?.plan || null),
        activePlan: workerData?.activePlan ?? current?.activePlan ?? null,
        planStartDate: workerData?.planStartDate ?? current?.planStartDate ?? null,
        planExpiryDate: workerData?.planExpiryDate ?? current?.planExpiryDate ?? null,
        sessions: Array.isArray(workerData?.sessions)
          ? workerData.sessions
          : current?.sessions || [],
        claims: Array.isArray(workerData?.claims) ? workerData.claims : current?.claims || [],
        payments: Array.isArray(workerData?.payments)
          ? workerData.payments
          : current?.payments || []
      }))

      void updatedUser

      get().hydrate()
      dispatchStorageUpdate()
    } catch (error) {
      console.error('Error syncing worker profile:', error)
    }
  },

  updateWorkerPlan: (workerId, plan) => {
    try {
      const selectedAt = plan?.selectedAt || plan?.activatedAt || null
      const updatedUser = upsertUserInUsers(workerId, (current) => {
        const currentPlanName = extractPlanName(current?.plan, current?.activePlan)
        const nextPlanName = plan?.name || currentPlanName || null
        const nextPlanStartDate = current?.planStartDate || selectedAt || null
        const nextPlanExpiryDate = plan?.nextRenewal || current?.planExpiryDate || null
        const planStatus = getPlanLifecycleStatus(nextPlanExpiryDate, Boolean(current?.planActivated))

        const nextActivePlan = plan
          ? {
              ...(current?.activePlan || {}),
              ...(typeof plan === 'object' ? plan : {}),
              name: nextPlanName || 'GigShield',
              activatedAt: nextPlanStartDate,
              nextRenewal: nextPlanExpiryDate,
              status: planStatus
            }
          : current?.activePlan || null

        return {
          ...current,
          plan: nextPlanName,
          activePlan: nextActivePlan,
          planStartDate: nextPlanStartDate,
          planExpiryDate: nextPlanExpiryDate,
          status: planStatus === 'active' ? 'insured' : 'active'
        }
      })

      void updatedUser

      get().hydrate()
      dispatchStorageUpdate()
    } catch (error) {
      console.error('Error updating worker plan:', error)
    }
  },

  addSessionToWorker: (workerId, session) => {
    try {
      const updatedUser = upsertUserInUsers(workerId, (current) => {
        const existingSessions = Array.isArray(current?.sessions) ? current.sessions : []
        const nextSessions = [...existingSessions, session]

        const totals = nextSessions.reduce(
          (acc, item) => {
            const durationHours =
              toNumber(item?.durationHours, null) ??
              (toNumber(item?.durationSeconds, null) ?? 0) / 3600
            const distance = toNumber(item?.distanceKm ?? item?.distance, 0)
            acc.totalHours += toNumber(durationHours, 0)
            acc.totalDistance += distance
            return acc
          },
          { totalHours: 0, totalDistance: 0 }
        )

        return {
          ...current,
          sessions: nextSessions,
          totalHours: Number(totals.totalHours.toFixed(2)),
          totalDistance: Number(totals.totalDistance.toFixed(2))
        }
      })

      if (!updatedUser) return

      get().hydrate()
      dispatchStorageUpdate()
    } catch (error) {
      console.error('Error adding session:', error)
    }
  },

  updateWorkerGigScore: (workerId, gigScore) => {
    try {
      const updatedUser = upsertUserInUsers(workerId, (current) => ({
        ...current,
        gigScore: Number(gigScore || 0)
      }))

      if (!updatedUser) return

      get().hydrate()
      dispatchStorageUpdate()
    } catch (error) {
      console.error('Error updating gig score:', error)
    }
  },

  handleClaimTrigger: (claimData) => {
    try {
      const workerId = String(
        claimData?.workerId || claimData?.workerPhone || claimData?.phone || ''
      ).trim()
      if (!workerId) {
        return
      }

      const normalizedClaim = normalizeClaimRecord(
        {
          id: claimData?.id || `CLM-${Date.now()}`,
          timestamp: claimData?.timestamp || new Date().toISOString(),
          ...claimData
        },
        {
          id: workerId,
          phone: workerId,
          name: claimData?.workerName
        }
      )

      // Upsert claim into worker record (STRICT SYNC)
      upsertUserInUsers(workerId, (current) => {
        const existingClaims = Array.isArray(current?.claims) ? current.claims : []
        
        // Remove duplicate claims by ID
        const nextClaims = [normalizedClaim, ...existingClaims].filter(
          (claim, index, claimList) =>
            claimList.findIndex((item) => item?.id === claim?.id) === index
        )

        const nextRiskScore =
          claimData?.fraudRiskScore !== undefined
            ? Number(claimData.fraudRiskScore)
            : toNumber(current?.riskScore, 0)

        return {
          ...current,
          claims: nextClaims,
          riskScore: nextRiskScore,
          fraudFlags:
            nextRiskScore > 60
              ? toNumber(current?.fraudFlags, 0) + 1
              : toNumber(current?.fraudFlags, 0),
          lastClaimAt: new Date().toISOString()
        }
      })

      // STRICT SYNC: Send acknowledgment back to worker
      if (claimData?.transactionId) {
        try {
          useStrictSync.acknowledgeClaimSync(claimData.transactionId)
          console.log('[ADMIN_ACK] Acknowledged claim transaction:', claimData.transactionId)
        } catch (ackError) {
          console.warn('[ADMIN_ACK_ERROR]', ackError.message)
          // Continue anyway - not critical
        }
      }

      get().hydrate()
      dispatchStorageUpdate()

      console.log('[ADMIN_SYNC] Claim recorded for worker:', workerId, 'Claim ID:', claimData?.id)
    } catch (error) {
      console.error('[ADMIN_ERROR] Error handling claim trigger:', error)
    }
  },

  addDisruption: (disruption) => {
    try {
      const nextDisruption = {
        id: disruption.id || `DISR-${Date.now()}`,
        timestamp: disruption.timestamp || new Date().toISOString(),
        ...disruption
      }

      set((state) => ({
        disruptions: [nextDisruption, ...(Array.isArray(state.disruptions) ? state.disruptions : [])].slice(0, 100)
      }))
    } catch (error) {
      console.error('Error adding disruption:', error)
    }
  },

  triggerDisruption: (type, zone, severity) => {
    const affectedWorkers = Math.max(12, Math.round((severity || 1) * 23 + Math.random() * 90))

    const disruption = {
      id: `DISR-${Date.now()}`,
      zone,
      type,
      severity,
      affectedWorkers,
      claimStatus: severity >= 7 ? 'High Priority' : 'In Progress',
      timestamp: new Date().toISOString()
    }

    get().addDisruption(disruption)
    set({
      simulationActive: true,
      simulationStep: 1,
      simulationData: disruption
    })

    return disruption
  },

  setSimulationStep: (step) => {
    set({ simulationStep: step })
  },

  resetSimulation: () => {
    set({
      simulationActive: false,
      simulationStep: 0,
      simulationData: null
    })
  },

  addFraudAlert: (alert) => {
    try {
      const workerId = String(alert?.workerId || alert?.phone || '').trim()
      const nextAlert = {
        id: alert?.id || `FRAUD-${Date.now()}`,
        timestamp: alert?.timestamp || new Date().toISOString(),
        ...alert
      }

      if (workerId) {
        upsertUserInUsers(workerId, (current) => {
          const existingAlerts = Array.isArray(current?.fraudAlerts) ? current.fraudAlerts : []
          const updatedAlerts = [nextAlert, ...existingAlerts].filter(
            (entry, index, list) =>
              list.findIndex((item) => String(item?.id || '') === String(entry?.id || '')) === index
          )

          const nextRiskScore = Math.max(
            toNumber(current?.riskScore, 0),
            toNumber(nextAlert?.fraudScore, 0)
          )

          return {
            ...current,
            fraudAlerts: updatedAlerts,
            riskScore: nextRiskScore,
            fraudFlags:
              nextRiskScore > 60
                ? Math.max(toNumber(current?.fraudFlags, 0), updatedAlerts.length)
                : toNumber(current?.fraudFlags, 0)
          }
        })

        get().hydrate()
        dispatchStorageUpdate()
        return
      }

      set((state) => ({
        fraudAlerts: [nextAlert, ...(Array.isArray(state.fraudAlerts) ? state.fraudAlerts : [])]
      }))
    } catch (error) {
      console.error('Error adding fraud alert:', error)
    }
  },

  loadWorkers: () => {
    const snapshot = get().hydrate()
    return snapshot.workers || []
  },

  getWorkerMetrics: () => {
    const workers = get().workers
    const claims = get().claims
    const fraudAlerts = get().fraudAlerts

    return {
      totalWorkers: workers.length,
      activePolicies: workers.filter((worker) => Boolean(worker?.planActivated)).length,
      claimsToday: claims.filter((claim) => {
        const claimDate = new Date(claim.timestamp || claim.date || 0)
        const today = new Date()
        return claimDate.toDateString() === today.toDateString()
      }).length,
      totalPayouts: workers.reduce((sum, worker) => sum + Number(worker.totalPayouts || 0), 0),
      fraudAlerts: fraudAlerts.length,
      highRiskWorkers: workers.filter((worker) => Number(worker.riskScore || 0) > 60).length
    }
  },

  approveClaim: async (claimId, processPayout = false) => {
    try {
      const claims = get().claims || []
      const claimIndex = claims.findIndex((c) => c.id === claimId)

      if (claimIndex === -1) {
        console.error(`Claim ${claimId} not found`)
        return { success: false, error: 'Claim not found' }
      }

      const claim = claims[claimIndex]
      const workerId = String(claim.workerPhone || claim.workerId || '').trim()

      if (!workerId) {
        console.error('Worker ID not found in claim')
        return { success: false, error: 'Worker information missing' }
      }

      // Update claim status
      const updatedClaim = {
        ...claim,
        status: processPayout ? 'paid' : 'approved',
        approvedAt: new Date().toISOString(),
        approvedBy: 'Admin',
        transactionId: processPayout ? `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 7)}` : null
      }

      // Update claim in array
      const updatedClaims = [...claims]
      updatedClaims[claimIndex] = updatedClaim

      // Update worker record with payout info if applicable
      if (processPayout) {
        upsertUserInUsers(workerId, (current) => {
          const claimsArray = Array.isArray(current?.claims) ? current.claims : []
          const updatedWorkerClaims = claimsArray.map((c) => (c.id === claimId ? updatedClaim : c))

          const payoutAmount = toNumber(claim.amount || claim.payout || 0, 0)
          const previousPayouts = toNumber(current?.totalPayouts || 0, 0)
          const previousPaid = toNumber(current?.claimsPaid || 0, 0)

          return {
            ...current,
            claims: updatedWorkerClaims,
            totalPayouts: previousPayouts + payoutAmount,
            claimsPaid: previousPaid + 1,
            lastPayoutDate: new Date().toISOString(),
            lastPayoutAmount: payoutAmount
          }
        })
      }

      set({ claims: updatedClaims })

      // Emit event for claim update
      eventBus.emit(EVENT_NAMES.CLAIM_UPDATED, {
        claimId,
        status: updatedClaim.status,
        timestamp: new Date().toISOString()
      })

      get().hydrate()
      dispatchStorageUpdate()

      return {
        success: true,
        claim: updatedClaim,
        message: processPayout ? 'Claim approved and payout processed' : 'Claim approved'
      }
    } catch (error) {
      console.error('Error approving claim:', error)
      return { success: false, error: error.message }
    }
  },

  rejectClaim: (claimId, reason = 'Admin rejection') => {
    try {
      const claims = get().claims || []
      const claimIndex = claims.findIndex((c) => c.id === claimId)

      if (claimIndex === -1) {
        return { success: false, error: 'Claim not found' }
      }

      const claim = claims[claimIndex]
      const workerId = String(claim.workerPhone || claim.workerId || '').trim()

      const updatedClaim = {
        ...claim,
        status: 'rejected',
        rejectedAt: new Date().toISOString(),
        rejectedBy: 'Admin',
        rejectionReason: reason
      }

      const updatedClaims = [...claims]
      updatedClaims[claimIndex] = updatedClaim

      // Update worker record
      if (workerId) {
        upsertUserInUsers(workerId, (current) => {
          const claimsArray = Array.isArray(current?.claims) ? current.claims : []
          const updatedWorkerClaims = claimsArray.map((c) => (c.id === claimId ? updatedClaim : c))
          const previousRejected = toNumber(current?.claimsRejected || 0, 0)

          return {
            ...current,
            claims: updatedWorkerClaims,
            claimsRejected: previousRejected + 1
          }
        })
      }

      set({ claims: updatedClaims })

      eventBus.emit(EVENT_NAMES.CLAIM_REJECTED, {
        claimId,
        reason,
        timestamp: new Date().toISOString()
      })

      get().hydrate()
      dispatchStorageUpdate()

      return { success: true, claim: updatedClaim }
    } catch (error) {
      console.error('Error rejecting claim:', error)
      return { success: false, error: error.message }
    }
  },

  processPayout: async (claimId, payoutMethod = 'bank_transfer') => {
    try {
      const claims = get().claims || []
      const claim = claims.find((c) => c.id === claimId)

      if (!claim) {
        return { success: false, error: 'Claim not found' }
      }

      if (claim.status === 'paid') {
        return { success: false, error: 'Claim already paid' }
      }

      // Simulate payout processing
      const payoutAmount = toNumber(claim.amount || claim.payout || 0, 0)
      const payoutRecord = {
        id: `PAYOUT-${Date.now()}`,
        claimId,
        workerId: claim.workerId,
        workerName: claim.workerName,
        workerPhone: claim.workerPhone,
        amount: payoutAmount,
        method: payoutMethod,
        status: 'processing',
        initiatedAt: new Date().toISOString(),
        completedAt: null,
        transactionId: `TXN-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
      }

      // Simulate processing delay
      await new Promise((resolve) => setTimeout(resolve, 1000))

      // Mark as completed
      payoutRecord.status = 'completed'
      payoutRecord.completedAt = new Date().toISOString()

      // Update claim
      get().approveClaim(claimId, true)

      // Store payout record
      const payoutHistory = JSON.parse(localStorage.getItem('payouts') || '[]')
      payoutHistory.push(payoutRecord)
      localStorage.setItem('payouts', JSON.stringify(payoutHistory))

      return {
        success: true,
        payout: payoutRecord,
        message: `Payout of ₹${payoutAmount} processed successfully`
      }
    } catch (error) {
      console.error('Error processing payout:', error)
      return { success: false, error: error.message }
    }
  }
}))

export const ADMIN_DEFAULT_CREDENTIALS = ADMIN_CREDENTIALS
