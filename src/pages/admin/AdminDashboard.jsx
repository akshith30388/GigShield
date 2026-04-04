import { useEffect, useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { NavLink, useNavigate, useParams } from 'react-router-dom'
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts'
import { useAdminStore } from '../../store/adminStore'
import { useAuthStore } from '../../store/authStore'
import Button from '../../components/ui/Button'
import Badge from '../../components/ui/Badge'
import Input from '../../components/ui/Input'

const ADMIN_SECTIONS = ['overview', 'workers', 'claims', 'alerts', 'fraud']

const navItems = [
  { id: 'overview', label: 'Overview', to: '/admin-dashboard/overview', icon: '📊' },
  { id: 'workers', label: 'Worker Registry', to: '/admin-dashboard/workers', icon: '👥' },
  { id: 'claims', label: 'Claims Monitoring', to: '/admin-dashboard/claims', icon: '📋' },
  { id: 'alerts', label: 'Alerts & Monitoring', to: '/admin-dashboard/alerts', icon: '🔔' },
  { id: 'fraud', label: 'Fraud Detection', to: '/admin-dashboard/fraud', icon: '🛡️' }
]

const sectionTitles = {
  overview: 'AI Analytics & Control Center',
  workers: 'Worker Registry',
  claims: 'Claims Monitoring',
  alerts: 'Alerts & Monitoring',
  fraud: 'Fraud Detection'
}

const PIE_COLORS = ['#f59e0b', '#10b981', '#ef4444']

const toNumber = (value, fallback = 0) => {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : fallback
}

const parseDate = (value) => {
  if (!value) return null
  const date = value instanceof Date ? value : new Date(value)
  if (Number.isNaN(date.getTime())) return null
  return date
}

const toDayKey = (value) => {
  const date = parseDate(value)
  if (!date) return null
  const year = date.getFullYear()
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

const getSessionHours = (session = {}) => {
  if (toNumber(session?.durationHours, null) !== null) {
    return toNumber(session?.durationHours, 0)
  }

  if (toNumber(session?.durationSeconds, null) !== null) {
    return toNumber(session?.durationSeconds, 0) / 3600
  }

  const durationText = String(session?.duration || '')
  const hoursMatch = durationText.match(/(\d+(?:\.\d+)?)\s*h/i)
  const minutesMatch = durationText.match(/(\d+(?:\.\d+)?)\s*m/i)
  const hours = hoursMatch ? toNumber(hoursMatch[1], 0) : 0
  const minutes = minutesMatch ? toNumber(minutesMatch[1], 0) : 0

  return hours + minutes / 60
}

const normalizeClaimStatus = (status) => {
  const text = String(status || 'pending').toLowerCase()
  if (text.includes('paid') || text.includes('approved') || text.includes('success')) {
    return 'Approved'
  }

  if (text.includes('fraud') || text.includes('reject')) {
    return 'Rejected'
  }

  return 'Pending'
}

const formatCurrency = (value) => `₹${Math.round(toNumber(value, 0)).toLocaleString()}`

const formatTrend = (value) => {
  const safe = Number.isFinite(value) ? value : 0
  const rounded = Math.round(safe)
  return `${rounded >= 0 ? '+' : ''}${rounded}%`
}

const getChangePercent = (current, previous) => {
  const safeCurrent = toNumber(current, 0)
  const safePrevious = toNumber(previous, 0)

  if (safePrevious === 0) {
    return safeCurrent > 0 ? 100 : 0
  }

  return ((safeCurrent - safePrevious) / safePrevious) * 100
}

const formatRelativeTime = (value) => {
  const date = parseDate(value)
  if (!date) return 'N/A'

  const diff = Date.now() - date.getTime()
  const minuteMs = 60 * 1000
  const hourMs = 60 * minuteMs
  const dayMs = 24 * hourMs

  if (diff < hourMs) {
    return `${Math.max(1, Math.floor(diff / minuteMs))}m ago`
  }

  if (diff < dayMs) {
    return `${Math.max(1, Math.floor(diff / hourMs))}h ago`
  }

  return `${Math.max(1, Math.floor(diff / dayMs))}d ago`
}

const formatDateTime = (value) => {
  const date = parseDate(value)
  if (!date) return 'N/A'
  return date.toLocaleString('en-IN', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit'
  })
}

function MetricCard({ title, value, trend, icon, tone }) {
  const toneStyles = {
    sky: 'from-sky-50 to-white border-sky-200',
    emerald: 'from-emerald-50 to-white border-emerald-200',
    amber: 'from-amber-50 to-white border-amber-200',
    rose: 'from-rose-50 to-white border-rose-200',
    violet: 'from-violet-50 to-white border-violet-200',
    cyan: 'from-cyan-50 to-white border-cyan-200'
  }

  const trendTone = trend >= 0 ? 'text-emerald-600' : 'text-rose-600'

  return (
    <motion.div
      whileHover={{ y: -4 }}
      transition={{ duration: 0.2 }}
      className={`rounded-2xl border bg-gradient-to-br p-4 shadow-sm ${toneStyles[tone] || toneStyles.sky}`}
    >
      <div className="flex items-center justify-between">
        <div className="text-xs font-semibold uppercase tracking-[0.08em] text-gs-muted">{title}</div>
        <span className="text-lg">{icon}</span>
      </div>
      <div className="mt-2 text-2xl font-bold text-gs-text">{value}</div>
      <div className={`mt-1 text-xs font-semibold ${trendTone}`}>{formatTrend(trend)} vs previous period</div>
    </motion.div>
  )
}

function ChartShell({ title, subtitle, hasData, children }) {
  return (
    <div className="rounded-2xl border border-gs-border bg-white p-5 shadow-sm">
      <div className="mb-4">
        <h3 className="text-sm font-semibold text-gs-text">{title}</h3>
        <p className="text-xs text-gs-muted">{subtitle}</p>
      </div>
      <div className="h-72">
        {hasData ? (
          children
        ) : (
          <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-gs-border bg-gs-surface-2 text-sm text-gs-muted">
            No data available yet
          </div>
        )}
      </div>
    </div>
  )
}

function AdminDashboard() {
  const { section } = useParams()
  const navigate = useNavigate()
  const logout = useAuthStore((state) => state.logout)
  const initializeSyncListeners = useAdminStore((state) => state.initializeSyncListeners)
  const teardownSyncListeners = useAdminStore((state) => state.teardownSyncListeners)
  const loadWorkers = useAdminStore((state) => state.loadWorkers)

  const activeTab = ADMIN_SECTIONS.includes(section) ? section : 'overview'

  const [searchQuery, setSearchQuery] = useState('')
  const [filterArea, setFilterArea] = useState('all')
  const [filterStatus, setFilterStatus] = useState('all')
  const [sortBy, setSortBy] = useState('gigScore')
  const [paymentTypeFilter, setPaymentTypeFilter] = useState('all')
  const [paymentStatusFilter, setPaymentStatusFilter] = useState('all')
  const [isSidebarOpen, setIsSidebarOpen] = useState(false)
  const [users, setUsers] = useState([])
  const [selectedWorker, setSelectedWorker] = useState(null)
  const [showWorkerPanel, setShowWorkerPanel] = useState(false)
  const [alertTypeFilter, setAlertTypeFilter] = useState('all')
  const [alertSeverityFilter, setAlertSeverityFilter] = useState('all')
  const [alertTimeFilter, setAlertTimeFilter] = useState('24h')
  const [resolvedAlertIds, setResolvedAlertIds] = useState([])
  const [flaggedAlertIds, setFlaggedAlertIds] = useState([])
  const [selectedAlertId, setSelectedAlertId] = useState(null)

  useEffect(() => {
    loadWorkers()
    initializeSyncListeners()

    return () => {
      teardownSyncListeners()
    }
  }, [initializeSyncListeners, loadWorkers, teardownSyncListeners])

  useEffect(() => {
    const loadUsers = () => {
      try {
        const data = JSON.parse(localStorage.getItem('users')) || []
        const safeData = Array.isArray(data) ? data : []
        setUsers([...safeData])
        console.log('ADMIN USERS:', safeData)
      } catch {
        setUsers([])
        console.log('ADMIN USERS:', [])
      }

      loadWorkers()
    }

    loadUsers()

    window.addEventListener('storageUpdate', loadUsers)
    window.addEventListener('storage', loadUsers)

    return () => {
      window.removeEventListener('storageUpdate', loadUsers)
      window.removeEventListener('storage', loadUsers)
    }
  }, [loadWorkers])

  useEffect(() => {
    if (section && !ADMIN_SECTIONS.includes(section)) {
      navigate('/admin-dashboard/overview', { replace: true })
    }
  }, [section, navigate])

  const dayBuckets = useMemo(() => {
    const today = new Date()
    const buckets = []

    for (let index = 6; index >= 0; index -= 1) {
      const day = new Date(today)
      day.setDate(today.getDate() - index)
      buckets.push({
        key: toDayKey(day),
        day: day.toLocaleDateString('en-US', { weekday: 'short' }),
        label: day.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        start: new Date(day.getFullYear(), day.getMonth(), day.getDate()),
        end: new Date(day.getFullYear(), day.getMonth(), day.getDate(), 23, 59, 59, 999)
      })
    }

    return buckets
  }, [])

  const workerRows = useMemo(() => {
    const safeUsers = Array.isArray(users) ? users : []

    return safeUsers
      .filter((user) => user?.role !== 'admin')
      .map((user) => {
        const sessions = Array.isArray(user?.sessions) ? user.sessions : []
        const claims = Array.isArray(user?.claims) ? user.claims : []
        const payments = Array.isArray(user?.payments) ? user.payments : []

        const weekAgo = new Date()
        weekAgo.setDate(weekAgo.getDate() - 7)

        const twoWeeksAgo = new Date()
        twoWeeksAgo.setDate(twoWeeksAgo.getDate() - 14)

        const weeklyHours = sessions.reduce((sum, session) => {
          const date = parseDate(session?.endedAt || session?.date || session?.createdAt)
          if (!date || date < weekAgo) return sum
          return sum + getSessionHours(session)
        }, 0)

        const previousWeeklyHours = sessions.reduce((sum, session) => {
          const date = parseDate(session?.endedAt || session?.date || session?.createdAt)
          if (!date || date < twoWeeksAgo || date >= weekAgo) return sum
          return sum + getSessionHours(session)
        }, 0)

        const successfulPayments = payments.filter(
          (payment) => String(payment?.status || '').toLowerCase() === 'success'
        )

        const revenue = successfulPayments.reduce(
          (sum, payment) => sum + toNumber(payment?.amount, 0),
          0
        )

        const approvedClaims = claims.filter(
          (claim) => normalizeClaimStatus(claim?.status) === 'Approved'
        )

        const payoutTotal = approvedClaims.reduce(
          (sum, claim) => sum + toNumber(claim?.amount ?? claim?.payout ?? claim?.calculated, 0),
          0
        )

        const planName =
          (typeof user?.plan === 'string' && user.plan.trim()) ||
          user?.activePlan?.name ||
          user?.plan?.name ||
          'No Plan'

        const planExpiry = parseDate(user?.planExpiryDate || user?.activePlan?.nextRenewal)
        const planActive = Boolean(
          (planExpiry && planExpiry.getTime() > Date.now()) || user?.planActivated
        )

        const lastActivityCandidates = [
          ...sessions.map((session) => parseDate(session?.endedAt || session?.date || session?.createdAt)),
          ...claims.map((claim) => parseDate(claim?.date || claim?.timestamp)),
          ...payments.map((payment) => parseDate(payment?.date)),
          parseDate(user?.updatedAt),
          parseDate(user?.registeredOn)
        ].filter(Boolean)

        const lastActiveDate =
          lastActivityCandidates.length > 0
            ? new Date(Math.max(...lastActivityCandidates.map((item) => item.getTime())))
            : null

        return {
          id: user?.id || user?.phone,
          name: user?.name || 'Unknown Worker',
          phone: user?.phone || '-',
          city: user?.city || 'Unknown',
          state: user?.state || '',
          areaType: user?.areaType || 'urban',
          gigScore: toNumber(user?.gigScore, 0),
          riskScore: toNumber(user?.riskScore ?? user?.fraudRiskScore, 0),
          status: String(user?.status || '').toLowerCase() === 'inactive' ? 'Inactive' : 'Active',
          planName,
          planActive,
          earnings: Number(revenue.toFixed(2)),
          payoutTotal: Number(payoutTotal.toFixed(2)),
          lastActiveDate,
          lastActiveTime: formatRelativeTime(lastActiveDate),
          sessions,
          claims,
          payments,
          weeklyHours: Number(weeklyHours.toFixed(2)),
          previousWeeklyHours: Number(previousWeeklyHours.toFixed(2)),
          registeredOn: parseDate(user?.registeredOn),
          raw: user
        }
      })
  }, [users])

  const claimRecords = useMemo(() => {
    return workerRows
      .flatMap((worker) =>
        worker.claims.map((claim) => ({
          id: claim?.id || `${worker.id}-${claim?.date || Date.now()}`,
          workerId: worker.id,
          workerName: worker.name,
          workerPhone: worker.phone,
          disruption: claim?.disruption || claim?.reason || 'Disruption claim',
          amount: toNumber(claim?.amount ?? claim?.payout ?? claim?.calculated, 0),
          status: normalizeClaimStatus(claim?.status),
          fraudRiskScore: toNumber(claim?.fraudRiskScore ?? worker.riskScore, 0),
          evidence: claim?.evidence || null,
          timestamp:
            parseDate(claim?.date || claim?.timestamp || claim?.createdAt)?.toISOString() ||
            new Date().toISOString()
        }))
      )
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }, [workerRows])

  const paymentRecords = useMemo(() => {
    return workerRows
      .flatMap((worker) =>
        worker.payments.map((payment) => ({
          id: payment?.id || `${worker.id}-${payment?.date || Date.now()}`,
          workerId: worker.id,
          workerName: worker.name,
          amount: toNumber(payment?.amount, 0),
          status: String(payment?.status || '').toLowerCase(),
          type: payment?.type || 'plan_payment',
          timestamp:
            parseDate(payment?.date || payment?.createdAt)?.toISOString() || new Date().toISOString()
        }))
      )
      .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime())
  }, [workerRows])

  const workerActivityData = useMemo(() => {
    const buckets = Object.fromEntries(
      dayBuckets.map((bucket) => [bucket.key, { ...bucket, hours: 0, sessions: 0 }])
    )

    workerRows.forEach((worker) => {
      worker.sessions.forEach((session) => {
        const key = toDayKey(session?.endedAt || session?.date || session?.createdAt)
        if (!key || !buckets[key]) return

        buckets[key].hours += getSessionHours(session)
        buckets[key].sessions += 1
      })
    })

    return dayBuckets.map((bucket) => ({
      day: bucket.day,
      label: bucket.label,
      hours: Number((buckets[bucket.key]?.hours || 0).toFixed(2)),
      sessions: buckets[bucket.key]?.sessions || 0
    }))
  }, [dayBuckets, workerRows])

  const gigScoreTrendData = useMemo(() => {
    const workersByDay = Object.fromEntries(dayBuckets.map((bucket) => [bucket.key, new Set()]))
    const scoreByWorker = new Map(workerRows.map((worker) => [worker.id, worker.gigScore]))
    const averageScore =
      workerRows.length > 0
        ? workerRows.reduce((sum, worker) => sum + worker.gigScore, 0) / workerRows.length
        : 0

    workerRows.forEach((worker) => {
      worker.sessions.forEach((session) => {
        const key = toDayKey(session?.endedAt || session?.date || session?.createdAt)
        if (!key || !workersByDay[key]) return
        workersByDay[key].add(worker.id)
      })
    })

    let fallback = Number(averageScore.toFixed(1))
    return dayBuckets.map((bucket) => {
      const activeWorkers = Array.from(workersByDay[bucket.key] || [])
      if (activeWorkers.length > 0) {
        const total = activeWorkers.reduce(
          (sum, workerId) => sum + toNumber(scoreByWorker.get(workerId), 0),
          0
        )
        fallback = Number((total / activeWorkers.length).toFixed(1))
      }

      return {
        day: bucket.day,
        score: fallback
      }
    })
  }, [dayBuckets, workerRows])

  const revenueVsPayoutData = useMemo(() => {
    const buckets = Object.fromEntries(
      dayBuckets.map((bucket) => [bucket.key, { ...bucket, revenue: 0, payouts: 0 }])
    )

    paymentRecords.forEach((payment) => {
      if (payment.status !== 'success' || payment.type !== 'plan_payment') return
      const key = toDayKey(payment.timestamp)
      if (!key || !buckets[key]) return
      buckets[key].revenue += payment.amount
    })

    claimRecords.forEach((claim) => {
      if (claim.status !== 'Approved') return
      const key = toDayKey(claim.timestamp)
      if (!key || !buckets[key]) return
      buckets[key].payouts += claim.amount
    })

    return dayBuckets.map((bucket) => ({
      day: bucket.day,
      revenue: Number((buckets[bucket.key]?.revenue || 0).toFixed(2)),
      payouts: Number((buckets[bucket.key]?.payouts || 0).toFixed(2))
    }))
  }, [claimRecords, dayBuckets, paymentRecords])

  const claimsDistributionData = useMemo(() => {
    const counts = claimRecords.reduce(
      (acc, claim) => {
        if (claim.status === 'Approved') acc.approved += 1
        else if (claim.status === 'Rejected') acc.rejected += 1
        else acc.pending += 1
        return acc
      },
      { pending: 0, approved: 0, rejected: 0 }
    )

    return [
      { name: 'Pending', value: counts.pending },
      { name: 'Approved', value: counts.approved },
      { name: 'Rejected', value: counts.rejected }
    ]
  }, [claimRecords])

  const areaOptions = useMemo(() => {
    const uniqueAreas = new Set(
      workerRows.map((worker) => String(worker.areaType || '').toLowerCase()).filter(Boolean)
    )
    return ['all', ...Array.from(uniqueAreas)]
  }, [workerRows])

  const totalRevenue = useMemo(
    () =>
      paymentRecords
        .filter((payment) => payment.status === 'success' && payment.type === 'plan_payment')
        .reduce((sum, payment) => sum + payment.amount, 0),
    [paymentRecords]
  )

  const totalPayouts = useMemo(
    () =>
      claimRecords
        .filter((claim) => claim.status === 'Approved')
        .reduce((sum, claim) => sum + claim.amount, 0),
    [claimRecords]
  )

  const topPerformerIds = useMemo(() => {
    return new Set(
      [...workerRows]
        .sort((a, b) => b.gigScore - a.gigScore)
        .slice(0, 3)
        .map((worker) => worker.id)
    )
  }, [workerRows])

  const filteredWorkers = useMemo(() => {
    let next = [...workerRows]

    if (searchQuery) {
      const query = searchQuery.toLowerCase()
      next = next.filter(
        (worker) =>
          worker.name.toLowerCase().includes(query) ||
          worker.phone.includes(query) ||
          worker.city.toLowerCase().includes(query)
      )
    }

    if (filterArea !== 'all') {
      next = next.filter(
        (worker) => String(worker.areaType || '').toLowerCase() === filterArea.toLowerCase()
      )
    }

    if (filterStatus !== 'all') {
      next = next.filter(
        (worker) => worker.status.toLowerCase() === filterStatus.toLowerCase()
      )
    }

    next.sort((a, b) => {
      if (sortBy === 'name') return a.name.localeCompare(b.name)
      if (sortBy === 'earnings') return b.earnings - a.earnings
      if (sortBy === 'lastActive') {
        return (b.lastActiveDate?.getTime() || 0) - (a.lastActiveDate?.getTime() || 0)
      }
      if (sortBy === 'riskScore') return b.riskScore - a.riskScore
      return b.gigScore - a.gigScore
    })

    return next
  }, [filterArea, filterStatus, searchQuery, sortBy, workerRows])

  const stats = useMemo(() => {
    const now = new Date()
    const weekAgo = new Date(now)
    weekAgo.setDate(now.getDate() - 7)
    const twoWeeksAgo = new Date(now)
    twoWeeksAgo.setDate(now.getDate() - 14)

    const activeWorkers = workerRows.filter((worker) => worker.status === 'Active').length
    const activePlans = workerRows.filter((worker) => worker.planActive).length
    const fraudAlerts =
      workerRows.filter((worker) => worker.riskScore >= 70).length +
      claimRecords.filter((claim) => claim.status === 'Rejected').length

    const currentClaims = claimRecords.filter(
      (claim) => parseDate(claim.timestamp) && parseDate(claim.timestamp) >= weekAgo
    ).length

    const previousClaims = claimRecords.filter((claim) => {
      const date = parseDate(claim.timestamp)
      return date && date >= twoWeeksAgo && date < weekAgo
    }).length

    const currentRevenue = paymentRecords
      .filter((payment) => {
        const date = parseDate(payment.timestamp)
        return (
          payment.status === 'success' &&
          payment.type === 'plan_payment' &&
          date &&
          date >= weekAgo
        )
      })
      .reduce((sum, payment) => sum + payment.amount, 0)

    const previousRevenue = paymentRecords
      .filter((payment) => {
        const date = parseDate(payment.timestamp)
        return (
          payment.status === 'success' &&
          payment.type === 'plan_payment' &&
          date &&
          date >= twoWeeksAgo &&
          date < weekAgo
        )
      })
      .reduce((sum, payment) => sum + payment.amount, 0)

    const currentWorkers = workerRows.filter(
      (worker) => worker.registeredOn && worker.registeredOn >= weekAgo
    ).length

    const previousWorkers = workerRows.filter(
      (worker) => worker.registeredOn && worker.registeredOn >= twoWeeksAgo && worker.registeredOn < weekAgo
    ).length

    const currentFraud = claimRecords.filter((claim) => {
      const date = parseDate(claim.timestamp)
      return date && date >= weekAgo && claim.status === 'Rejected'
    }).length

    const previousFraud = claimRecords.filter((claim) => {
      const date = parseDate(claim.timestamp)
      return date && date >= twoWeeksAgo && date < weekAgo && claim.status === 'Rejected'
    }).length

    const currentActivePlans = workerRows.filter((worker) => {
      if (!worker.planActive) return false
      const date = parseDate(worker.raw?.planStartDate || worker.raw?.activePlan?.activatedAt)
      return date ? date >= weekAgo : true
    }).length

    const previousActivePlans = workerRows.filter((worker) => {
      const date = parseDate(worker.raw?.planStartDate || worker.raw?.activePlan?.activatedAt)
      return worker.planActive && date && date >= twoWeeksAgo && date < weekAgo
    }).length

    return [
      {
        title: 'Total Workers',
        value: workerRows.length,
        trend: getChangePercent(currentWorkers, previousWorkers),
        icon: '👥',
        tone: 'sky'
      },
      {
        title: 'Active Workers',
        value: activeWorkers,
        trend: getChangePercent(activeWorkers, Math.max(1, workerRows.length - activeWorkers)),
        icon: '🟢',
        tone: 'emerald'
      },
      {
        title: 'Total Claims',
        value: claimRecords.length,
        trend: getChangePercent(currentClaims, previousClaims),
        icon: '📋',
        tone: 'amber'
      },
      {
        title: 'Total Revenue',
        value: formatCurrency(totalRevenue),
        trend: getChangePercent(currentRevenue, previousRevenue),
        icon: '💰',
        tone: 'cyan'
      },
      {
        title: 'Fraud Alerts',
        value: fraudAlerts,
        trend: getChangePercent(currentFraud, previousFraud),
        icon: '🚨',
        tone: 'rose'
      },
      {
        title: 'Active Plans',
        value: activePlans,
        trend: getChangePercent(currentActivePlans, previousActivePlans),
        icon: '🛡️',
        tone: 'violet'
      }
    ]
  }, [claimRecords, paymentRecords, totalRevenue, workerRows])

  const aiInsights = useMemo(() => {
    const highRiskZonesMap = workerRows.reduce((acc, worker) => {
      if (worker.riskScore < 70) return acc
      const zone = `${worker.city || 'Unknown'} (${String(worker.areaType || 'urban').toUpperCase()})`
      acc[zone] = (acc[zone] || 0) + 1
      return acc
    }, {})

    const highRiskZones = Object.entries(highRiskZonesMap)
      .map(([zone, count]) => ({ zone, count }))
      .sort((a, b) => b.count - a.count)

    return {
      highRiskZones
    }
  }, [workerRows])

  const monitoringAlerts = useMemo(() => {
    const now = Date.now()

    const claimAlerts = claimRecords.slice(0, 20).map((claim) => {
      const severity =
        claim.status === 'Rejected' ? 'high' : claim.status === 'Pending' ? 'medium' : 'low'
      const timestamp =
        parseDate(claim.timestamp)?.toISOString() || new Date(now).toISOString()

      return {
        id: `claim-${claim.id}`,
        type: 'claim',
        typeLabel: 'Claim',
        icon: '📋',
        severity,
        title:
          claim.status === 'Pending'
            ? 'New claim submitted'
            : claim.status === 'Rejected'
            ? 'Claim requires review'
            : 'Claim approved',
        description: `${claim.workerName} reported "${claim.disruption}" for ${formatCurrency(claim.amount)}.`,
        timestamp,
        workerId: claim.workerId
      }
    })

    const fraudAlerts = workerRows
      .filter((worker) => worker.riskScore >= 65)
      .slice(0, 20)
      .map((worker, index) => {
        const severity = worker.riskScore >= 85 ? 'high' : worker.riskScore >= 75 ? 'medium' : 'low'
        const fallbackTimestamp = new Date(now - index * 7 * 60 * 1000).toISOString()

        return {
          id: `fraud-${worker.id}`,
          type: 'fraud',
          typeLabel: 'Fraud',
          icon: '🛡️',
          severity,
          title: 'Suspicious activity detected',
          description: `${worker.name} in ${worker.city} is marked at ${Math.round(
            worker.riskScore
          )}% risk score.`,
          timestamp: worker.lastActiveDate?.toISOString() || fallbackTimestamp,
          workerId: worker.id
        }
      })

    const riskAlerts = aiInsights.highRiskZones.slice(0, 20).map((zone, index) => {
      const severity = zone.count >= 3 ? 'high' : zone.count === 2 ? 'medium' : 'low'
      return {
        id: `risk-${zone.zone}`,
        type: 'risk',
        typeLabel: 'Risk',
        icon: '⚠️',
        severity,
        title: 'High-risk zone spike',
        description: `Location-based alert in ${zone.zone} with ${zone.count} affected workers.`,
        timestamp: new Date(now - index * 5 * 60 * 1000).toISOString()
      }
    })

    return [...riskAlerts, ...fraudAlerts, ...claimAlerts].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
  }, [aiInsights.highRiskZones, claimRecords, workerRows])

  const filteredMonitoringAlerts = useMemo(() => {
    const now = Date.now()

    return monitoringAlerts.filter((alert) => {
      if (alertTypeFilter !== 'all' && alert.type !== alertTypeFilter) {
        return false
      }

      if (alertSeverityFilter !== 'all' && alert.severity !== alertSeverityFilter) {
        return false
      }

      if (alertTimeFilter === '1h' || alertTimeFilter === '24h') {
        const limit = alertTimeFilter === '1h' ? 60 * 60 * 1000 : 24 * 60 * 60 * 1000
        const age = now - new Date(alert.timestamp).getTime()
        if (age > limit) {
          return false
        }
      }

      return true
    })
  }, [alertSeverityFilter, alertTimeFilter, alertTypeFilter, monitoringAlerts])

  const alertSummary = useMemo(() => {
    const todayKey = toDayKey(new Date())
    const highRiskAlerts = monitoringAlerts.filter((alert) => alert.severity === 'high').length
    const fraudCases = monitoringAlerts.filter((alert) => alert.type === 'fraud').length
    const claimsToday = monitoringAlerts.filter(
      (alert) => alert.type === 'claim' && toDayKey(alert.timestamp) === todayKey
    ).length

    return {
      totalAlerts: monitoringAlerts.length,
      highRiskAlerts,
      fraudCases,
      claimsToday
    }
  }, [monitoringAlerts])

  const selectedAlert = useMemo(
    () => monitoringAlerts.find((alert) => alert.id === selectedAlertId) || null,
    [monitoringAlerts, selectedAlertId]
  )

  const alertInsights = useMemo(() => {
    const unresolvedCount = monitoringAlerts.filter((alert) => !resolvedAlertIds.includes(alert.id)).length
    const criticalOpen = monitoringAlerts.filter(
      (alert) => alert.severity === 'high' && !resolvedAlertIds.includes(alert.id)
    ).length
    const flaggedCount = flaggedAlertIds.length
    const latest = filteredMonitoringAlerts[0]

    return {
      unresolvedCount,
      criticalOpen,
      flaggedCount,
      latestTitle: latest?.title || 'No active alert',
      latestTime: latest ? formatRelativeTime(latest.timestamp) : 'N/A'
    }
  }, [filteredMonitoringAlerts, flaggedAlertIds, monitoringAlerts, resolvedAlertIds])

  const handleMarkResolved = (alertId) => {
    setResolvedAlertIds((prev) => (prev.includes(alertId) ? prev : [...prev, alertId]))
  }

  const handleFlagForReview = (alertId) => {
    setFlaggedAlertIds((prev) => (prev.includes(alertId) ? prev : [...prev, alertId]))
  }

  const handleViewDetails = (alertId) => {
    setSelectedAlertId(alertId)
  }

  const hasData = workerRows.length > 0

  const paymentTransactions = useMemo(() => {
    const planTransactions = paymentRecords.map((payment, index) => {
      const normalizedStatus =
        payment.status === 'success' ? 'success' : payment.status === 'pending' ? 'pending' : 'failed'

      return {
        id: payment.id || `TXN-PLAN-${index + 1}`,
        workerName: payment.workerName || 'Unknown Worker',
        amount: toNumber(payment.amount, 0),
        paymentType: 'plan',
        paymentTypeLabel: 'Plan Purchase',
        status: normalizedStatus,
        timestamp: payment.timestamp
      }
    })

    const claimTransactions = claimRecords.map((claim, index) => {
      const normalizedStatus =
        claim.status === 'Approved' ? 'success' : claim.status === 'Pending' ? 'pending' : 'failed'

      return {
        id: `TXN-CLAIM-${claim.id || index + 1}`,
        workerName: claim.workerName || 'Unknown Worker',
        amount: toNumber(claim.amount, 0),
        paymentType: 'claim',
        paymentTypeLabel: 'Claim Payout',
        status: normalizedStatus,
        timestamp: claim.timestamp
      }
    })

    return [...planTransactions, ...claimTransactions].sort(
      (a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime()
    )
  }, [claimRecords, paymentRecords])

  const filteredPaymentTransactions = useMemo(() => {
    return paymentTransactions.filter((transaction) => {
      if (paymentTypeFilter !== 'all' && transaction.paymentType !== paymentTypeFilter) {
        return false
      }

      if (paymentStatusFilter !== 'all' && transaction.status !== paymentStatusFilter) {
        return false
      }

      return true
    })
  }, [paymentStatusFilter, paymentTransactions, paymentTypeFilter])

  const financialOverview = useMemo(() => {
    const totalRevenue = paymentTransactions
      .filter((transaction) => transaction.paymentType === 'plan')
      .reduce((sum, transaction) => sum + transaction.amount, 0)

    const totalPayouts = paymentTransactions
      .filter((transaction) => transaction.paymentType === 'claim')
      .reduce((sum, transaction) => sum + transaction.amount, 0)

    const pendingTransactions = paymentTransactions.filter(
      (transaction) => transaction.status === 'pending'
    ).length

    return {
      totalRevenue,
      totalPayouts,
      netProfit: totalRevenue - totalPayouts,
      pendingTransactions
    }
  }, [paymentTransactions])

  const handleLogout = () => {
    logout()
    navigate('/', { replace: true })
  }

  const renderWorkerTable = (rows, compact = false) => {
    if (!hasData) {
      return (
        <div className="rounded-2xl border border-dashed border-gs-border bg-white px-4 py-10 text-center text-sm text-gs-muted">
          No data available yet
        </div>
      )
    }

    return (
      <div className="overflow-x-auto">
        <table className="w-full min-w-[860px] text-sm">
          <thead>
            <tr className="border-b border-gs-border bg-gs-surface">
              <th className="p-3 text-left font-semibold text-gs-text">Name</th>
              <th className="p-3 text-left font-semibold text-gs-text">Phone</th>
              <th className="p-3 text-left font-semibold text-gs-text">Gig Score</th>
              <th className="p-3 text-left font-semibold text-gs-text">Plan</th>
              <th className="p-3 text-left font-semibold text-gs-text">Status</th>
              <th className="p-3 text-left font-semibold text-gs-text">Earnings</th>
              <th className="p-3 text-left font-semibold text-gs-text">Last Active Time</th>
            </tr>
          </thead>
          <tbody>
            {rows.length > 0 ? (
              rows.map((worker) => (
                <tr
                  key={worker.id}
                  className={`cursor-pointer border-b border-gs-border transition-colors hover:bg-gs-surface-2 ${
                    topPerformerIds.has(worker.id) ? 'bg-emerald-50/70' : ''
                  }`}
                  onClick={() => {
                    setSelectedWorker(worker)
                    setShowWorkerPanel(true)
                  }}
                >
                  <td className="p-3">
                    <div className="font-semibold text-gs-text">{worker.name}</div>
                    <div className="text-xs text-gs-muted">{worker.city}</div>
                  </td>
                  <td className="p-3 text-gs-muted">{worker.phone}</td>
                  <td className="p-3">
                    <div className="font-semibold text-gs-text">{worker.gigScore.toFixed(1)}</div>
                    {topPerformerIds.has(worker.id) ? (
                      <div className="text-xs font-semibold text-emerald-700">Top performer</div>
                    ) : null}
                  </td>
                  <td className="p-3 text-gs-text">{worker.planName}</td>
                  <td className="p-3">
                    <Badge status={worker.status === 'Active' ? 'paid' : 'pending'}>
                      {worker.status}
                    </Badge>
                  </td>
                  <td className="p-3 font-semibold text-gs-electric">{formatCurrency(worker.earnings)}</td>
                  <td className="p-3 text-gs-muted">{worker.lastActiveTime}</td>
                </tr>
              ))
            ) : (
              <tr>
                <td colSpan="7" className="p-6 text-center text-gs-muted">
                  No data available yet
                </td>
              </tr>
            )}
          </tbody>
        </table>
        {compact && filteredWorkers.length > rows.length ? (
          <div className="mt-3 text-right text-xs font-semibold text-gs-electric">
            Showing {rows.length} of {filteredWorkers.length} workers
          </div>
        ) : null}
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-gs-surface">
      <div className="admin-container flex min-h-screen">
        <aside
          className={`fixed inset-y-0 left-0 z-50 w-[240px] border-r border-gs-border bg-white px-4 py-6 shadow-sm transition-transform duration-300 md:translate-x-0 ${
            isSidebarOpen ? 'translate-x-0' : '-translate-x-full'
          }`}
        >
          <div className="mb-8 flex items-center gap-3 px-2">
            <span className="flex h-9 w-9 items-center justify-center rounded-full bg-gradient-to-br from-gs-danger to-gs-electric text-xs font-bold text-white">
              AD
            </span>
            <div>
              <div className="text-sm font-semibold text-gs-text">Admin Control</div>
              <div className="text-xs text-gs-muted">Analytics Navigation</div>
            </div>
          </div>

          <nav className="flex flex-col gap-2">
            {navItems.map((item) => (
              <NavLink
                key={item.id}
                to={item.to}
                end
                onClick={() => setIsSidebarOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                    isActive
                      ? 'border-l-4 border-gs-electric bg-blue-50 text-gs-electric'
                      : 'text-gs-muted hover:bg-gs-surface-2 hover:text-gs-text'
                  }`
                }
              >
                <span className="flex h-7 w-7 items-center justify-center rounded-md border border-gs-border bg-white text-sm">
                  {item.icon}
                </span>
                <span>{item.label}</span>
              </NavLink>
            ))}
          </nav>

          <div className="mt-8 rounded-lg border border-gs-border bg-gs-surface-2 px-3 py-3 text-xs text-gs-muted">
            Real-time updates are active for users, charts, insights, and alerts.
          </div>
        </aside>

        {isSidebarOpen ? (
          <button
            type="button"
            aria-label="Close sidebar"
            onClick={() => setIsSidebarOpen(false)}
            className="fixed inset-0 z-40 bg-black/20 md:hidden"
          />
        ) : null}

        <main className="flex-1 md:ml-[240px]">
          <div className="sticky top-0 z-30 flex items-center justify-between border-b border-gs-border bg-white px-6 py-4">
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => setIsSidebarOpen(true)}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-gs-border bg-white text-sm font-semibold text-gs-text md:hidden"
              >
                ≡
              </button>
              <span className="hidden h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-gs-danger to-gs-electric text-xs font-semibold text-white sm:flex">
                AD
              </span>
              <div>
                <div className="text-sm font-semibold text-gs-text">Admin Control Center</div>
                <div className="text-xs text-gs-muted">{sectionTitles[activeTab]}</div>
              </div>
            </div>
            <Button onClick={handleLogout} variant="secondary" size="sm">
              Logout
            </Button>
          </div>

          <div className="mx-auto max-w-[1400px] space-y-6 p-6">
            {activeTab === 'overview' ? (
              <>
                <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-6">
                  {stats.map((stat) => (
                    <MetricCard
                      key={stat.title}
                      title={stat.title}
                      value={stat.value}
                      trend={stat.trend}
                      icon={stat.icon}
                      tone={stat.tone}
                    />
                  ))}
                </div>

                <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                  <ChartShell
                    title="Worker Activity"
                    subtitle="Sessions and hours worked over the last 7 days"
                    hasData={workerActivityData.some((item) => item.hours > 0 || item.sessions > 0)}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={workerActivityData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="day" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Bar dataKey="hours" fill="#0ea5e9" radius={[8, 8, 0, 0]} name="Hours" />
                      </BarChart>
                    </ResponsiveContainer>
                  </ChartShell>

                  <ChartShell
                    title="Gig Score Trend"
                    subtitle="Average gig score movement by daily participation"
                    hasData={gigScoreTrendData.some((item) => item.score > 0)}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <LineChart data={gigScoreTrendData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="day" />
                        <YAxis domain={[0, 100]} />
                        <Tooltip />
                        <Legend />
                        <Line
                          type="monotone"
                          dataKey="score"
                          stroke="#8b5cf6"
                          strokeWidth={3}
                          dot={{ r: 4 }}
                          name="Gig Score"
                        />
                      </LineChart>
                    </ResponsiveContainer>
                  </ChartShell>

                  <ChartShell
                    title="Revenue vs Payouts"
                    subtitle="Daily incoming payments compared with claim payouts"
                    hasData={revenueVsPayoutData.some((item) => item.revenue > 0 || item.payouts > 0)}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <AreaChart data={revenueVsPayoutData}>
                        <CartesianGrid strokeDasharray="3 3" />
                        <XAxis dataKey="day" />
                        <YAxis />
                        <Tooltip />
                        <Legend />
                        <Area
                          type="monotone"
                          dataKey="revenue"
                          stroke="#10b981"
                          fill="#10b98144"
                          strokeWidth={2}
                          name="Revenue"
                        />
                        <Area
                          type="monotone"
                          dataKey="payouts"
                          stroke="#ef4444"
                          fill="#ef444433"
                          strokeWidth={2}
                          name="Payouts"
                        />
                      </AreaChart>
                    </ResponsiveContainer>
                  </ChartShell>

                  <ChartShell
                    title="Claims Distribution"
                    subtitle="Pending, approved, and rejected claims split"
                    hasData={claimsDistributionData.some((item) => item.value > 0)}
                  >
                    <ResponsiveContainer width="100%" height="100%">
                      <PieChart>
                        <Pie
                          data={claimsDistributionData}
                          dataKey="value"
                          nameKey="name"
                          innerRadius={60}
                          outerRadius={90}
                          paddingAngle={4}
                        >
                          {claimsDistributionData.map((entry, index) => (
                            <Cell key={`${entry.name}-${entry.value}`} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                          ))}
                        </Pie>
                        <Tooltip />
                        <Legend />
                      </PieChart>
                    </ResponsiveContainer>
                  </ChartShell>
                </div>

                <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
                  <div className="rounded-2xl border border-gs-border bg-white p-4 shadow-sm">
                    <div className="text-xs font-semibold uppercase tracking-[0.08em] text-gs-muted">Weekly Hours</div>
                    <div className="mt-2 text-2xl font-bold text-gs-text">
                      {workerActivityData.reduce((sum, item) => sum + item.hours, 0).toFixed(1)}h
                    </div>
                  </div>
                  <div className="rounded-2xl border border-gs-border bg-white p-4 shadow-sm">
                    <div className="text-xs font-semibold uppercase tracking-[0.08em] text-gs-muted">Average Gig Score</div>
                    <div className="mt-2 text-2xl font-bold text-gs-text">
                      {workerRows.length > 0
                        ? (workerRows.reduce((sum, worker) => sum + worker.gigScore, 0) / workerRows.length).toFixed(1)
                        : '0.0'}
                    </div>
                  </div>
                  <div className="rounded-2xl border border-gs-border bg-white p-4 shadow-sm">
                    <div className="text-xs font-semibold uppercase tracking-[0.08em] text-gs-muted">Profit vs Loss</div>
                    <div className={`mt-2 text-2xl font-bold ${totalRevenue - totalPayouts >= 0 ? 'text-emerald-700' : 'text-rose-700'}`}>
                      {formatCurrency(totalRevenue - totalPayouts)}
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-6">
                  <div className="rounded-2xl border border-gs-border bg-white p-5 shadow-sm">
                    <div className="mb-4 flex items-center justify-between">
                      <h3 className="text-sm font-semibold text-gs-text">Payments & Financial Overview</h3>
                      <div className="flex items-center gap-2">
                        <select
                          value={paymentTypeFilter}
                          onChange={(event) => setPaymentTypeFilter(event.target.value)}
                          className="rounded-lg border border-gs-border bg-white px-3 py-2 text-xs"
                        >
                          <option value="all">All Types</option>
                          <option value="plan">Plan Purchase</option>
                          <option value="claim">Claim Payout</option>
                        </select>
                        <select
                          value={paymentStatusFilter}
                          onChange={(event) => setPaymentStatusFilter(event.target.value)}
                          className="rounded-lg border border-gs-border bg-white px-3 py-2 text-xs"
                        >
                          <option value="all">All Status</option>
                          <option value="success">Success</option>
                          <option value="pending">Pending</option>
                          <option value="failed">Failed</option>
                        </select>
                      </div>
                    </div>

                    <div className="mb-4 grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                      <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 shadow-sm">
                        <div className="text-xs font-semibold uppercase tracking-[0.08em] text-emerald-700">Total Revenue 💰</div>
                        <div className="mt-2 text-xl font-bold text-emerald-700">
                          {formatCurrency(financialOverview.totalRevenue)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 shadow-sm">
                        <div className="text-xs font-semibold uppercase tracking-[0.08em] text-rose-700">Total Payouts 💸</div>
                        <div className="mt-2 text-xl font-bold text-rose-700">
                          {formatCurrency(financialOverview.totalPayouts)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-cyan-200 bg-cyan-50 p-4 shadow-sm">
                        <div className="text-xs font-semibold uppercase tracking-[0.08em] text-cyan-700">Net Profit 📊</div>
                        <div className={`mt-2 text-xl font-bold ${financialOverview.netProfit >= 0 ? 'text-cyan-700' : 'text-rose-700'}`}>
                          {formatCurrency(financialOverview.netProfit)}
                        </div>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 shadow-sm">
                        <div className="text-xs font-semibold uppercase tracking-[0.08em] text-amber-700">Pending Transactions ⏳</div>
                        <div className="mt-2 text-xl font-bold text-amber-700">
                          {financialOverview.pendingTransactions}
                        </div>
                      </div>
                    </div>

                    {filteredPaymentTransactions.length > 0 ? (
                      <div className="overflow-x-auto rounded-xl border border-gs-border">
                        <table className="w-full min-w-[920px] text-sm">
                          <thead>
                            <tr className="border-b border-gs-border bg-gs-surface">
                              <th className="p-3 text-left font-semibold text-gs-text">Transaction ID</th>
                              <th className="p-3 text-left font-semibold text-gs-text">Worker Name</th>
                              <th className="p-3 text-left font-semibold text-gs-text">Amount (₹)</th>
                              <th className="p-3 text-left font-semibold text-gs-text">Payment Type</th>
                              <th className="p-3 text-left font-semibold text-gs-text">Status</th>
                              <th className="p-3 text-left font-semibold text-gs-text">Date & Time</th>
                            </tr>
                          </thead>
                          <tbody>
                            {filteredPaymentTransactions.map((transaction) => (
                              <tr
                                key={transaction.id}
                                className="border-b border-gs-border transition-colors hover:bg-gs-surface-2"
                              >
                                <td className="p-3 font-mono text-xs text-gs-muted">{transaction.id}</td>
                                <td className="p-3 font-semibold text-gs-text">{transaction.workerName}</td>
                                <td className="p-3 font-semibold text-gs-electric">{formatCurrency(transaction.amount)}</td>
                                <td className="p-3 text-gs-text">{transaction.paymentTypeLabel}</td>
                                <td className="p-3">
                                  <Badge
                                    status={
                                      transaction.status === 'success'
                                        ? 'active'
                                        : transaction.status === 'pending'
                                        ? 'pending'
                                        : 'fraud'
                                    }
                                    label={
                                      transaction.status === 'success'
                                        ? 'Success'
                                        : transaction.status === 'pending'
                                        ? 'Pending'
                                        : 'Failed'
                                    }
                                  />
                                </td>
                                <td className="p-3">
                                  <div className="text-sm font-medium text-gs-text">
                                    {formatRelativeTime(transaction.timestamp)}
                                  </div>
                                  <div className="text-xs text-gs-muted">{formatDateTime(transaction.timestamp)}</div>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <div className="rounded-xl border border-dashed border-gs-border bg-gs-surface-2 px-3 py-10 text-center text-sm text-gs-muted">
                        No payment data available
                      </div>
                    )}
                  </div>
                </div>
              </>
            ) : null}

            {activeTab === 'alerts' ? (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.7fr_1fr]">
                <section className="rounded-2xl border border-gs-border bg-white p-5 shadow-sm">
                  <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-gs-border pb-4">
                    <div>
                      <h3 className="text-sm font-semibold text-gs-text">Alert Feed Timeline</h3>
                      <p className="text-xs text-gs-muted">
                        Real-time updates powered by localStorage sync events.
                      </p>
                    </div>
                    <div className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-semibold text-emerald-700">
                      <span className="h-2 w-2 rounded-full bg-emerald-500" />
                      Live Monitoring
                    </div>
                  </div>

                  {filteredMonitoringAlerts.length > 0 ? (
                    <div className="relative pl-8">
                      <div className="absolute bottom-0 left-3 top-0 w-px bg-gradient-to-b from-slate-300 via-slate-200 to-transparent" />
                      <div className="space-y-4">
                        {filteredMonitoringAlerts.map((alert, index) => {
                          const severityTone =
                            alert.severity === 'high'
                              ? {
                                  border: 'border-rose-300',
                                  bg: 'bg-rose-50',
                                  marker: 'bg-rose-500',
                                  severity: 'text-rose-700 bg-rose-100'
                                }
                              : alert.severity === 'medium'
                              ? {
                                  border: 'border-amber-300',
                                  bg: 'bg-amber-50',
                                  marker: 'bg-amber-500',
                                  severity: 'text-amber-700 bg-amber-100'
                                }
                              : {
                                  border: 'border-emerald-300',
                                  bg: 'bg-emerald-50',
                                  marker: 'bg-emerald-500',
                                  severity: 'text-emerald-700 bg-emerald-100'
                                }

                          const isResolved = resolvedAlertIds.includes(alert.id)
                          const isFlagged = flaggedAlertIds.includes(alert.id)
                          const isNew = Date.now() - new Date(alert.timestamp).getTime() <= 15 * 60 * 1000

                          return (
                            <motion.article
                              key={alert.id}
                              initial={{ opacity: 0, y: 14 }}
                              animate={{ opacity: 1, y: 0 }}
                              transition={{ duration: 0.25, delay: index * 0.03 }}
                              whileHover={{ y: -2 }}
                              className={`relative rounded-2xl border-l-4 border ${severityTone.border} ${severityTone.bg} p-4 shadow-sm transition`}
                            >
                              <span
                                className={`absolute -left-[29px] top-6 h-3 w-3 rounded-full ring-4 ring-white ${severityTone.marker}`}
                              />

                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-gs-muted">
                                  <span>{alert.icon}</span>
                                  <span>{alert.typeLabel}</span>
                                </div>
                                <div className="flex flex-wrap items-center gap-2">
                                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${severityTone.severity}`}>
                                    {alert.severity === 'high'
                                      ? 'High'
                                      : alert.severity === 'medium'
                                      ? 'Medium'
                                      : 'Low'}
                                  </span>
                                  {isNew ? (
                                    <span className="rounded-full bg-sky-100 px-2 py-0.5 text-[11px] font-semibold text-sky-700">
                                      NEW
                                    </span>
                                  ) : null}
                                  {alert.severity === 'high' ? (
                                    <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-semibold text-rose-700">
                                      CRITICAL
                                    </span>
                                  ) : null}
                                  {isResolved ? (
                                    <span className="rounded-full bg-emerald-100 px-2 py-0.5 text-[11px] font-semibold text-emerald-700">
                                      RESOLVED
                                    </span>
                                  ) : null}
                                  {isFlagged ? (
                                    <span className="rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-semibold text-amber-700">
                                      FLAGGED
                                    </span>
                                  ) : null}
                                </div>
                              </div>

                              <h4 className="mt-2 text-sm font-semibold text-gs-text">{alert.title}</h4>
                              <p className="mt-1 text-sm text-gs-muted">{alert.description}</p>

                              <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
                                <div className="text-xs font-medium text-gs-muted">
                                  {formatRelativeTime(alert.timestamp)}
                                </div>
                                <div className="flex flex-wrap gap-2">
                                  <button
                                    type="button"
                                    onClick={() => handleViewDetails(alert.id)}
                                    className="rounded-lg border border-gs-border bg-white px-2.5 py-1 text-xs font-semibold text-gs-text transition hover:border-gs-electric hover:text-gs-electric"
                                  >
                                    View Details
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleMarkResolved(alert.id)}
                                    disabled={isResolved}
                                    className="rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    Mark as Resolved
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleFlagForReview(alert.id)}
                                    disabled={isFlagged}
                                    className="rounded-lg border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-700 transition hover:bg-amber-100 disabled:cursor-not-allowed disabled:opacity-60"
                                  >
                                    Flag for Review
                                  </button>
                                </div>
                              </div>
                            </motion.article>
                          )
                        })}
                      </div>
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-gs-border bg-gs-surface-2 px-3 py-10 text-center text-sm text-gs-muted">
                      No alerts at the moment
                    </div>
                  )}
                </section>

                <aside className="space-y-5">
                  <div className="rounded-2xl border border-gs-border bg-white p-4 shadow-sm">
                    <h3 className="mb-3 text-sm font-semibold text-gs-text">Summary Stats</h3>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="rounded-xl border border-gs-border bg-gs-surface-2 px-3 py-3">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gs-muted">Total Alerts</div>
                        <div className="mt-1 text-xl font-bold text-gs-text">{alertSummary.totalAlerts}</div>
                      </div>
                      <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-3">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-rose-700">High Risk Alerts</div>
                        <div className="mt-1 text-xl font-bold text-rose-700">{alertSummary.highRiskAlerts}</div>
                      </div>
                      <div className="rounded-xl border border-amber-200 bg-amber-50 px-3 py-3">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-amber-700">Fraud Cases</div>
                        <div className="mt-1 text-xl font-bold text-amber-700">{alertSummary.fraudCases}</div>
                      </div>
                      <div className="rounded-xl border border-cyan-200 bg-cyan-50 px-3 py-3">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-cyan-700">Claims Today</div>
                        <div className="mt-1 text-xl font-bold text-cyan-700">{alertSummary.claimsToday}</div>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-gs-border bg-white p-4 shadow-sm">
                    <h3 className="mb-3 text-sm font-semibold text-gs-text">Filters</h3>
                    <div className="space-y-3">
                      <div>
                        <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-gs-muted">
                          Type
                        </label>
                        <select
                          value={alertTypeFilter}
                          onChange={(event) => setAlertTypeFilter(event.target.value)}
                          className="w-full rounded-lg border border-gs-border bg-white px-3 py-2 text-sm"
                        >
                          <option value="all">All Types</option>
                          <option value="risk">Risk</option>
                          <option value="fraud">Fraud</option>
                          <option value="claim">Claim</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-gs-muted">
                          Severity
                        </label>
                        <select
                          value={alertSeverityFilter}
                          onChange={(event) => setAlertSeverityFilter(event.target.value)}
                          className="w-full rounded-lg border border-gs-border bg-white px-3 py-2 text-sm"
                        >
                          <option value="all">All Severity</option>
                          <option value="high">High</option>
                          <option value="medium">Medium</option>
                          <option value="low">Low</option>
                        </select>
                      </div>

                      <div>
                        <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-gs-muted">
                          Time
                        </label>
                        <select
                          value={alertTimeFilter}
                          onChange={(event) => setAlertTimeFilter(event.target.value)}
                          className="w-full rounded-lg border border-gs-border bg-white px-3 py-2 text-sm"
                        >
                          <option value="1h">Last 1h</option>
                          <option value="24h">Last 24h</option>
                          <option value="all">All Time</option>
                        </select>
                      </div>
                    </div>
                  </div>

                  <div className="rounded-2xl border border-gs-border bg-white p-4 shadow-sm">
                    <h3 className="mb-3 text-sm font-semibold text-gs-text">Alert Insights</h3>
                    <div className="space-y-2 text-xs text-gs-text">
                      <div className="rounded-lg bg-gs-surface-2 px-3 py-2">
                        Unresolved alerts: <span className="font-semibold">{alertInsights.unresolvedCount}</span>
                      </div>
                      <div className="rounded-lg bg-rose-50 px-3 py-2 text-rose-700">
                        Critical open alerts: <span className="font-semibold">{alertInsights.criticalOpen}</span>
                      </div>
                      <div className="rounded-lg bg-amber-50 px-3 py-2 text-amber-700">
                        Flagged for review: <span className="font-semibold">{alertInsights.flaggedCount}</span>
                      </div>
                      <div className="rounded-lg bg-cyan-50 px-3 py-2 text-cyan-700">
                        Latest update: <span className="font-semibold">{alertInsights.latestTime}</span>
                      </div>
                      <div className="rounded-lg bg-slate-100 px-3 py-2 text-slate-700">
                        Latest alert: <span className="font-semibold">{alertInsights.latestTitle}</span>
                      </div>
                    </div>

                    {selectedAlert ? (
                      <div className="mt-4 rounded-xl border border-gs-border bg-gs-surface-2 p-3">
                        <div className="text-[11px] font-semibold uppercase tracking-[0.08em] text-gs-muted">Selected Alert</div>
                        <div className="mt-1 text-sm font-semibold text-gs-text">{selectedAlert.title}</div>
                        <div className="mt-1 text-xs text-gs-muted">{selectedAlert.description}</div>
                        <div className="mt-2 text-[11px] text-gs-muted">
                          {selectedAlert.typeLabel} • {formatRelativeTime(selectedAlert.timestamp)}
                        </div>
                      </div>
                    ) : null}
                  </div>
                </aside>
              </div>
            ) : null}

            {activeTab === 'workers' ? (
              <div className="space-y-4">
                <div className="rounded-2xl border border-gs-border bg-white p-4 shadow-sm">
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-4">
                    <Input
                      placeholder="Search by name, phone, city..."
                      value={searchQuery}
                      onChange={(event) => setSearchQuery(event.target.value)}
                    />
                    <select
                      value={filterArea}
                      onChange={(event) => setFilterArea(event.target.value)}
                      className="rounded-lg border border-gs-border bg-white px-3 py-2 text-sm"
                    >
                      {areaOptions.map((area) => (
                        <option key={area} value={area}>
                          {area === 'all' ? 'All Areas' : area.toUpperCase()}
                        </option>
                      ))}
                    </select>
                    <select
                      value={filterStatus}
                      onChange={(event) => setFilterStatus(event.target.value)}
                      className="rounded-lg border border-gs-border bg-white px-3 py-2 text-sm"
                    >
                      <option value="all">All Status</option>
                      <option value="active">Active</option>
                      <option value="inactive">Inactive</option>
                    </select>
                    <select
                      value={sortBy}
                      onChange={(event) => setSortBy(event.target.value)}
                      className="rounded-lg border border-gs-border bg-white px-3 py-2 text-sm"
                    >
                      <option value="gigScore">Sort by Gig Score</option>
                      <option value="earnings">Sort by Earnings</option>
                      <option value="lastActive">Sort by Last Active</option>
                      <option value="riskScore">Sort by Risk Score</option>
                      <option value="name">Sort by Name</option>
                    </select>
                  </div>
                  <div className="mt-3 text-xs text-gs-muted">{filteredWorkers.length} workers found</div>
                </div>

                <div className="rounded-2xl border border-gs-border bg-white p-4 shadow-sm">
                  {renderWorkerTable(filteredWorkers)}
                </div>
              </div>
            ) : null}

            {activeTab === 'claims' ? (
              <div className="rounded-2xl border border-gs-border bg-white p-5 shadow-sm">
                <h3 className="mb-4 text-sm font-semibold text-gs-text">Claims Monitoring</h3>
                {claimRecords.length > 0 ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] text-sm">
                      <thead>
                        <tr className="border-b border-gs-border bg-gs-surface">
                          <th className="p-3 text-left font-semibold text-gs-text">Claim ID</th>
                          <th className="p-3 text-left font-semibold text-gs-text">Worker</th>
                          <th className="p-3 text-left font-semibold text-gs-text">Disruption</th>
                          <th className="p-3 text-left font-semibold text-gs-text">Amount</th>
                          <th className="p-3 text-left font-semibold text-gs-text">Evidence (GPS)</th>
                          <th className="p-3 text-left font-semibold text-gs-text">Risk Score</th>
                          <th className="p-3 text-left font-semibold text-gs-text">Status</th>
                        </tr>
                      </thead>
                      <tbody>
                        {claimRecords.slice(0, 25).map((claim) => (
                          <tr key={claim.id} className="border-b border-gs-border hover:bg-gs-surface-2">
                            <td className="p-3 font-mono text-xs text-gs-muted">{claim.id}</td>
                            <td className="p-3 text-gs-text">{claim.workerName}</td>
                            <td className="p-3 text-gs-muted">{claim.disruption}</td>
                            <td className="p-3 font-semibold text-gs-text">{formatCurrency(claim.amount)}</td>
                            <td className="p-3 text-xs text-gs-muted">
                              {claim?.evidence?.imageData ? (
                                <div className="space-y-1">
                                  <button
                                    type="button"
                                    onClick={() =>
                                      window.open(
                                        claim.evidence.imageData,
                                        '_blank',
                                        'noopener,noreferrer'
                                      )
                                    }
                                    className="rounded border border-gs-electric px-2 py-1 text-[11px] font-semibold text-gs-electric transition hover:bg-cyan-50"
                                  >
                                    View Image
                                  </button>
                                  {claim?.evidence?.gps ? (
                                    <div>
                                      {Number(claim.evidence.gps.latitude).toFixed(4)},{' '}
                                      {Number(claim.evidence.gps.longitude).toFixed(4)}
                                    </div>
                                  ) : (
                                    <div>GPS not available</div>
                                  )}
                                </div>
                              ) : (
                                '--'
                              )}
                            </td>
                            <td className="p-3 text-gs-text">{Math.round(claim.fraudRiskScore)}%</td>
                            <td className="p-3">
                              <Badge
                                status={
                                  claim.status === 'Approved'
                                    ? 'paid'
                                    : claim.status === 'Rejected'
                                    ? 'fraud'
                                    : 'pending'
                                }
                              >
                                {claim.status}
                              </Badge>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="rounded-xl border border-dashed border-gs-border bg-gs-surface-2 px-3 py-10 text-center text-sm text-gs-muted">
                    No data available yet
                  </div>
                )}
              </div>
            ) : null}

            {activeTab === 'fraud' ? (
              <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
                <div className="rounded-2xl border border-gs-border bg-white p-5 shadow-sm">
                  <h3 className="mb-4 text-sm font-semibold text-gs-text">High Risk Workers</h3>
                  {workerRows.filter((worker) => worker.riskScore >= 70).length > 0 ? (
                    <div className="space-y-3">
                      {workerRows
                        .filter((worker) => worker.riskScore >= 70)
                        .sort((a, b) => b.riskScore - a.riskScore)
                        .slice(0, 12)
                        .map((worker) => (
                          <div
                            key={worker.id}
                            className="cursor-pointer rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 transition hover:bg-rose-100"
                            onClick={() => {
                              setSelectedWorker(worker)
                              setShowWorkerPanel(true)
                            }}
                          >
                            <div className="flex items-center justify-between">
                              <div>
                                <div className="font-semibold text-gs-text">{worker.name}</div>
                                <div className="text-xs text-gs-muted">{worker.phone} • {worker.city}</div>
                              </div>
                              <Badge status="fraud">{Math.round(worker.riskScore)}% risk</Badge>
                            </div>
                          </div>
                        ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-gs-border bg-gs-surface-2 px-3 py-10 text-center text-sm text-gs-muted">
                      No data available yet
                    </div>
                  )}
                </div>

                <div className="rounded-2xl border border-gs-border bg-white p-5 shadow-sm">
                  <h3 className="mb-4 text-sm font-semibold text-gs-text">Risk Zone Alerts</h3>
                  {aiInsights.highRiskZones.length > 0 ? (
                    <div className="space-y-3">
                      {aiInsights.highRiskZones.map((zone) => (
                        <div key={zone.zone} className="rounded-xl border border-amber-200 bg-amber-50 px-4 py-3">
                          <div className="text-sm font-semibold text-gs-text">{zone.zone}</div>
                          <div className="mt-1 text-xs text-gs-muted">
                            High risk activity detected for {zone.count} workers
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="rounded-xl border border-dashed border-gs-border bg-gs-surface-2 px-3 py-10 text-center text-sm text-gs-muted">
                      No data available yet
                    </div>
                  )}
                </div>
              </div>
            ) : null}
          </div>
        </main>
      </div>

      {showWorkerPanel && selectedWorker ? (
        <div className="fixed right-0 top-0 z-50 h-screen w-full max-w-md overflow-y-auto border-l border-gs-border bg-white shadow-2xl">
          <div className="sticky top-0 flex items-center justify-between border-b border-gs-border bg-white p-4">
            <h3 className="text-sm font-semibold text-gs-text">Worker Detail</h3>
            <button
              type="button"
              onClick={() => setShowWorkerPanel(false)}
              className="text-xl text-gs-muted hover:text-gs-text"
            >
              ✕
            </button>
          </div>

          <div className="space-y-5 p-5">
            <div className="rounded-xl border border-gs-border bg-gs-surface-2 p-4">
              <div className="text-xs text-gs-muted">Name</div>
              <div className="text-base font-semibold text-gs-text">{selectedWorker.name}</div>
              <div className="mt-2 text-xs text-gs-muted">Phone</div>
              <div className="text-sm text-gs-text">{selectedWorker.phone}</div>
              <div className="mt-2 text-xs text-gs-muted">City / Area</div>
              <div className="text-sm text-gs-text">
                {selectedWorker.city} ({String(selectedWorker.areaType || '').toUpperCase()})
              </div>
            </div>

            <div className="rounded-xl border border-gs-border bg-gs-surface-2 p-4">
              <div className="text-xs text-gs-muted">Gig Score</div>
              <div className="text-lg font-semibold text-gs-text">{selectedWorker.gigScore.toFixed(1)}</div>
              <div className="mt-2 text-xs text-gs-muted">Risk Score</div>
              <div className={`text-lg font-semibold ${selectedWorker.riskScore >= 70 ? 'text-rose-700' : 'text-gs-text'}`}>
                {Math.round(selectedWorker.riskScore)}%
              </div>
              <div className="mt-2 text-xs text-gs-muted">Plan</div>
              <div className="text-sm text-gs-text">{selectedWorker.planName}</div>
            </div>

            <div className="rounded-xl border border-gs-border bg-gs-surface-2 p-4">
              <div className="text-xs text-gs-muted">Earnings</div>
              <div className="text-lg font-semibold text-gs-electric">{formatCurrency(selectedWorker.earnings)}</div>
              <div className="mt-2 text-xs text-gs-muted">Payouts</div>
              <div className="text-sm text-gs-text">{formatCurrency(selectedWorker.payoutTotal)}</div>
              <div className="mt-2 text-xs text-gs-muted">Last Active</div>
              <div className="text-sm text-gs-text">{selectedWorker.lastActiveTime}</div>
            </div>

            <Button onClick={() => setShowWorkerPanel(false)} variant="secondary" className="w-full">
              Close
            </Button>
          </div>
        </div>
      ) : null}

      {showWorkerPanel ? (
        <div
          className="fixed inset-0 z-40 bg-black/20"
          onClick={() => setShowWorkerPanel(false)}
        />
      ) : null}
    </div>
  )
}

export default AdminDashboard
