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
    const dates = ['2025-01-06', '2025-01-07', '2025-01-08', '2025-01-09', '2025-01-10', '2025-01-11']
    const healthData = dates.map((date, i) => ({ date, metric: 'resting_heart_rate', value: 60 + i }))
    const fastingData = Object.fromEntries(dates.slice(0, 3).map(d => [d, { is_fasting: true }]))
    const { getByText } = render(
      <HealthTrends healthData={healthData} fastingData={fastingData} loading={false}
        focusDate={null} clearFocus={vi.fn()} />
    )
    expect(getByText(/Insights \(3 fasting days vs 3 non-fasting\)/)).toBeInTheDocument()
  })
})
