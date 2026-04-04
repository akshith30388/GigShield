import { useState } from 'react'
import { motion } from 'framer-motion'

function PlanCard({
  plan,
  isRecommended,
  isSelected,
  isActive,
  onSelect,
  isLoading,
  isPurchaseDisabled,
  disabledReason
}) {
  const [isHovered, setIsHovered] = useState(false)
  const threeYearCost = plan.workerValue?.threeYearCost ?? Math.round(plan.price * 52 * 3)
  const potentialCoverage = plan.workerValue?.potentialCoverage ?? plan.dailyCoverage * 2 * 6 * 3
  const valueMultiple = plan.workerValue?.valueMultiple ?? 'N/A'

  const containerVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4 }
    },
    hover: isRecommended ? { scale: 1.03, y: -8 } : { scale: 1.02, y: -4 }
  }

  return (
    <motion.div
      variants={containerVariants}
      initial="hidden"
      animate="visible"
      whileHover={!isLoading && !isSelected && !isPurchaseDisabled ? 'hover' : ''}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      className={`relative rounded-2xl transition-all duration-300 flex flex-col ${
        isActive
          ? 'card-active border-2 border-emerald-400 bg-gradient-to-br from-emerald-50 to-white shadow-[0_8px_24px_rgba(16,185,129,0.18)]'
          : isRecommended
          ? 'border-2 border-gs-cyan bg-gradient-to-br from-cyan-50 to-white'
          : 'border-2 border-gs-border bg-white'
      } ${isSelected ? 'ring-2 ring-gs-cyan ring-offset-2' : ''} p-6 cursor-pointer`}
    >
      {/* Recommended Badge */}
      {isRecommended && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2 z-10">
          <motion.div
            initial={{ scale: 0 }}
            animate={{ scale: 1 }}
            transition={{ type: 'spring', stiffness: 300, damping: 20 }}
            className="px-3 py-1 rounded-full bg-gradient-to-r from-gs-cyan to-gs-electric text-white text-xs font-bold shadow-lg"
          >
            ⭐ Recommended
          </motion.div>
        </div>
      )}

      {/* Active badge */}
      {isActive && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute top-4 right-4 rounded-full bg-emerald-500 px-2.5 py-1 text-[11px] font-semibold text-white"
        >
          Active
        </motion.div>
      )}

      {/* Selected Checkmark */}
      {isSelected && !isActive && (
        <motion.div
          initial={{ scale: 0 }}
          animate={{ scale: 1 }}
          className="absolute top-4 right-4 w-6 h-6 rounded-full bg-gs-cyan text-white flex items-center justify-center"
        >
          ✓
        </motion.div>
      )}

      {/* Plan Name */}
      <div className="mb-3">
        <h3 className="text-xl font-bold text-gs-text">{plan.name} Plan</h3>
        <p className="text-xs text-gs-muted mt-1">{plan.description}</p>
      </div>

      {/* Price Section */}
      <div className="mb-3 space-y-1">
        <div className="flex items-baseline gap-1">
          <span className="text-3xl font-bold text-gs-text">₹{plan.price}</span>
          <span className="text-sm text-gs-muted">/week</span>
        </div>
        <div className="text-sm text-gs-muted">
          Daily coverage up to <span className="font-semibold text-gs-text">₹{plan.dailyCoverage}</span>
        </div>
      </div>

      {/* Cost Breakdown - Super Compact */}
      <div className="mb-2 space-y-0.5 p-1.5 rounded-lg bg-gs-surface text-xs">
        <div className="flex justify-between">
          <span className="text-gs-muted">Monthly:</span>
          <span className="font-semibold text-gs-text">₹{Math.round(plan.price * 4.33)}</span>
        </div>
        <div className="flex justify-between">
          <span className="text-gs-muted">Yearly:</span>
          <span className="font-semibold text-gs-text">₹{plan.price * 52}</span>
        </div>
      </div>

      {/* 3-Year Projection - Super Compact */}
      <div className="mb-2 p-1.5 rounded-lg bg-blue-50 border border-blue-200 text-xs">
        <div className="font-semibold text-blue-900 mb-0.5">Over 3 years:</div>
        <div className="text-blue-800 text-xs leading-tight">
          Pay <span className="font-bold">₹{threeYearCost}</span> → <span className="font-bold">₹{potentialCoverage.toLocaleString()}</span>
        </div>
        <div className="mt-0.5 font-semibold text-blue-900 text-xs">Value: {valueMultiple}</div>
      </div>

      {/* Select Button - Always visible at bottom */}
      <motion.button
        whileTap={{ scale: 0.98 }}
        onClick={onSelect}
        disabled={isLoading || isPurchaseDisabled || isActive}
        className={`w-full py-2.5 px-4 rounded-lg font-semibold text-sm transition-all duration-200 ${
          isLoading || isPurchaseDisabled || isActive
            ? 'bg-slate-200 text-slate-600 border border-slate-300 cursor-not-allowed'
            : isActive
            ? 'bg-emerald-500 text-white'
            : isSelected
            ? 'bg-cyan-600 text-white shadow-lg'
            : isRecommended
              ? 'bg-gradient-to-r from-cyan-600 to-sky-700 text-white hover:shadow-lg'
              : 'bg-gs-surface text-gs-text hover:bg-gs-border'
        }`}
      >
        {isLoading ? (
          <span className="flex items-center justify-center gap-2">
            <motion.div
              animate={{ rotate: 360 }}
              transition={{ duration: 1, repeat: Infinity }}
              className="w-4 h-4 border-2 border-current border-t-transparent rounded-full"
            />
            Processing...
          </span>
        ) : isActive ? (
          'Plan Active'
        ) : isPurchaseDisabled ? (
          'Locked until expiry'
        ) : (
          'Pay through UPI'
        )}
      </motion.button>

      {isPurchaseDisabled && !isActive ? (
        <div className="mt-1 text-[10px] font-medium text-gs-warning text-center">{disabledReason}</div>
      ) : null}

      {/* Hover Indicator */}
      {isHovered && !isSelected && !isLoading && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          className="absolute inset-0 rounded-2xl bg-gradient-to-r from-gs-cyan/5 to-gs-electric/5 pointer-events-none"
        />
      )}
    </motion.div>
  )
}

export default PlanCard
