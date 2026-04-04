import { motion } from 'framer-motion'
import { useState } from 'react'
import Button from '../../components/ui/Button'
import ClaimDetailsModal from '../../components/ui/ClaimDetailsModal'
import { useAdminStore } from '../../store/adminStore'

function AdminClaims() {
  const { claims, approveClaim, rejectClaim } = useAdminStore()
  const [selectedClaim, setSelectedClaim] = useState(null)
  const [isModalOpen, setIsModalOpen] = useState(false)

  const handleViewClaim = (claim) => {
    setSelectedClaim(claim)
    setIsModalOpen(true)
  }

  const handleApproveClaim = async (claimId, processPayout) => {
    const result = await approveClaim(claimId, processPayout)
    if (result.success) {
      setIsModalOpen(false)
      setSelectedClaim(null)
    }
  }

  const handleRejectClaim = (claimId) => {
    const reason = prompt('Enter rejection reason:')
    if (reason) {
      rejectClaim(claimId, reason)
      setIsModalOpen(false)
      setSelectedClaim(null)
    }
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
        <h1 className="font-display text-2xl font-semibold text-gs-text">Claims management</h1>
        <p className="text-sm text-gs-muted">Filter, approve, and monitor automated claims.</p>
      </div>

      <div className="grid gap-4 md:grid-cols-4">
        {[['Total value', 'Rs 68,450'], ['Paid', 'Rs 52,800'], ['Pending', 'Rs 12,100'], ['Disputed', 'Rs 3,550']].map(
          (stat) => (
            <div key={stat[0]} className="gs-card px-5 py-4">
              <div className="text-xs text-gs-muted">{stat[0]}</div>
              <div className="font-mono text-2xl text-gs-text">{stat[1]}</div>
            </div>
          )
        )}
      </div>

      <div className="gs-card px-6 py-5">
        <div className="flex flex-wrap gap-3">
          <select className="rounded-[10px] border border-gs-border bg-gs-bg px-3 py-2 text-sm">
            <option>Status</option>
          </select>
          <input
            type="date"
            className="rounded-[10px] border border-gs-border bg-gs-bg px-3 py-2 text-sm"
          />
          <select className="rounded-[10px] border border-gs-border bg-gs-bg px-3 py-2 text-sm">
            <option>Disruption type</option>
          </select>
          <select className="rounded-[10px] border border-gs-border bg-gs-bg px-3 py-2 text-sm">
            <option>City</option>
          </select>
        </div>

        <div className="mt-5 overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-xs uppercase tracking-[0.08em] text-gs-muted">
              <tr>
                <th className="py-2">Claim ID</th>
                <th className="py-2">Worker</th>
                <th className="py-2">Disruption</th>
                <th className="py-2">Amount</th>
                <th className="py-2">Evidence</th>
                <th className="py-2">Risk Score</th>
                <th className="py-2">Status</th>
                <th className="py-2">Action</th>
              </tr>
            </thead>
            <tbody>
              {claims.map((claim) => (
                <tr key={claim.id} className="border-t border-gs-border hover:bg-gs-bg/50 transition-colors cursor-pointer">
                  <td className="py-3 font-mono text-xs text-gs-muted">{claim.id}</td>
                  <td className="py-3">{claim.workerName || claim.workerId || 'Unknown'}</td>
                  <td className="py-3">{claim.disruption}</td>
                  <td className="py-3 font-semibold text-green-500">{`₹${claim.amount?.toLocaleString() || 0}`}</td>
                  <td className="py-3">
                    {claim.evidence?.imageData ? (
                      <div className="flex items-center gap-2">
                        <img
                          src={claim.evidence.imageData}
                          alt="Evidence"
                          className="h-8 w-8 rounded border border-gs-border cursor-pointer hover:border-blue-500 transition-colors"
                          onClick={() => handleViewClaim(claim)}
                          title="Click to view full details"
                        />
                        <span className="text-xs text-gs-muted">📸</span>
                      </div>
                    ) : (
                      <span className="text-xs text-gs-muted">--</span>
                    )}
                  </td>
                  <td className="py-3">
                    <span className={`text-xs font-semibold ${claim.fraudRiskScore >= 60 ? 'text-red-500' : claim.fraudRiskScore >= 40 ? 'text-orange-500' : 'text-green-500'}`}>
                      {claim.fraudRiskScore}%
                    </span>
                  </td>
                  <td className="py-3">
                    <span className={`inline-block rounded-full px-2.5 py-1 text-xs font-semibold ${
                      claim.status === 'paid' ? 'bg-green-500/10 text-green-500' :
                      claim.status === 'approved' ? 'bg-blue-500/10 text-blue-500' :
                      claim.status === 'rejected' ? 'bg-red-500/10 text-red-500' :
                      'bg-yellow-500/10 text-yellow-500'
                    }`}>
                      {claim.status || 'pending'}
                    </span>
                  </td>
                  <td className="py-3">
                    <div className="flex gap-2">
                      {claim.status !== 'paid' && (
                        <button
                          onClick={() => handleViewClaim(claim)}
                          className="rounded bg-blue-500/10 px-2.5 py-1 text-xs font-semibold text-blue-500 hover:bg-blue-500/20 transition-colors"
                        >
                          {claim.status === 'paid' ? '✓ Paid' : 'Approve'}
                        </button>
                      )}
                      {claim.status === 'paid' && (
                        <span className="text-xs font-semibold text-green-500">✓ Completed</span>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="mt-5 flex gap-3">
          <Button variant="secondary" className="px-4 py-2 text-sm">
            Approve selected
          </Button>
          <Button variant="danger" className="px-4 py-2 text-sm">
            Flag for review
          </Button>
        </div>
      </div>

      {/* Claim Details Modal */}
      <ClaimDetailsModal
        claim={selectedClaim}
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false)
          setSelectedClaim(null)
        }}
        onApprove={handleApproveClaim}
        onReject={handleRejectClaim}
      />
    </motion.div>
  )
}

export default AdminClaims
