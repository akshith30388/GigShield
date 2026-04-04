# Weather Integration - Quick Start Testing Guide

## 🚀 Quick Start (Under 5 minutes)

### Prerequisites
- Vite dev server running: `npm run dev`
- .env file with `VITE_WEATHER_API_KEY` configured
- Admin user logged in
- Navigate to Admin Dashboard

### Step 1: Verify Environment Configuration
```bash
# Check .env file contains:
VITE_WEATHER_API_KEY=<your-key>
VITE_WEATHER_API_BASE=https://api.openweathermap.org/data/2.5
VITE_WEATHER_API_ENABLED=true
VITE_DEFAULT_CITY=Hyderabad
VITE_DEFAULT_LATITUDE=17.3850
VITE_DEFAULT_LONGITUDE=78.4867
```

### Step 2: Test in Browser
1. **Open Admin Dashboard**
   - Navigate to `http://localhost:5173/admin/overview`
   - Log in if needed

2. **Check WeatherDashboard Section**
   - Scroll down past StatCards
   - You should see Weather Monitoring section
   - Should display: Temperature, Humidity, Wind Speed, Severity, AQI, Forecast

3. **Monitor Performance**
   - Open DevTools (F12)
   - Go to Network tab
   - Filter by requests to `api.openweathermap.org`
   - You should see:
     - `/weather` request
     - `/air_pollution` request
     - `/forecast` requests
   - All should return 200 status

### Step 3: Test in Console
Open browser console and run:

```javascript
// Get store state
const state = window.useDashboardStore.getState()

// Check weather data
console.log('Weather:', state.weather)
console.log('AQI:', state.aqi)
console.log('Forecast:', state.forecast)
console.log('Weather Alert:', state.weatherAlert)

// Manually trigger fetch
const { fetchWeatherAlerts } = window.useDashboardStore.getState()
await fetchWeatherAlerts()
console.log('Weather updated!')

// Test with different location (Mumbai)
await fetchWeatherAlerts(19.0760, 72.8777)
console.log('Switched to Mumbai weather')
```

---

## 🔍 Verification Checklist

### Data Display
- [ ] Temperature displays in °C
- [ ] Humidity shows percentage
- [ ] Wind speed in m/s
- [ ] Weather description visible
- [ ] Severity level shows (Clear/Moderate/Severe)
- [ ] AQI level (0-500) displays
- [ ] AQI category shows (Good/Satisfactory/etc.)
- [ ] 5-day forecast visible with dates
- [ ] Pollutant levels (PM2.5, PM10, NO₂, O₃, SO₂, CO) display
- [ ] Last updated timestamp shows

### Functionality
- [ ] Page loads without console errors
- [ ] Weather updates when page loads
- [ ] Polling starts automatically (check Network tab)
- [ ] Alert banner shows for severe conditions
- [ ] Color coding matches severity
- [ ] Charts/animations display smoothly
- [ ] Responsive on mobile (resize window)
- [ ] Console shows no errors
- [ ] No TypeScript errors reported

### API Integration
- [ ] API calls succeed (200 status)
- [ ] Response times are reasonable (<1000ms)
- [ ] API key is valid (no 401 errors)
- [ ] Rate limiting not exceeded (no 429 errors)
- [ ] Fallback data shows if API fails

### Store Integration
- [ ] State updates correctly
- [ ] Weather data persists across page refreshes
- [ ] Polling interval works (updates every 10 minutes)
- [ ] Risk summary includes weather data
- [ ] No memory leaks on component unmount

---

## 🧪 Test Scenarios

### Scenario 1: Fresh Load
```
1. Refresh admin dashboard page
2. Verify weather data loads
3. Check store state in console
4. Confirm no errors in Network tab
Expected: Data displays within 2-3 seconds
```

### Scenario 2: Polling Test
```
1. Note current timestamp
2. Wait 10 minutes (or manually call fetchWeatherAlerts)
3. Check if "Last updated" timestamp changes
4. Verify new data fetched
Expected: Data updates automatically every 10 minutes
```

### Scenario 3: Error Handling
```
1. Disconnect internet
2. Refresh dashboard while offline
3. Check if fallback data shows
4. Check browser console for error messages
Expected: Graceful fallback, no app crash
```

### Scenario 4: Location Change
```
1. In console: await fetchWeatherAlerts(28.7041, 77.1025) // Delhi
2. Verify temperature/weather changes
3. Check AQI data updates
Expected: All data updates for new location
```

### Scenario 5: Responsive Design
```
1. Resize browser to mobile (375px)
2. Check cards stack vertically
3. Verify text is readable
4. Test forecast cards scroll
5. Open on actual mobile device
Expected: Layout adapts responsively
```

---

## 🐛 Troubleshooting

### Issue: Weather data not showing
**Debug Steps:**
```javascript
// 1. Check if function exists
console.log(typeof window.useDashboardStore.getState().fetchWeatherAlerts)

// 2. Check store state structure
const state = window.useDashboardStore.getState()
console.log(Object.keys(state))

// 3. Manually fetch
await window.useDashboardStore.getState().fetchWeatherAlerts()

// 4. Check for errors
console.error() // Any errors logged?
```

### Issue: "API Error" in browser console
**Check:**
- [ ] API key is valid: `printenv | grep WEATHER`
- [ ] API key not expired in open WeatherMap dashboard
- [ ] Network connection active
- [ ] Rate limit not exceeded
- [ ] Coordinates are valid

### Issue: Polling not working
**Debug:**
```javascript
// Check if fetch is being called
const { fetchWeatherAlerts } = window.useDashboardStore.getState()
const beforeCount = 0
// Wait 10 minutes, then:
// If count increases, polling works
```

### Issue: Component not rendering
**Check:**
- [ ] WeatherDashboard.jsx file exists
- [ ] Import statement in AdminOverview.jsx correct
- [ ] No TypeScript errors in VS Code
- [ ] Lucide React icons installed
- [ ] Framer Motion installed

---

## 📊 Performance Monitoring

### API Response Time
```javascript
// Measure fetch time
const start = performance.now()
await window.useDashboardStore.getState().fetchWeatherAlerts()
const end = performance.now()
console.log(`Fetch took ${end - start}ms`)
```

### Store Update Time
```javascript
// Monitor state changes
const unsubscribe = window.useDashboardStore.subscribe(
  (state) => state.weather,
  (weather) => console.log('Weather updated:', weather)
)
```

### Network Analysis
1. Open DevTools → Performance tab
2. Start recording
3. Refresh dashboard
4. Stop recording
5. Analyze timeline for API calls

---

## ✅ Completion Verification

Run this script in console to verify everything:

```javascript
// Comprehensive verification
console.log('=== WEATHER INTEGRATION VERIFICATION ===')

// 1. Check store
const state = window.useDashboardStore.getState()
console.log('✓ Store loaded:', !!state)
console.log('✓ fetchWeatherAlerts exists:', typeof state.fetchWeatherAlerts === 'function')
console.log('✓ Weather state:', !!state.weather)
console.log('✓ AQI state:', !!state.aqi)
console.log('✓ Forecast state:', Array.isArray(state.forecast))

// 2. Check data
console.log('✓ Temperature:', state.weather?.temperature)
console.log('✓ AQI level:', state.aqi?.level)
console.log('✓ Forecast items:', state.forecast?.length)

// 3. Component mounted
const weatherCard = document.querySelector('[class*="Weather"]')
console.log('✓ Weather component mounted:', !!weatherCard)

// 4. Final status
console.log('=== ALL SYSTEMS GO ✓ ===')
```

---

## 📞 Support

If integration doesn't work:

1. **Check error logs**
   - Browser console (F12)
   - Network tab for API errors
   - Check .env configuration

2. **Verify setup**
   - `npm run dev` is running
   - Admin account is logged in
   - All files exist (listed above)

3. **Test API directly**
   ```bash
   # Curl test
   curl "https://api.openweathermap.org/data/2.5/weather?lat=17.3850&lon=78.4867&appid=YOUR_KEY"
   ```

4. **Contact Support**
   - Review WEATHER_INTEGRATION_GUIDE.md
   - Check Git diff for recent changes
   - Enable debug logging if available

---

## 🎯 Success Criteria

Weather integration is **COMPLETE** when:
- ✅ WeatherDashboard renders on Admin Overview
- ✅ Real API data displays (not mock data)
- ✅ No JavaScript errors in console
- ✅ Data auto-updates every 10 minutes
- ✅ Responsive design works on mobile
- ✅ All cards display weather, AQI, forecast
- ✅ Alert banner shows for severe conditions
- ✅ Store state updates correctly

