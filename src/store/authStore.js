import { create } from 'zustand'
import { eventBus, EVENT_NAMES } from '../utils/eventBus'

const USERS_KEY = 'users'
const CURRENT_USER_KEY = 'currentUser'
const WORKER_SESSION_KEY = 'workerSession'
const STORAGE_UPDATE_EVENT = 'storageUpdate'
const DEMO_OTP = '1234'
const PLAN_DURATION_MONTHS = 6
const PLAN_BLOCK_MESSAGE =
  'You already have an active plan. You can purchase again after expiry.'

const ADMIN_ACCOUNTS = [
  {
    id: 'admin',
    phone: '9999999999',
    email: 'admin@gigshield.in',
    password: 'admin@shield2026',
    name: 'Admin User'
  },
  { id: 'admin_test', email: 'test@admin.com', password: 'test123', name: 'Test Admin' }
]

const WORKER_ACCOUNTS = [
  {
    phone: '9876543210',
    password: 'demo@123',
    name: 'Akshith Kumar',
    email: 'akshith@gigshield.demo',
    city: 'Hyderabad',
    state: 'Telangana',
    address: 'Madhapur',
    platform: 'Zomato',
    experience: '1-2 years',
    riskScore: 56
  },
  {
    phone: '9123456789',
    password: 'test123',
    name: 'Test Worker',
    email: 'testworker@gigshield.demo',
    city: 'Warangal',
    state: 'Telangana',
    address: 'Hanamkonda',
    platform: 'Swiggy',
    experience: '2-5 years',
    riskScore: 48
  }
]

const toSafeNumber = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const parseStoredJson = (value, fallback = null) => {
  if (!value || value === 'undefined') {
    return fallback
  }

  try {
    return JSON.parse(value)
  } catch {
    return fallback
  }
}

const toValidDate = (value) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date
}

const hasFutureExpiry = (value) => {
  const expiryDate = toValidDate(value)
  if (!expiryDate) return false
  return expiryDate.getTime() > Date.now()
}

const addMonths = (value, months) => {
  const base = toValidDate(value) || new Date()
  const next = new Date(base)
  next.setMonth(next.getMonth() + months)
  return next
}

const emitStorageUpdate = () => {
  if (typeof window === 'undefined') return

  try {
    window.dispatchEvent(new Event(STORAGE_UPDATE_EVENT))
  } catch {
    // Ignore dispatch failures in unsupported environments.
  }
}

const normalizeAreaType = (cityTier) => {
  const tier = String(cityTier || '').toLowerCase()
  if (tier === 'urban') return 'urban'
  if (tier === 'semi-urban') return 'semi-urban'
  if (tier === 'semi-rural') return 'semi-rural'
  return 'rural'
}

const normalizePlanName = (plan, activePlan) => {
  if (typeof plan === 'string' && plan.trim()) return plan.trim()
  if (plan && typeof plan === 'object' && plan.name) return String(plan.name)
  if (activePlan?.name) return String(activePlan.name)
  return null
}

const deriveTotalsFromSessions = (sessions = []) => {
  return (Array.isArray(sessions) ? sessions : []).reduce(
    (acc, session) => {
      const durationHours =
        toSafeNumber(session?.durationHours, null) ??
        (toSafeNumber(session?.durationSeconds, null) ?? 0) / 3600
      const distance = toSafeNumber(session?.distanceKm ?? session?.distance, 0)
      acc.totalHours += toSafeNumber(durationHours, 0)
      acc.totalDistance += distance
      return acc
    },
    { totalHours: 0, totalDistance: 0 }
  )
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

const findUserIndex = (users, key) => {
  const normalizedKey = String(key || '').trim()
  if (!normalizedKey) return -1

  return users.findIndex((entry) => {
    const phone = String(entry?.phone || '').trim()
    const id = String(entry?.id || '').trim()
    return phone === normalizedKey || id === normalizedKey
  })
}

const normalizePayment = (payment = {}) => {
  return {
    id: payment?.id || `txn_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    type: payment?.type || 'plan_payment',
    amount: toSafeNumber(payment?.amount, 0),
    status: payment?.status || 'success',
    date: payment?.date || new Date().toISOString(),
    plan: payment?.plan || null,
    description: payment?.description || ''
  }
}

const normalizeUserRecord = (user = {}, fallback = {}) => {
  const merged = { ...fallback, ...user }
  const role = merged?.role === 'admin' ? 'admin' : 'worker'
  const idCandidate = String(merged?.id || merged?.phone || fallback?.id || '').trim()
  const id = idCandidate || `worker_${Date.now()}`
  const phone =
    role === 'worker'
      ? String(merged?.phone || fallback?.phone || id).trim()
      : String(merged?.phone || fallback?.phone || '').trim()

  const sessions = Array.isArray(merged?.sessions)
    ? [...merged.sessions]
    : Array.isArray(fallback?.sessions)
    ? [...fallback.sessions]
    : []
  const claims = Array.isArray(merged?.claims)
    ? [...merged.claims]
    : Array.isArray(fallback?.claims)
    ? [...fallback.claims]
    : []
  const payments = Array.isArray(merged?.payments)
    ? merged.payments.map((payment) => normalizePayment(payment))
    : Array.isArray(fallback?.payments)
    ? fallback.payments.map((payment) => normalizePayment(payment))
    : []

  const totals = deriveTotalsFromSessions(sessions)
  const activePlan =
    merged?.activePlan && typeof merged.activePlan === 'object'
      ? merged.activePlan
      : fallback?.activePlan && typeof fallback.activePlan === 'object'
      ? fallback.activePlan
      : null
  const plan = role === 'worker' ? normalizePlanName(merged?.plan, activePlan) : null
  const planStartDate =
    role === 'worker'
      ? merged?.planStartDate ?? fallback?.planStartDate ?? activePlan?.activatedAt ?? null
      : null
  const planExpiryDate =
    role === 'worker'
      ? merged?.planExpiryDate ?? fallback?.planExpiryDate ?? activePlan?.nextRenewal ?? null
      : null
  const planActivated = role === 'worker' ? hasFutureExpiry(planExpiryDate) : false

  return {
    ...fallback,
    ...merged,
    id,
    name: merged?.name || fallback?.name || (role === 'admin' ? 'Admin' : 'Worker'),
    role,
    phone,
    gigScore: toSafeNumber(merged?.gigScore, toSafeNumber(fallback?.gigScore, 0)),
    totalHours: Number(
      toSafeNumber(merged?.totalHours, totals.totalHours || toSafeNumber(fallback?.totalHours, 0)).toFixed(2)
    ),
    totalDistance: Number(
      toSafeNumber(
        merged?.totalDistance,
        totals.totalDistance || toSafeNumber(fallback?.totalDistance, 0)
      ).toFixed(2)
    ),
    sessions,
    claims,
    payments,
    plan,
    activePlan,
    planStartDate,
    planExpiryDate,
    planActivated,
    status:
      merged?.status || fallback?.status || (role === 'worker' && planActivated ? 'insured' : 'active'),
    city: merged?.city || fallback?.city || '',
    state: merged?.state || fallback?.state || '',
    areaType: merged?.areaType || fallback?.areaType || 'urban',
    platform: merged?.platform || fallback?.platform || 'Unknown',
    partnerId: merged?.partnerId || fallback?.partnerId || '',
    riskScore: toSafeNumber(merged?.riskScore ?? merged?.fraudRiskScore, toSafeNumber(fallback?.riskScore, 0)),
    email: merged?.email || fallback?.email || '',
    address: merged?.address || fallback?.address || '',
    dob: merged?.dob || fallback?.dob || '',
    experience: merged?.experience || fallback?.experience || '',
    profilePicture: merged?.profilePicture || fallback?.profilePicture || null,
    password: merged?.password || fallback?.password || '',
    registeredOn: merged?.registeredOn || fallback?.registeredOn || new Date().toISOString(),
    updatedAt: new Date().toISOString()
  }
}

const getUserFromUsers = (key) => {
  const users = readUsersFromStorage()
  const index = findUserIndex(users, key)
  return index >= 0 ? users[index] : null
}

const upsertUserInUsers = (candidate = {}, broadcast = true) => {
  const users = readUsersFromStorage()
  const recordKey = String(candidate?.phone || candidate?.id || '').trim()
  if (!recordKey) return null

  const index = findUserIndex(users, recordKey)
  const fallback = index >= 0 ? users[index] : {}
  const normalized = normalizeUserRecord(candidate, fallback)

  const updatedUsers =
    index >= 0
      ? users.map((entry, entryIndex) => (entryIndex === index ? normalized : entry))
      : [...users, normalized]

  writeUsersToStorage(updatedUsers)
  if (broadcast) {
    emitStorageUpdate()
  }

  return normalized
}

const persistAuthSession = ({ user }) => {
  const role = user?.role === 'admin' ? 'admin' : user?.role === 'worker' ? 'worker' : null
  const id = String(user?.phone || user?.id || '').trim()
  const name = String(user?.name || (role === 'admin' ? 'Admin' : 'Worker')).trim()

  if (!role || !id) {
    localStorage.removeItem(CURRENT_USER_KEY)
    emitStorageUpdate()
    return
  }

  localStorage.setItem(
    CURRENT_USER_KEY,
    JSON.stringify({
      id,
      name: name || (role === 'admin' ? 'Admin' : 'Worker'),
      role
    })
  )

  if (role === 'worker') {
    localStorage.setItem(
      WORKER_SESSION_KEY,
      JSON.stringify({
        id,
        name: name || 'Worker',
        role: 'worker'
      })
    )
  }

  emitStorageUpdate()
}

const clearAuthSession = () => {
  localStorage.removeItem(CURRENT_USER_KEY)
  emitStorageUpdate()
}

const clearWorkerSession = () => {
  localStorage.removeItem(WORKER_SESSION_KEY)
  emitStorageUpdate()
}

const buildPaymentsForPhone = (phone) => {
  const normalizedPhone = String(phone || '').trim()
  if (!normalizedPhone) return []

  const usersRecord = getUserFromUsers(normalizedPhone)
  return Array.isArray(usersRecord?.payments)
    ? usersRecord.payments.map((payment) => normalizePayment(payment))
    : []
}

const resolveInitialState = () => {
  const storedAuth = parseStoredJson(localStorage.getItem(CURRENT_USER_KEY), null)
  const storedId = String(storedAuth?.id || '').trim()
  const storedRole = String(storedAuth?.role || '').trim().toLowerCase()

  if (!storedId || (storedRole !== 'worker' && storedRole !== 'admin')) {
    clearAuthSession()
    return {
      user: null,
      role: null,
      token: null,
      isAuthenticated: false
    }
  }

  if (storedRole === 'admin') {
    return {
      user: {
        id: storedId,
        name: storedAuth.name || 'Admin',
        role: 'admin',
        email: ''
      },
      role: 'admin',
      token: null,
      isAuthenticated: true
    }
  }

  const workerFromUsers = getUserFromUsers(storedId)
  const worker = workerFromUsers
    ? normalizeUserRecord(workerFromUsers)
    : normalizeUserRecord({
        id: storedId,
        phone: storedId,
        name: storedAuth.name || 'Worker',
        role: 'worker'
      })

  return {
    user: worker,
    role: 'worker',
    token: null,
    isAuthenticated: true
  }
}

const initialState = resolveInitialState()

const upsertDemoWorker = (phone) => {
  const demo = WORKER_ACCOUNTS.find((account) => account.phone === phone)
  if (!demo) return null

  return upsertUserInUsers(
    {
      id: demo.phone,
      phone: demo.phone,
      role: 'worker',
      name: demo.name,
      email: demo.email,
      city: demo.city,
      state: demo.state,
      address: demo.address,
      platform: demo.platform,
      experience: demo.experience,
      riskScore: demo.riskScore,
      password: demo.password,
      gigScore: 0,
      totalHours: 0,
      totalDistance: 0,
      sessions: [],
      claims: [],
      payments: buildPaymentsForPhone(demo.phone),
      plan: null,
      planStartDate: null,
      planExpiryDate: null
    },
    false
  )
}

export const useAuthStore = create((set, get) => ({
  ...initialState,

  requestWorkerLogin: async (credentials) => {
    try {
      const phone = String(credentials?.phone || '').trim()
      const password = String(credentials?.password || '')

      if (!phone || !password) {
        return { success: false, message: 'Phone and password are required' }
      }

      const users = readUsersFromStorage()
      const existingWorker = users.find((entry) => {
        if (entry?.role === 'admin') return false
        const userPhone = String(entry?.phone || '').trim()
        const userId = String(entry?.id || '').trim()
        return userPhone === phone || userId === phone
      })

      if (existingWorker) {
        const storedPassword = String(existingWorker?.password || '')
        if (storedPassword && storedPassword !== password) {
          return {
            success: false,
            message: 'Incorrect password. Please check and try again.'
          }
        }

        if (!storedPassword) {
          const demoMatch = WORKER_ACCOUNTS.find((account) => account.phone === phone)
          if (demoMatch && demoMatch.password !== password) {
            return {
              success: false,
              message: 'Incorrect password. Please check and try again.'
            }
          }
        }

        return {
          success: true,
          tempToken: `temp_${Date.now()}`,
          phone,
          message: 'OTP sent to your mobile number.'
        }
      }

      const demoAccount = WORKER_ACCOUNTS.find((account) => account.phone === phone)
      if (demoAccount && demoAccount.password !== password) {
        return {
          success: false,
          message: 'Incorrect password. Please check and try again.'
        }
      }

      if (!demoAccount) {
        return {
          success: false,
          message: 'Phone number not registered. Please check or register first.'
        }
      }

      return {
        success: true,
        tempToken: `temp_${Date.now()}`,
        phone,
        message: 'OTP sent to your mobile number.'
      }
    } catch {
      return { success: false, message: 'Login failed. Please try again.' }
    }
  },

  verifyWorkerOtp: async ({ phone, tempToken, otp }) => {
    try {
      const normalizedOtp = String(otp || '').trim()
      const normalizedPhone = String(phone || '').trim()

      if (!normalizedOtp || normalizedOtp.length !== DEMO_OTP.length) {
        return { success: false, message: `Enter the ${DEMO_OTP.length}-digit OTP` }
      }

      if (normalizedOtp !== DEMO_OTP || !tempToken) {
        return { success: false, message: `Invalid OTP. Use demo OTP: ${DEMO_OTP}` }
      }

      let worker = getUserFromUsers(normalizedPhone)
      if (!worker || worker?.role === 'admin') {
        worker = upsertDemoWorker(normalizedPhone)
      }

      if (!worker) {
        return { success: false, message: 'Account not found. Please register first.' }
      }

      const normalizedWorker = normalizeUserRecord(
        {
          ...worker,
          role: 'worker',
          payments:
            Array.isArray(worker?.payments) && worker.payments.length > 0
              ? worker.payments
              : buildPaymentsForPhone(worker?.phone || worker?.id)
        },
        worker
      )
      const persistedWorker = upsertUserInUsers(normalizedWorker, true)
      const token = `worker_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`

      persistAuthSession({ user: persistedWorker })
      set({ user: persistedWorker, role: 'worker', token, isAuthenticated: true })

      eventBus.emit(EVENT_NAMES.WORKER_LOGGED_IN, {
        workerId: persistedWorker?.phone || persistedWorker?.id,
        workerData: persistedWorker
      })

      return { success: true, message: 'OTP verified successfully.' }
    } catch {
      return { success: false, message: 'OTP verification failed' }
    }
  },

  loginAdmin: async (credentials) => {
    try {
      const email = String(credentials?.email || '').trim().toLowerCase()
      const phone = String(credentials?.phone || '').trim()
      const password = String(credentials?.password || '')

      if (!password || (!email && !phone)) {
        return { success: false, message: 'Email/phone and password are required' }
      }

      const knownAdmin = ADMIN_ACCOUNTS.find((account) => {
        const emailMatch = email && String(account?.email || '').toLowerCase() === email
        const phoneMatch = phone && String(account?.phone || '') === phone
        return (emailMatch || phoneMatch) && account?.password === password
      })

      let adminUser = null
      if (knownAdmin) {
        adminUser = {
          id: knownAdmin.id || 'admin',
          name: knownAdmin.name || 'Admin',
          role: 'admin',
          email: knownAdmin.email || email,
          phone: knownAdmin.phone || phone
        }
      } else {
        const users = readUsersFromStorage()
        const existingAdmin = users.find((entry) => {
          if (entry?.role !== 'admin') return false
          const emailMatch = email && String(entry?.email || '').toLowerCase() === email
          const phoneMatch = phone && String(entry?.phone || '') === phone
          return (emailMatch || phoneMatch) && String(entry?.password || '') === password
        })

        if (existingAdmin) {
          adminUser = {
            id: existingAdmin.id,
            name: existingAdmin.name,
            role: 'admin',
            email: existingAdmin.email || '',
            phone: existingAdmin.phone || ''
          }
        }
      }

      if (!adminUser) {
        return {
          success: false,
          message: 'Invalid credentials. Test: admin@gigshield.in / admin@shield2026'
        }
      }

      const token = `admin_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`
      persistAuthSession({ user: adminUser })
      set({ user: adminUser, role: 'admin', token, isAuthenticated: true })

      return { success: true }
    } catch {
      return { success: false, message: 'Admin login failed' }
    }
  },

  registerWorker: async (payload) => {
    try {
      const normalizedName = String(payload?.fullName || '').trim()
      const normalizedPhone = String(payload?.phone || '').trim()
      const normalizedEmail = String(payload?.email || '').trim().toLowerCase()
      const normalizedAddress = String(payload?.address || '').trim()
      const password = String(payload?.password || '')

      if (
        !normalizedName ||
        !normalizedPhone ||
        !normalizedEmail ||
        !normalizedAddress ||
        !password
      ) {
        return { success: false, message: 'All fields are required' }
      }

      if (normalizedName.length < 3) {
        return { success: false, message: 'Name must be at least 3 characters' }
      }

      if (!/^[6-9]\d{9}$/.test(normalizedPhone)) {
        return { success: false, message: 'Enter a valid 10-digit Indian mobile number' }
      }

      if (!/^\S+@\S+\.\S+$/.test(normalizedEmail)) {
        return { success: false, message: 'Enter a valid email address' }
      }

      if (password.length < 6) {
        return { success: false, message: 'Password must be at least 6 characters' }
      }

      const users = readUsersFromStorage()
      const existing = users.find((entry) => {
        if (entry?.role === 'admin') return false
        const phone = String(entry?.phone || '').trim()
        const id = String(entry?.id || '').trim()
        return phone === normalizedPhone || id === normalizedPhone
      })

      if (existing) {
        return { success: false, message: 'Phone number already registered' }
      }

      const worker = normalizeUserRecord({
        id: normalizedPhone,
        role: 'worker',
        name: normalizedName,
        phone: normalizedPhone,
        email: normalizedEmail,
        address: normalizedAddress,
        state: payload?.state || '',
        dob: payload?.dob || '',
        city: payload?.city || '',
        cityTier: payload?.cityTier || '',
        areaType: normalizeAreaType(payload?.cityTier),
        platform: payload?.platform || 'Zomato',
        partnerId: payload?.partnerId || '',
        experience: payload?.experience || '',
        riskScore: toSafeNumber(payload?.riskScore ?? payload?.trustScore, 50),
        password,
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
      })

      const persistedWorker = upsertUserInUsers(worker, true)
      const token = `worker_${Date.now()}_${Math.random().toString(36).slice(2, 9)}`

      persistAuthSession({ user: persistedWorker })
      set({ user: persistedWorker, role: 'worker', token, isAuthenticated: true })

      eventBus.emit(EVENT_NAMES.WORKER_REGISTERED, {
        id: persistedWorker.id,
        name: persistedWorker.name,
        phone: persistedWorker.phone,
        city: persistedWorker.city,
        areaType: persistedWorker.areaType,
        platform: persistedWorker.platform,
        partnerId: persistedWorker.partnerId,
        plan: persistedWorker.plan,
        status: persistedWorker.status,
        riskScore: persistedWorker.riskScore,
        gigScore: persistedWorker.gigScore
      })

      eventBus.emit(EVENT_NAMES.WORKER_UPDATED, {
        workerId: persistedWorker.phone || persistedWorker.id,
        workerData: persistedWorker
      })

      return {
        success: true,
        message: 'Registration successful. Redirecting to dashboard.',
        user: persistedWorker
      }
    } catch (error) {
      return { success: false, message: error?.message || 'Registration failed' }
    }
  },

  logout: () => {
    const currentRole = get().role
    clearAuthSession()
    if (currentRole === 'worker') {
      clearWorkerSession()
    }
    set({ user: null, role: null, token: null, isAuthenticated: false })
  },

  updateUserPlan: async (newPlan) => {
    try {
      const currentUser = get().user
      const currentWorkerKey = String(currentUser?.phone || currentUser?.id || '').trim()
      if (!currentWorkerKey || currentUser?.role !== 'worker') {
        return { success: false, message: 'No user found' }
      }

      const selectedPlanName = String(newPlan || '').trim()
      if (!selectedPlanName) {
        return { success: false, message: 'Please select a valid plan.' }
      }

      const canonicalUser = getUserFromUsers(currentWorkerKey)
      if (!canonicalUser) {
        return { success: false, message: 'No user found' }
      }

      if (hasFutureExpiry(canonicalUser?.planExpiryDate)) {
        return { success: false, message: PLAN_BLOCK_MESSAGE }
      }

      const updatedUser = upsertUserInUsers(
        {
          ...canonicalUser,
          plan: selectedPlanName,
          selectedPlan: selectedPlanName,
          activePlan: null,
          planActivated: false
        },
        true
      )

      set({ user: updatedUser })
      persistAuthSession({ user: updatedUser })

      return { success: true, message: 'Plan updated successfully' }
    } catch {
      return { success: false, message: 'Failed to update plan' }
    }
  },

  activateUserPlan: async () => {
    try {
      const currentUser = get().user
      const currentWorkerKey = String(currentUser?.phone || currentUser?.id || '').trim()
      if (!currentWorkerKey || currentUser?.role !== 'worker') {
        return { success: false, message: 'No user found' }
      }

      const canonicalUser = getUserFromUsers(currentWorkerKey)
      if (!canonicalUser) {
        return { success: false, message: 'No user found' }
      }

      if (hasFutureExpiry(canonicalUser?.planExpiryDate)) {
        return { success: false, message: PLAN_BLOCK_MESSAGE }
      }

      const selectedPlanName = String(
        canonicalUser?.selectedPlan || canonicalUser?.plan || ''
      ).trim()
      if (!selectedPlanName) {
        return { success: false, message: 'Please select a plan before activation.' }
      }

      const planStartDate = new Date().toISOString()
      const planExpiryDate = addMonths(planStartDate, PLAN_DURATION_MONTHS).toISOString()
      const activePlan = {
        ...(canonicalUser?.activePlan && typeof canonicalUser.activePlan === 'object'
          ? canonicalUser.activePlan
          : {}),
        name: selectedPlanName,
        activatedAt: planStartDate,
        nextRenewal: planExpiryDate,
        status: 'active'
      }

      const amount = selectedPlanName.toLowerCase().includes('urban') ? 200 : 300
      const paymentRecord = normalizePayment({
        id: `txn_${Date.now()}`,
        phone: canonicalUser?.phone,
        type: 'plan_payment',
        amount,
        plan: selectedPlanName,
        date: new Date().toISOString(),
        status: 'success',
        description: `${selectedPlanName} Activation Payment`
      })

      const updatedUser = upsertUserInUsers(
        {
          ...canonicalUser,
          plan: selectedPlanName,
          selectedPlan: selectedPlanName,
          activePlan,
          planActivated: true,
          planStartDate,
          planExpiryDate,
          payments: [paymentRecord, ...(Array.isArray(canonicalUser?.payments) ? canonicalUser.payments : [])]
        },
        true
      )

      set({ user: updatedUser })
      persistAuthSession({ user: updatedUser })

      return { success: true, message: 'Plan activated successfully' }
    } catch {
      return { success: false, message: 'Failed to activate plan' }
    }
  },

  updateUserProfile: async (profileData) => {
    try {
      const currentUser = get().user
      const currentWorkerKey = String(currentUser?.phone || currentUser?.id || '').trim()
      if (!currentWorkerKey || currentUser?.role !== 'worker') {
        return { success: false, message: 'No user found' }
      }

      const canonicalUser = getUserFromUsers(currentWorkerKey)
      if (!canonicalUser) {
        return { success: false, message: 'No user found' }
      }

      const updatedUser = upsertUserInUsers(
        {
          ...canonicalUser,
          name: profileData?.name || canonicalUser?.name,
          email: profileData?.email || canonicalUser?.email,
          city: profileData?.city || canonicalUser?.city,
          state: profileData?.state || canonicalUser?.state,
          profilePicture: profileData?.profilePicture || canonicalUser?.profilePicture
        },
        true
      )

      set({ user: updatedUser })
      persistAuthSession({ user: updatedUser })

      eventBus.emit(EVENT_NAMES.WORKER_DATA_SYNC, {
        workerId: updatedUser?.phone || updatedUser?.id,
        workerData: {
          name: updatedUser?.name,
          phone: updatedUser?.phone,
          city: updatedUser?.city,
          state: updatedUser?.state
        }
      })

      eventBus.emit(EVENT_NAMES.WORKER_UPDATED, {
        workerId: updatedUser?.phone || updatedUser?.id,
        workerData: updatedUser
      })

      return { success: true, message: 'Profile updated successfully' }
    } catch {
      return { success: false, message: 'Failed to update profile' }
    }
  },

  recordTransaction: (transaction) => {
    const newTransaction = normalizePayment({
      ...transaction,
      id: transaction?.id || `txn_${Date.now()}`
    })

    const transactionPhone = String(transaction?.phone || '').trim()
    if (transactionPhone) {
      const canonicalUser = getUserFromUsers(transactionPhone)
      const currentPayments = Array.isArray(canonicalUser?.payments) ? canonicalUser.payments : []
      upsertUserInUsers(
        {
          ...(canonicalUser || {
            id: transactionPhone,
            role: 'worker',
            name: 'Worker',
            phone: transactionPhone
          }),
          payments: [newTransaction, ...currentPayments]
        },
        true
      )
    } else {
      emitStorageUpdate()
    }

    return newTransaction
  },

  getTransactions: (phone) => {
    const usersRecord = getUserFromUsers(phone)
    if (Array.isArray(usersRecord?.payments)) {
      return usersRecord.payments
    }

    return []
  }
}))


