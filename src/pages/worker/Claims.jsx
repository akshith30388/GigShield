import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import Badge from '../../components/ui/Badge'
import { useDashboardStore } from '../../store/dashboardStore'
import { formatCurrency, formatDate } from '../../utils/formatters'

function Claims() {
  const { claims = [], submitClaim, loading, error } = useDashboardStore()
  const [amount, setAmount] = useState('')
  const [reason, setReason] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [formError, setFormError] = useState('')

  const summary = useMemo(() => {
    const safeClaims = claims || []
    const pending = safeClaims.filter(
      (claim) => String(claim?.status || '').toLowerCase() === 'pending'
    ).length
    const paid = safeClaims.filter(
      (claim) => String(claim?.status || '').toLowerCase() === 'paid'
    ).length
    const totalAmount = safeClaims.reduce((sum, claim) => sum + Number(claim?.amount || 0), 0)

    return {
      pending,
      paid,
      totalAmount
    }
  }, [claims])

  const handleSubmit = async (event) => {
    event.preventDefault()

    const parsedAmount = Number(amount)
    const safeReason = String(reason || '').trim()

    if (!Number.isFinite(parsedAmount) || parsedAmount <= 0) {
      setFormError('Please enter a valid claim amount greater than 0.')
      return
    }

    if (!safeReason) {
      setFormError('Please provide a reason for your claim.')
      return
    }

    setFormError('')
    setSubmitting(true)

    const result = await submitClaim({ amount: parsedAmount, reason: safeReason })
    setSubmitting(false)

    if (result?.success) {
      setAmount('')
      setReason('')
      return
    }

    setFormError(result?.message || 'Unable to submit claim right now. Please try again.')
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
        <h1 className="font-display text-2xl font-semibold text-gs-text">Claims</h1>
        <p className="text-sm text-gs-muted">Submit and track disruption claims instantly.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <div className="gs-card px-5 py-4">
          <div className="text-xs text-gs-muted">Total claims</div>
          <div className="font-mono text-2xl text-gs-text">{claims?.length || 0}</div>
        </div>
        <div className="gs-card px-5 py-4">
          <div className="text-xs text-gs-muted">Pending</div>
          <div className="font-mono text-2xl text-gs-warning">{summary.pending}</div>
        </div>
        <div className="gs-card px-5 py-4">
          <div className="text-xs text-gs-muted">Claimed amount</div>
          <div className="font-mono text-2xl text-gs-electric">{formatCurrency(summary.totalAmount)}</div>
        </div>
      </div>

      <div className="gs-card px-6 py-5">
        <div className="mb-4 text-sm font-semibold text-gs-text">Submit claim</div>
        <form onSubmit={handleSubmit} className="grid gap-4 md:grid-cols-[0.5fr_1fr_auto]">
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-gs-muted">
              Amount
            </label>
            <input
              type="number"
              min="1"
              step="1"
              value={amount}
              onChange={(event) => setAmount(event.target.value)}
              className="w-full rounded-lg border border-gs-border bg-white px-3 py-2 text-sm text-gs-text outline-none transition focus:border-gs-electric"
              placeholder="e.g. 500"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold uppercase tracking-[0.08em] text-gs-muted">
              Reason
            </label>
            <input
              type="text"
              value={reason}
              onChange={(event) => setReason(event.target.value)}
              className="w-full rounded-lg border border-gs-border bg-white px-3 py-2 text-sm text-gs-text outline-none transition focus:border-gs-electric"
              placeholder="e.g. heavy rain disrupted deliveries"
            />
          </div>
          <button
            type="submit"
            disabled={submitting}
            className="self-end rounded-lg bg-gs-electric px-4 py-2 text-sm font-semibold text-white transition hover:opacity-90 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {submitting ? 'Submitting...' : 'Submit Claim'}
          </button>
        </form>

        {(formError || error) && (
          <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs text-gs-danger">
            {formError || error}
          </div>
        )}
      </div>

      <div className="gs-card px-6 py-5">
        <div className="mb-4 text-sm font-semibold text-gs-text">Claim history</div>

        {loading ? (
          <div className="text-sm text-gs-muted">Loading claims...</div>
        ) : claims?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="text-xs uppercase tracking-[0.08em] text-gs-muted">
                <tr>
                  <th className="py-2">Claim ID</th>
                  <th className="py-2">Date</th>
                  <th className="py-2">Reason</th>
                  <th className="py-2">Amount</th>
                  <th className="py-2">Status</th>
                </tr>
              </thead>
              <tbody>
                {(claims || []).map((claim) => {
                  const statusText = String(claim?.status || 'Pending')
                  const statusLower = statusText.toLowerCase()
                  const badgeStatus =
                    statusLower === 'paid'
                      ? 'paid'
                      : statusLower.includes('fraud')
                      ? 'fraud'
                      : 'pending'

                  return (
                    <tr key={claim?.id || `${claim?.date}-${claim?.reason}`} className="border-t border-gs-border">
                      <td className="py-3 font-mono text-xs text-gs-muted">{claim?.id || '--'}</td>
                      <td className="py-3">{formatDate(claim?.date)}</td>
                      <td className="py-3 text-gs-text">{claim?.reason || '--'}</td>
                      <td className="py-3 font-mono">{formatCurrency(claim?.amount || 0)}</td>
                      <td className="py-3">
                        <Badge status={badgeStatus} label={statusText} />
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="rounded-lg border border-dashed border-gs-border bg-gs-surface-2 px-4 py-6 text-center text-sm text-gs-muted">
            No claims submitted yet. Use the form above to create your first claim.
          </div>
        )}
      </div>
    </motion.div>
  )
}

export default Claims
