import { aggregateByWeek, computeInsights } from '../lib/healthInsights'

const row = (date, sleep, is_fasting = false) => ({ date, sleep, is_fasting })

describe('computeInsights', () => {
  it('measures the trend per calendar day, not per row, when days are missing', () => {
    // One reading every other day, rising 1 hr per reading = 0.5 hr/day.
    const rows = ['2026-04-01', '2026-04-03', '2026-04-05', '2026-04-07', '2026-04-09', '2026-04-11']
      .map((d, i) => row(d, 6 + i, i % 2 === 0))
    const fasting = rows.filter(r => r.is_fasting)
    const nonFasting = rows.filter(r => !r.is_fasting)
    const { slope } = computeInsights(fasting, nonFasting, rows, 'sleep')
    expect(slope).toBeCloseTo(0.5)
  })

  it('returns null with fewer than 3 days in either group', () => {
    const rows = [row('2026-04-01', 7, true), row('2026-04-02', 7)]
    expect(computeInsights([rows[0]], [rows[1]], rows, 'sleep')).toBeNull()
  })
})

describe('aggregateByWeek', () => {
  it('groups Monday to Sunday and averages each metric', () => {
    const weeks = aggregateByWeek([
      row('2026-04-06', 6, true), // Monday
      row('2026-04-12', 8),       // Sunday, same week
      row('2026-04-13', 5),       // next Monday
    ])
    expect(weeks).toHaveLength(2)
    expect(weeks[0]).toMatchObject({ date: '2026-04-06', sleep: 7, fasting_days_count: 1 })
    expect(weeks[1]).toMatchObject({ date: '2026-04-13', sleep: 5, is_fasting: false })
  })
})
