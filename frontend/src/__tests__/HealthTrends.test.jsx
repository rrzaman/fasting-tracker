import { render } from '@testing-library/react'

import HealthTrends from '../components/HealthTrends'

describe('HealthTrends', () => {
  it('renders the loading skeleton when loading is true', () => {
    const { container } = render(
      <HealthTrends
        healthData={[]}
        fastingData={{}}
        loading={true}
        focusDate={null}
        clearFocus={vi.fn()}
      />
    )
    expect(container.querySelector('.skeleton-root')).not.toBeNull()
  })
})

describe('HealthTrends with old data', () => {
  it('still shows insights when the newest data is months old', () => {
    // Two weeks of old data with four fasts, each surrounded by non-fasting days.
    const dates = Array.from({ length: 14 }, (_, i) => `2025-01-${String(6 + i).padStart(2, '0')}`)
    const healthData = dates.map((date, i) => ({ date, metric: 'resting_heart_rate', value: 60 + (i % 3) }))
    const fastingData = Object.fromEntries(
      [1, 4, 8, 11].map(i => [dates[i], { is_fasting: true, fast_type: 'weekly_sunnah' }]))
    const { getByText } = render(
      <HealthTrends healthData={healthData} fastingData={fastingData} loading={false}
        focusDate={null} clearFocus={vi.fn()} />
    )
    expect(getByText(/Insights \(4 fasts vs non-fasting days within 3 days\)/)).toBeInTheDocument()
  })
})

describe('HealthTrends in demo mode', () => {
  it('shows the neighbour insights, the monthly chart and the Ramadan comparison', async () => {
    const { fastingMap: demoFastingData, healthArray: demoHealthData } = (await import('../demoData')).generateDemoData()
    const { getByText, getAllByText } = render(
      <HealthTrends healthData={demoHealthData} fastingData={demoFastingData} loading={false}
        focusDate={null} clearFocus={vi.fn()} />
    )
    expect(getByText(/fasts vs non-fasting days within 3 days/)).toBeInTheDocument()
    expect(getByText(/Month by month/)).toBeInTheDocument()
    expect(getAllByText(/Ramadan \d{4}:/).length).toBeGreaterThan(0)
  })
})
