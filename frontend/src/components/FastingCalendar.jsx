import { useEffect, useState } from 'react'
import LoadingSkeleton from './LoadingSkeleton'
import { useSwipeable } from 'react-swipeable'

import { FAST_CLASSES, FAST_LABELS, CELEBRATION_LABELS } from '../constants'

const HIJRI_MONTHS = {
  1: "Muharram",
  2: "Safar",
  3: "Rabi al-Awwal",
  4: "Rabi al-Thani",
  5: "Jumada al-Awwal",
  6: "Jumada al-Thani",
  7: "Rajab",
  8: "Shaban",
  9: "Ramadan",
  10: "Shawwal",
  11: "Dhul Qadah",
  12: "Dhul Hijjah",
}

const FAST_DESCRIPTIONS = {
  ramadan: "The holy month of fasting — obligatory for adult Muslims who are able. Fast from Fajr (Astronomical dawn) to Maghrib (sunset). The month lasts for around 29-30 days.",
  weekly_sunnah: "Voluntary fasts on Mondays and Thursdays, following the practice of the Prophet Muhammad ﷺ (peace and blessings be upon him).",
  ayyam_al_bid: "The White Days — voluntary fasts on the 13th, 14th, and 15th of each lunar month, named for the full moon.",
  arafah: "The Day of Arafah — the 9th of Dhul Hijjah. One of the most virtuous voluntary fasts, observed by Muslims not performing Hajj (pilgrimage to Mecca).",
  ashura: "Ashura — the 10th of Muharram. A highly recommended voluntary fast, paired with the 9th or 11th of Muharram.",
  dhul_hijjah_early: "The first nine days of Dhul Hijjah — among the most blessed days of the Islamic year, especially for worship and optional fasting.",
  extra: "An extra fast you've added on a non-scheduled day.",
  skipped: "A scheduled fast you marked as skipped.",
  prohibited: "Days when fasting is not allowed: the two Eids and the three days after Eid al-Adha.",
}

const CELEBRATION_DESCRIPTIONS = {
  eid_al_fitr: "Eid al-Fitr — the Festival of Breaking Fast, celebrated on the 1st of Shawwal after Ramadan ends. Fasting is prohibited as it is a day of gratitude and communal celebration.",
  eid_al_adha: "Eid al-Adha — the Festival of Sacrifice, celebrated on the 10th of Dhul Hijjah. Fasting is prohibited in honour of Ibrahim's ﷺ devotion and the days of Hajj.",
  ayyam_al_tashreeq: "Ayyam al-Tashreeq — the 11th, 12th, and 13th of Dhul Hijjah. These are days of eating, drinking, and remembrance of Allah. Fasting is prohibited.",
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat']
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December'
]

const hijriCache = {};

async function fetchHijriMonth(year, month) {
  const cacheKey = `${year}-${month}`;
  if (hijriCache[cacheKey]) return hijriCache[cacheKey];

  try {
    const res = await fetch(`https://api.aladhan.com/v1/gToHCalendar/${month}/${year}`)
    const data = await res.json()
    const hijriMap = {}
    const monthNames = new Set()
    const years = new Set()

    if (data.data && Array.isArray(data.data)) {
      data.data.forEach(item => {
        const gDate = item.gregorian.date.split('-')
        const dateStr = `${gDate[2]}-${gDate[1]}-${gDate[0]}`
        hijriMap[dateStr] = item.hijri.day

        // Use our Python dictionary mapping
        const properMonthName = HIJRI_MONTHS[item.hijri.month.number]
        if (properMonthName) monthNames.add(properMonthName)
        years.add(item.hijri.year)
      })
    }

    const result = {
      dates: hijriMap,
      months: Array.from(monthNames),
      years: Array.from(years)
    };

    hijriCache[cacheKey] = result;
    return result;
  } catch {
    return { dates: {}, months: [], years: [] }
  }
}

// What a day shows as: its fast type, 'skipped', 'prohibited', or null.
function displayType(record) {
  if (record?.is_fasting) return record.fast_type
  if (record?.skipped) return 'skipped'
  return record?.fast_type === 'prohibited' ? 'prohibited' : null
}

export default function FastingCalendar({ fastingData, healthDates, loading, onDateClick }) {
  const today = new Date()
  const [year, setYear] = useState(today.getFullYear())
  const [month, setMonth] = useState(today.getMonth())
  const [hoveredDay, setHoveredDay] = useState(null)
  const [highlightedType, setHighlightedType] = useState(null)
  const [hijriDates, setHijriDates] = useState({})
  const [hijriHeader, setHijriHeader] = useState('')
  const [isLoadingHijri, setIsLoadingHijri] = useState(false)
  const [tooltipType, setTooltipType] = useState(null)
  const [tooltipCelebration, setTooltipCelebration] = useState(null)

  const firstDay = new Date(year, month, 1).getDay()
  const daysInMonth = new Date(year, month + 1, 0).getDate()
  const prevMonthDays = new Date(year, month, 0).getDate()

  const prevMonth = () => {
    if (month === 0) { setMonth(11); setYear(y => y - 1) }
    else setMonth(m => m - 1)
  }

  const nextMonth = () => {
    if (month === 11) { setMonth(0); setYear(y => y + 1) }
    else setMonth(m => m + 1)
  }

  const swipeHandlers = useSwipeable({
    onSwipedLeft: () => nextMonth(),
    onSwipedRight: () => prevMonth(),
    preventScrollOnSwipe: true,
    trackMouse: false
  })

  useEffect(() => {
    let stale = false  // a slow response for a month already navigated away from
    const fetchAll = async () => {
      setIsLoadingHijri(true)

      const prevM = month === 0 ? 12 : month
      const prevY = month === 0 ? year - 1 : year
      const currM = month + 1
      const currY = year
      const nextM = month === 11 ? 1 : month + 2
      const nextY = month === 11 ? year + 1 : year

      const [prevData, currData, nextData] = await Promise.all([
        fetchHijriMonth(prevY, prevM),
        fetchHijriMonth(currY, currM),
        fetchHijriMonth(nextY, nextM)
      ])

      if (stale) return
      setHijriDates({ ...prevData.dates, ...currData.dates, ...nextData.dates })

      if (currData.months.length > 0) {
        setHijriHeader(`${currData.months.join(' - ')} ${currData.years.join(' - ')}`)
      } else {
        setHijriHeader('')
      }

      setIsLoadingHijri(false)
    }
    fetchAll()
    return () => { stale = true }
  }, [year, month])

  // Hover a badge, or pick a legend entry (the way in for touch and keyboard).
  const describedType = tooltipType ?? highlightedType
  const currentMonthCounts = {}

  if (loading) return <LoadingSkeleton variant="fastingCalendar" />


  Object.keys(FAST_LABELS).forEach(type => {
    currentMonthCounts[type] = 0
  })

  for (let d = 1; d <= daysInMonth; d++) {
    const dateStr = `${year}-${String(month + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`
    const type = displayType(fastingData[dateStr])
    if (type) currentMonthCounts[type] += 1
  }

  const cells = []

  for (let i = firstDay - 1; i >= 0; i--) {
    cells.push({ day: prevMonthDays - i, currentMonth: false, offset: -1 })
  }
  for (let d = 1; d <= daysInMonth; d++) {
    cells.push({ day: d, currentMonth: true, offset: 0 })
  }
  let nextDay = 1
  while (cells.length < 42) {
    cells.push({ day: nextDay++, currentMonth: false, offset: 1 })
  }

  return (
    <div {...swipeHandlers}>
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        marginBottom: '1.5rem'
      }}>
        <button onClick={prevMonth} aria-label="Previous month" style={navBtnStyle}>‹</button>
        <div style={{ textAlign: 'center' }}>
          <h2 style={{ color: 'var(--text-primary)', margin: 0, lineHeight: 1.2 }}>
            {MONTHS[month]} {year}
          </h2>
          <div style={{
            fontSize: '0.85rem',
            color: 'var(--text-hijri)',
            marginTop: '4px',
            fontFamily: 'var(--font-body)',
            letterSpacing: '0.05em'
          }}>
            {isLoadingHijri ? '...' : hijriHeader}
          </div>
        </div>
        <button onClick={nextMonth} aria-label="Next month" style={navBtnStyle}>›</button>
      </div>

      <div style={gridStyle}>
        {WEEKDAYS.map(day => (
          <div key={day} style={headerCellStyle}>{day}</div>
        ))}

        {cells.map((cell, idx) => {
          const m = month + cell.offset
          const y = m < 0 ? year - 1 : m > 11 ? year + 1 : year
          const mm = ((m % 12) + 12) % 12
          const dateStr = `${y}-${String(mm + 1).padStart(2, '0')}-${String(cell.day).padStart(2, '0')}`
          const record = fastingData[dateStr]
          const isToday = cell.day === today.getDate() &&
            mm === today.getMonth() &&
            y === today.getFullYear()
          const isHovered = hoveredDay === dateStr
          const type = displayType(record)
          const fastClass = FAST_CLASSES[type]
          const fastLabel = type === 'prohibited'
            ? (CELEBRATION_LABELS[record.celebration_type] ?? FAST_LABELS.prohibited)
            : FAST_LABELS[type]
          const hijriDay = hijriDates[dateStr]

          // Visual distinction logic
          const isHighlighted = highlightedType !== null;
          const matchesHighlight = type === highlightedType;

          // If a highlight is active and this cell doesn't match, heavily dim it
          const fadeOut = isHighlighted && !matchesHighlight;

          const cellBackground = isHovered && cell.currentMonth && !fadeOut ? 'rgba(240,192,64,0.08)' :
            isToday && !fadeOut ? 'rgba(240,192,64,0.1)' :
              cell.currentMonth ? 'rgba(255, 255, 255, 0.03)' :
                'transparent';

          // Drop opacity to 0.1 if faded out
          const textOpacity = cell.currentMonth ? (fadeOut ? 0.1 : 1) : 0.25;

          const hasData = healthDates && healthDates.has(dateStr);
          const clickable = hasData && cell.currentMonth && onDateClick
          const Cell = clickable ? 'button' : 'div'

          return (
            <Cell
              key={`${dateStr}-${idx}`}
              className="day-cell"
              aria-current={isToday ? 'date' : undefined}
              aria-label={clickable
                ? `${MONTHS[mm]} ${cell.day}${fastLabel ? `, ${fastLabel}` : ''}: view health data`
                : undefined}
              onMouseEnter={() => setHoveredDay(dateStr)}
              onMouseLeave={() => setHoveredDay(null)}
              onClick={clickable ? () => onDateClick(dateStr) : undefined}
              style={{
                background: cellBackground,
                borderColor: isToday ? 'var(--gold)'
                  : isHovered && cell.currentMonth ? 'var(--emerald-muted)' : 'transparent',
                cursor: clickable && !fadeOut ? 'pointer' : 'default',
                transform: isHovered && clickable && !fadeOut ? 'translateY(-2px)' : 'none',
                boxShadow: isHovered && clickable && !fadeOut ? '0 4px 12px rgba(0,0,0,0.1)' : 'none',
              }}
            >
              {/* Gregorian day number */}
              <span style={{
                fontSize: '0.85rem',
                color: isToday ? 'var(--gold)' : 'var(--text-primary)',
                fontWeight: isToday ? '500' : '300',
                lineHeight: 1,
                opacity: textOpacity,
              }}>
                {cell.day}
              </span>

              {/* Hijri day number */}
              {isLoadingHijri ? (
                <span style={{ fontSize: '0.65rem', color: 'var(--text-hijri)', marginTop: '2px', opacity: textOpacity }}>...</span>
              ) : hijriDay ? (
                <span style={{ fontSize: '0.65rem', color: 'var(--text-hijri)', marginTop: '2px', opacity: textOpacity }}>
                  {hijriDay}
                </span>
              ) : null}

              {/* Fast type badge */}
              {fastClass && (
                <span
                  className={`badge day-badge badge--${fastClass}`}
                  style={{
                    opacity: textOpacity,
                    filter: cell.currentMonth ? 'none' : 'grayscale(50%)',
                    cursor: 'help',
                  }}
                  onMouseEnter={() => {
                    setTooltipType(type)
                    setTooltipCelebration(record?.celebration_type || null)
                  }}
                  onMouseLeave={() => {
                    setTooltipType(null)
                    setTooltipCelebration(null)
                  }}
                >
                  {fastLabel}
                </span>
              )}
            </Cell>
          )
        })}
      </div>

      {/* Legend */}
      <div style={{
        display: 'flex',
        flexWrap: 'wrap',
        gap: '0.75rem', // Slightly larger gap so they don't touch when scaled
        marginTop: '1.5rem',
        paddingTop: '1rem',
        borderTop: '1px solid var(--border)',
        justifyContent: 'center',
      }}>
        {Object.entries(FAST_LABELS).map(([type, label]) => {
          const count = currentMonthCounts[type];
          const isSelected = highlightedType === type;
          const isHighlighted = highlightedType !== null;

          return (
            <button
              key={type}
              aria-pressed={isSelected}
              onClick={() => {
                setHighlightedType(isSelected ? null : type);
              }}
              className={`badge badge--${FAST_CLASSES[type]}`}
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '0.4rem',
                padding: '0.4rem 0.6rem',
                textTransform: 'none',
                fontSize: '0.75rem',
                border: isSelected ? '1px solid currentColor' : '1px solid transparent',
                boxShadow: isSelected ? 'inset 0 0 20px currentColor' : 'none',
                opacity: isHighlighted && !isSelected ? 0.3 : 1,
                cursor: 'pointer',
                transform: isSelected ? 'scale(1.05)' : 'scale(1)',
                transition: 'all 0.2s ease',
                whiteSpace: 'nowrap',
                flex: '0 1 auto',
              }}
            >
              <span style={{ fontWeight: 600 }}>{label}</span>

              {/* Count Badge - Now ALWAYS renders so the button size stays constant */}
              <span style={{
                background: 'rgba(255,255,255,0.15)',
                padding: '2px 6px',
                borderRadius: '4px',
                fontSize: '0.65rem',
                opacity: count > 0 ? 1 : 0.3 // Dim the 0 so it's clear it's empty
              }}>
                {count}
              </span>
            </button>
          )
        })}
      </div>
      {/* Fast type description panel — always rendered, content follows hover or the selected legend entry */}
      <div style={{
        marginTop: '1rem',
        padding: '0.75rem 1rem',
        background: describedType ? 'rgba(255,255,255,0.02)' : 'transparent',
        border: `1px solid ${describedType ? 'var(--border)' : 'transparent'}`,
        borderRadius: '8px',
        textAlign: 'center',
        minHeight: '72px',
        transition: 'all 0.2s ease',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        {describedType && (FAST_DESCRIPTIONS[describedType] || CELEBRATION_DESCRIPTIONS[tooltipCelebration]) && (
          <>
            <p style={{
              color: 'var(--gold)',
              fontWeight: 500,
              fontSize: '0.8rem',
              margin: '0 0 0.25rem 0',
            }}>
              {CELEBRATION_LABELS[tooltipCelebration] ?? FAST_LABELS[describedType]}
            </p>
            <p style={{
              color: 'var(--text-secondary)',
              fontSize: '0.75rem',
              lineHeight: 1.6,
              margin: 0,
            }}>
              {CELEBRATION_DESCRIPTIONS[tooltipCelebration] ?? FAST_DESCRIPTIONS[describedType]}
            </p>
          </>
        )}
      </div>
    </div>
  )
}

const gridStyle = {
  display: 'grid',
  gridTemplateColumns: 'repeat(7, minmax(0, 1fr))',
  gap: '6px',
}

const headerCellStyle = {
  textAlign: 'center',
  fontSize: '0.7rem',
  letterSpacing: '0.1em',
  color: 'var(--text-secondary)',
  textTransform: 'uppercase',
  padding: '0.5rem 0',
  fontFamily: 'var(--font-body)',
}

const navBtnStyle = {
  background: 'none',
  border: '1px solid var(--border)',
  borderRadius: '6px',
  color: 'var(--text-secondary)',
  cursor: 'pointer',
  fontSize: '1.2rem',
  padding: '0.25rem 0.75rem',
  transition: 'all 0.2s ease',
}