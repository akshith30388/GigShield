import { motion, AnimatePresence } from 'framer-motion'
import { useState } from 'react'
import Button from './Button'
import LoadingSpinner from './LoadingSpinner'

function ClaimDetailsModal({ claim, isOpen, onClose, onApprove, onReject }) {
  const [showPayoutConfirm, setShowPayoutConfirm] = useState(false)
  const [isProcessing, setIsProcessing] = useState(false)

  if (!claim) return null

  const hasImage = claim.evidence?.imageData
  const hasGPS = claim.evidence?.gps

  const handlePayoutClick = () => {
    setShowPayoutConfirm(true)
  }

  const handleConfirmPayout = async () => {
    setIsProcessing(true)
    try {
      await onApprove(claim.id, true) // true = process payout
      setShowPayoutConfirm(false)
      setTimeout(onClose, 500)
    } catch (error) {
      console.error('Payout error:', error)
    } finally {
      setIsProcessing(false)
    }
  }

  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Backdrop */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-40 bg-black/50"
          />

          {/* Modal */}
          <motion.div
            initial={{ opacity: 0, scale: 0.95, y: 20 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.95, y: 20 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 z-50 flex items-center justify-center p-4"
          >
            <div className="relative w-full max-w-2xl rounded-2xl bg-gs-card shadow-2xl">
              {/* Header */}
              <div className="border-b border-gs-border bg-gradient-to-r from-gs-bg to-gs-bg/50 px-6 py-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h2 className="text-xl font-semibold text-gs-text">Claim Details</h2>
                    <p className="mt-1 font-mono text-sm text-gs-muted">{claim.id}</p>
                  </div>
                  <button
                    onClick={onClose}
                    className="text-gs-muted hover:text-gs-text transition-colors text-2xl"
                  >
                    ×
                  </button>
                </div>
              </div>

              {/* Content */}
              <div className="max-h-[70vh] overflow-y-auto p-6">
                <div className="grid grid-cols-2 gap-6">
                  {/* Left: Claim Info */}
                  <div className="space-y-4">
                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-gs-muted">
                        Worker
                      </p>
                      <p className="mt-1 text-sm text-gs-text">{claim.workerName}</p>
                      <p className="text-xs text-gs-muted">{claim.workerPhone}</p>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-gs-muted">
                        Disruption
                      </p>
                      <p className="mt-1 text-sm text-gs-text">{claim.disruption}</p>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-gs-muted">
                          Amount
                        </p>
                        <p className="mt-1 text-lg font-bold text-green-500">
                          ₹{claim.amount?.toLocaleString() || 0}
                        </p>
                      </div>
                      <div>
                        <p className="text-xs font-semibold uppercase tracking-wider text-gs-muted">
                          Risk Score
                        </p>
                        <p className="mt-1 text-lg font-bold text-orange-500">
                          {claim.fraudRiskScore}%
                        </p>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-gs-muted">
                        Status
                      </p>
                      <div className="mt-1 inline-block rounded-full bg-blue-500/10 px-3 py-1">
                        <span className="text-xs font-semibold uppercase text-blue-500">
                          {claim.status}
                        </span>
                      </div>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-gs-muted">
                        Date
                      </p>
                      <p className="mt-1 text-sm text-gs-text">
                        {new Date(claim.timestamp).toLocaleDateString()} at{' '}
                        {new Date(claim.timestamp).toLocaleTimeString()}
                      </p>
                    </div>

                    <div>
                      <p className="text-xs font-semibold uppercase tracking-wider text-gs-muted">
                        Location
                      </p>
                      <p className="mt-1 text-sm text-gs-text">{claim.zone}</p>
                    </div>
                  </div>

                  {/* Right: Evidence */}
                  <div className="space-y-4">
                    {hasImage ? (
                      <div className="rounded-lg bg-gs-bg p-3">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gs-muted">
                          📸 Evidence Image
                        </p>
                        <img
                          src={claim.evidence.imageData}
                          alt="Claim evidence"
                          className="w-full rounded-md border border-gs-border"
                        />
                        {claim.evidence.fileName && (
                          <p className="mt-2 text-xs text-gs-muted">
                            File: {claim.evidence.fileName}
                          </p>
                        )}
                      </div>
                    ) : (
                      <div className="rounded-lg bg-gs-bg p-6 text-center">
                        <p className="text-xs text-gs-muted">No image evidence</p>
                      </div>
                    )}

                    {hasGPS && (
                      <div className="rounded-lg bg-gs-bg p-3">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-gs-muted">
                          📍 GPS Location
                        </p>
                        <div className="space-y-1 text-xs text-gs-text">
                          <p>
                            <span className="font-semibold text-gs-muted">Latitude:</span>{' '}
                            {claim.evidence.gps.latitude?.toFixed(6)}
                          </p>
                          <p>
                            <span className="font-semibold text-gs-muted">Longitude:</span>{' '}
                            {claim.evidence.gps.longitude?.toFixed(6)}
                          </p>
                          {claim.evidence.gps.accuracy && (
                            <p>
                              <span className="font-semibold text-gs-muted">Accuracy:</span>{' '}
                              ±{claim.evidence.gps.accuracy.toFixed(2)}m
                            </p>
                          )}
                          <p className="mt-2">
                            <a
                              href={`https://maps.google.com/?q=${claim.evidence.gps.latitude},${claim.evidence.gps.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-blue-500 hover:underline"
                            >
                              View on Google Maps
                            </a>
                          </p>
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Footer - Actions */}
              <div className="border-t border-gs-border bg-gs-bg/50 px-6 py-4">
                <div className="flex flex-wrap gap-3">
                  <Button
                    onClick={handlePayoutClick}
                    disabled={claim.status === 'paid' || isProcessing}
                    className="flex-1"
                  >
                    {isProcessing ? (
                      <div className="flex items-center justify-center gap-2">
                        <LoadingSpinner size="sm" />
                        Processing...
                      </div>
                    ) : claim.status === 'paid' ? (
                      '✓ Already Paid'
                    ) : (
                      '💰 Approve & Payout'
                    )}
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={() => onReject(claim.id)}
                    className="flex-1"
                  >
                    Reject
                  </Button>
                  <Button
                    variant="secondary"
                    onClick={onClose}
                    className="flex-1"
                  >
                    Close
                  </Button>
                </div>
              </div>
            </div>

            {/* Payout Confirmation Modal */}
            {showPayoutConfirm && (
              <motion.div
                initial={{ opacity: 0, scale: 0.95 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className="absolute inset-0 z-10 flex items-center justify-center"
              >
                <div className="rounded-xl bg-gs-card p-6 shadow-xl">
                  <h3 className="text-lg font-semibold text-gs-text">Confirm Payout</h3>
                  <p className="mt-2 text-sm text-gs-muted">
                    Process payout of <span className="font-bold text-green-500">₹{claim.amount?.toLocaleString()}</span> to {claim.workerName}?
                  </p>
                  <div className="mt-4 flex gap-3">
                    <Button
                      onClick={handleConfirmPayout}
                      disabled={isProcessing}
                      className="flex-1"
                    >
                      {isProcessing ? 'Processing...' : 'Confirm Payout'}
                    </Button>
                    <Button
                      variant="secondary"
                      onClick={() => setShowPayoutConfirm(false)}
                      disabled={isProcessing}
                      className="flex-1"
                    >
                      Cancel
                    </Button>
                  </div>
                </div>
              </motion.div>
            )}
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

export default ClaimDetailsModal
