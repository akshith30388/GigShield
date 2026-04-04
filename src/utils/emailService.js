/**
 * Email Service for OTP Verification
 * Connects to backend server at http://localhost:3001/api/send-otp-email
 */

/**
 * Generate a random OTP (Frontend - for validation only)
 * @param {number} length - Length of OTP (default: 6)
 * @returns {string}
 */
export const generateOTP = (length = 6) => {
  return Math.floor(Math.pow(10, length - 1) + Math.random() * 9 * Math.pow(10, length - 1))
    .toString()
    .substring(0, length)
}

/**
 * Send OTP to user's email via backend server
 * 
 * @param {string} userEmail - Recipient email address
 * @returns {Promise<{success: boolean, message: string, otp: string}>}
 */
export const sendOtpEmail = async (userEmail) => {
  try {
    if (!userEmail) {
      return {
        success: false,
        message: 'Invalid email address'
      }
    }

    // Validate email format
    const emailRegex = /^\S+@\S+\.\S+$/
    if (!emailRegex.test(userEmail)) {
      return {
        success: false,
        message: 'Invalid email format'
      }
    }

    // Call backend API
    const response = await fetch('http://localhost:3001/api/send-otp-email', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ email: userEmail })
    })

    const data = await response.json()

    if (!response.ok) {
      return {
        success: false,
        message: data.message || 'Failed to send OTP. Please check if the server is running.'
      }
    }

    console.info('✅ OTP Sent Successfully', {
      recipient: userEmail,
      otp: data.otp,
      timestamp: new Date().toISOString(),
      message: 'OTP has been sent to your email'
    })

    return {
      success: true,
      message: data.message || `OTP sent to ${userEmail}`,
      otp: data.otp,
      expiresIn: data.expiresIn || 300 // 5 minutes in seconds
    }
  } catch (error) {
    console.error('Email sending error:', error)
    return {
      success: false,
      message: 'Failed to send OTP. Is the server running on port 3001? Start it with: npm run dev (in server folder)'
    }
  }
}

/**
 * Verify OTP (universal function for both email and phone)
 * @param {string} userOtp - User entered OTP
 * @param {string} expectedOtp - Expected OTP
 * @returns {boolean}
 */
export const verifyOtp = (userOtp, expectedOtp) => {
  return String(userOtp).trim() === String(expectedOtp).trim()
}

/**
 * Mask email address for display
 * @param {string} email - Email to mask
 * @returns {string}
 */
export const maskEmail = (email) => {
  if (!email) return ''
  const [localPart, domain] = email.split('@')
  if (!localPart || !domain) return email

  const visibleChars = Math.max(1, Math.floor(localPart.length / 3))
  const masked = localPart.substring(0, visibleChars) + '*'.repeat(Math.max(1, localPart.length - visibleChars))
  return `${masked}@${domain}`
}

export default {
  sendOtpEmail,
  verifyOtp,
  maskEmail
}
