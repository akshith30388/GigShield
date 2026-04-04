import { useMemo, useState } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import Badge from '../../components/ui/Badge'
import { useDashboardStore } from '../../store/dashboardStore'
import { formatDate } from '../../utils/formatters'

const zonePositionMap = {
  'Hitech City': 'left-[68%] top-[26%]',
  Gachibowli: 'left-[48%] top-[40%]',
  Madhapur: 'left-[62%] top-[48%]',
  Kondapur: 'left-[36%] top-[56%]',
  Kukatpally: 'left-[22%] top-[34%]'
}

function Alerts() {
  const {
    alerts = [],
    risk = {},
    riskZones = [],
    riskScore = 0,
    worker = {},
    generateRiskAlert
  } = useDashboardStore()
  const [isGenerating, setIsGenerating] = useState(false)
  const [selectedAlert, setSelectedAlert] = useState(null)
  const [alertStatus, setAlertStatus] = useState({})

  const zoneStats = useMemo(() => {
    const safeZones = riskZones || []
    return {
      high: safeZones.filter((zone) => String(zone?.level || '').toLowerCase() === 'high').length,
      medium: safeZones.filter((zone) => String(zone?.level || '').toLowerCase() === 'medium').length,
      low: safeZones.filter((zone) => String(zone?.level || '').toLowerCase() === 'low').length
    }
  }, [riskZones])

  const handleGenerateAlert = async () => {
    setIsGenerating(true)
    await generateRiskAlert()
    setIsGenerating(false)
  }

  const handleMarkResolved = (alertId) => {
    setAlertStatus((prev) => ({
      ...prev,
      [alertId]: 'RESOLVED'
    }))
  }

  const handleFlagForReview = (alertId) => {
    setAlertStatus((prev) => ({
      ...prev,
      [alertId]: 'FLAGGED'
    }))
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className="flex flex-col gap-8"
    >
      <div>
        <h1 className="font-display text-2xl font-semibold text-gs-text">Risk Alerts</h1>
        <p className="text-sm text-gs-muted">Zone-level disruption monitoring with local alert logs.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        <div className="gs-card px-5 py-4">
          <div className="text-xs text-gs-muted">Weather</div>
          <div className="font-mono text-2xl text-gs-text">{risk?.weather || 'Clear'}</div>
        </div>
        <div className="gs-card px-5 py-4">
          <div className="text-xs text-gs-muted">AQI</div>
          <div className="font-mono text-2xl text-gs-text">{risk?.aqi || '--'}</div>
        </div>
        <div className="gs-card px-5 py-4">
          <div className="text-xs text-gs-muted">Active logs</div>
          <div className="font-mono text-2xl text-gs-text">{alerts?.length || 0}</div>
        </div>
        <button
          onClick={handleGenerateAlert}
          disabled={isGenerating}
          className="gs-card px-5 py-4 text-left transition hover:border-gs-electric disabled:cursor-not-allowed disabled:opacity-70"
        >
          <div className="text-xs text-gs-muted">Action</div>
          <div className="mt-1 text-sm font-semibold text-gs-electric">
            {isGenerating ? 'Generating alert...' : 'Generate random alert'}
          </div>
        </button>
      </div>

      <div className="gs-card px-6 py-5">
        <div className="mb-4 flex items-center justify-between">
          <div className="text-sm font-semibold text-gs-text">Risk Zone Map (Demo)</div>
          <div className="text-xs text-gs-muted">Live placeholder view</div>
        </div>

        <div className="relative h-72 overflow-hidden rounded-xl border border-gs-border bg-gradient-to-br from-sky-100 via-cyan-50 to-emerald-50">
          <div className="pointer-events-none absolute inset-0 opacity-40 [background-image:radial-gradient(circle_at_1px_1px,#0f172a14_1px,transparent_0)] [background-size:14px_14px]" />

          {(riskZones || []).map((zone) => {
            const level = String(zone?.level || 'Medium').toLowerCase()
            const colorClass =
              level === 'high'
                ? 'border-red-400 bg-red-100 text-red-700'
                : level === 'medium'
                ? 'border-orange-300 bg-orange-100 text-orange-700'
                : 'border-emerald-300 bg-emerald-100 text-emerald-700'

            return (
              <div
                key={zone?.id || zone?.name}
                className={`absolute ${zonePositionMap[zone?.name] || 'left-1/2 top-1/2'} -translate-x-1/2 -translate-y-1/2 rounded-lg border px-3 py-2 text-xs font-semibold shadow-sm ${colorClass}`}
              >
                {zone?.name} ({zone?.level})
              </div>
            )
          })}
        </div>

        <div className="mt-4 grid gap-3 md:grid-cols-3">
          <div className="rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            High-risk zones: {zoneStats.high}
          </div>
          <div className="rounded-lg border border-orange-200 bg-orange-50 px-3 py-2 text-sm text-orange-700">
            Medium-risk zones: {zoneStats.medium}
          </div>
          <div className="rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">
            Low-risk zones: {zoneStats.low}
          </div>
        </div>
      </div>

      <div className="gs-card px-6 py-5">
        <div className="mb-4 text-sm font-semibold text-gs-text">Alert Log</div>

        {alerts?.length ? (
          <div className="space-y-3">
            {(alerts || []).map((alert) => {
              const severity = String(alert?.severity || 'Medium')
              const severityLower = severity.toLowerCase()
              const badgeStatus =
                severityLower === 'high'
                  ? 'fraud'
                  : severityLower === 'medium'
                  ? 'pending'
                  : 'active'
              const status = alertStatus[alert?.id] || null

              return (
                <motion.div
                  key={alert?.id || `${alert?.zone}-${alert?.date}`}
                  layout
                  className="rounded-lg border border-gs-border bg-white px-4 py-3"
                >
                  <div className="flex flex-col gap-3">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex items-center gap-2">
                          <div className="text-sm font-semibold text-gs-text">{alert?.zone || '--'}</div>
                          {status && (
                            <Badge
                              status={status === 'RESOLVED' ? 'success' : 'warning'}
                              label={status}
                            />
                          )}
                        </div>
                        <div className="text-xs text-gs-muted">{formatDate(alert?.date)}</div>
                      </div>
                      <Badge status={badgeStatus} label={severity} />
                    </div>
                    <div className="text-sm text-gs-text">{alert?.message || '--'}</div>
                    <div className="text-xs text-gs-muted">Action: {alert?.action || '--'}</div>
                    <div className="flex gap-2 pt-2">
                      <button
                        onClick={() => setSelectedAlert(alert)}
                        className="inline-flex items-center rounded-lg border border-gs-border bg-gs-surface-2 px-3 py-1.5 text-xs font-medium text-gs-text transition hover:border-gs-electric hover:bg-gs-surface"
                      >
                        View Details
                      </button>
                      {status !== 'RESOLVED' && (
                        <button
                          onClick={() => handleMarkResolved(alert?.id)}
                          className="inline-flex items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-medium text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-100"
                        >
                          Mark as Resolved
                        </button>
                      )}
                      {status !== 'FLAGGED' && (
                        <button
                          onClick={() => handleFlagForReview(alert?.id)}
                          className="inline-flex items-center rounded-lg border border-orange-200 bg-orange-50 px-3 py-1.5 text-xs font-medium text-orange-700 transition hover:border-orange-300 hover:bg-orange-100"
                        >
                          Flag for Review
                        </button>
                      )}
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-gs-border bg-gs-surface-2 px-4 py-6 text-center text-sm text-gs-muted">
            No alerts logged yet. Generate a random alert to test risk logging.
          </div>
        )}
      </div>

      {/* Alert Details Modal */}
      <AnimatePresence>
        {selectedAlert && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4"
            onClick={() => setSelectedAlert(null)}
          >
            <motion.div
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              onClick={(e) => e.stopPropagation()}
              className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl border border-gs-border bg-white p-6 shadow-xl"
            >
              {/* Header */}
              <div className="mb-6 flex items-start justify-between">
                <div>
                  <h2 className="text-lg font-semibold text-gs-text">🛡️ Fraud Alert Details</h2>
                  <p className="mt-1 text-sm text-gs-muted">
                    High-risk activity detected - {formatDate(selectedAlert?.date)}
                  </p>
                </div>
                <button
                  onClick={() => setSelectedAlert(null)}
                  className="text-2xl text-gs-muted transition hover:text-gs-text"
                >
                  ×
                </button>
              </div>

              {/* Status Badges */}
              <div className="mb-6 flex flex-wrap gap-2">
                <Badge status="fraud" label="Fraud" />
                <Badge status="fraud" label="High" />
                <Badge status="default" label={alertStatus[selectedAlert?.id] || 'CRITICAL'} />
                {alertStatus[selectedAlert?.id] === 'RESOLVED' && (
                  <Badge status="success" label="RESOLVED" />
                )}
                {alertStatus[selectedAlert?.id] === 'FLAGGED' && (
                  <Badge status="warning" label="FLAGGED" />
                )}
              </div>

              {/* Alerts & Monitoring Section */}
              <div className="mb-6 rounded-lg border border-gs-border bg-gs-surface-2 p-4">
                <h3 className="mb-4 font-semibold text-gs-text">Alerts & Monitoring</h3>

                {/* Worker Information */}
                <div className="space-y-4">
                  {/* Worker Detail Card */}
                  <div className="rounded-lg border border-gs-border bg-white p-4">
                    <div className="grid gap-4 md:grid-cols-2">
                      <div>
                        <div className="text-xs text-gs-muted">Worker Name</div>
                        <div className="mt-1 text-sm font-semibold text-gs-text">
                          {worker?.name || 'Nivesh'} in {selectedAlert?.zone || 'Hitech City'}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-gs-muted">Phone</div>
                        <div className="mt-1 text-sm font-semibold text-gs-text">{worker?.phone || '+91-XXXX-XXXX'}</div>
                      </div>
                      <div>
                        <div className="text-xs text-gs-muted">Location</div>
                        <div className="mt-1 text-sm font-semibold text-gs-text">
                          {worker?.area || 'JNTU'}, {worker?.city || 'Hyderabad'}
                        </div>
                      </div>
                      <div>
                        <div className="text-xs text-gs-muted">Area Type</div>
                        <div className="mt-1 text-sm font-semibold text-gs-text">
                          {worker?.areaType || 'Urban'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Risk Information Card */}
                  <div className="rounded-lg border border-red-200 bg-red-50 p-4">
                    <div className="mb-3 flex items-center justify-between">
                      <h4 className="font-semibold text-red-900">Risk Assessment</h4>
                      <span className="inline-block rounded-full bg-red-100 px-3 py-1 text-xl font-bold text-red-700">
                        {riskScore}%
                      </span>
                    </div>
                    <p className="text-sm text-red-800">
                      {worker?.name || 'Nivesh'} is marked at {riskScore}% risk score based on current activity and zone conditions.
                    </p>
                  </div>

                  {/* Alert Trigger Details */}
                  <div className="rounded-lg border border-orange-200 bg-orange-50 p-4">
                    <h4 className="mb-2 font-semibold text-orange-900">Alert Trigger</h4>
                    <div className="space-y-2 text-sm text-orange-800">
                      <p>
                        <span className="font-semibold">Zone:</span> {selectedAlert?.zone || '--'}
                      </p>
                      <p>
                        <span className="font-semibold">Severity:</span> {selectedAlert?.severity || 'Medium'}
                      </p>
                      <p>
                        <span className="font-semibold">Message:</span> {selectedAlert?.message || '--'}
                      </p>
                      <p>
                        <span className="font-semibold">Recommended Action:</span> {selectedAlert?.action || '--'}
                      </p>
                    </div>
                  </div>

                  {/* Risk Metrics */}
                  <div className="grid gap-3 md:grid-cols-2">
                    <div className="rounded-lg border border-gs-border bg-white p-3">
                      <div className="text-xs text-gs-muted">Weather Condition</div>
                      <div className="mt-1 text-sm font-semibold text-gs-text">{risk?.weather || 'Clear'}</div>
                    </div>
                    <div className="rounded-lg border border-gs-border bg-white p-3">
                      <div className="text-xs text-gs-muted">Air Quality Index</div>
                      <div className="mt-1 text-sm font-semibold text-gs-text">{risk?.aqi || 'Moderate'}</div>
                    </div>
                  </div>

                  {/* Timeline */}
                  <div className="rounded-lg border border-gs-border bg-white p-4">
                    <h4 className="mb-3 font-semibold text-gs-text">Timeline</h4>
                    <div className="space-y-2 text-sm text-gs-muted">
                      <div className="flex items-center gap-2">
                        <span className="inline-block h-2 w-2 rounded-full bg-red-500"></span>
                        Alert triggered {formatDate(selectedAlert?.date)}
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="inline-block h-2 w-2 rounded-full bg-yellow-500"></span>
                        Worker notified immediately
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="inline-block h-2 w-2 rounded-full bg-blue-500"></span>
                        Admin dashboard updated
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="flex gap-3 pt-4">
                {alertStatus[selectedAlert?.id] !== 'RESOLVED' && (
                  <button
                    onClick={() => {
                      handleMarkResolved(selectedAlert?.id)
                      setSelectedAlert(null)
                    }}
                    className="flex-1 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2 font-medium text-emerald-700 transition hover:border-emerald-300 hover:bg-emerald-100"
                  >
                    ✓ Mark as Resolved
                  </button>
                )}
                {alertStatus[selectedAlert?.id] !== 'FLAGGED' && (
                  <button
                    onClick={() => {
                      handleFlagForReview(selectedAlert?.id)
                      setSelectedAlert(null)
                    }}
                    className="flex-1 rounded-lg border border-orange-200 bg-orange-50 px-4 py-2 font-medium text-orange-700 transition hover:border-orange-300 hover:bg-orange-100"
                  >
                    🚩 Flag for Review
                  </button>
                )}
                <button
                  onClick={() => setSelectedAlert(null)}
                  className="flex-1 rounded-lg border border-gs-border bg-gs-surface-2 px-4 py-2 font-medium text-gs-text transition hover:border-gs-electric hover:bg-gs-surface"
                >
                  Close
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  )
}

export default Alerts
