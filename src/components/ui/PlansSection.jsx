import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import PlanCard from './PlanCard'
import RazorpayPayment from './RazorpayPayment'
import { useAuthStore } from '../../store/authStore'

function PlansSection({
  plans,
  areaType,
  city,
  state,
  riskScore,
  onPlanSelected,
  loadingPlanId,
  activePlanName,
  planStatus,
  planExpiryDate,
  planCountdown,
  isPlanActive
}) {
  const { user } = useAuthStore()
  const [selectedPlanId, setSelectedPlanId] = useState(null)
  const [paymentError, setPaymentError] = useState('')
  const [showSuccessMessage, setShowSuccessMessage] = useState(false)
  const [lastSuccessPlan, setLastSuccessPlan] = useState(null)
  const [lastSuccessAmount, setLastSuccessAmount] = useState(null)
  const [isRazorpayOpen, setIsRazorpayOpen] = useState(false)
  const [selectedPlanForPayment, setSelectedPlanForPayment] = useState(null)
  const [isProcessingPayment, setIsProcessingPayment] = useState(false)

  const activeName = useMemo(
    () => String(activePlanName || '').trim().toLowerCase(),
    [activePlanName]
  )
  const expiryLabel = useMemo(() => {
    if (!planExpiryDate) return '-'
    const date = new Date(planExpiryDate)
    if (Number.isNaN(date.getTime())) return '-'
    return date.toLocaleDateString()
  }, [planExpiryDate])

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.1,
        delayChildren: 0.1
      }
    }
  }

  const handlePayThroughUpi = async (plan) => {
    if (!plan) {
      return
    }

    if (isPlanActive) {
      setPaymentError(
        'You already have an active plan. You can purchase again after expiry.'
      )
      return
    }

    setSelectedPlanId(plan.id)
    setPaymentError('')
    setSelectedPlanForPayment(plan)
    setIsRazorpayOpen(true)
  }

  const handleRazorpaySuccess = async (paymentData) => {
    if (!selectedPlanForPayment) {
      setPaymentError('Plan information lost. Please try again.')
      return
    }

    setIsProcessingPayment(true)

    try {
      const result = await onPlanSelected(selectedPlanForPayment, {
        amount: Number(selectedPlanForPayment.price),
        currency: 'INR',
        method: 'razorpay_upi',
        paidAt: paymentData.paidAt,
        razorpay_payment_id: paymentData.razorpay_payment_id,
        razorpay_order_id: paymentData.razorpay_order_id
      })

      if (result?.success === false) {
        setPaymentError(result.message || 'Payment could not be completed. Please try again.')
        setIsProcessingPayment(false)
        return
      }

      setLastSuccessPlan(selectedPlanForPayment.name)
      setLastSuccessAmount(Number(selectedPlanForPayment.price))
      setShowSuccessMessage(true)
      setSelectedPlanForPayment(null)
      setIsProcessingPayment(false)
      setSelectedPlanId(null)

      setTimeout(() => {
        setShowSuccessMessage(false)
      }, 4000)
    } catch (error) {
      console.error('Error processing plan activation:', error)
      setPaymentError('Payment verification failed. Please try again.')
      setIsProcessingPayment(false)
    }
  }

  const handleRazorpayError = (errorMsg) => {
    console.error('Razorpay error:', errorMsg)
    setPaymentError(errorMsg || 'Payment failed. Please try again.')
    setIsProcessingPayment(false)
    setSelectedPlanId(null)
  }

  if (!plans || plans.length === 0) {
    return null
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.5, delay: 0.2 }}
      className="mb-8"
    >
      <div className="mb-8">
        <motion.h2
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.2 }}
          className="text-2xl md:text-3xl font-bold text-gs-text mb-2"
        >
          Choose your protection
        </motion.h2>
        <motion.p
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.3 }}
          className="text-sm md:text-base text-gs-muted"
        >
          Plans tailored for your area: <span className="font-semibold text-gs-text">{city} ({areaType.replace('-', ' ').toUpperCase()})</span>
        </motion.p>
        <motion.div
          initial={{ opacity: 0, x: -20 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.4 }}
          className="text-xs text-gs-muted mt-2 space-y-1"
        >
          <div>Risk Score: <span className="font-bold text-orange-600">{riskScore}%</span></div>
          <div className="text-gray-500">Based on city risk and local disruption conditions</div>
          <div>
            Plan Status:{' '}
            <span
              className={`font-semibold ${
                planStatus === 'Active'
                  ? 'text-emerald-700'
                  : planStatus === 'Expired'
                  ? 'text-gs-warning'
                  : 'text-gs-muted'
              }`}
            >
              {planStatus || 'None'}
            </span>
          </div>
          <div>Plan Expiry: <span className="font-semibold text-gs-text">{expiryLabel}</span></div>
          {isPlanActive && planCountdown ? (
            <div className="font-semibold text-gs-electric">Countdown: {planCountdown}</div>
          ) : null}
          {activePlanName ? (
            <div className="text-emerald-700 font-semibold">
              Active Plan: {activePlanName} {state ? `(${city}, ${state})` : `(${city})`}
            </div>
          ) : null}
        </motion.div>
      </div>

      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="visible"
        className="grid grid-cols-1 md:grid-cols-3 gap-6 mb-6"
      >
        {plans.map((plan) => {
          const isActive = activeName !== '' && activeName === String(plan.name).toLowerCase()

          return (
            <PlanCard
              key={plan.id}
              plan={plan}
              isRecommended={plan.recommended}
              isSelected={selectedPlanId === plan.id}
              isActive={isActive}
              isLoading={loadingPlanId === plan.id || (selectedPlanId === plan.id && isProcessingPayment)}
              isPurchaseDisabled={Boolean(isPlanActive) && !isActive}
              disabledReason="You already have an active plan. You can purchase again after expiry."
              onSelect={() => handlePayThroughUpi(plan)}
            />
          )
        })}
      </motion.div>

      {paymentError && (
        <div className="mt-3 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-xs font-medium text-red-700">
          {paymentError}
        </div>
      )}

      {showSuccessMessage && (
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          className="fixed bottom-6 left-6 right-6 md:left-auto md:right-6 md:w-96 z-50"
        >
          <div className="bg-gradient-to-r from-green-50 to-emerald-50 border-2 border-green-200 rounded-xl p-4 shadow-xl">
            <div className="flex items-center gap-3">
              <motion.div
                animate={{ scale: [1, 1.2, 1] }}
                transition={{ duration: 0.6 }}
                className="text-2xl"
              >
                ✓
              </motion.div>
              <div>
                <h4 className="font-bold text-green-900">Payment Successful!</h4>
                <p className="text-sm text-green-800">
                  ₹{lastSuccessAmount} received for {lastSuccessPlan} Plan. Coverage is now active for your zone.
                </p>
              </div>
            </div>
          </div>
        </motion.div>
      )}

      {/* Razorpay Payment Modal */}
      <RazorpayPayment
        plan={selectedPlanForPayment}
        userDetails={{
          name: user?.name || 'Worker',
          email: user?.email || '',
          phone: user?.phone || ''
        }}
        isOpen={isRazorpayOpen}
        onClose={() => {
          setIsRazorpayOpen(false)
          setSelectedPlanForPayment(null)
          setSelectedPlanId(null)
        }}
        onSuccess={handleRazorpaySuccess}
        onError={handleRazorpayError}
      />
    </motion.div>
  )
}

export default PlansSection
