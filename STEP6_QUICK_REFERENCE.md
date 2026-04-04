# Step 6 Email Verification - Quick Reference Guide

## UI Layout

```
┌─────────────────────────────────────────────────┐
│                                                   │
│               Step Indicator (6/7)               │
│                                                   │
├─────────────────────────────────────────────────┤
│                                                   │
│              Verify your email                   │
│   Step 6 of 7: we'll send a verification code    │
│              to your email.                      │
│                                                   │
├─────────────────────────────────────────────────┤
│                                                   │
│  ✉️  EMAIL ADDRESS                              │
│      user@example.com                            │
│                                                   │
├─────────────────────────────────────────────────┤
│                                                   │
│  [ ✉️  Send OTP  ]    ← Prominent button        │
│                                                   │
├─────────────────────────────────────────────────┤
│                                                   │
│  ✓ OTP sent to ak***@example.com               │ ← Success message
│                                                   │
├─────────────────────────────────────────────────┤
│                                                   │
│              ENTER OTP                           │
│   Check your email for the verification code    │
│                                                   │
│      [1] [2] [3] [4]    ← OTP Input fields     │
│                                                   │
│     Demo OTP: 1234      ← Demo badge           │
│                                                   │
│   [ ✓  Verify OTP  ]    ← Verify button        │
│                                                   │
│   Resend OTP in 25s     ← Countdown timer      │
│                                                   │
├─────────────────────────────────────────────────┤
│                                                   │
│      [ Back Button ]                             │
│                                                   │
└─────────────────────────────────────────────────┘
```

## Feature List

### Initial State (Before Send OTP)
- [✓] Email display card with icon
- [✓] Email address shown prominently
- [✓] "Send OTP" button visible and ready
- [✓] Beautiful gradient styling

### Sending State
- [✓] Button shows spinner animation
- [✓] Button text changes to "Sending OTP..."
- [✓] Button is disabled (no clicking during send)
- [✓] 500ms simulated delay

### After Success
- [✓] Green success message appears
- [✓] Message shows masked email
- [✓] OTP input section slides in
- [✓] 30-second countdown starts

### OTP Input State
- [✓] 4 input fields for OTP
- [✓] Helper text about checking email
- [✓] Blue badge showing demo OTP
- [✓] "Verify OTP" button (disabled until 4 digits)
- [✓] Countdown timer: "Resend OTP in XXs"

### After Countdown
- [✓] "Resend OTP" button becomes clickable
- [✓] User can request new OTP if needed

### Error State
- [✓] Red error message displays
- [✓] Input field borders turn red
- [✓] OTP auto-resets
- [✓] User can retry

## User Interactions

### Click "Send OTP"
```
1. Button becomes disabled
2. Shows loading spinner
3. Calls sendOtpEmail() function
4. OTP logged to console
5. Success message appears
6. OTP input section slides in
7. 30-second countdown starts
```

### Enter OTP
```
1. User types 4 digits (1234 in demo)
2. Each field auto-focuses to next
3. Verify button becomes enabled
4. User clicks "Verify OTP"
```

### Verify Success
```
1. OTP matches (1234)
2. Message: "OTP verified successfully."
3. Moves to Step 7 (Password setup)
```

### Verify Failure
```
1. OTP doesn't match entered value
2. Red error message shows
3. Suggests using demo OTP
4. Input fields clear
5. User can try again
```

### Resend OTP
```
1. Countdown reaches 0
2. "Resend OTP" link appears
3. User clicks link
4. New OTP sent
5. Countdown resets to 30s
6. Loading state shows on button
```

## Animation Timeline

```
┌──────┬──────┬──────┬──────┬──────┐
│ 0ms  │200ms │280ms │500ms │1000ms│
├──────┼──────┼──────┼──────┼──────┤
│Entry │Email │Send  │Msg   │Back  │
│fade  │card  │btn   │fade  │fade  │
│      │scale │spin  │in    │in    │
└──────┴──────┴──────┴──────┴──────┘
```

## CSS Classes Applied

### Email Display Card
```css
rounded-xl              /* 12px rounded corners */
border border-gs-border
bg-gradient-to-br       /* Gradient background */
from-gs-surface-2 to-white
p-4                     /* 16px padding */
shadow-sm               /* Subtle shadow */
```

### Send OTP Button
```css
w-full                  /* Full width */
gap-2                   /* Icon spacing */
transition delay-100    /* Smooth transitions */
hover:opacity-80        /* Hover effect */
disabled:opacity-50     /* Disabled state */
```

### Status Message
```css
w-full rounded-lg       /* Full width, rounded */
px-4 py-3               /* Padding */
text-sm font-medium     /* Font styling */
flex items-start gap-2  /* Flexbox layout */
border border-l-4       /* Left accent border */
```

### OTP Input
```css
gap-3                   /* Input spacing */
animate-pulse           /* Focus animation */
focus:ring-2            /* Focus ring */
border-2 border-red-400 /* Error border */
```

## Color Scheme

| Element | Color | Hex |
|---------|-------|-----|
| Success Text | Emerald 700 | #047857 |
| Success BG | Emerald 50 | #F0FDF4 |
| Success Border | Emerald 200 | #A7F3D0 |
| Error Text | Red 700 | #B91C1C |
| Error BG | Red 50 | #FEF2F2 |
| Error Border | Red 200 | #FECACA |
| Info Text | Blue 600 | #2563EB |
| Info BG | Blue 50 | #EFF6FF |
| Info Border | Blue 200 | #BFDBFE |
| Primary Button | Electric Blue | Primary gradient |

## Response Objects

### sendOtpEmail Success
```javascript
{
  success: true,
  message: "OTP sent to user@example.com",
  email: "user@example.com"
}
```

### sendOtpEmail Error
```javascript
{
  success: false,
  message: "Invalid email format"
}
```

## Browser Console Output

```javascript
🔐 GigShield Email OTP {
  recipient: "user@example.com",
  otp: "1234",
  timestamp: "2024-04-03T10:30:45.123Z"
}
```

## Accessibility Features

- [✓] Proper heading hierarchy (h2)
- [✓] Form labels with proper associations
- [✓] Error messages linked to inputs
- [✓] Keyboard navigation support
- [✓] Focus indicators on buttons
- [✓] Color not only indicator of status
- [✓] Icons with meaningful labels
- [✓] Clear microcopy for all actions

## Performance Notes

- Smooth 60fps animations using Framer Motion
- Optimized re-renders with AnimatePresence
- No layout shifts during animations
- Lazy-loaded OTP input section
- Efficient state management

## Testing Demo

1. **Click "Send OTP"**
   - Button shows loading state
   - Success message appears
   - OTP input section slides in

2. **Wait for OTP**
   - Can see "Demo OTP: 1234" in blue box
   - Check browser console for OTP details

3. **Enter OTP: 1234**
   - Click "Verify OTP"
   - Success message shows
   - Moved to Password setup (Step 7)

4. **Test Error**
   - Go back to Step 6
   - Click "Send OTP" again
   - Enter wrong OTP (e.g., 0000)
   - Error message shows
   - Input clears for retry

## Code References

- Email Service: `src/utils/emailService.js`
- Register Component: `src/pages/auth/Register.jsx`
- OTP Input: `src/components/ui/OTPInput.jsx`
- Button: `src/components/ui/Button.jsx`
- Styling: `tailwind.config.js` + custom CSS variables

## Known Limitations (Demo)

- OTP sent to browser console (not real email)
- Demo OTP is hardcoded as "1234"
- No actual email service integration
- 500ms artificial delay for UX

## Production Readiness

- [✓] No linting errors
- [✓] Smooth animations
- [✓] Error handling in place
- [✓] Loading states implemented
- [✓] Responsive design
- [✓] Professional UI
- [✓] Backend ready endpoint format
- [✓] Security validation
- [x] Actual email service (needed)
- [x] OTP expiration logic (needed)
- [x] Rate limiting (needed)
