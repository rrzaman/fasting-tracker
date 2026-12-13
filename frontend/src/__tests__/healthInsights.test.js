import {
  aggregateByWeek, computeInsights, monthlyDiffs, neighbourDiffs, ramadanComparisons, trendSlope,
} from '../lib/healthInsights'

// n consecutive days from start, each { date, resting_heart_rate, is_fasting, fast_type }
function days(start, n, rhrFor, fastFor = () => null) {
  const t0 = Date.parse(start)
  return Array.from({ length: n }, (_, i) => {
    const date = new Date(t0 + i * 864e5).toISOString().slice(0, 10)
    const fast_type = fastFor(i)
    return { date, resting_heart_rate: rhrFor(i, fast_type), is_fasting: !!fast_type, fast_type }
  })
}

describe('neighbourDiffs', () => {
  // Days 0-9 routine A (60 bpm), days 10-23 routine B (70 bpm), e.g. a new term.
  // Every fast is +2 on its own routine, but more fasts land in routine B.
  const fasts = new Set([4, 14, 17, 20])
  const rows = days('2026-09-01', 24,
    (i, f) => (i < 10 ? 60 : 70) + (f ? 2 : 0),
    i => (fasts.has(i) ? 'weekly_sunnah' : null))

  it('finds the true +2 effect even when the routine changes', () => {
    const diffs = neighbourDiffs(rows, 'resting_heart_rate')
    expect(diffs.map(d => d.diff)).toEqual([2, 2, 2, 2])
  })

  it('beats the old pooled comparison, which the routine change fools', () => {
    const mean = a => a.reduce((s, v) => s + v, 0) / a.length
    const pooled = mean(rows.filter(r => r.is_fasting).map(r => r.resting_heart_rate)) -
      mean(rows.filter(r => !r.is_fasting).map(r => r.resting_heart_rate))
    expect(pooled).toBeCloseTo(4)  // twice the real effect
  })

  it('skips Ramadan and fasts with fewer than 2 non-fasting neighbours', () => {
    const r = days('2026-03-01', 7, () => 60, i => (i === 3 ? 'ramadan' : i <= 5 ? 'weekly_sunnah' : null))
    // day 3 is Ramadan; days 0-2,4,5 are fasts with at most 1 non-fasting neighbour (day 6)
    expect(neighbourDiffs(r, 'resting_heart_rate')).toEqual([])
  })
})

describe('monthlyDiffs', () => {
  it('averages differences per calendar month with a standard error', () => {
    const out = monthlyDiffs([
      { date: '2026-09-03', diff: 1 }, { date: '2026-09-20', diff: 3 }, { date: '2026-10-02', diff: -2 },
    ])
    expect(out).toEqual([
      { month: '2026-09', mean: 2, se: 1, n: 2 },
      { month: '2026-10', mean: -2, se: null, n: 1 },
    ])
  })
})

describe('ramadanComparisons', () => {
  it('compares Ramadan with the 30 non-fasting days either side', () => {
    const rows = days('2026-01-19', 90, (i, f) => (f ? 65 : 60), i => (i >= 30 && i < 60 ? 'ramadan' : null))
    const [r] = ramadanComparisons(rows, 'resting_heart_rate')
    expect(r).toMatchObject({ year: '2026', diff: 5, nDuring: 30, nAround: 60 })
  })
})

describe('computeInsights', () => {
  it('reports the paired effect for fasts inside the window only', () => {
    const fasts = new Set([4, 14, 17, 20])
    const rows = days('2026-09-01', 24, (i, f) => (i < 10 ? 60 : 70) + (f ? 2 : 0),
      i => (fasts.has(i) ? 'weekly_sunnah' : null))
    const all = computeInsights(rows, rows, 'resting_heart_rate')
    expect(all).toMatchObject({ diff: 2, n: 4, consistency: 0 })  // HR: higher is worse
    expect(computeInsights(rows, rows.slice(10), 'resting_heart_rate')).toMatchObject({ n: 3 })
  })

  it('returns null with fewer than 3 usable fasts', () => {
    const rows = days('2026-09-01', 10, () => 60, i => (i === 4 ? 'weekly_sunnah' : null))
    expect(computeInsights(rows, rows, 'resting_heart_rate')).toBeNull()
  })
})

describe('trendSlope', () => {
  it('measures per calendar day, not per row, when days are missing', () => {
    // A reading every other day, rising 1 per reading = 0.5 per day.
    const rows = ['2026-04-01', '2026-04-03', '2026-04-05', '2026-04-07', '2026-04-09']
      .map((date, i) => ({ date, sleep: 6 + i }))
    expect(trendSlope(rows, 'sleep')).toBeCloseTo(0.5)
  })
})

describe('aggregateByWeek', () => {
  it('groups Monday to Sunday and averages each metric', () => {
    const weeks = aggregateByWeek([
      { date: '2026-04-06', sleep: 6, is_fasting: true },  // Monday
      { date: '2026-04-12', sleep: 8, is_fasting: false }, // Sunday, same week
      { date: '2026-04-13', sleep: 5, is_fasting: false }, // next Monday
    ])
    expect(weeks).toHaveLength(2)
    expect(weeks[0]).toMatchObject({ date: '2026-04-06', sleep: 7, fasting_days_count: 1 })
    expect(weeks[1]).toMatchObject({ date: '2026-04-13', sleep: 5, is_fasting: false })
  })
})
