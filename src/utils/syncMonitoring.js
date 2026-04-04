/**
 * SYNC MONITORING & DEBUGGING UTILITIES
 * Provides real-time sync status, audit trail, and health metrics
 */

import { useEffect, useState } from 'react'
import { useStrictSync } from './strictSync'

/**
 * Hook: Monitor sync health in real-time
 */
export const useSyncMonitor = () => {
  const [syncStatus, setSyncStatus] = useState({
    totalTransactions: 0,
    committed: 0,
    failed: 0,
    pending: 0,
    pendingSyncs: 0,
    successRate: 'N/A',
    lastUpdate: null
  })

  const [auditTrail, setAuditTrail] = useState([])

  const updateStatus = () => {
    try {
      const status = useStrictSync.getSyncStatus()
      setSyncStatus({
        ...status,
        lastUpdate: new Date().toISOString()
      })

      const trail = useStrictSync.getAuditTrail(10)
      setAuditTrail(trail)
    } catch (error) {
      console.error('Failed to update sync status:', error)
    }
  }

  useEffect(() => {
    updateStatus()
    const interval = setInterval(updateStatus, 5000) // Update every 5 seconds

    return () => clearInterval(interval)
  }, [])

  return { syncStatus, auditTrail, refresh: updateStatus }
}

/**
 * Component: Sync Status Badge (can be placed in top bar)
 */
export const SyncStatusBadge = ({ compact = true }) => {
  const { syncStatus, auditTrail } = useSyncMonitor()

  const isHealthy = syncStatus.successRate && syncStatus.successRate.includes('100')
  const hasWarnings = syncStatus.pending > 0 || syncStatus.failed > 0

  if (compact) {
    return (
      <div
        style={{
          padding: '4px 12px',
          borderRadius: '20px',
          fontSize: '12px',
          fontWeight: 'bold',
          backgroundColor: isHealthy ? '#10B981' : hasWarnings ? '#F59E0B' : '#EF4444',
          color: 'white',
          display: 'flex',
          alignItems: 'center',
          gap: '6px'
        }}
      >
        <span style={{ width: '8px', height: '8px', borderRadius: '50%', display: 'inline-block', backgroundColor: 'currentColor' }}></span>
        Sync {isHealthy ? 'OK' : hasWarnings ? 'Warning' : 'Error'}
      </div>
    )
  }

  return (
    <div style={{ padding: '16px', backgroundColor: '#F9FAFB', borderRadius: '8px', border: '1px solid #E5E7EB' }}>
      <div style={{ fontSize: '14px', fontWeight: 'bold', marginBottom: '12px' }}>
        🔄 Sync Status
      </div>

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px', fontSize: '13px' }}>
        <div>
          <div style={{ color: '#6B7280', marginBottom: '4px' }}>Committed</div>
          <div style={{ fontSize: '18px', fontWeight: 'bold', color: '#10B981' }}>
            {syncStatus.committed}/{syncStatus.totalTransactions}
          </div>
        </div>

        <div>
          <div style={{ color: '#6B7280', marginBottom: '4px' }}>Success Rate</div>
          <div style={{ fontSize: '18px', fontWeight: 'bold', color: isHealthy ? '#10B981' : '#F59E0B' }}>
            {syncStatus.successRate}
          </div>
        </div>

        <div>
          <div style={{ color: '#6B7280', marginBottom: '4px' }}>Pending</div>
          <div style={{ fontSize: '14px', color: '#F59E0B' }}>
            {syncStatus.pending} transaction(s)
          </div>
        </div>

        <div>
          <div style={{ color: '#6B7280', marginBottom: '4px' }}>Failed</div>
          <div style={{ fontSize: '14px', color: '#EF4444' }}>
            {syncStatus.failed} transaction(s)
          </div>
        </div>
      </div>

      <div style={{ marginTop: '12px', fontSize: '12px', color: '#6B7280' }}>
        Last update: {syncStatus.lastUpdate ? new Date(syncStatus.lastUpdate).toLocaleTimeString() : 'N/A'}
      </div>
    </div>
  )
}

/**
 * Component: Audit Trail Inspector (for debugging)
 */
export const AuditTrailInspector = ({ maxItems = 15 }) => {
  const { auditTrail, refresh } = useSyncMonitor()

  const getStatusColor = (status) => {
    switch (status) {
      case 'committed':
        return '#10B981'
      case 'failed':
        return '#EF4444'
      case 'pending':
        return '#F59E0B'
      default:
        return '#6B7280'
    }
  }

  const getStatusIcon = (status) => {
    switch (status) {
      case 'committed':
        return '✓'
      case 'failed':
        return '✗'
      case 'pending':
        return '⏳'
      default:
        return '•'
    }
  }

  return (
    <div style={{ padding: '16px', backgroundColor: '#F9FAFB', borderRadius: '8px', border: '1px solid #E5E7EB', marginTop: '16px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '12px' }}>
        <div style={{ fontSize: '14px', fontWeight: 'bold' }}>📋 Transaction Audit Trail</div>
        <button
          onClick={refresh}
          style={{
            padding: '4px 12px',
            fontSize: '12px',
            backgroundColor: '#3B82F6',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: 'pointer'
          }}
        >
          Refresh
        </button>
      </div>

      <div style={{ maxHeight: '300px', overflowY: 'auto', fontSize: '12px' }}>
        {auditTrail.length === 0 ? (
          <div style={{ color: '#9CA3AF', padding: '12px', textAlign: 'center' }}>
            No transactions yet
          </div>
        ) : (
          <div>
            {auditTrail.map((txn, idx) => (
              <div
                key={txn.id}
                style={{
                  padding: '8px 12px',
                  borderBottom: '1px solid #E5E7EB',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '12px',
                  backgroundColor: idx % 2 === 0 ? 'white' : '#F3F4F6'
                }}
              >
                <span
                  style={{
                    width: '24px',
                    height: '24px',
                    borderRadius: '50%',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    backgroundColor: getStatusColor(txn.status),
                    color: 'white',
                    fontWeight: 'bold',
                    flexShrink: 0
                  }}
                >
                  {getStatusIcon(txn.status)}
                </span>

                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 'bold', color: '#1F2937' }}>
                    {txn.operation}
                    {txn.retryCount > 0 && ` (Retry ${txn.retryCount})`}
                  </div>
                  <div style={{ color: '#6B7280', fontSize: '11px', marginTop: '2px' }}>
                    {new Date(txn.createdAt).toLocaleTimeString()}
                  </div>
                </div>

                <div
                  style={{
                    padding: '2px 8px',
                    backgroundColor: getStatusColor(txn.status),
                    color: 'white',
                    borderRadius: '4px',
                    fontSize: '11px',
                    fontWeight: 'bold'
                  }}
                >
                  {txn.status}
                </div>

                {txn.error && (
                  <div style={{ color: '#EF4444', fontSize: '11px', marginTop: '4px' }}>
                    Error: {txn.error}
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

/**
 * Utility: Get sync diagnostics object
 */
export const getSyncDiagnostics = () => {
  return {
    status: useStrictSync.getSyncStatus(),
    auditTrail: useStrictSync.getAuditTrail(50),
    timestamp: new Date().toISOString()
  }
}

/**
 * Utility: Export diagnostic report as JSON
 */
export const exportSyncReport = () => {
  const diagnostics = getSyncDiagnostics()
  const report = JSON.stringify(diagnostics, null, 2)

  // Create blob and download
  const blob = new Blob([report], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `gigshield-sync-report-${Date.now()}.json`
  a.click()

  URL.revokeObjectURL(url)
}

/**
 * Utility: Console logger for sync debugging
 */
export const syncLogger = {
  logTransaction: (txn) => {
    console.group(`[SYNC TXN] ${txn.operation}`)
    console.log('ID:', txn.id)
    console.log('Status:', txn.status)
    console.log('Created:', txn.createdAt)
    console.log('Checksums:', txn.checksums)
    if (txn.error) console.error('Error:', txn.error)
    if (txn.retryCount > 0) console.warn('Retries:', txn.retryCount)
    console.groupEnd()
  },

  logStatus: () => {
    const status = useStrictSync.getSyncStatus()
    console.table({
      'Total Transactions': status.totalTransactions,
      'Committed': status.committed,
      'Failed': status.failed,
      'Pending': status.pending,
      'Success Rate': status.successRate,
      'Pending Syncs': status.pendingSyncs
    })
  }
}

export default {
  useSyncMonitor,
  SyncStatusBadge,
  AuditTrailInspector,
  getSyncDiagnostics,
  exportSyncReport,
  syncLogger
}
