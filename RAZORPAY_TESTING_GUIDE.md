# Razorpay Payment Integration - Quick Testing Guide

## ⚡ Quick Start

### 1. Ensure Server is Running
```bash
cd GigShield/server
npm run dev
```
**Expected Output:**
```
  ╔══════════════════════════════════════╗
  ║   GigShield Email Server             ║
  ║   Running on http://localhost:3001     ║
  ║                                      ║
  ║   Status: Ready for Payments & OTPs  ║
  ║   Razorpay: Configured               ║
  ╚══════════════════════════════════════╝
```

### 2. Verify Backend Endpoints

**Check Order Creation:**
```bash
curl -X POST http://localhost:3001/api/create-razorpay-order \
  -H "Content-Type: application/json" \
  -d '{
    "amount": 500,
    "planName": "Smart",
    "userEmail": "test@example.com",
    "userPhone": "9876543210",
    "userName": "Test Worker"
  }'
```

Expected Response:
```json
{
  "success": true,
  "orderId": "order_1712150400000_abc123def45",
  "amount": 500,
  "currency": "INR"
}
```

### 3. Test Payment Flow in Browser

**Step 1**: Open http://localhost:5173 (Frontend)
**Step 2**: Login/Register as worker
**Step 3**: Go to Overview/Dashboard
**Step 4**: Select a plan and click "Pay through UPI"
**Step 5**: Razorpay modal should open

### 4. Use Test UPI ID

In Razorpay checkout:
- **Test UPI**: `9876543210@okhdfcbank`
- **Test OTP**: `123456` (any 6 digits works in test mode)
- Expected Result: ✅ Payment Success

### 5. Verify on Dashboard

After successful payment:
- ✅ Plan should show as "Active"
- ✅ Coverage details should display
- ✅ Success notification should appear
- ✅ Plan expiry date should be set (6 months from now)

---

## 🔍 Debugging Checklist

- [ ] Server running on port 3001
- [ ] .env has Razorpay credentials
- [ ] Razorpay script loaded in HTML
- [ ] Frontend can reach API endpoints
- [ ] Payment ID received from Razorpay
- [ ] Signature verification succeeds
- [ ] Plan data saved to localStorage
- [ ] Dashboard reflects active plan

---

## 📱 Test Scenarios

### Scenario 1: Successful Payment
1. Select "Smart" plan
2. Enter test UPI: `9876543210@okhdfcbank`
3. Enter OTP: `123456`
4. ✅ Plan should activate

### Scenario 2: Failed Payment
1. Select "Pro" plan
2. Enter test UPI: `9999999999@upi` (fails)
3. ❌ Payment should fail
4. ✅ Error message should appear
5. ✅ "Try Again" button should be available

### Scenario 3: Multiple Plans
1. Try premium plans for different areas
2. Verify pricing matches location classification
3. Confirm all succeed with test UPI

---

## 💾 Verifying Data

Check browser DevTools:
```javascript
// Open Console and run:
JSON.parse(localStorage.getItem('users'))
// Look for plan details in user object
```

Expected structure:
```javascript
{
  // ... user data
  "plan": "Smart",
  "activePlan": {
    "name": "Smart",
    "price": 40,
    "status": "active",
    "payment": {
      "amount": 40,
      "currency": "INR",
      "method": "razorpay_upi",
      "status": "success"
    }
  },
  "planExpiryDate": "2026-10-03T09:30:00.000Z"
}
```

---

## 🚨 Common Issues & Fixes

| Issue | Cause | Fix |
|-------|-------|-----|
| "Razorpay script not loaded" | Script URL blocked | Check network tab, enable scripts |
| "Failed to create order" | Server not running | Start server: `npm run dev` in server folder |
| "Payment verification failed" | Wrong secret key | Verify VITE_RAZORPAY_KEY_SECRET in .env |
| Plan not activating | Payment verification skipped | Check browser console for errors |
| Signature mismatch | Order ID mismatch | Ensure order creation response contains correct ID |

---

## 📊 Success Criteria

- ✅ Order created successfully
- ✅ Razorpay modal opens
- ✅ Test payment completes
- ✅ Signature verified on backend
- ✅ Plan activated in UI
- ✅ Data persisted to localStorage
- ✅ Notifications display correctly
- ✅ Next renewal date calculated (current + 6 months)

---

## 🎯 Key Features Tested

- [x] Location-based plan pricing
- [x] Three tiers (Basic, Smart, Pro)
- [x] Risk score calculation
- [x] Razorpay integration
- [x] UPI payment processing
- [x] Payment verification
- [x] Plan activation
- [x] Dashboard updates
- [x] Error handling
- [x] Retry mechanism

---

**Ready to Test!** 🚀
