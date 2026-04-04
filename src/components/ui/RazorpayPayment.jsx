import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { processRazorpayPayment } from '../../utils/razorpayService'
import LoadingSpinner from './LoadingSpinner'

function RazorpayPayment({
  plan,
  userDetails,
  isOpen,
  onClose,
  onSuccess,
  onError
}) {
  const [isProcessing, setIsProcessing] = useState(false)
  const [error, setError] = useState('')
  const [status, setStatus] = useState('idle') // idle, processing, error, success

  useEffect(() => {
    if (isOpen && !isProcessing && status === 'idle') {
      console.log('RazorpayPayment: Modal opened, starting payment flow')
      handlePayment()
    }
  }, [isOpen])

  const handlePayment = async () => {
    console.log('handlePayment called')
    
    if (!plan || !userDetails) {
      console.error('Missing plan or user details')
      const errorMsg = 'Invalid plan or user details'
      setError(errorMsg)
      setStatus('error')
      onError?.(errorMsg)
      return
    }

    setIsProcessing(true)
    setStatus('processing')
    setError('')

    try {
      console.log('Starting Razorpay payment process...')
      
      await processRazorpayPayment(
        plan,
        userDetails,
        (paymentData) => {
          console.log('Payment successful callback')
          setIsProcessing(false)
          setStatus('success')
          onSuccess?.(paymentData)
          setTimeout(() => onClose?.(), 1500)
        },
        (errorMsg) => {
          console.log('Payment error callback:', errorMsg)
          setError(errorMsg)
          setStatus('error')
          setIsProcessing(false)
          onError?.(errorMsg)
        }
      )
    } catch (err) {
      console.error('Payment exception:', err)
      const errorMsg = err.message || 'Payment failed'
      setError(errorMsg)
      setStatus('error')
      setIsProcessing(false)
      onError?.(errorMsg)
    }
  }

  const handleRetry = () => {
    setError('')
    setStatus('idle')
    handlePayment()
  }

  const handleClose = () => {
    setError('')
    setStatus('idle')
    setIsProcessing(false)
    onClose?.()
  }

  if (!isOpen) return null

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4"
        onClick={handleClose}
      >
        <motion.div
          initial={{ scale: 0.8, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          exit={{ scale: 0.8, opacity: 0 }}
          className="bg-white rounded-2xl p-8 max-w-md w-full shadow-2xl"
          onClick={(e) => e.stopPropagation()}
        >
          {/* Header */}
          <div className="flex items-center justify-between mb-6">
            <h2 className="text-2xl font-bold text-gs-text">Payment</h2>
            {!isProcessing && (
              <button
                onClick={handleClose}
                className="text-gs-muted hover:text-gs-text transition-colors text-2xl leading-none"
              >
                ✕
              </button>
            )}
          </div>

          {/* Processing State */}
          {status === 'processing' && (
            <div className="flex flex-col items-center justify-center py-12 space-y-6">
              <LoadingSpinner />
              <div className="text-center space-y-2">
                <p className="text-gs-text font-semibold">Processing Payment</p>
                <p className="text-sm text-gs-muted">
                  Razorpay checkout opening...
                </p>
              </div>
              <div className="w-full bg-gs-surface rounded-lg p-4 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-gs-muted">Plan:</span>
                  <span className="font-semibold text-gs-text">{plan?.name}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-gs-muted">Amount:</span>
                  <span className="font-semibold text-gs-text">₹{plan?.price}</span>
                </div>
              </div>
            </div>
          )}

          {/* Error State */}
          {status === 'error' && error && (
            <div className="space-y-6">
              <div className="p-4 bg-red-50 border-2 border-red-200 rounded-lg space-y-2">
                <p className="text-red-700 font-semibold text-sm">Payment Failed</p>
                <p className="text-red-600 text-sm">{error}</p>
              </div>

              <div className="space-y-3">
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleRetry}
                  className="w-full px-4 py-3 bg-gs-cyan text-white rounded-lg hover:bg-cyan-600 transition-colors font-semibold"
                >
                  Try Again
                </motion.button>
                <motion.button
                  whileHover={{ scale: 1.02 }}
                  whileTap={{ scale: 0.98 }}
                  onClick={handleClose}
                  className="w-full px-4 py-3 border-2 border-gs-border rounded-lg hover:bg-gs-surface transition-colors font-semibold"
                >
                  Cancel
                </motion.button>
              </div>
            </div>
          )}

          {/* Success State */}
          {status === 'success' && (
            <div className="flex flex-col items-center justify-center py-8 space-y-4">
              <motion.div
                initial={{ scale: 0 }}
                animate={{ scale: 1 }}
                transition={{ type: 'spring', stiffness: 200, damping: 15 }}
                className="w-16 h-16 bg-emerald-100 rounded-full flex items-center justify-center"
              >
                <span className="text-3xl">✓</span>
              </motion.div>
              <div className="text-center space-y-2">
                <p className="text-lg font-bold text-emerald-700">Payment Successful!</p>
                <p className="text-sm text-gs-muted">
                  {plan?.name} plan activated
                </p>
              </div>
            </div>
          )}

          {/* Idle State - Payment Details */}
          {status === 'idle' && !error && (
            <div className="space-y-4">
              <div className="bg-blue-50 border-2 border-blue-200 rounded-lg p-4 space-y-2">
                <p className="text-blue-900 font-semibold text-sm">Payment Details</p>
                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-blue-700">Plan:</span>
                    <span className="font-semibold text-blue-900">{plan?.name} Plan</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-blue-700">Amount:</span>
                    <span className="font-semibold text-blue-900">₹{plan?.price}</span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-blue-700">Duration:</span>
                    <span className="font-semibold text-blue-900">6 months</span>
                  </div>
                </div>
              </div>

              <p className="text-xs text-gs-muted text-center">
                Click below to complete payment via Razorpay
              </p>

              <motion.button
                whileHover={{ scale: 1.02 }}
                whileTap={{ scale: 0.98 }}
                onClick={handlePayment}
                className="w-full px-4 py-3 bg-gradient-to-r from-gs-cyan to-gs-electric text-white rounded-lg hover:shadow-lg transition-all font-semibold"
              >
                Open Razorpay Checkout
              </motion.button>
            </div>
          )}
        </motion.div>
      </motion.div>
    </AnimatePresence>
  )
}

export default RazorpayPayment
