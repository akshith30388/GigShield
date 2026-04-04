import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import GigScoreRing from '../../components/ui/GigScoreRing'
import ScoreLineChart from '../../components/charts/ScoreLineChart'
import { useDashboardStore } from '../../store/dashboardStore'
import { getScoreMessage } from '../../utils/gigScoreCalculator'

function GigScorePage() {
  const {
    gigScore = 0,
    scoreComponents = {},
    scoreHistory = []
  } = useDashboardStore()
  const [open, setOpen] = useState(false)

  const hoursScore = Number(scoreComponents?.hours || 0)
  const distanceScore = Number(scoreComponents?.distance || 0)
  const consistencyScore = Number(scoreComponents?.consistency || 0)
  const previousScore = Number(scoreHistory?.[scoreHistory.length - 2]?.score || 0)
  const trendDelta = Number((gigScore - previousScore).toFixed(1))

  const componentCards = [
    {
      label: 'Hours contribution',
      score: hoursScore,
      description: 'Up to 35 points based on weekly hours vs 42-hour target.',
      color: 'border-t-emerald-400'
    },
    {
      label: 'Distance contribution',
      score: distanceScore,
      description: 'Up to 25 points based on weekly distance vs 180 km target.',
      color: 'border-t-gs-electric'
    },
    {
      label: 'Consistency bonus',
      score: consistencyScore,
      description: 'Up to 40 points based on active days in the last 7 days.',
      color: 'border-t-gs-gold'
    }
  ]

  return (
    <motion.div
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.28, ease: 'easeOut' }}
      className="flex flex-col gap-8"
    >
      <div>
        <h1 className="font-display text-2xl font-semibold text-gs-text">Gig Score</h1>
        <p className="text-sm text-gs-muted">Your work consistency score and trend.</p>
      </div>

      <div className="sticky top-[72px] z-30 rounded-xl border-l-4 border-l-gs-electric bg-blue-50 px-5 py-3 text-sm text-gs-text">
        Formula: gigScore = consistency (max 40) + hours (max 35) + distance (max 25)
      </div>

      <div className="gs-card border-l-4 border-l-gs-electric px-6 py-6">
        <div className="grid gap-8 lg:grid-cols-[0.8fr_1.2fr]">
          <GigScoreRing score={gigScore} size={200} />
          <div className="space-y-4">
            <div className="text-xs font-semibold uppercase tracking-[0.08em] text-gs-muted">Current score</div>
            <div className="font-mono text-3xl text-gs-text">{gigScore.toFixed(1)}</div>
            <div className="text-sm text-gs-text">{getScoreMessage(gigScore)}</div>
            <div className={`text-xs font-semibold ${trendDelta >= 0 ? 'text-gs-success' : 'text-gs-danger'}`}>
              {trendDelta >= 0 ? `+${trendDelta}` : trendDelta} vs previous trend point
            </div>

            <div className="rounded-lg border border-gs-border bg-gs-surface-2 px-4 py-3 text-xs text-gs-muted">
              <div className="font-semibold">Score breakdown</div>
              <div className="mt-2 font-mono text-gs-text">
                {consistencyScore.toFixed(1)} + {hoursScore.toFixed(1)} + {distanceScore.toFixed(1)} = {gigScore.toFixed(1)}
              </div>
              <div className="mt-1">Targets: 5 active days, 42 hours/week, 180 km/week</div>
            </div>

            <button
              onClick={() => setOpen((previous) => !previous)}
              className="flex w-full items-center justify-between rounded-lg border border-gs-border bg-gs-surface-2 px-4 py-3 text-sm font-semibold text-gs-text"
            >
              What affects my score?
              <span className={`transition ${open ? 'rotate-180' : ''}`}>v</span>
            </button>

            <AnimatePresence>
              {open ? (
                <motion.div
                  initial={{ height: 0, opacity: 0 }}
                  animate={{ height: 'auto', opacity: 1 }}
                  exit={{ height: 0, opacity: 0 }}
                  className="space-y-2 overflow-hidden border-l-4 border-l-gs-electric bg-white px-4 py-3 text-sm text-gs-muted"
                >
                  <div>Consistency: points from active days in the last 7 days.</div>
                  <div>Hours: normalized against a 42-hour weekly target.</div>
                  <div>Distance: normalized against a 180 km weekly target.</div>
                </motion.div>
              ) : null}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        {componentCards.map((card) => (
          <div key={card.label} className={`gs-card border-t-4 px-5 py-5 ${card.color}`}>
            <div className="flex items-center justify-between">
              <div>
                <div className="text-sm font-semibold text-gs-text">{card.label}</div>
                <div className="mt-1 font-mono text-xl text-gs-text">{card.score.toFixed(1)}</div>
              </div>
              <GigScoreRing score={card.score} size={90} />
            </div>
            <p className="mt-3 text-xs text-gs-muted">{card.description}</p>
          </div>
        ))}
      </div>

      <div className="gs-card px-6 py-5">
        <div className="text-sm font-semibold text-gs-text">Score trend (last 7 days)</div>
        <ScoreLineChart data={scoreHistory || []} />
      </div>
    </motion.div>
  )
}

export default GigScorePage
