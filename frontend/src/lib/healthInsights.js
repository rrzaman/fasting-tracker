// Data shaping and statistics behind the Health Trends tab.
// Pure functions, no React, so they can be unit-tested.

import { mean, variance, cohensD, effectSizeLabel, welchTTest, oneSampleTTest } from './stats'

// Each fast is compared with the non-fasting days this close to it. Nearby days
// share the same routine (term, exams, holidays), so schedule changes cancel out
// without assuming anything about weekdays.
export const NEIGHBOUR_DAYS = 3
// A fast with fewer usable neighbours than this is skipped, not guessed at.
export const MIN_NEIGHBOURS = 2
// Ramadan is compared with this many days on either side instead.
export const RAMADAN_MARGIN_DAYS = 30

const dayNumber = date => Date.parse(date) / 864e5  // 'YYYY-MM-DD' parses as UTC midnight

// For every non-Ramadan fast with data, its value minus the mean of its
// non-fasting neighbours. rows: all days, sorted, with is_fasting and fast_type.
export function neighbourDiffs(rows, metricKey) {
    const byDay = new Map(rows.map(r => [dayNumber(r.date), r]))
    const diffs = []
    for (const row of rows) {
        if (!row.is_fasting || row.fast_type === 'ramadan' || row[metricKey] == null) continue
        const day = dayNumber(row.date)
        const neighbours = []
        for (let k = -NEIGHBOUR_DAYS; k <= NEIGHBOUR_DAYS; k++) {
            const n = byDay.get(day + k)
            if (k !== 0 && n && !n.is_fasting && n[metricKey] != null) neighbours.push(n[metricKey])
        }
        if (neighbours.length < MIN_NEIGHBOURS) continue
        const baseline = mean(neighbours)
        diffs.push({ date: row.date, value: row[metricKey], baseline, diff: row[metricKey] - baseline })
    }
    return diffs
}

// Mean difference per calendar month, with its standard error.
export function monthlyDiffs(diffs) {
    const months = {}
    diffs.forEach(d => { (months[d.date.slice(0, 7)] ??= []).push(d.diff) })
    return Object.entries(months)
        .sort(([a], [b]) => a.localeCompare(b))
        .map(([month, vals]) => ({
            month,
            mean: mean(vals),
            se: vals.length > 1 ? Math.sqrt(variance(vals) / vals.length) : null,
            n: vals.length,
        }))
}

// Each Ramadan (a run of consecutive Ramadan days) against the non-fasting
// days in the RAMADAN_MARGIN_DAYS before it starts and after it ends.
export function ramadanComparisons(rows, metricKey) {
    const ramadan = rows.filter(r => r.fast_type === 'ramadan' && r[metricKey] != null)
    const blocks = []
    ramadan.forEach(r => {
        const last = blocks.at(-1)
        if (last && dayNumber(r.date) - dayNumber(last.at(-1).date) <= 5) last.push(r)
        else blocks.push([r])
    })
    return blocks.flatMap(block => {
        const start = dayNumber(block[0].date), end = dayNumber(block.at(-1).date)
        const around = rows.filter(r => {
            const day = dayNumber(r.date)
            return !r.is_fasting && r[metricKey] != null &&
                ((day >= start - RAMADAN_MARGIN_DAYS && day < start) ||
                 (day > end && day <= end + RAMADAN_MARGIN_DAYS))
        }).map(r => r[metricKey])
        const during = block.map(r => r[metricKey])
        if (during.length < 5 || around.length < 5) return []
        const d = cohensD(during, around)
        return [{
            year: block[0].date.slice(0, 4),
            diff: mean(during) - mean(around),
            p: welchTTest(during, around).p,
            d, dLabel: effectSizeLabel(d),
            nDuring: during.length, nAround: around.length,
        }]
    })
}

// Least-squares slope per calendar day (gaps in the data don't stretch it).
export function trendSlope(rows, metricKey) {
    const usable = rows.filter(d => d[metricKey] != null)
    if (usable.length < 5) return null
    const t0 = dayNumber(usable[0].date)
    const xs = usable.map(d => dayNumber(d.date) - t0)
    const ys = usable.map(d => d[metricKey])
    const xMean = mean(xs), yMean = mean(ys)
    const den = xs.reduce((s, x) => s + (x - xMean) ** 2, 0)
    return den === 0 ? null : xs.reduce((s, x, i) => s + (x - xMean) * (ys[i] - yMean), 0) / den
}

// Insights for the selected window. allRows feeds the neighbour lookup so fasts
// at the window's edge still see their neighbours; windowRows sets which fasts count.
export function computeInsights(allRows, windowRows, metricKey) {
    if (!windowRows.length) return null
    const first = windowRows[0].date, last = windowRows.at(-1).date
    const diffs = neighbourDiffs(allRows, metricKey).filter(d => d.date >= first && d.date <= last)
    if (diffs.length < 3) return null

    const vals = diffs.map(d => d.diff)
    const diff = mean(vals)
    const baseline = mean(diffs.map(d => d.baseline))
    const { t, df, p } = oneSampleTTest(vals)
    const sd = Math.sqrt(variance(vals))
    const d = sd > 0 ? diff / sd : 0  // paired effect size (d_z)

    const isLowerBetter = metricKey === 'resting_heart_rate'
    const improved = vals.filter(v => isLowerBetter ? v < 0 : v > 0).length

    return {
        diff,
        pctDiff: baseline ? ((diff / baseline) * 100).toFixed(1) : '0.0',
        significant: p < 0.05,
        p, t, df, d,
        dLabel: effectSizeLabel(d),
        n: diffs.length,
        consistency: Math.round((improved / vals.length) * 100),
        slope: trendSlope(windowRows, metricKey),
        monthly: monthlyDiffs(diffs),
    }
}

export function aggregateByWeek(data) {
    const weeks = {}

    data.forEach(row => {
        const [y, m, dayOfMonth] = row.date.split('-')
        const d = new Date(parseInt(y), parseInt(m) - 1, parseInt(dayOfMonth))
        const day = d.getDay()
        const monday = new Date(d)
        monday.setDate(d.getDate() - (day === 0 ? 6 : day - 1))

        const yyyy = monday.getFullYear()
        const mm = String(monday.getMonth() + 1).padStart(2, '0')
        const dd = String(monday.getDate()).padStart(2, '0')
        const weekKey = `${yyyy}-${mm}-${dd}`

        if (!weeks[weekKey]) {
            const endOfWeek = new Date(monday)
            endOfWeek.setDate(monday.getDate() + 6)
            const startStr = monday.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })
            const endStr = endOfWeek.toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })

            weeks[weekKey] = {
                date: weekKey,
                displayDate: startStr,
                tooltipDate: `${startStr} - ${endStr}`,
                is_fasting: false,
                is_aggregated: true,
                fasting_days_count: 0,
                fast_types: {},
                _counts: {},
                _sums: {},
            }
        }

        if (row.is_fasting) {
            weeks[weekKey].is_fasting = true
            weeks[weekKey].fasting_days_count += 1
            if (row.fast_type) {
                weeks[weekKey].fast_types[row.fast_type] = (weeks[weekKey].fast_types[row.fast_type] || 0) + 1
            }
        }

        // Sum numeric metrics
        ;['steps', 'active_calories', 'sleep', 'resting_heart_rate'].forEach(m => {
            if (row[m] != null) {
                weeks[weekKey]._sums[m] = (weeks[weekKey]._sums[m] || 0) + row[m]
                weeks[weekKey]._counts[m] = (weeks[weekKey]._counts[m] || 0) + 1
            }
        })
    })

    return Object.values(weeks)
        .map(week => {
            const result = { ...week }
                ;['steps', 'active_calories', 'sleep', 'resting_heart_rate'].forEach(m => {
                    if (week._counts[m]) {
                        result[m] = parseFloat((week._sums[m] / week._counts[m]).toFixed(1))
                    }
                })
            delete result._sums
            delete result._counts
            return result
        })
        .sort((a, b) => a.date.localeCompare(b.date))
}
