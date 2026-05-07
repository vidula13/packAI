// Open-Meteo is free, no API key required.
// Docs: https://open-meteo.com/en/docs

const FORECAST_BASE = 'https://api.open-meteo.com/v1/forecast'
const CLIMATE_BASE  = 'https://climate-api.open-meteo.com/v1/climate'

// WMO weather codes → human readable condition
// Full list: https://open-meteo.com/en/docs#weathervariables
const WMO_CODES = {
  0:  'sunny',
  1:  'mostly sunny', 2: 'partly cloudy', 3: 'overcast',
  45: 'foggy',        48: 'foggy',
  51: 'drizzle',      53: 'drizzle',      55: 'drizzle',
  61: 'rainy',        63: 'rainy',        65: 'heavy rain',
  71: 'snowy',        73: 'snowy',        75: 'heavy snow',
  80: 'showers',      81: 'showers',      82: 'heavy showers',
  95: 'stormy',       96: 'stormy',       99: 'stormy',
}

function resolveCondition(code) {
  return WMO_CODES[code] || 'partly cloudy'
}

// ─── Real Forecast (within 16 days) ───────────────────────────────────────────
async function fetchForecast(lat, lng, startDate, endDate) {
  const params = new URLSearchParams({
    latitude:   lat,
    longitude:  lng,
    daily:      [
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_probability_max',
      'weathercode',
    ].join(','),
    timezone:   'auto',  // returns temps in the destination's local timezone
    start_date: startDate,
    end_date:   endDate,
  })

  const res = await fetch(`${FORECAST_BASE}?${params}`)
  if (!res.ok) throw new Error(`Forecast fetch failed: ${res.status}`)
  const data = await res.json()

  // Open-Meteo returns parallel arrays — zip them into per-day objects
  return data.daily.time.map((date, i) => ({
    date,
    max:       Math.round(data.daily.temperature_2m_max[i]),
    min:       Math.round(data.daily.temperature_2m_min[i]),
    rain:      data.daily.precipitation_probability_max[i] ?? 0,
    condition: resolveCondition(data.daily.weathercode[i]),
    source:    'forecast', // lets Agent 2 know this is real data
  }))
}

// ─── Climate Averages (beyond 16 days) ────────────────────────────────────────
// Uses historical data from 1990-2020 to estimate typical weather.
// Less precise than a forecast but far better than nothing for future trips.
async function fetchClimateAverages(lat, lng, startDate, endDate) {
  const params = new URLSearchParams({
    latitude:   lat,
    longitude:  lng,
    daily:      [
      'temperature_2m_max',
      'temperature_2m_min',
      'precipitation_sum',
    ].join(','),
    // Climate API requires a reference year range
    start_date: startDate.replace(/^\d{4}/, '1990'),
    end_date:   endDate.replace(/^\d{4}/, '1990'),
    models:     'EC_Earth3P_HR',
  })

  const res = await fetch(`${CLIMATE_BASE}?${params}`)
  if (!res.ok) throw new Error(`Climate fetch failed: ${res.status}`)
  const data = await res.json()

  // Map climate data back to actual trip dates
  const tripDays = getTripDates(startDate, endDate)
  return tripDays.map((date, i) => ({
    date,
    max:       Math.round(data.daily.temperature_2m_max[i] ?? 20),
    min:       Math.round(data.daily.temperature_2m_min[i] ?? 14),
    // Convert precipitation mm to rough probability
    rain:      Math.min(100, Math.round((data.daily.precipitation_sum[i] ?? 0) * 10)),
    condition: (data.daily.precipitation_sum[i] ?? 0) > 5 ? 'rainy' : 'partly cloudy',
    source:    'climate_average', // Agent 2 knows to be less specific about weather
  }))
}

// ─── Main Export ───────────────────────────────────────────────────────────────
// Automatically picks forecast vs climate based on how far ahead the trip is.
// Handles partial overlap too — e.g. trip starts in 10 days (forecast available)
// but ends in 20 days (needs climate for the tail end).
export async function fetchTripWeather(lat, lng, startDate, endDate) {
  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const start = new Date(startDate)
  const forecastCutoff = new Date(today)
  forecastCutoff.setDate(today.getDate() + 15) // 16 days including today

  try {
    if (start > forecastCutoff) {
      // Entire trip is beyond forecast range — use climate averages
      console.log('[Weather] Using climate averages for', startDate, '-', endDate)
      return await fetchClimateAverages(lat, lng, startDate, endDate)

    } else {
      // At least some days have real forecast data
      const end = new Date(endDate)

      if (end <= forecastCutoff) {
        // Entire trip within forecast range
        console.log('[Weather] Using real forecast for', startDate, '-', endDate)
        return await fetchForecast(lat, lng, startDate, endDate)

      } else {
        // Trip spans both — split and merge
        const forecastEnd = forecastCutoff.toISOString().split('T')[0]
        const climateStart = new Date(forecastCutoff)
        climateStart.setDate(climateStart.getDate() + 1)
        const climateStartStr = climateStart.toISOString().split('T')[0]

        console.log('[Weather] Splitting: forecast until', forecastEnd, '+ climate from', climateStartStr)

        const [forecastData, climateData] = await Promise.all([
          fetchForecast(lat, lng, startDate, forecastEnd),
          fetchClimateAverages(lat, lng, climateStartStr, endDate),
        ])

        return [...forecastData, ...climateData]
      }
    }
  } catch (err) {
    // If weather fetch fails entirely, return a neutral fallback
    // so outfit generation can still proceed without crashing
    console.error('[Weather] Fetch failed, using neutral fallback:', err.message)
    return getTripDates(startDate, endDate).map(date => ({
      date,
      max:       25,
      min:       18,
      rain:      20,
      condition: 'partly cloudy',
      source:    'fallback',
    }))
  }
}

// Helper — generate array of date strings between two dates
function getTripDates(startDate, endDate) {
  const dates = []
  const current = new Date(startDate)
  const end = new Date(endDate)
  while (current <= end) {
    dates.push(current.toISOString().split('T')[0])
    current.setDate(current.getDate() + 1)
  }
  return dates
}