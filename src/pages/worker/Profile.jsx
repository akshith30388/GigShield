import { useState } from 'react'
import { motion } from 'framer-motion'
import { useAuthStore } from '../../store/authStore'
import Card from '../../components/ui/Card'
import Badge from '../../components/ui/Badge'
import Button from '../../components/ui/Button'
import StatCard from '../../components/ui/StatCard'
import Input from '../../components/ui/Input'

// Mock profile data
const mockProfile = {
  name: 'Akshith',
  tagline: 'Gig Worker • Hyderabad',
  status: 'Active',
  statusColor: 'active',
  phone: '9876543210',
  email: 'akshith@example.com',
  city: 'Hyderabad',
  state: 'Telangana',
  platform: 'Zomato',
  partnerId: 'PART-2024-0891',
  gigScore: 78,
  trustScore: 92,
  areaType: 'Urban',
  experience: '2 years 4 months',
  totalSessions: 487,
  totalHours: 2156,
  totalDistance: '12,430 km',
  activePlan: 'Smart',
  planStatus: 'Active',
  dailyCoverage: '₹500',
  monthlyPrice: '₹999',
  planExpiry: '15 Aug 2026',
  daysRemaining: 134,
  totalInvested: 4995,
  totalPayouts: 8920,
  recentSessions: 45,
  recentClaims: 2,
  lastActive: '2 hours ago',
  weeklyActivity: [65, 78, 92, 88, 75, 85, 95]
}

// Simple bar chart component for weekly activity
function WeeklyActivityChart({ data = [] }) {
  const maxValue = Math.max(...data, 100)
  const days = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun']

  return (
    <div className="flex items-end justify-between gap-1 h-24">
      {data.map((value, idx) => (
        <div key={idx} className="flex flex-col items-center gap-1 flex-1">
          <motion.div
            className="w-full bg-gradient-to-t from-gs-electric to-gs-violet rounded-t"
            initial={{ height: 0 }}
            animate={{ height: `${(value / maxValue) * 100}%` }}
            transition={{ duration: 0.6, delay: idx * 0.05 }}
          />
          <span className="text-[10px] font-medium text-gs-muted">{days[idx]}</span>
        </div>
      ))}
    </div>
  )
}

// Progress bar component
function ProgressBar({ value = 0, max = 100, color = 'gs-electric', showLabel = true }) {
  const percentage = (value / max) * 100
  const getColor = () => {
    if (percentage >= 80) return 'bg-gs-success'
    if (percentage >= 60) return 'bg-gs-electric'
    if (percentage >= 40) return 'bg-gs-warning'
    return 'bg-gs-danger'
  }

  return (
    <div className="space-y-1">
      <div className="w-full bg-gs-surface-2 rounded-full h-2 overflow-hidden">
        <motion.div
          className={`h-full ${getColor()}`}
          initial={{ width: 0 }}
          animate={{ width: `${percentage}%` }}
          transition={{ duration: 0.6 }}
        />
      </div>
      {showLabel && (
        <div className="flex justify-between text-xs">
          <span className="text-gs-text font-semibold">{value}</span>
          <span className="text-gs-muted">{percentage.toFixed(0)}%</span>
        </div>
      )}
    </div>
  )
}

function Profile() {
  const { logout } = useAuthStore()
  const [showPasswordModal, setShowPasswordModal] = useState(false)
  const [editMode, setEditMode] = useState(false)
  const [editSection, setEditSection] = useState(null)
  const [showSaveAlert, setShowSaveAlert] = useState(false)

  // Form state for editable sections
  const [formData, setFormData] = useState({
    name: mockProfile.name,
    phone: mockProfile.phone,
    email: mockProfile.email,
    city: mockProfile.city,
    state: mockProfile.state,
    platform: mockProfile.platform,
    tagline: mockProfile.tagline
  })

  const [originalData, setOriginalData] = useState(formData)

  const handleEditClick = (section) => {
    setEditMode(true)
    setEditSection(section)
    setOriginalData(formData)
  }

  const handleInputChange = (field, value) => {
    setFormData(prev => ({
      ...prev,
      [field]: value
    }))
  }

  const handleSave = () => {
    setShowSaveAlert(true)
    setTimeout(() => {
      setEditMode(false)
      setEditSection(null)
      setShowSaveAlert(false)
    }, 2000)
  }

  const handleCancel = () => {
    setFormData(originalData)
    setEditMode(false)
    setEditSection(null)
  }

  // Calculate net profit/loss
  const netAmount = mockProfile.totalPayouts - mockProfile.totalInvested
  const isProfit = netAmount >= 0

  const containerVariants = {
    hidden: { opacity: 0 },
    visible: {
      opacity: 1,
      transition: {
        staggerChildren: 0.05,
        delayChildren: 0.1
      }
    }
  }

  const itemVariants = {
    hidden: { opacity: 0, y: 20 },
    visible: {
      opacity: 1,
      y: 0,
      transition: { duration: 0.4 }
    }
  }

  return (
    <motion.div
      className="space-y-6 max-w-7xl"
      variants={containerVariants}
      initial="hidden"
      animate="visible"
    >
      {/* Save Alert */}
      {showSaveAlert && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -10 }}
          className="fixed top-6 right-6 bg-gs-success text-white px-6 py-3 rounded-lg shadow-lg flex items-center gap-2 z-50"
        >
          <span className="text-xl">✓</span>
          <span className="font-semibold">Changes saved successfully!</span>
        </motion.div>
      )}

      {/* Header Section */}
      <motion.div variants={itemVariants}>
        <div className="gs-card px-6 py-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="flex items-center gap-4">
              {/* Avatar */}
              <div className="shrink-0">
                <div className="w-16 h-16 bg-gradient-to-br from-gs-electric to-gs-violet rounded-full flex items-center justify-center text-white font-bold text-xl shadow-lg">
                  {formData.name.charAt(0)}
                </div>
              </div>

              {/* Profile Info */}
              <div className="flex-1">
                <h1 className="text-2xl font-bold text-gs-text">
                  {formData.name}
                </h1>
                <p className="text-sm text-gs-muted mt-1">
                  {formData.tagline}
                </p>
                <div className="flex items-center gap-2 mt-2">
                  <Badge
                    status={mockProfile.statusColor}
                    label={`${mockProfile.status} • Protected`}
                  />
                </div>
              </div>
            </div>

            {/* Edit Button */}
            <div className="flex flex-col gap-2">
              {!editMode ? (
                <Button
                  variant="primary"
                  size="md"
                  className="whitespace-nowrap"
                  onClick={() => handleEditClick('personal')}
                >
                  ✎ Edit Profile
                </Button>
              ) : (
                <div className="flex gap-2">
                  <Button
                    variant="primary"
                    size="md"
                    onClick={handleSave}
                  >
                    ✓ Save Changes
                  </Button>
                  <Button
                    variant="secondary"
                    size="md"
                    onClick={handleCancel}
                  >
                    ✕ Cancel
                  </Button>
                </div>
              )}
            </div>
          </div>
        </div>
      </motion.div>

      {/* Section 2: Personal Details */}
      <motion.div variants={itemVariants}>
        <div className="gs-card px-6 py-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gs-text flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-gs-electric" />
              Personal Details
            </h2>
            {!editMode && (
              <button
                onClick={() => handleEditClick('personal')}
                className="text-xs font-semibold text-gs-electric hover:text-gs-elec-dim transition"
              >
                ✎ Edit
              </button>
            )}
          </div>

          {editMode && editSection === 'personal' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Full Name"
                value={formData.name}
                onChange={(e) => handleInputChange('name', e.target.value)}
                placeholder="Enter your full name"
              />
              <Input
                label="Phone Number"
                value={formData.phone}
                onChange={(e) => handleInputChange('phone', e.target.value)}
                placeholder="Enter phone number"
              />
              <Input
                label="Email"
                type="email"
                value={formData.email}
                onChange={(e) => handleInputChange('email', e.target.value)}
                placeholder="Enter email address"
              />
              <Input
                label="City"
                value={formData.city}
                onChange={(e) => handleInputChange('city', e.target.value)}
                placeholder="Enter city"
              />
              <Input
                label="State"
                value={formData.state}
                onChange={(e) => handleInputChange('state', e.target.value)}
                placeholder="Enter state"
              />
              <Input
                label="Platform"
                value={formData.platform}
                onChange={(e) => handleInputChange('platform', e.target.value)}
                placeholder="Enter platform"
              />
              <Input
                label="Tagline"
                value={formData.tagline}
                onChange={(e) => handleInputChange('tagline', e.target.value)}
                placeholder="Your tagline (e.g., 'Gig Worker • City')"
                className="md:col-span-2"
              />
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Full Name
                </p>
                <p className="text-sm font-medium text-gs-text">
                  {formData.name}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Phone Number
                </p>
                <p className="text-sm font-medium text-gs-text">
                  {formData.phone}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Email
                </p>
                <p className="text-sm font-medium text-gs-text">
                  {formData.email}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  City
                </p>
                <p className="text-sm font-medium text-gs-text">
                  {formData.city}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  State
                </p>
                <p className="text-sm font-medium text-gs-text">
                  {formData.state}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Platform
                </p>
                <p className="text-sm font-medium text-gs-text">
                  {formData.platform}
                </p>
              </div>
              <div className="space-y-1 md:col-span-2 lg:col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Partner ID
                </p>
                <p className="text-sm font-medium text-gs-text font-mono">
                  {mockProfile.partnerId}
                </p>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* Section 3: Gig Performance */}
      <motion.div variants={itemVariants}>
        <div className="gs-card px-6 py-6">
          <h2 className="text-lg font-bold text-gs-text mb-4 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-gs-electric" />
            Gig Performance
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Gig Score with Progress Bar */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                Gig Score
              </p>
              <ProgressBar
                value={mockProfile.gigScore}
                max={100}
                showLabel={true}
              />
              <p className="text-xs text-gs-muted mt-2">
                Excellent performance across all key metrics
              </p>
            </div>

            {/* Trust Score */}
            <div className="space-y-3">
              <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                Trust Score
              </p>
              <ProgressBar
                value={mockProfile.trustScore}
                max={100}
                showLabel={true}
              />
              <p className="text-xs text-gs-muted mt-2">
                High reliability and on-time delivery
              </p>
            </div>
          </div>

          {/* Performance Stats Grid */}
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-6 pt-6 border-t border-gs-border">
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                Area Type
              </p>
              <p className="text-sm font-medium text-gs-text">
                {mockProfile.areaType}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                Experience
              </p>
              <p className="text-sm font-medium text-gs-text">
                {mockProfile.experience}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                Total Sessions
              </p>
              <p className="text-sm font-medium text-gs-text">
                {mockProfile.totalSessions}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                Total Hours
              </p>
              <p className="text-sm font-medium text-gs-text">
                {mockProfile.totalHours}
              </p>
            </div>
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                Distance Covered
              </p>
              <p className="text-sm font-medium text-gs-text">
                {mockProfile.totalDistance}
              </p>
            </div>
          </div>
        </div>
      </motion.div>

      {/* Section 4: Plan Details */}
      <motion.div variants={itemVariants}>
        <div className="gs-card px-6 py-6">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gs-text flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-gs-electric" />
              Active Plan Details
            </h2>
            {!editMode && (
              <button
                onClick={() => handleEditClick('plan')}
                className="text-xs font-semibold text-gs-electric hover:text-gs-elec-dim transition"
              >
                ✎ Edit
              </button>
            )}
          </div>

          {editMode && editSection === 'plan' ? (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Input
                label="Plan Name"
                value={mockProfile.activePlan}
                placeholder="Enter plan name"
                disabled
                className="opacity-50 cursor-not-allowed"
              />
              <Input
                label="Daily Coverage Amount"
                value={mockProfile.dailyCoverage}
                placeholder="Enter coverage amount"
                disabled
                className="opacity-50 cursor-not-allowed"
              />
              <Input
                label="Monthly Price"
                value={mockProfile.monthlyPrice}
                placeholder="Enter monthly price"
                disabled
                className="opacity-50 cursor-not-allowed"
              />
              <Input
                label="Plan Expiry Date"
                value={mockProfile.planExpiry}
                placeholder="Enter expiry date"
                disabled
                className="opacity-50 cursor-not-allowed"
              />
              <p className="text-xs text-gs-muted mt-2 md:col-span-2">
                📌 Plan details are managed by the admin. Contact support to modify your plan.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Plan Name
                </p>
                <p className="text-sm font-medium text-gs-text">
                  {mockProfile.activePlan}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Plan Status
                </p>
                <Badge status="active" label="Active" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Daily Coverage
                </p>
                <p className="text-sm font-medium text-gs-text">
                  {mockProfile.dailyCoverage}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Monthly Price
                </p>
                <p className="text-sm font-medium text-gs-text font-mono">
                  {mockProfile.monthlyPrice}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Plan Expiry
                </p>
                <p className="text-sm font-medium text-gs-text">
                  {mockProfile.planExpiry}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Days Remaining
                </p>
                <p className="text-sm font-medium text-gs-electric">
                  {mockProfile.daysRemaining} days
                </p>
              </div>
            </div>
          )}
        </div>
      </motion.div>

      {/* Section 5: Financial Summary */}
      <motion.div variants={itemVariants}>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="gs-card px-5 py-4 border-t-4 border-t-gs-gold">
            <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
              Total Invested
            </p>
            <p className="text-2xl font-mono font-semibold text-gs-gold mt-2">
              ₹{mockProfile.totalInvested.toLocaleString()}
            </p>
          </div>
          <div className="gs-card px-5 py-4 border-t-4 border-t-gs-success">
            <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
              Total Payouts Received
            </p>
            <p className="text-2xl font-mono font-semibold text-gs-success mt-2">
              ₹{mockProfile.totalPayouts.toLocaleString()}
            </p>
          </div>
          <div
            className={`gs-card px-5 py-4 border-t-4 ${
              isProfit ? 'border-t-gs-success' : 'border-t-gs-danger'
            }`}
          >
            <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
              Net Profit
            </p>
            <p
              className={`text-2xl font-mono font-semibold mt-2 ${
                isProfit ? 'text-gs-success' : 'text-gs-danger'
              }`}
            >
              ₹{netAmount.toLocaleString()}
            </p>
          </div>
        </div>
      </motion.div>

      {/* Section 6: Activity Summary */}
      <motion.div variants={itemVariants}>
        <div className="gs-card px-6 py-6">
          <h2 className="text-lg font-bold text-gs-text mb-4 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-gs-electric" />
            Activity Summary
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Activity Stats */}
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Recent Sessions
                </p>
                <p className="text-2xl font-mono font-semibold text-gs-electric">
                  {mockProfile.recentSessions}
                </p>
              </div>
              <div className="space-y-1">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Recent Claims
                </p>
                <p className="text-2xl font-mono font-semibold text-gs-warning">
                  {mockProfile.recentClaims}
                </p>
              </div>
              <div className="space-y-1 col-span-2">
                <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted">
                  Last Active
                </p>
                <p className="text-sm font-medium text-gs-text">
                  {mockProfile.lastActive}
                </p>
              </div>
            </div>

            {/* Weekly Activity Chart */}
            <div className="space-y-1">
              <p className="text-xs font-semibold uppercase tracking-wide text-gs-muted mb-2">
                Weekly Activity
              </p>
              <WeeklyActivityChart data={mockProfile.weeklyActivity} />
            </div>
          </div>
        </div>
      </motion.div>

      {/* Section 7: Security */}
      <motion.div variants={itemVariants}>
        <div className="gs-card px-6 py-6">
          <h2 className="text-lg font-bold text-gs-text mb-4 flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-gs-electric" />
            Security
          </h2>
          <div className="flex flex-col sm:flex-row gap-4">
            <Button
              variant="secondary"
              onClick={() => setShowPasswordModal(true)}
            >
              🔑 Change Password
            </Button>
            <Button
              variant="danger"
              onClick={() => {
                if (window.confirm('Are you sure you want to logout?')) {
                  logout()
                }
              }}
            >
              🚪 Logout
            </Button>
          </div>
        </div>
      </motion.div>
    </motion.div>
  )
}

export default Profile
