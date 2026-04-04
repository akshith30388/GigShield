# Weather Integration Guide

## Overview

GigShield now includes **real-time weather monitoring** with OpenWeatherMap API integration. The admin dashboard displays live weather data, air quality information, 5-day forecasts, and weather-based risk alerts.

---

## Architecture

### Components

#### 1. **WeatherDashboard Component** (`src/components/ui/WeatherDashboard.jsx`)
- **Purpose**: Displays comprehensive weather information on admin dashboard
- **Features**:
  - Current temperature, humidity, wind speed
  - Real-time weather severity classification (Clear/Moderate/Severe)
  - Air Quality Index (AQI) with pollutant breakdown
  - 5-day weather forecast
  - Detailed pollutant levels (PM2.5, PM10, NO₂, O₃, SO₂, CO)
  - Weather alert banner for hazardous conditions
  - Auto-updating every 10 minutes
  - Animated components with Framer Motion

#### 2. **Zustand Store Functions** (`src/store/dashboardStore.js`)

**New Store State:**
```javascript
{
  weather: {
    temperature: 28,
    humidity: 65,
    windSpeed: 12,
    description: 'Clear',
    severity: 'Low',
    lastUpdated: '2024-01-15T10:30:00Z'
  },
  aqi: {
    level: 85,
    pm25: 35,
    pm10: 60,
    no2: 45,
    o3: 25,
    so2: 10,
    co: 0.8,
    category: 'Satisfactory'
  },
  forecast: [
    {
      date: '2024-01-16',
      tempMax: 32,
      tempMin: 18,
      description: 'Partly Cloudy',
      humidity: 70
    }
  ],
  weatherAlert: {
    type: 'Normal',
    message: 'All systems normal',
    severity: 'Low'
  },
  weatherLoading: false
}
```

**New Store Actions:**

#### `fetchWeatherAlerts(latitude, longitude)`
Fetches real-time weather data from OpenWeatherMap API.

**Parameters:**
- `latitude` (number): Latitude coordinate (default: 17.3850 for Hyderabad)
- `longitude` (number): Longitude coordinate (default: 78.4867 for Hyderabad)

**Returns:** Promise that updates store state

**Example Usage:**
```javascript
const { fetchWeatherAlerts } = useDashboardStore()

// Fetch weather for specific location
await fetchWeatherAlerts(17.3850, 78.4867)

// Fetch with default location
await fetchWeatherAlerts()
```

**Lifecycle:**
1. Called automatically when dashboard hydrates (`useDashboardStore.hydrate()`)
2. Sets up polling interval (10 minutes)
3. Updates store with real-time data
4. Error handling with fallback to cached data

#### `buildRiskSummary(riskLogs, weatherData)`
Updated to integrate real weather data into risk calculations.

**Parameters:**
- `riskLogs` (array): Historical risk/alert logs
- `weatherData` (object, optional): Real weather data object containing weather and aqi

**Returns:** Risk summary object
```javascript
{
  weather: 'Clear|Moderate|Severe',
  aqi: '85', // AQI level as string
  alerts: '5 active logs'
}
```

**Weather Classification Logic:**
- **Severe**: Thunder/Storm detected OR wind speed > 40 m/s
- **Moderate**: Rain/Drizzle detected OR wind speed > 25 m/s OR humidity > 80%
- **Clear**: All other conditions

---

## API Integration

### OpenWeatherMap Configuration

**Environment Variables** (`.env`):
```env
VITE_WEATHER_API_KEY=1ccc9ff0676114a3fa884e6707652c74dd368ace
VITE_WEATHER_API_BASE=https://api.openweathermap.org/data/2.5
VITE_WEATHER_API_ENABLED=true
VITE_DEFAULT_CITY=Hyderabad
VITE_DEFAULT_LATITUDE=17.3850
VITE_DEFAULT_LONGITUDE=78.4867
```

### API Functions (`src/api/client.js`)

#### 1. **getWeatherData(lat, lon, city)**
Fetches current weather conditions.

**Response Structure:**
```javascript
{
  temperature: 28.5,
  humidity: 65,
  windSpeed: 12.3,
  description: 'Partly Cloudy',
  condition: 'clouds',
  pressure: 1013.25,
  visibility: 10000,
  feelsLike: 27.8
}
```

#### 2. **getAQIData(lat, lon)**
Fetches air quality information.

**Response Structure:**
```javascript
{
  level: 85, // 0-500 scale
  pm25: 35,  // PM2.5 in µg/m³
  pm10: 60,  // PM10 in µg/m³
  no2: 45,   // NO₂ in ppb
  o3: 25,    // O₃ in ppb
  so2: 10,   // SO₂ in ppb
  co: 0.8    // CO in ppm
}
```

#### 3. **getForecastData(lat, lon)**
Fetches 5-day weather forecast.

**Response Structure:**
```javascript
[
  {
    date: '2024-01-16',
    maxTemp: 32,
    minTemp: 18,
    avgHumidity: 70,
    description: 'Partly Cloudy'
  }
]
```

#### 4. **getWeatherSeverity(weatherData)**
Classifies weather severity level.

**Response:**
```javascript
'Clear' | 'Moderate' | 'Severe'
```

#### 5. **createWeatherAlert(weatherData, aqiData)**
Generates alert based on current conditions.

**Response Structure:**
```javascript
{
  type: 'Weather Alert',
  message: 'Heavy rainfall detected...',
  severity: 'High',
  timestamp: '2024-01-15T10:30:00Z'
}
```

#### 6. **getAllWeatherData(lat, lon, city)**
Comprehensive function that fetches all weather data in parallel.

**Response Structure:**
```javascript
{
  weather: {...},
  aqi: {...},
  forecast: [...],
  alert: {...},
  timestamp: '2024-01-15T10:30:00Z'
}
```

### Error Handling

All weather functions include fallback data:
- If API fails, returns cached/default data
- Console errors logged for debugging
- Store shows error messages but doesn't break UI
- Users can see last known weather state

---

## Integration in Admin Dashboard

### AdminOverview.jsx Changes

The WeatherDashboard component is now integrated into the admin overview page:

**Location:** Between StatCards and the two-column layout (India Map + Recent Events)

**Implementation:**
```jsx
import WeatherDashboard from '../../components/ui/WeatherDashboard'

export default function AdminOverview() {
  return (
    <div className="space-y-6">
      {/* StatCards */}
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {/* ... */}
      </div>

      {/* Weather Dashboard - NEW */}
      <motion.div
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2 }}
        className="bg-white rounded-lg p-6 shadow-md border border-gray-200"
      >
        <WeatherDashboard />
      </motion.div>

      {/* India Map + Recent Events */}
      <div className="grid gap-6 lg:grid-cols-[1.4fr_0.6fr]">
        {/* ... */}
      </div>
    </div>
  )
}
```

---

## Real-Time Updates

### Polling Mechanism

The WeatherDashboard component automatically sets up polling:

```javascript
useEffect(() => {
  // Fetch on mount
  fetchWeatherAlerts()

  // Set up polling (10 minutes)
  const interval = setInterval(() => {
    fetchWeatherAlerts()
  }, 600000) // 600000ms = 10 minutes

  return () => clearInterval(interval)
}, [fetchWeatherAlerts])
```

### Load Sequence

1. **Dashboard Loads** → `hydrate()` called
2. **Initial Data Fetched** → StatCards, sessions, plans loaded
3. **Weather Fetched Async** → `fetchWeatherAlerts()` called
4. **State Updated** → WeatherDashboard re-renders with real data
5. **Polling Started** → Updates every 10 minutes

---

## UI Components

### Weather Cards Display

**Current Weather (4-Card Grid):**
- Temperature (°C)
- Humidity (%)
- Wind Speed (m/s)
- Severity Level

**Air Quality Section:**
- AQI Level (0-500 scale)
- Category (Good/Satisfactory/Polluted/Poor/Very Poor/Severe)
- PM2.5, PM10 readings

**5-Day Forecast:**
- Date (abbreviated day name)
- Max/Min temperature
- Weather description
- Humidity %

**Pollutant Levels:**
- PM2.5, PM10, NO₂, O₃, SO₂, CO
- Units for each pollutant

### Color Coding

**Severity Levels:**
- 🟢 **Clear/Low**: Green backgrounds
- 🟡 **Moderate**: Orange backgrounds
- 🔴 **Severe**: Red backgrounds

**AQI Categories:**
- 0-50: Green (Good)
- 51-100: Yellow (Satisfactory)
- 101-200: Orange (Moderately Polluted)
- 201-300: Red (Poor)
- 301-400: Purple (Very Poor)
- 401+: Dark Red (Severe)

---

## Usage Examples

### 1. Access Weather Data in Components

```jsx
import { useDashboardStore } from '../store/dashboardStore'

function MyComponent() {
  const { weather, aqi, weatherLoading } = useDashboardStore()

  return (
    <div>
      <p>Temperature: {weather.temperature}°C</p>
      <p>AQI: {aqi.level}</p>
      {weatherLoading && <p>Updating...</p>}
    </div>
  )
}
```

### 2. Manually Fetch Weather

```jsx
const { fetchWeatherAlerts } = useDashboardStore()

// Fetch for specific location
const handleFetchWeather = async () => {
  await fetchWeatherAlerts(19.0760, 72.8777) // Mumbai
}
```

### 3. React to Weather Changes

```jsx
useEffect(() => {
  const unsubscribe = useDashboardStore.subscribe(
    (state) => state.weather,
    (weather) => {
      if (weather.severity === 'Severe') {
        console.log('Severe weather detected!')
        // Trigger notifications, disable features, etc.
      }
    }
  )
  return unsubscribe
}, [])
```

### 4. Display Weather Status in Custom Component

```jsx
function WeatherStatusWidget() {
  const { weather, aqi } = useDashboardStore()

  const getSeverityIcon = (severity) => {
    switch(severity.toLowerCase()) {
      case 'severe': return '⚠️'
      case 'moderate': return '⚡'
      case 'clear': return '☀️'
      default: return '❓'
    }
  }

  return (
    <div className="flex items-center gap-2">
      <span>{getSeverityIcon(weather.severity)}</span>
      <span>{weather.temperature}°C | AQI: {aqi.level}</span>
    </div>
  )
}
```

---

## Testing

### Test Weather Data Fetch

```bash
# In browser console
const { fetchWeatherAlerts } = window.useDashboardStore.getState()
await fetchWeatherAlerts()
```

### Check Store State

```bash
# In browser console
const state = window.useDashboardStore.getState()
console.log(state.weather)
console.log(state.aqi)
console.log(state.forecast)
```

### Monitor API Calls

1. Open DevTools → Network tab
2. Filter for requests to `api.openweathermap.org`
3. Verify successful responses (200 status)
4. Check response data structure

---

## Troubleshooting

### Weather Data Not Updating

**Issue**: WeatherDashboard showing cached data

**Solutions:**
1. Check .env variables are set correctly
2. Verify API key is valid in OpenWeatherMap dashboard
3. Check browser console for API errors
4. Clear browser cache and refresh
5. Manually call `fetchWeatherAlerts()`

### API Errors

**Common Errors:**
- `401 Unauthorized`: Invalid API key
- `429 Too Many Requests`: Rate limit exceeded
- `404 Not Found`: Coordinates out of service area

**Fallback**: App uses mock data when API fails

### Styling Issues

**If WeatherDashboard looks broken:**
- Verify Tailwind CSS is loaded
- Check Framer Motion animations
- Ensure Lucide icons are imported correctly
- Clear CSS cache

---

## Performance Considerations

### Polling Interval

Current: **10 minutes** (600,000ms)

**Alternatives:**
- Real-time (every 1 min): More API calls, higher cost
- 30 minutes: Less responsive, fewer updates
- On-demand: User clicks to refresh

### API Limits

OpenWeatherMap Free Plan:
- **Calls per minute**: 60
- **Calls per month**: Unlimited
- **Response time**: ~500ms-1s

### Optimization

1. **Parallel requests** via Promise.all
2. **Selective subscriptions** in Zustand
3. **Memoization** of components
4. **Lazy loading** of forecast cards

---

## Future Enhancements

1. **Multiple Location Tracking**: Monitor weather for different zones
2. **Weather-Based Notifications**: Alert admins of severe conditions
3. **Historical Weather Data**: Track weather patterns over time
4. **Risk Correlation**: Link weather severity to claims/disruptions
5. **Mobile App Integration**: Native weather widgets
6. **WebSocket Real-Time Updates**: Live updates instead of polling
7. **Weather Alerts API**: Get notifications instead of polling
8. **Custom Location Selection**: Admin selects monitoring regions

---

## API Costs

**OpenWeatherMap (Free Tier):**
- Current data: Included
- Forecast: Included
- Air pollution/AQI: Included
- Total cost: **$0** for free tier

**Scaling Recommendations:**
- Free tier sufficient for single location
- Upgrade to "Professional" for multiple zones
- Estimated cost: $40/month for 100k calls/month

---

## Support

For issues or questions:
1. Check browser console for error messages
2. Verify .env configuration
3. Test API key manually via curl
4. Check OpenWeatherMap service status
5. Review component props and state structure

---

## Quick Reference

| Feature | Location | Status |
|---------|----------|--------|
| Weather Data Fetch | `src/api/client.js` | ✅ Complete |
| Zustand Store Integration | `src/store/dashboardStore.js` | ✅ Complete |
| WeatherDashboard Component | `src/components/ui/WeatherDashboard.jsx` | ✅ Complete |
| AdminOverview Integration | `src/pages/admin/AdminOverview.jsx` | ✅ Complete |
| Real-time Polling | `WeatherDashboard.jsx` (useEffect) | ✅ Complete |
| Error Handling | All API functions | ✅ Complete |
| Environment Configuration | `.env` | ✅ Complete |

