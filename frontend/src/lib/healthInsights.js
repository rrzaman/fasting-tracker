// Data shaping and statistics behind the Health Trends tab.
// Pure functions, no React, so they can be unit-tested.

import { mean, cohensD, effectSizeLabel, welchTTest, partialCorrelation } from './stats'

export function computeInsights(fastingRows, nonFastingRows, processedData, metricKey) {
    if (fastingRows.length < 3 || nonFastingRows.length < 3) return null

    const fastingVals = fastingRows.map(d => d[metricKey])
    const nonFastingVals = nonFastingRows.map(d => d[metricKey])

    const fastMean = mean(fastingVals)
    const nonFastMean = mean(nonFastingVals)
    const diff = fastMean - nonFastMean
    const pctDiff = ((diff / nonFastMean) * 100).toFixed(1)

    // Welch's t-test (unequal variances, Satterthwaite df) + Cohen's d effect size.
    const { t, df, p } = welchTTest(fastingVals, nonFastingVals)
    const significant = p < 0.05
    const d = cohensD(fastingVals, nonFastingVals)
    const dLabel = effectSizeLabel(d)

    // Linear regression slope over time
    const allRows = [...processedData].filter(d => d[metricKey] != null)
    const n = allRows.length
    if (n < 5) return { diff, pctDiff, significant, p, t, df, d, dLabel, slope: null }

    // x = days since first row, so gaps in the data don't stretch the trend.
    const t0 = Date.parse(allRows[0].date)
    const xs = allRows.map(d => (Date.parse(d.date) - t0) / 864e5)
    const ys = allRows.map(d => d[metricKey])
    const xMean = mean(xs)
    const yMean = mean(ys)
    const slope = xs.reduce((s, x, i) => s + (x - xMean) * (ys[i] - yMean), 0) /
        xs.reduce((s, x) => s + (x - xMean) ** 2, 0)

    // Consistency — % of fasting days below non-fasting avg (for HR, lower is better)
    const isLowerBetter = metricKey === 'resting_heart_rate'
    const improvedCount = fastingVals.filter(v =>
        isLowerBetter ? v < nonFastMean : v > nonFastMean
    ).length
    const consistency = Math.round((improvedCount / fastingVals.length) * 100)

    // Only for resting_heart_rate: partial correlation controlling for sleep
    let partialCorr = null
    if (metricKey === 'resting_heart_rate') {
        const usable = processedData.filter(d =>
            d['resting_heart_rate'] != null && d['sleep'] != null
        )
        const allHR = usable.map(d => d['resting_heart_rate'])
        const allSlp = usable.map(d => d['sleep'])
        const allFasting = usable.map(d => d.is_fasting ? 1 : 0)
        partialCorr = partialCorrelation(allFasting, allHR, allSlp)
    }

    return { diff, pctDiff, significant, p, t, df, d, dLabel, slope, consistency, partialCorr }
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
