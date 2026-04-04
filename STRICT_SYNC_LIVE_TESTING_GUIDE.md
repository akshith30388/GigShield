# 🧪 STRICT SYNC SYSTEM - LIVE TESTING GUIDE

**A step-by-step guide to verify everything works in the browser**

---

## 🚀 Quick Start Testing (5 minutes)

### Phase 1: Open Browser Tabs
1. **Open Tab 1:** Worker Dashboard (http://localhost:5173/worker/dashboard)
2. **Open Tab 2:** Admin Dashboard (http://localhost:5173/admin/dashboard)
3. **Open Tab 3:** Browser DevTools Console (F12)

### Phase 2: Run Initial Diagnostics
In **browser console**, paste:
```javascript
console.log('=== STRICT SYNC SYSTEM VERIFICATION ===');
console.log('1. Check if sync system loaded:', typeof useStrictSync);
console.log('2. Check strict engine:', typeof strictSyncEngine);
console.log('3. Check admin listeners:', useAdminStore.getState().syncListenersActive);
console.log('4. Sync status:', useStrictSync.getSyncStatus());
```

**Expected Output:**
```
1. Check if sync system loaded: object ✓
2. Check strict engine: object ✓
3. Check admin listeners: true ✓
4. Sync status: { 
    committed: 0,
    pending: 0,
    failed: 0,
    totalAttempts: 0,
    successRate: 100,
    lastSyncTime: null
  } ✓
```

---

## 📝 Test 1: BASIC CLAIM SUBMISSION (2 minutes)

### In Tab 1 (Worker) - Manual UI Test
1. Click **"Report an Issue"** button
2. Fill form:
   - Amount: **500**
   - Reason: **"Vehicle breakdown on route"**
   - Image: **Optional** (leave empty for now)
3. Click **Submit**
4. **What you should see:**
   - ✅ Green success message: "Claim submitted successfully"
   - ✅ Claim appears in "Recent Claims" table
   - ✅ Claim ID shown (format: `CLM-<timestamp>-<random>`)

### In Tab 2 (Admin) - WITHOUT REFRESH
1. Look at **"Claims Monitoring" section**
2. **What you should see within 1 second:**
   - ✅ New claim appears automatically
   - ✅ Worker name matches
   - ✅ Amount: 500 shown
   - ✅ Status badge shown

### In Tab 3 (Console)
```javascript
// Verify transaction was recorded
useStrictSync.getAuditTrail(5)
```

**Expected Output:**
```javascript
[
  {
    id: "TXN-<timestamp>-<random>",
    operation: "addClaim",
    status: "committed",
    timestamp: "<ISO timestamp>",
    ...
  }
]
```

---

## 📱 Test 2: MULTI-TAB SYNCHRONIZATION (2 minutes)

### Setup: Open 4 Tabs Total
- **Tab A:** Worker Dashboard (Tab 1)
- **Tab B:** Worker Dashboard (New tab - same window)
- **Tab C:** Admin Dashboard (Tab 2)
- **Tab D:** Browser Console (F12)

### Execution
In **Tab A** submit claim:
```
Amount: 350
Reason: "Damaged goods claim"
```

### Verification
**Tab A (Submitter):**
```javascript
useDashboardStore.getState().workerClaims.length
// Expected: 1 or more
```

**Tab B (Other Worker Tab) - NO REFRESH:**
```javascript
useDashboardStore.getState().workerClaims.length
// Expected: SAME as Tab A (auto-synced via sync version!)
```

**Tab C (Admin) - NO REFRESH:**
```javascript
useAdminStore.getState().claims.length
// Expected: Includes the new claim
```

**Result:** ✅ All tabs show the same data without refresh

---

## 🖼️ Test 3: GPS EVIDENCE SUBMISSION (3 minutes)

### Requirements
You need:
- A claim with GPS-tagged image
- Browser geolocation enabled (may need to allow permission)

### Execution in Tab 1 (Worker)
1. Click **"Report an Issue"**
2. Fill form:
   - Amount: **750**
   - Reason: **"Accident - vehicle damaged"**
3. Click **"Upload Image"** button
4. **Browser may ask for location permission** - click **Allow**
5. Select or take a photo
6. Click **Submit**

### Expected Behavior
**In Worker Tab:**
- ✅ Image preview shown
- ✅ GPS coordinates displayed below image
- ✅ Green success message

### In Admin Tab (NO REFRESH)
- ✅ Claim appears with:
  - Worker name
  - Amount: 750
  - Evidence tag showing "1 Image"
- ✅ Click "View Image" → Opens image modal
- ✅ GPS coordinates visible: "Lat: XX.XXXX, Lon: YY.YYYY"

### In Console
```javascript
// Get the claim with evidence
const claim = useStrictSync.getAuditTrail(1)[0];
console.log('Evidence present:', !!claim.data.evidence);
console.log('GPS present:', !!claim.data.evidence?.gps);
```

---

## ⚡ Test 4: TRANSACTION INTEGRITY (2 minutes)

### Test: Verify Data Consistency
In **Console (Tab D)**, paste:

```javascript
// Step 1: Get current sync status
console.log('=== INTEGRITY CHECK ===');
const status = useStrictSync.getSyncStatus();
console.log('Current status:', status);

// Step 2: Get audit trail
const trail = useStrictSync.getAuditTrail(10);
console.log('Recent transactions:', trail);

// Step 3: Check checksums
trail.forEach(tx => {
  console.log(`TX ${tx.id}: before=${tx.checksumBefore}, after=${tx.checksumAfter}, match=${tx.checksumBefore !== tx.checksumAfter}`);
});

// Step 4: Verify localStorage
const stored = JSON.parse(localStorage.getItem('users'));
console.log('Workers in storage:', stored.length);
```

**Expected Output:**
```
Current status: {
  committed: 1 or more ✓
  pending: 0 ✓ (nothing stuck)
  failed: 0 ✓ (no failures)
  totalAttempts: 1+ ✓
  successRate: 100 ✓ (all succeeded)
}

Recent transactions: [
  {
    id: "TXN-xxx",
    operation: "addClaim",
    status: "committed" ✓
    checksumBefore: "abc123...",
    checksumAfter: "def456...",
    // Both checksums present and different (data changed)
  }
]

Workers in storage: 1+ ✓
```

---

## 🔄 Test 5: ACKNOWLEDGMENT FLOW (3 minutes)

### Execution
In **Tab A (Worker)**, submit a claim and watch the console:

```javascript
// Turn on real-time monitoring
const monitor = setInterval(() => {
  const status = useStrictSync.getSyncStatus();
  console.log('[MONITOR] Pending:', status.pending, 'Committed:', status.committed);
}, 500);

// Clear after 10 seconds
setTimeout(() => clearInterval(monitor), 10000);

// Now submit a claim in UI
// Watch console - you should see:
// [MONITOR] Pending: 1 Committed: 0
// ... (processing)
// [MONITOR] Pending: 0 Committed: 1  ← Acknowledged!
```

### In Console Full Logs
```javascript
// See detailed logs
const auditTrail = useStrictSync.getAuditTrail(20);
auditTrail.forEach(tx => {
  if (tx.operation === 'addClaim') {
    console.log(`
    Transaction: ${tx.id}
    Status: ${tx.status}
    Time: ${tx.timestamp}
    ${tx.ackReceived ? '✓ ACKNOWLEDGED' : '⏳ PENDING ACK'}
    `);
  }
});
```

---

## 🎯 Test 6: RUN FULL TEST SUITE (1 minute)

In **Console**, paste:
```javascript
// Run all automated tests
console.log('Starting full test suite...');
const results = syncTestSuite.runAllTests();
console.table(results);
```

**Expected Output:**
```
┌─────────────────────────────────────┬────────┐
│ Test Name                           │ Status │
├─────────────────────────────────────┼────────┤
│ testValidateCorrectData             │ PASS ✓ │
│ testValidateIncorrectPhone          │ PASS ✓ │
│ testAtomicWrite                     │ PASS ✓ │
│ testTransactionLogging              │ PASS ✓ │
│ testSyncStatusReporting             │ PASS ✓ │
│ testChecksumIntegrity               │ PASS ✓ │
│ testCrossTabSync                    │ MANUAL │
│ testDataConsistency                 │ PASS ✓ │
│ testSyncVersionIncrement            │ PASS ✓ │
│ testReconciliation                  │ PASS ✓ │
└─────────────────────────────────────┴────────┘

SUMMARY: 9 PASSED, 0 FAILED, 1 MANUAL
```

---

## 📊 Test 7: PERFORMANCE METRICS (1 minute)

In **Console**:
```javascript
// Measure claim submission time
console.time('CLAIM_SUBMISSION');

// Method 1: Direct store call
await useDashboardStore.getState().submitClaim({
  amount: 100,
  reason: 'Performance test',
  evidence: null
});

console.timeEnd('CLAIM_SUBMISSION');

// Expected: <100ms (very fast!)
```

Monitor admin update:
```javascript
// Start timer when claim submitted
console.time('ADMIN_UPDATE');

// Watch until claim appears in admin
// Use visual inspection OR:
const interval = setInterval(() => {
  const adminClaims = useAdminStore.getState().claims;
  if (adminClaims.length > 0) {
    console.timeEnd('ADMIN_UPDATE');
    clearInterval(interval);
  }
}, 100);

// Expected: <1000ms (within 1 second!)
```

---

## 🚨 Troubleshooting: If Tests Fail

### ❌ "Sync system not loaded"
**Cause:** strictSync.js not imported  
**Fix:** Check browser console for import errors  
**Command:**
```javascript
console.error('Checking imports...');
console.log('useStrictSync available:', !!useStrictSync);
console.log('strictSyncEngine available:', !!strictSyncEngine);
```

### ❌ Claim appears in worker but not admin (within 3 seconds)
**Cause 1:** Event listener not initialized  
**Command:**
```javascript
// In admin tab
console.log('Admin store sync listeners active:', useAdminStore.getState().syncListenersActive);

// If false, trigger:
useAdminStore.getState().hydrate();
```

**Cause 2:** Event not being emitted  
**Command:**
```javascript
// In worker tab, add logging:
const originalEmit = eventBus.emit;
eventBus.emit = function(...args) {
  console.log('[EVENT_EMIT]', args[0]);
  return originalEmit.apply(this, args);
};
```

**Cause 3:** Claim validation failing  
**Command:**
```javascript
// Check what's being stored
const users = JSON.parse(localStorage.getItem('users') || '[]');
console.log('Users in storage:', users);
console.log('Worker claims:', users[0]?.claims);
```

### ❌ Data corruption detected
**Command:**
```javascript
// Export full diagnostic report
exportSyncReport();

// Check specific transaction
const trail = useStrictSync.getAuditTrail(50);
const failed = trail.filter(t => t.status === 'failed');
console.log('Failed transactions:', failed);
```

---

## ✅ Test Completion Checklist

Mark off each test as you complete it:

- [ ] **Test 1:** Basic claim submission (2 min)
  - Worker sees success
  - Admin sees claim without refresh
  
- [ ] **Test 2:** Multi-tab sync (2 min)
  - Multiple tabs stay syndronized
  - No manual refresh needed
  
- [ ] **Test 3:** GPS evidence (3 min)
  - Image uploads with GPS
  - Admin can view image and coordinates
  
- [ ] **Test 4:** Transaction integrity (2 min)
  - Checksums valid
  - Success rate 100%
  
- [ ] **Test 5:** Acknowledgment flow (3 min)
  - Transactions move from Pending → Committed
  - Logs show ACK received
  
- [ ] **Test 6:** Full test suite (1 min)
  - 9/10 tests pass
  - No compilation errors
  
- [ ] **Test 7:** Performance (1 min)
  - Submission: <100ms
  - Admin update: <1000ms

---

## 🎉 SUCCESS!

If all tests pass and you see:
- ✅ Claims appear in admin instantly
- ✅ No errors in console
- ✅ Sync status shows 100% success
- ✅ All data persists after refresh

**Then the STRICT SYNC SYSTEM IS WORKING PERFECTLY! 🚀**

---

## 📞 Quick Reference

| Command | Purpose |
|---------|---------|
| `useStrictSync.getSyncStatus()` | Check system health |
| `useStrictSync.getAuditTrail(20)` | View recent transactions |
| `syncTestSuite.runAllTests()` | Run full test suite |
| `exportSyncReport()` | Export diagnostic report |
| `localStorage.getItem('users')` | View raw stored data |
| `eventBus.events` | View registered event listeners |

---

**Last Updated:** 2026-04-04  
**Status:** ✅ READY FOR TESTING  
**Estimated Time:** 15-20 minutes for all tests
