import React, { useEffect, useState } from 'react'
import { motion } from 'framer-motion'
import { Cloud, Droplets, Wind, AlertTriangle, TrendingUp } from 'lucide-react'
import { useDashboardStore } from '../../store/dashboardStore'

const WeatherDashboard = () => {
  const {
    weather,
    aqi,
    forecast,
    weatherAlert,
    weatherLoading,
    fetchWeatherAlerts
  } = useDashboardStore()

  const [pollingInterval, setPollingInterval] = useState(null)

  useEffect(() => {
    // Fetch weather on mount
    fetchWeatherAlerts()

    // Set up polling for real-time updates (every 10 minutes)
    const interval = setInterval(() => {
      fetchWeatherAlerts()
    }, 600000) // 10 minutes

    setPollingInterval(interval)

    return () => {
      if (interval) {
        clearInterval(interval)
      }
    }
  }, [fetchWeatherAlerts])

  const getSeverityColor = (severity) => {
    switch (String(severity).toLowerCase()) {
      case 'severe':
        return 'bg-red-500/10 border-red-500/50 text-red-700'
      case 'moderate':
        return 'bg-orange-500/10 border-orange-500/50 text-orange-700'
      case 'clear':
      case 'low':
        return 'bg-green-500/10 border-green-500/50 text-green-700'
      default:
        return 'bg-blue-500/10 border-blue-500/50 text-blue-700'
    }
  }

  const getAQICategory = (level) => {
    if (level <= 50) return { label: 'Good', color: 'text-green-600', bg: 'bg-green-50' }
    if (level <= 100) return { label: 'Satisfactory', color: 'text-yellow-600', bg: 'bg-yellow-50' }
    if (level <= 200) return { label: 'Moderately Polluted', color: 'text-orange-600', bg: 'bg-orange-50' }
    if (level <= 300) return { label: 'Poor', color: 'text-red-600', bg: 'bg-red-50' }
    if (level <= 400) return { label: 'Very Poor', color: 'text-purple-600', bg: 'bg-purple-50' }
    return { label: 'Severe', color: 'text-red-700', bg: 'bg-red-100' }
  }

  const aqiCategory = getAQICategory(aqi?.level)

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h2 className="text-2xl font-bold text-gray-900">Weather Monitoring</h2>
          <p className="text-sm text-gray-600 mt-1">
            Last updated: {weather?.lastUpdated ? new Date(weather.lastUpdated).toLocaleDateString('en-IN', { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' }) : 'Never'}
          </p>
        </div>
        {weatherLoading && (
          <div className="flex items-center gap-2 text-blue-600">
            <div className="w-2 h-2 bg-blue-600 rounded-full animate-pulse" />
            <span className="text-sm">Updating...</span>
          </div>
        )}
      </div>

      {/* Alert Banner */}
      {weatherAlert?.severity !== 'Low' && (
        <motion.div
          initial={{ opacity: 0, y: -10 }}
          animate={{ opacity: 1, y: 0 }}
          className={`p-4 rounded-lg border ${getSeverityColor(weatherAlert?.severity)} flex items-start gap-3`}
        >
          <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
          <div>
            <h3 className="font-semibold">{weatherAlert?.type || 'Weather Alert'}</h3>
            <p className="text-sm mt-1">{weatherAlert?.message || 'Monitor current weather conditions'}</p>
          </div>
        </motion.div>
      )}

      {/* Main Weather Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Temperature Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          className="bg-gradient-to-br from-blue-50 to-blue-100 rounded-lg p-6 border border-blue-200"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium text-blue-700">Temperature</span>
            <Cloud className="w-5 h-5 text-blue-600" />
          </div>
          <div className="text-3xl font-bold text-blue-900">{weather?.temperature || 28}°C</div>
          <p className="text-xs text-blue-600 mt-2">{weather?.description || 'Clear'}</p>
        </motion.div>

        {/* Humidity Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.1 }}
          className="bg-gradient-to-br from-cyan-50 to-cyan-100 rounded-lg p-6 border border-cyan-200"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium text-cyan-700">Humidity</span>
            <Droplets className="w-5 h-5 text-cyan-600" />
          </div>
          <div className="text-3xl font-bold text-cyan-900">{weather?.humidity || 65}%</div>
          <p className="text-xs text-cyan-600 mt-2">
            {weather?.humidity > 80 ? 'High' : weather?.humidity > 50 ? 'Moderate' : 'Low'}
          </p>
        </motion.div>

        {/* Wind Speed Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.2 }}
          className="bg-gradient-to-br from-green-50 to-green-100 rounded-lg p-6 border border-green-200"
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium text-green-700">Wind Speed</span>
            <Wind className="w-5 h-5 text-green-600" />
          </div>
          <div className="text-3xl font-bold text-green-900">{weather?.windSpeed || 12} m/s</div>
          <p className="text-xs text-green-600 mt-2">
            {weather?.windSpeed > 25 ? 'Strong' : weather?.windSpeed > 10 ? 'Moderate' : 'Light'}
          </p>
        </motion.div>

        {/* Severity Card */}
        <motion.div
          initial={{ opacity: 0, scale: 0.95 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ delay: 0.3 }}
          className={`rounded-lg p-6 border ${getSeverityColor(weather?.severity)}`}
        >
          <div className="flex items-center justify-between mb-4">
            <span className="text-sm font-medium">Severity</span>
            <TrendingUp className="w-5 h-5" />
          </div>
          <div className="text-3xl font-bold capitalize">{weather?.severity || 'Low'}</div>
          <p className="text-xs mt-2">Current risk level</p>
        </motion.div>
      </div>

      {/* AQI Section */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.4 }}
        className={`rounded-lg p-6 border ${aqiCategory.bg}`}
      >
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Air Quality Index (AQI)</h3>
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="text-center">
            <span className="text-3xl font-bold text-gray-900">{aqi?.level || 0}</span>
            <p className={`text-sm font-medium ${aqiCategory.color}`}>{aqiCategory.label}</p>
          </div>
          <div className="text-center border-l border-gray-300">
            <span className="text-2xl font-semibold text-gray-700">{aqi?.pm25 || 0}</span>
            <p className="text-xs text-gray-600">PM2.5</p>
          </div>
          <div className="text-center border-l border-gray-300">
            <span className="text-2xl font-semibold text-gray-700">{aqi?.pm10 || 0}</span>
            <p className="text-xs text-gray-600">PM10</p>
          </div>
          <div className="text-center border-l border-gray-300">
            <span className="text-2xl font-semibold text-gray-700">{aqi?.no2 || 0}</span>
            <p className="text-xs text-gray-600">NO₂</p>
          </div>
        </div>
      </motion.div>

      {/* Forecast Section */}
      {forecast && forecast.length > 0 && (
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.5 }}
          className="bg-gray-50 rounded-lg p-6 border border-gray-200"
        >
          <h3 className="text-lg font-semibold text-gray-900 mb-4">5-Day Forecast</h3>
          <div className="grid grid-cols-2 md:grid-cols-5 gap-3">
            {forecast.map((day, idx) => (
              <div
                key={idx}
                className="bg-white rounded-lg p-3 border border-gray-200 text-center"
              >
                <p className="text-xs font-medium text-gray-600 mb-2">
                  {new Date(day?.date).toLocaleDateString('en-IN', { weekday: 'short' })}
                </p>
                <div className="space-y-1">
                  <p className="text-sm font-bold text-gray-900">
                    {Math.round((day?.tempMax || 28 + day?.tempMin || 18) / 2)}°
                  </p>
                  <p className="text-xs text-gray-600 line-clamp-1">{day?.description || 'N/A'}</p>
                  <div className="text-xs text-blue-600">💧 {day?.humidity || 0}%</div>
                </div>
              </div>
            ))}
          </div>
        </motion.div>
      )}

      {/* Additional Pollutants */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.6 }}
        className="bg-gray-50 rounded-lg p-6 border border-gray-200"
      >
        <h3 className="text-lg font-semibold text-gray-900 mb-4">Pollutant Levels</h3>
        <div className="grid grid-cols-2 md:grid-cols-6 gap-4">
          {[
            { label: 'PM2.5', value: aqi?.pm25, unit: 'µg/m³' },
            { label: 'PM10', value: aqi?.pm10, unit: 'µg/m³' },
            { label: 'NO₂', value: aqi?.no2, unit: 'ppb' },
            { label: 'O₃', value: aqi?.o3, unit: 'ppb' },
            { label: 'SO₂', value: aqi?.so2, unit: 'ppb' },
            { label: 'CO', value: aqi?.co, unit: 'ppm' }
          ].map((pollutant, idx) => (
            <div key={idx} className="bg-white rounded-lg p-3 border border-gray-200 text-center">
              <p className="text-xs font-medium text-gray-600 mb-1">{pollutant.label}</p>
              <p className="text-lg font-bold text-gray-900">{pollutant.value || 0}</p>
              <p className="text-xs text-gray-500">{pollutant.unit}</p>
            </div>
          ))}
        </div>
      </motion.div>
    </div>
  )
}

export default WeatherDashboard
