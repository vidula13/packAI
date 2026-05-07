'use client'

// Condition → emoji map — keeps the strip compact and scannable
const CONDITION_EMOJI = {
  'sunny':          '☀️',
  'mostly sunny':   '🌤',
  'partly cloudy':  '⛅',
  'overcast':       '☁️',
  'foggy':          '🌫',
  'drizzle':        '🌦',
  'rainy':          '🌧',
  'heavy rain':     '⛈',
  'showers':        '🌦',
  'heavy showers':  '⛈',
  'snowy':          '🌨',
  'heavy snow':     '❄️',
  'stormy':         '⛈',
}

// Temp → background tint — gives instant visual heat/cold signal
function tempTint(max) {
  if (max >= 32) return 'rgba(255, 160, 80, 0.12)'   // hot — warm orange
  if (max >= 26) return 'rgba(255, 210, 80, 0.12)'   // warm — yellow
  if (max >= 18) return 'rgba(100, 200, 180, 0.12)'  // mild — teal
  return 'rgba(130, 170, 255, 0.12)'                  // cool — blue
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00')
  return {
    weekday: d.toLocaleDateString('en-US', { weekday: 'short' }),
    date:    d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
  }
}

export default function WeatherStrip({ weather }) {
  if (!weather?.length) return null

  return (
    <div className="strip-wrap">
      <div className="strip-header">
        <span className="strip-title">Weather Forecast</span>
        {weather.some(d => d.source === 'climate_average') && (
          <span className="strip-note">
            * some days show historical averages
          </span>
        )}
      </div>

      <div className="strip-scroll">
        {weather.map((day, i) => {
          const { weekday, date } = formatDate(day.date)
          const emoji = CONDITION_EMOJI[day.condition] || '⛅'
          const isRainy = day.rain >= 50

          return (
            <div
              key={day.date}
              className="day-card"
              style={{ background: tempTint(day.max) }}
            >
              <span className="day-weekday">{weekday}</span>
              <span className="day-date">{date}</span>
              <span className="day-emoji">{emoji}</span>
              <span className="day-max">{day.max}°</span>
              <span className="day-min">{day.min}°</span>
              {isRainy && (
                <span className="day-rain">💧 {day.rain}%</span>
              )}
              {day.source === 'climate_average' && (
                <span className="day-avg">*</span>
              )}
            </div>
          )
        })}
      </div>

      <style jsx>{`
        .strip-wrap {
          margin: 0 2rem 0;
          max-width: 900px;
          margin-left: auto;
          margin-right: auto;
          padding: 0 2rem;
        }

        .strip-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 0.6rem;
        }
        .strip-title {
          font-size: 0.75rem;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--ink-muted);
          font-weight: 500;
        }
        .strip-note {
          font-size: 0.72rem;
          color: var(--ink-muted);
          opacity: 0.7;
          font-style: italic;
        }

        /* Horizontally scrollable row of day cards */
        .strip-scroll {
          display: flex;
          gap: 0.5rem;
          overflow-x: auto;
          padding-bottom: 0.5rem;
          scrollbar-width: thin;
          scrollbar-color: var(--clay) transparent;
          -webkit-overflow-scrolling: touch;
        }
        .strip-scroll::-webkit-scrollbar {
          height: 3px;
        }
        .strip-scroll::-webkit-scrollbar-thumb {
          background: var(--clay);
          border-radius: 3px;
        }

        /* Individual day card */
        .day-card {
          flex-shrink: 0;
          width: 72px;
          border-radius: 10px;
          border: 1px solid var(--sand-dark);
          padding: 0.6rem 0.4rem;
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 0.2rem;
          position: relative;
          transition: transform 0.15s;
        }
        .day-card:hover {
          transform: translateY(-2px);
          box-shadow: 0 4px 12px rgba(28,25,23,0.08);
        }

        .day-weekday {
          font-size: 0.7rem;
          font-weight: 600;
          color: var(--ink-muted);
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .day-date {
          font-size: 0.68rem;
          color: var(--ink-muted);
          white-space: nowrap;
        }
        .day-emoji {
          font-size: 1.4rem;
          margin: 0.2rem 0;
          line-height: 1;
        }
        .day-max {
          font-size: 0.9rem;
          font-weight: 600;
          color: var(--ink);
          font-family: 'Playfair Display', serif;
        }
        .day-min {
          font-size: 0.72rem;
          color: var(--ink-muted);
        }
        .day-rain {
          font-size: 0.65rem;
          color: #3B82F6;
          font-weight: 500;
          margin-top: 0.1rem;
        }
        .day-avg {
          position: absolute;
          top: 4px;
          right: 6px;
          font-size: 0.65rem;
          color: var(--ink-muted);
          opacity: 0.6;
        }
      `}</style>
    </div>
  )
}