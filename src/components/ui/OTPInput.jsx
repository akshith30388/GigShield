import { useEffect, useRef, useState } from 'react'

function OTPInput({
  onComplete,
  onChange,
  hasError,
  resetTrigger,
  length = 4,
  disabled = false
}) {
  const [values, setValues] = useState(Array(length).fill(''))
  const inputsRef = useRef([])

  useEffect(() => {
    if (!disabled) {
      inputsRef.current?.[0]?.focus()
    }
  }, [disabled])

  useEffect(() => {
    setValues(Array(length).fill(''))
  }, [length])

  // Reset OTP input when error occurs
  useEffect(() => {
    if (hasError || typeof resetTrigger !== 'undefined') {
      setValues(Array(length).fill(''))
      inputsRef.current?.[0]?.focus()
    }
  }, [hasError, resetTrigger, length])

  const updateValue = (index, value) => {
    const next = [...values]
    next[index] = value
    setValues(next)

    const joined = next.join('')
    onChange?.(joined)

    if (joined.length === length && !next.includes('')) {
      onComplete?.(joined)
    }
  }

  const handleChange = (index, event) => {
    const value = event.target.value.replace(/\D/g, '')
    if (!value) {
      updateValue(index, '')
      return
    }

    updateValue(index, value[0])
    if (index < length - 1) {
      inputsRef.current?.[index + 1]?.focus()
    }
  }

  const handleKeyDown = (index, event) => {
    if (event.key === 'Backspace' && values[index] === '' && index > 0) {
      inputsRef.current?.[index - 1]?.focus()
    }
  }

  const handlePaste = (event) => {
    event.preventDefault()
    const pasted = event.clipboardData.getData('text').replace(/\D/g, '').slice(0, length)
    if (!pasted) {
      return
    }

    const next = pasted.split('')
    const filled = Array(length)
      .fill('')
      .map((_, idx) => next[idx] || '')
    setValues(filled)
    const joined = filled.join('')
    onChange?.(joined)

    if (next.length === length) {
      onComplete?.(next.join(''))
    }
  }

  return (
    <div
      className={`flex gap-3 ${hasError ? 'animate-shake' : ''}`}
      onPaste={handlePaste}
    >
      {values.map((value, index) => (
        <input
          key={`otp-${index}`}
          ref={(el) => {
            inputsRef.current[index] = el
          }}
          value={value}
          onChange={(event) => handleChange(index, event)}
          onKeyDown={(event) => handleKeyDown(index, event)}
          maxLength={1}
          disabled={disabled}
          className={`h-12 w-10 rounded-[10px] border text-center font-mono text-lg text-gs-text focus:border-gs-electric focus:outline-none focus:ring-2 focus:ring-gs-electric/20 ${
            value ? 'border-gs-electric' : 'border-gs-border'
          } ${hasError ? 'border-gs-danger bg-red-50' : 'bg-white'} ${disabled ? 'cursor-not-allowed opacity-60' : ''}`}
        />
      ))}
    </div>
  )
}

export default OTPInput
