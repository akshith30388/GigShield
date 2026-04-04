# GigShield Strict Synchronization System

## Overview

The **Strict Sync Engine** is a transaction-based, fault-tolerant synchronization system that ensures data integrity, consistency, and reliability across worker and admin dashboards in real-time.

**Problem Solved:**
- ❌ Admin dashboard not updating when worker submits claim
- ❌ Data inconsistency between tabs
- ❌ Cross-tab communication failures
- ❌ Lost transactions on failed writes
- ❌ No audit trail for debugging

**Solution Provided:**
- ✅ Atomic transactions (all-or-nothing writes)
- ✅ Checksum-based integrity verification
- ✅ Conflict detection & resolution
- ✅ Automatic retry with exponential backoff
- ✅ Complete audit trail logging
- ✅ Cross-tab acknowledgment system
- ✅ Real-time sync monitoring

---

## Architecture

```
WORKER SIDE                          ADMIN SIDE
────────────────────────────────────────────────
  
  Worker submits claim
         ↓
  Validate claim data
         ↓
  Create transaction record
         ↓
  Atomic write to localStorage
     ├─ Checksum before
     ├─ Make changes
     ├─ Checksum after
     └─ Verify write succeeded
         ↓
  Increment sync version
         ↓
  Emit event to admin              ← Event received
         ↓                                 ↓
  Record transaction                 Upsert to storage
         ↓                                 ↓
  Hydrate local state            Send acknowledgment
         ↓                                 ↓
  Wait for admin ACK ←──────────── Admin confirms
         ↓
  Claim appears in admin dashboard
         ↓
  Show success message to worker
```

---

## Core Components

### 1. **Strict Sync Engine** (`src/utils/strictSync.js`)

The main engine that manages all synchronization operations.

#### Key Methods:

```javascript
// Validate data before writing
validateData(data, rules)

// Create transaction record
createTransaction(operation, data, metadata)

// Read data with integrity check
readWithChecksum(key)

// Detect conflicts
detectConflict(beforeChecksum, currentChecksum, operation)

// Atomic write with backup
atomicWrite(key, updater, transaction)

// Increment sync version (broadcast to all tabs)
incrementSyncVersion()

// Add claim with acknowledgment expectation
addClaimWithAck(workerId, claim)

// Sync claim to admin
syncClaimToAdmin(claimData)

// Admin creates acknowledgment
adminAckClaim(transactionId)

// Get audit trail
getAuditTrail(limit)

// Get reconciliation report
getReconciliationReport()
```

### 2. **Sync Monitoring** (`src/utils/syncMonitoring.js`)

Real-time monitoring and debugging utilities.

#### Features:

```javascript
// Hook: Monitor sync health
useSyncMonitor()

// Component: Sync status badge
<SyncStatusBadge compact={true} />

// Component: Audit trail inspector
<AuditTrailInspector maxItems={15} />

// Get diagnostics
getSyncDiagnostics()

// Export report
exportSyncReport()

// Console logging
syncLogger.logTransaction(txn)
syncLogger.logStatus()
```

### 3. **Test Suite** (`src/utils/syncTestSuite.js`)

Comprehensive test coverage for validation and debugging.

#### Usage in Browser Console:

```javascript
// Run all tests
syncTestSuite.runAllTests()

// Individual tests
syncTestSuite.testValidateCorrectData()
syncTestSuite.testAtomicWrite()
syncTestSuite.testCrossTabSync()
// ... and more
```

---

## How Claims Sync Works (Step-by-Step)

### Worker Side (Claims.jsx):

```javascript
const handleSubmit = async (event) => {
  event.preventDefault()
  
  // Call submitClaim from dashboardStore
  const result = await submitClaim({
    amount: parsedAmount,
    reason: safeReason,
    evidence: evidenceWithGPS
  })
  
  if (result.success) {
    // STEP 1: Validate data
    // - Phone format check
    // - Amount validation
    // - Evidence structure check
    
    // STEP 2: Create transaction
    // - Unique transaction ID
    // - Record created timestamp
    
    // STEP 3: Atomic write
    // - Read current users array
    // - Calculate checksum BEFORE
    // - Add claim to user record
    // - Calculate checksum AFTER
    // - Write to localStorage
    
    // STEP 4: Verify write
    // - Read back data
    // - Compare checksums
    // - If mismatch: ROLLBACK
    
    // STEP 5: Update local state
    // - Update Zustand store
    // - Re-render component
    
    // STEP 6: Emit event
    // - Send CLAIM_TRIGGERED event
    // - Include transactionId for tracking
    
    // STEP 7: Await admin acknowledgment
    // - Promise waits up to 5 seconds
    // - Non-blocking (user can leave page)
    // - Retries if timeout
    
    showSuccessMessage('Claim submitted successfully')
  }
}
```

### Admin Side (AdminDashboard.jsx):

```javascript
// AdminStore initialization:

// STEP 1: Listen for events
const handleClaimTrigger = (claimData) => {
  // STEP 2: Extract worker ID
  const workerId = claimData.workerId
  
  // STEP 3: Normalize claim data
  // - Ensure all required fields present
  // - Format dates properly
  // - Structure evidence correctly
  
  // STEP 4: Upsert to storage
  // - Find worker record
  // - Add claim to claims array
  // - Remove duplicates by ID
  // - Update risk score
  
  // STEP 5: Send acknowledgment
  // - Call adminAckClaim(transactionId)
  // - Write ack to localStorage
  // - Triggers worker's promise resolution
  
  // STEP 6: Hydrate admin state
  // - Re-calculate derived data
  // - Update claims table
  // - Increment sync version
  
  // STEP 7: Update UI
  // - Claim appears in admin dashboard
  // - Worker sees success message
}
```

---

## Transaction Record Structure

```javascript
{
  id: 'TXN-1234567890-abc12',           // Unique ID
  operation: 'addClaim',                 // Operation type
  data: { workerId, claim },             // Payload
  metadata: { withAck: true },           // Operation metadata
  status: 'committed',                   // pending|executing|committed|failed
  createdAt: '2024-01-01T12:00:00Z',    // Created timestamp
  executedAt: '2024-01-01T12:00:01Z',   // Execution timestamp
  committedAt: '2024-01-01T12:00:02Z',  // Committed timestamp
  error: null,                           // Error if failed
  retryCount: 0,                         // Number of retries
  checksums: {
    before: 'a1b2c3d4',                  // Data checksum before write
    after: 'e5f6g7h8'                    // Data checksum after write
  }
}
```

---

## Validation Rules

### Automatic Validations:

```javascript
// 1. Phone validation
if (!/^[6-9]\d{9}$/.test(phone))
  throw 'Invalid phone format'

// 2. Claims validation
claims.forEach(claim => {
  if (!claim.id) throw 'Claim missing ID'
  if (claim.amount <= 0) throw 'Invalid amount'
})

// 3. Evidence validation
if (evidence.gps && typeof evidence.gps !== 'object')
  throw 'Invalid GPS data'
```

### Custom Validation Rules:

```javascript
validateData(data, {
  amount: {
    required: true,
    type: 'number',
    validator: (val) => val > 0,
    validatorName: 'Must be positive'
  }
})
```

---

## Error Handling & Retries

### Automatic Retry Mechanism:

```
Attempt 1: Immediate
↓ (if fails)
Attempt 2: 500ms delay
↓ (if fails)
Attempt 3: 1000ms delay (2x backoff)
↓ (if fails)
Attempt 4: 2000ms delay (2x backoff)
↓ (if fails)
Transaction marked: FAILED
Error logged to audit trail
```

### Rollback on Write Failure:

```javascript
// If write verification fails:
1. Original data backed up
2. New write detected as corrupted
3. Automatic rollback triggered
4. Original data restored
5. Transaction marked as failed
6. Retry scheduled
```

---

## Debugging & Monitoring

### View Sync Status in Browser:

```javascript
// Check overall status
useStrictSync.getSyncStatus()
// Returns: { totalTransactions, committed, failed, pending, successRate, ... }

// View audit trail
useStrictSync.getAuditTrail(20) // Last 20 transactions

// Export diagnostic report
exportSyncReport() // Downloads JSON file
```

### Run Full Test Suite:

```javascript
// In browser console:
syncTestSuite.runAllTests()

// Output:
// ✅ Passed: 10
// ❌ Failed: 0
// 📝 Manual: 1
```

### Monitor in Real-Time:

```javascript
// Add to Admin Dashboard sidebar:
import { SyncStatusBadge } from './utils/syncMonitoring'

// Compact badge
<SyncStatusBadge compact={true} />

// Detailed inspector
<AuditTrailInspector maxItems={15} />
```

---

## Integration Points

### 1. Worker Submits Claim (dashboardStore.js):

```javascript
submitClaim: async ({ amount, reason, evidence = null }) => {
  const syncResult = await useStrictSync.submitClaimWithSync(workerId, claim)
  // Returns: { success: true, transactionId }
}
```

### 2. Admin Receives Claim (adminStore.js):

```javascript
handleClaimTrigger: (claimData) => {
  upsertUserInUsers(workerId, updater)
  
  if (claimData?.transactionId) {
    useStrictSync.acknowledgeClaimSync(claimData.transactionId)
  }
}
```

### 3. Monitor Dashboard (optional):

```javascript
import { useSyncMonitor, SyncStatusBadge } from './utils/syncMonitoring'

function AdminDashboard() {
  const { syncStatus, auditTrail } = useSyncMonitor()
  
  return (
    <>
      <SyncStatusBadge />
      {/* Rest of dashboard */}
    </>
  )
}
```

---

## Sync Version Broadcasting

Every write increments a sync version number and broadcasts to all tabs:

```javascript
// Tab 1: Worker makes claim
strictSyncEngine.incrementSyncVersion() // 5 → 6

// Tab 2: Admin dashboard
window.addEventListener('syncVersionChanged', (e) => {
  console.log('Sync version updated to:', e.detail.version)
  // Trigger refresh of claims
})
```

---

## Best Practices

✅ **DO:**
- Always validate data before calling sync methods
- Use try-catch when awaiting sync operations
- Check transaction status for important operations
- Monitor sync health in production
- Regular backups of localStorage data

❌ **DON'T:**
- Directly modify localStorage (use StrictSync engine)
- Ignore failed transactions
- Create circular dependencies in sync listeners
- Store unvalidated data
- Use setTimeout with localStorage modifications

---

## Performance Metrics

```
Average write time:     ~100ms (including validation, checksum, backup)
Acknowledgment wait:    <5 seconds (configurable timeout)
Cross-tab broadcast:    <100ms (relies on storage events)
Audit trail overhead:   ~5KB per 100 transactions
```

---

## Troubleshooting

### Issue: Claims not appearing in admin dashboard

```javascript
// 1. Check if event is being emitted
// In worker page console:
window.syncTestSuite.testSyncStatusReporting()

// 2. Check if admin listener is active
// In admin page console:
useStrictSync.getSyncStatus()

// 3. Check audit trail
syncTestSuite.getAuditTrail(10)

// 4. Verify data in localStorage
console.log(JSON.parse(localStorage.getItem('users')))
```

### Issue: Sync timeout errors

```javascript
// 1. Verify both tabs are in same browser profile
// 2. Check if admin page is still open
// 3. Increase timeout in strictSync.js:
   MAX_TRANSACTION_AGE_MS: 120000  // 2 minutes

// 4. Check browser console for errors
```

### Issue: Inconsistent data between tabs

```javascript
// 1. Request reconciliation
const issues = strictSyncEngine.getReconciliationReport()

// 2. Export diagnostic report
exportSyncReport()

// 3. Check for failed transactions
const trail = useStrictSync.getAuditTrail(50)
    .filter(t => t.status === 'failed')
```

---

## Testing Checklist

Before deployment:

- [ ] Run `syncTestSuite.runAllTests()` - All should pass
- [ ] Submit claim in one tab, verify in admin tab
- [ ] Refresh admin tab during claim submission - Should still update
- [ ] Close and reopen tabs - Data should persist
- [ ] Test with slow network (DevTools > Network > Slow 3G)
- [ ] Export sync report - Check transaction history
- [ ] Monitor performance - Check audit trail size
- [ ] Test with multiple workers submitting simultaneously
- [ ] Verify rollback works (simulate write failure)

---

## Future Enhancements

🔄 **Coming Soon:**
- Conflict resolution strategies (merge vs. overwrite)
- Compression for old transaction logs
- Backend REST API sync (when backend is ready)
- End-to-end encryption for sent
   
---

**Questions or Issues?** Check the test suite or enable detailed logging with `syncLogger`.
