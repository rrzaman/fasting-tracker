// Synthetic data for demo mode — not real health data.
// Built around today so the demo never goes stale.

const DAY = 86400000
const DAYS_BACK = 400
const DAYS_FORWARD = 90   // same horizon as the live calendar
const HEALTH_DAYS_AGO = 3 // newest health data, as if exported a few days ago

const hijriFormat = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
    month: 'numeric', day: 'numeric', timeZone: 'UTC',
})

function toHijri(date) {
    const parts = Object.fromEntries(hijriFormat.formatToParts(date).map(p => [p.type, Number(p.value)]))
    return { hijri_month: parts.month, hijri_day: parts.day }
}

// Mirrors classify_day() in ingestion/fetch_hijri_calendar.py.
export function classifyDay(month, day, weekday) {
    const fast = fast_type => ({ is_fasting: true, fast_type })
    const prohibited = celebration_type => ({ is_fasting: false, fast_type: 'prohibited', celebration_type })

    if (month === 10 && day === 1) return prohibited('eid_al_fitr')
    if (month === 12 && day === 10) return prohibited('eid_al_adha')
    if (month === 12 && day >= 11 && day <= 13) return prohibited('ayyam_al_tashreeq')
    if (month === 9) return fast('ramadan')
    if (month === 12 && day <= 8) return fast('dhul_hijjah_early')
    if (month === 12 && day === 9) return fast('arafah')
    if (month === 1 && (day === 9 || day === 10)) return fast('ashura')
    if ((day >= 13 && day <= 15) || (month === 12 && day === 16)) return fast('ayyam_al_bid')
    if (weekday === 1 || weekday === 4) return fast('weekly_sunnah')
    return { is_fasting: false, fast_type: null }
}

export function generateDemoData(now = new Date()) {
    const fastingMap = {}
    const healthArray = []
    const noise = () => (Math.random() - 0.5) * 2

    // The viewer's calendar date, stepped in UTC so time zones and DST can't shift a day.
    const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())

    for (let offset = -DAYS_BACK; offset <= DAYS_FORWARD; offset++) {
        const day = new Date(today + offset * DAY)
        const date = day.toISOString().slice(0, 10)
        const hijri = toHijri(day)
        const record = { date, ...hijri, ...classifyDay(hijri.hijri_month, hijri.hijri_day, day.getUTCDay()) }
        fastingMap[date] = record

        if (offset > -HEALTH_DAYS_AGO) continue

        // Plausible effects: a lower resting heart rate, slightly fewer steps and
        // slightly more sleep on fasting days.
        const fasting = record.is_fasting
        const ramadan = record.fast_type === 'ramadan'
        const steps = Math.round(Math.max(1000, 7800 - (fasting ? 800 : 0) + noise() * 2000))
        const values = {
            resting_heart_rate: Math.round(62 - (fasting ? 4 : 0) - (ramadan ? 2 : 0) + noise() * 4),
            steps,
            active_calories: Math.round(steps * 0.065 + noise() * 50),
            sleep: Number((6.8 + (fasting ? 0.3 : 0) + noise() * 0.8).toFixed(1)),
        }
        // One row per metric, like the real API
        Object.entries(values).forEach(([metric, value]) => healthArray.push({ date, metric, value }))
    }

    return { fastingMap, healthArray }
}

export const { fastingMap: demoFastingData, healthArray: demoHealthData } = generateDemoData()
