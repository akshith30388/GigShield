/**
 * Razorpay Payment Service
 * Handles all Razorpay payment processing for plan purchases
 */

const RAZORPAY_KEY_ID = import.meta.env.VITE_RAZORPAY_KEY_ID
const RAZORPAY_API_BASE = import.meta.env.VITE_RAZORPAY_API_BASE || 'http://localhost:3001/api'

console.log('Razorpay Config:', {
  KEY_ID: RAZORPAY_KEY_ID ? '✓ Set' : '✗ Missing',
  API_BASE: RAZORPAY_API_BASE
})

/**
 * Initialize Razorpay payments
 * Loads the Razorpay script dynamically
 */
export const loadRazorpayScript = () => {
  return new Promise((resolve) => {
    if (window.Razorpay) {
      console.log('✓ Razorpay script already loaded')
      return resolve(true)
    }

    const script = document.createElement('script')
    script.src = 'https://checkout.razorpay.com/v1/checkout.js'
    script.async = true
    script.onload = () => {
      console.log('✓ Razorpay script loaded successfully')
      resolve(true)
    }
    script.onerror = () => {
      console.error('✗ Failed to load Razorpay script')
      resolve(false)
    }
    document.body.appendChild(script)
  })
}

/**
 * Generate order ID from backend
 * @param {number} amount - Amount in rupees (e.g., 40 for ₹40)
 * @param {string} planName - Name of the plan
 * @param {Object} userDetails - User details for order
 * @returns {Promise<{orderId: string, amount: number, currency: string}>}
 */
export const createOrder = async (amount, planName, userDetails = {}) => {
  try {
    console.log('Creating order:', { amount, planName })

    const amountInPaise = Math.round(amount * 100)
    const requestBody = {
      amount: amountInPaise,
      planName,
      userEmail: userDetails.email,
      userPhone: userDetails.phone,
      userName: userDetails.name
    }

    console.log('Order request:', requestBody)

    const response = await fetch(`${RAZORPAY_API_BASE}/create-razorpay-order`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(requestBody)
    })

    const data = await response.json()
    console.log('Order response:', data)

    if (!response.ok || !data.success) {
      throw new Error(data.message || 'Failed to create order')
    }

    return data
  } catch (error) {
    console.error('✗ Order creation failed:', error)
    throw error
  }
}

/**
 * Open Razorpay checkout modal
 * @param {Object} options - Razorpay options
 * @returns {Promise<Object>}
 */
export const openRazorpayCheckout = (options) => {
  return new Promise((resolve, reject) => {
    if (!window.Razorpay) {
      console.error('✗ Razorpay not loaded')
      reject(new Error('Razorpay script not loaded'))
      return
    }

    let settled = false

    const safeResolve = (value) => {
      if (settled) return
      settled = true
      resolve(value)
    }

    const safeReject = (error) => {
      if (settled) return
      settled = true
      reject(error)
    }

    const razorpayOptions = {
      key: RAZORPAY_KEY_ID,
      ...options,
      handler: function (response) {
        console.log('✓ Payment successful:', response)
        safeResolve(response)
      },
      modal: {
        ondismiss: function () {
          console.log('User closed Razorpay modal')
          safeReject(new Error('Payment cancelled by user'))
        }
      }
    }

    console.log('Opening Razorpay with options:', razorpayOptions)

    try {
      const rzp = new window.Razorpay(razorpayOptions)

      rzp.on('payment.failed', function (response) {
        const reason =
          response?.error?.description ||
          response?.error?.reason ||
          response?.error?.code ||
          'Payment failed'

        console.error('✗ Razorpay payment failed:', response)
        safeReject(new Error(reason))
      })

      rzp.open()
    } catch (error) {
      console.error('✗ Error opening Razorpay:', error)
      safeReject(error)
    }
  })
}

/**
 * Verify payment signature
 * @param {Object} paymentData - Payment data from Razorpay response
 * @returns {Promise<{verified: boolean, message: string}>}
 */
export const verifyPayment = async (paymentData) => {
  try {
    console.log('Verifying payment:', paymentData)

    const response = await fetch(`${RAZORPAY_API_BASE}/verify-razorpay-payment`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(paymentData)
    })

    const data = await response.json()
    console.log('Verification response:', data)

    if (!response.ok || !data.verified) {
      throw new Error(data.message || 'Payment verification failed')
    }

    return data
  } catch (error) {
    console.error('✗ Payment verification failed:', error)
    throw error
  }
}

/**
 * Process complete payment flow
 * @param {Object} plan - Plan object containing name and price
 * @param {Object} userDetails - User details (email, phone, name)
 * @param {Function} onSuccess - Callback on success
 * @param {Function} onError - Callback on error
 */
export const processRazorpayPayment = async (
  plan,
  userDetails,
  onSuccess,
  onError
) => {
  try {
    console.log('===== Starting Razorpay Payment Flow =====')
    console.log('Plan:', plan)
    console.log('User:', userDetails)

    if (!RAZORPAY_KEY_ID) {
      throw new Error('Razorpay key is missing in frontend configuration')
    }

    // Step 1: Load Razorpay script
    console.log('Step 1: Loading Razorpay script...')
    const scriptLoaded = await loadRazorpayScript()
    if (!scriptLoaded) {
      throw new Error('Failed to load Razorpay script')
    }

    // Step 2: Create order
    console.log('Step 2: Creating order...')
    const orderData = await createOrder(plan.price, plan.name, userDetails)

    // Step 3: Prepare checkout options
    console.log('Step 3: Preparing checkout...')
    const checkoutOptions = {
      order_id: orderData.orderId,
      amount: orderData.amount,
      currency: orderData.currency,
      name: 'GigShield',
      description: `${plan.name} Plan - ₹${plan.price}`,
      prefill: {
        name: userDetails.name || '',
        email: userDetails.email || '',
        contact: userDetails.phone || ''
      },
      theme: {
        color: '#00D9FF'
      },
      method: {
        upi: true,
        card: true,
        wallet: true
      }
    }

    console.log('Checkout options:', checkoutOptions)

    // Step 4: Open checkout
    console.log('Step 4: Opening Razorpay checkout...')
    const paymentResponse = await openRazorpayCheckout(checkoutOptions)

    // Step 5: Verify payment
    console.log('Step 5: Verifying payment...')
    const verificationData = {
      order_id: orderData.orderId,
      razorpay_payment_id: paymentResponse.razorpay_payment_id,
      razorpay_signature: paymentResponse.razorpay_signature
    }

    const verifyResult = await verifyPayment(verificationData)

    if (verifyResult.verified) {
      console.log('✓ Payment verified successfully!')
      onSuccess({
        razorpay_payment_id: paymentResponse.razorpay_payment_id,
        razorpay_order_id: orderData.orderId,
        amount: plan.price,
        planName: plan.name,
        paidAt: new Date().toISOString()
      })
    } else {
      throw new Error(verifyResult.message || 'Payment verification failed')
    }
  } catch (error) {
    console.error('✗ Payment processing error:', error)
    onError(error.message || 'Payment processing failed')
  }
}
