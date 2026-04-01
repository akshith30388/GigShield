import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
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
    generateRiskAlert
  } = useDashboardStore()
  const [isGenerating, setIsGenerating] = useState(false)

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

              return (
                <div
                  key={alert?.id || `${alert?.zone}-${alert?.date}`}
                  className="rounded-lg border border-gs-border bg-white px-4 py-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                      <div className="text-sm font-semibold text-gs-text">{alert?.zone || '--'}</div>
                      <div className="text-xs text-gs-muted">{formatDate(alert?.date)}</div>
                    </div>
                    <Badge status={badgeStatus} label={severity} />
                  </div>
                  <div className="mt-2 text-sm text-gs-text">{alert?.message || '--'}</div>
                  <div className="mt-1 text-xs text-gs-muted">Action: {alert?.action || '--'}</div>
                </div>
              )
            })}
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-gs-border bg-gs-surface-2 px-4 py-6 text-center text-sm text-gs-muted">
            No alerts logged yet. Generate a random alert to test risk logging.
          </div>
        )}
      </div>
    </motion.div>
  )
}

export default Alerts
