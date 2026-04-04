# 🎯 Alerts & Claims - Complete Functionality Test & Fix Guide

## ✅ Current Status Assessment

### **Alerts Section** (`/dashboard/alerts`)
**What it does:**
- Displays real-time risk alerts generated on the worker dashboard
- Shows weather/AQI data
- Displays risk zones with severity levels
- Allows generation of test alerts
- Tracks alert history with zones and messages

**Components involved:**
- `src/pages/worker/Alerts.jsx`
- `useDashboardStore()` - `alerts`, `risk`, `riskZones`
- Action: `generateRiskAlert()`
- Event: `EVENT_NAMES.FRAUD_ALERT`

### **Claims Section** (`/dashboard/claims`)
**What it does:**
- Allows workers to submit disruption insurance claims
- Tracks claim history (pending, paid, disputed)
- Shows claim summary (total, pending, amount)
- Displays all claims in a sortable table

**Components involved:**
- `src/pages/worker/Claims.jsx`
- `useDashboardStore()` - `claims`, `submitClaim()`
- Event: `EVENT_NAMES.CLAIM_TRIGGERED`

---

## 🔍 Detailed Testing Guide

### **Part 1: Alerts Full Flow Test**

#### Step 1: Dashboard Load
```bash
1. Go to /dashboard
2. Check Overview page loads
3. Verify "Risk Alerts" appears in sidebar
```

#### Step 2: Navigate to Alerts
```bash
1. Click "Alerts" in sidebar
2. Verify page loads with:
   ✓ Weather card showing "Clear"
   ✓ AQI card showing "--"
   ✓ Active logs counter showing "0" or number
   ✓ "Generate random alert" button
   ✓ Risk Zone Map (blue/orange/red zones)
   ✓ Zone statistics (High/Medium/Low counts)
   ✓ Empty Alert Log message ("No alerts logged yet...")
```

#### Step 3: Generate Alert
```bash
1. Click "Generate random alert" button
2. Verify:
   ✓ Button shows "Generating alert..." 
   ✓ Request completes within 2-3 seconds
   ✓ Active logs counter increases (0 → 1)
   ✓ New alert appears in Alert Log
   ✓ Alert shows: Zone, Date/Time, Severity badge, Message, Action
```

#### Step 4: Multiple Alerts
```bash
1. Click "Generate random alert" 3-5 more times
2. Verify:
   ✓ Each alert appears at top of log (newest first)
   ✓ Active logs counter increases (1 → 5)
   ✓ All alerts display with correct data
   ✓ Severity badges show correct colors:
      - Red badge = High
      - Orange badge = Medium
      - Green badge = Low
```

#### Step 5: Data Persistence
```bash
1. Generate 5 alerts
2. Refresh page (F5 or Cmd+R)
3. Verify:
   ✓ Alerts still visible after refresh
   ✓ Active logs count same as before
   ✓ All alert data persisted in localStorage
```

#### Step 6: Console Verification
```javascript
// Open DevTools → Console
const { alerts, risk, generateRiskAlert } = window.useDashboardStore.getState()
console.log('Alerts:', alerts)
// Should show array of alert objects

console.log('Risk:', risk)
// Should show { weather: '...', aqi: '...', alerts: '...' }

// Manually trigger an alert:
await window.useDashboardStore.getState().generateRiskAlert()
```

---

### **Part 2: Claims Full Flow Test**

#### Step 1: Navigate to Claims
```bash
1. Click "Claims" in sidebar
2. Verify page loads with:
   ✓ "Total claims" card showing "0" or number
   ✓ "Pending" card showing count
   ✓ "Claimed amount" card showing total
   ✓ "Submit claim" form with:
      - Amount input field
      - Reason input field
      - "Submit Claim" button
   ✓ Empty claim history message
```

#### Step 2: Form Validation
```bash
Test 1 - Empty amount:
1. Leave Amount blank, enter Reason
2. Click "Submit Claim"
3. Verify: Error message appears
   "Please enter a valid claim amount greater than 0."

Test 2 - Invalid amount:
1. Enter Amount: "0" or "-100"
2. Enter Reason: "Test"
3. Click "Submit Claim"
4. Verify: Error message appears
   "Please enter a valid claim amount greater than 0."

Test 3 - No reason:
1. Enter Amount: "500"
2. Leave Reason blank
3. Click "Submit Claim"
4. Verify: Error message appears
   "Please provide a reason for your claim."

Test 4 - Valid submission:
1. Enter Amount: "500"
2. Enter Reason: "Heavy rain disrupted deliveries"
3. Click "Submit Claim"
4. Verify: No error shown
```

#### Step 3: Successful Claim Submission
```bash
1. Submit a valid claim (Amount, Reason both filled)
2. Verify:
   ✓ Button shows "Submitting..." (loading state)
   ✓ Request completes within 2-3 seconds
   ✓ Form fields clear (empty again)
   ✓ "Total claims" card increases (0 → 1)
   ✓ "Pending" card increases (0 → 1)
   ✓ "Claimed amount" card updates with amount
```

#### Step 4: Claim History Display
```bash
1. After successful submission, scroll to "Claim history"
2. Verify table shows:
   ✓ Claim ID (e.g., "CLM-1712145234567")
   ✓ Date (formatted, e.g., "3 Apr 2026")
   ✓ Reason (entered text)
   ✓ Amount (formatted, e.g., "₹500")
   ✓ Status badge showing "Pending" (yellow/orange)
```

#### Step 5: Multiple Claims
```bash
1. Submit 3-5 more claims with different amounts
2. Verify:
   ✓ "Total claims" increases (1 → 5)
   ✓ "Pending" increases proportionally
   ✓ "Claimed amount" shows sum of all amounts
   ✓ All claims appear in history table
   ✓ Most recent claim at top
```

#### Step 6: Data Persistence
```bash
1. Submit 5 claims with various amounts
2. Refresh page (F5)
3. Verify:
   ✓ All claims still visible
   ✓ Counts unchanged
   ✓ Total amount correct
   ✓ All data in localStorage
```

#### Step 7: Console Verification
```javascript
// Open DevTools → Console
const { claims, submitClaim } = window.useDashboardStore.getState()
console.log('Claims:', claims)
// Should show array of claim objects with:
// - id: "CLM-..."
// - amount: number
// - reason: string
// - status: "Pending"
// - date: timestamp

// Check each claim:
claims.forEach(claim => {
  console.log(`Claim ${claim.id}: ${claim.amount} (${claim.status})`)
})

// Manually submit a claim:
await window.useDashboardStore.getState().submitClaim({
  amount: 1000,
  reason: "Test claim"
})
```

---

### **Part 3: Admin Dashboard Integration**

#### Step 1: Admin Overview
```bash
1. Log in as admin
2. Go to Admin Dashboard
3. Verify StatCards show:
   ✓ "Claims this week" with number
   ✓ "Payouts this week" with amount
```

#### Step 2: Admin Claims Page
```bash
1. Click "Claims" in admin sidebar
2. Verify page shows:
   ✓ Stats: Total value, Paid, Pending, Disputed
   ✓ Filters: Status, Date, Disruption type, City
   ✓ Table with columns:
      - Claim ID
      - Worker
      - Disruption
      - Amount
      - Status
      - City
```

#### Step 3: Worker Claims Appear in Admin
```bash
1. A worker submits a claim in Claims page
2. Admin refreshes Admin Claims page
3. Verify:
   ✓ Worker's claim appears in table
   ✓ Claim ID matches
   ✓ Amount shows correctly
   ✓ Status shows as "Pending"
   ✓ Worker ID/Phone displays
   ✓ Disruption reason visible
```

---

### **Part 4: Event Bus Integration**

#### Alerts Events
```javascript
// Generated when alert is created
EVENT_NAMES.FRAUD_ALERT = {
  id: "RISK-...",
  workerId: "...",
  name: "Worker Name",
  claimId: null,
  fraudScore: 72,
  flags: ["zone", "High"],
  status: "monitoring",
  type: "Risk alert",
  reason: "Alert message",
  timestamp: "ISO date"
}

```

#### Claims Events
```javascript
// Generated when claim is submitted
EVENT_NAMES.CLAIM_TRIGGERED = {
  id: "CLM-...",
  workerId: "...",
  workerName: "Worker Name",
  amount: 500,
  disruption: "Reason",
  reason: "Reason",
  status: "pending",
  fraudRiskScore: 56,
  timestamp: "ISO date",
  date: "ISO date",
  zone: "Hitech City"
}
```

---

## 🐛 Common Issues & Fixes

### **Issue 1: Alerts not saving after refresh**
**Symptoms:**
- Generate alert
- Refresh page
- Alerts disappear

**Root Cause:** Alerts stored in localStorage but not properly synced

**Fix:**
```javascript
// In dashboardStore - hydrate function
// Ensure alerts are loaded from worker record:
const riskLogs = (currentRecord?.riskLogs || []).map((alert) => normalizeRiskAlert(alert))
// Then in set():
alerts: riskLogs,
```

**Verification:**
```bash
1. Open DevTools → Application → Local Storage
2. Find "users" key
3. Search for "riskLogs" - should contain alerts
```

### **Issue 2: Claims form not clearing after submission**
**Symptoms:**
- Submit claim
- Amount and Reason fields still have old values

**Fix:** Ensure form.reset() or manual field clearing
```javascript
// After successful submission:
setAmount('')
setReason('')
setFormError('')
```

**Already Fixed** ✓ (See Claims.jsx line 56-57)

### **Issue 3: Admin dashboard not showing worker claims**
**Symptoms:**
- Worker submits claim
- Admin Claims page empty or old data

**Fix:** Admin store needs to refresh claims from workers
```javascript
// In adminStore - ensure claims are pulled from all workers
const claimsMap = new Map()
users.forEach(user => {
  (user?.claims || []).forEach(claim => {
    claimsMap.set(claim.id, { ...claim, workerId: user.phone })
  })
})
```

### **Issue 4: Alerts/Claims counter not updating**
**Symptoms:**
- Submit claim or generate alert
- Counter still shows old number

**Fix:** Ensure store.set() is called with updated values
```javascript
// After adding alert/claim:
set({
  alerts: updatedLogs, // or claims: updatedClaims
  risk: buildRiskSummary(updatedLogs)
})
```

---

## ✅ Quick Verification Checklist

### **Alerts**
- [ ] "Generate random alert" works
- [ ] Alerts appear in log after generation
- [ ] Alert log shows formatted date/time
- [ ] Severity badge shows correct color
- [ ] Alert counter increments
- [ ] Weather/AQI cards display
- [ ] Risk zones map shows colored zones
- [ ] Alerts persist after refresh
- [ ] No console errors

### **Claims**
- [ ] Form accepts valid data
- [ ] Form rejects invalid data (shows error)
- [ ] Successful submission clears form
- [ ] Claim appears in history table
- [ ] Claim counter increments
- [ ] Claim amount calculated correctly
- [ ] Pending count accurate
- [ ] Claims persist after refresh
- [ ] Table shows all columns correctly

### **Admin Sync**
- [ ] Admin sees worker claims
- [ ] Admin sees worker alerts (if implemented)
- [ ] Stats accurate (claims this week, payouts)
- [ ] Claim count correct
- [ ] Filter dropdowns work
- [ ] Table updates dynamically

---

## 🧪 Manual Testing Scenarios

### **Scenario 1: Complete User Journey**
```
1. A worker registers (Urban classification)
2. Worker completes a gig session
3. Worker goes to Alerts page → generates alerts
4. Worker goes to Claims page → submits claim
5. Admin checks Admin Dashboard → sees stats
6. Admin checks Admin Claims → sees worker's claim
7. Admin approves/reviews claim
8. Worker refreshes dashboard → data persists
```

### **Scenario 2: Data Integrity**
```
1. Submit 5 claims
2. Refresh page 3 times
3. Check localStorage after each refresh
4. Verify data always matches UI
5. Verify counts accurate
6. Verify amounts calculated correctly
```

### **Scenario 3: Error Scenarios**
```
1. Submit empty claim
2. Submit zero amount
3. Generate alerts in rapid succession
4. Refresh during alert generation
5. Verify graceful error handling
6. Verify no data corruption
```

---

## 🚀 Performance Benchmarks

| Action | Expected Time | Pass/Fail |
|--------|---------------|-----------|
| Generate alert | <1 second | ? |
| Submit claim | <2 seconds | ? |
| Page load | <3 seconds | ? |
| Display 10+ alerts | No lag | ? |
| Display 20+ claims | Smooth scroll | ? |
| Refresh page | <2 seconds | ? |

---

## 📱 Responsive Testing

### **Mobile (375px)**
- [ ] Alerts page displays correctly
- [ ] Claims form stacks vertically
- [ ] Table scrolls horizontally
- [ ] Buttons are touchable (44px minimum)
- [ ] No text overflow

### **Tablet (768px)**
- [ ] 2-column layout works
- [ ] Form displays inline properly
- [ ] Table readable

### **Desktop (1024px+)**
- [ ] Full width layout
- [ ] All features visible
- [ ] No overflow scrolling

---

## 🎯 Success Criteria

Implementation is **PERFECT** when:
✅ All alerts generate and persist correctly
✅ All claims submit and persist correctly
✅ Admin dashboard reflects worker data
✅ No console errors
✅ Responsive on all devices
✅ Performance meets benchmarks
✅ Data integrity maintained
✅ Event bus events fired correctly

---

## 📞 Debugging Commands

```javascript
// Check alerts state
const alertState = window.useDashboardStore.getState()
console.log({
  alerts: alertState.alerts,
  risk: alertState.risk,
  riskScore: alertState.riskScore
})

// Check claims state
const claimState = window.useDashboardStore.getState()
console.log({
  claims: claimState.claims,
  totalPayouts: claimState.totalPayouts
})

// Check localStorage sync
const users = JSON.parse(localStorage.getItem('users'))
const currentWorker = users.find(u => u.role === 'worker')
console.log({
  storedAlerts: currentWorker.riskLogs,
  storedClaims: currentWorker.claims
})

// Manual test - Generate 10 alerts
for (let i = 0; i < 10; i++) {
  await window.useDashboardStore.getState().generateRiskAlert()
}

// Manual test - Submit 5 claims
for (let i = 0; i < 5; i++) {
  await window.useDashboardStore.getState().submitClaim({
    amount: 100 * (i + 1),
    reason: `Test claim ${i + 1}`
  })
}
```

---

## 📊 Test Report Template

| Test Case | Input | Expected | Actual | Result |
|-----------|-------|----------|--------|--------|
| Generate Alert | Click button | Alert appears | ? | ? |
| Submit Claim | Valid data | Claim added | ? | ? |
| Form Validation | No amount | Error shown | ? | ? |
| Data Persist | Refresh page | Data saved | ? | ? |
| Admin Sync | Worker claims | Appear in admin | ? | ? |

---

**Ready to test!** Follow this guide step-by-step to verify alerts and claims work perfectly. Document any issues found and refer to the troubleshooting section.

