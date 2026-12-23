import { render, screen, fireEvent, waitFor } from '@testing-library/react'

import Settings from '../components/Settings'
import * as api from '../api'

vi.mock('../api', () => ({
  fetchSystemStatus: vi.fn(),
  createOverride: vi.fn(),
  updateOverride: vi.fn(),
  deleteOverride: vi.fn(),
}))

const props = {
  healthData: [], fastingData: {}, isDemoMode: false, token: 't',
  overrides: {}, onOverridesChange: vi.fn(), onSignOut: vi.fn(),
}

beforeEach(() => {
  vi.clearAllMocks()  // call counts would otherwise carry over between tests
  vi.mocked(api.fetchSystemStatus).mockResolvedValue({
    last_reminder_run: null, last_sms_sent: null, calendar_horizon: 80,
    health_data_age: 2, recipients: [{ name: 'Rayyan', lang: 'en' }],
  })
})

describe('Settings', () => {
  it('calls /status once and feeds both the status card and the recipients list', async () => {
    render(<Settings {...props} />)
    expect(await screen.findByText('Rayyan')).toBeInTheDocument()
    expect(api.fetchSystemStatus).toHaveBeenCalledTimes(1)
  })

  it('shows an error when saving an override fails', async () => {
    vi.mocked(api.createOverride).mockRejectedValue(new Error('API error: 500'))
    const onOverridesChange = vi.fn()
    const { container } = render(<Settings {...props} onOverridesChange={onOverridesChange} />)

    fireEvent.change(container.querySelector('input[type="date"]'), { target: { value: '2026-12-10' } })
    fireEvent.click(screen.getByText('+ Extra fast'))

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't save 2026-12-10")
    expect(onOverridesChange).not.toHaveBeenCalled()
  })

  it('says so when /status fails instead of showing healthy values', async () => {
    vi.mocked(api.fetchSystemStatus).mockRejectedValue(new Error('API error: 500'))
    render(<Settings {...props} />)

    expect(await screen.findByRole('alert')).toHaveTextContent("Couldn't load system status")
    expect(screen.queryByText('None')).toBeNull()
    expect(screen.getByText('Unavailable')).toBeInTheDocument()
  })

  it('shows the last SMS date without shifting it a day', async () => {
    vi.mocked(api.fetchSystemStatus).mockResolvedValue({ last_sms_sent: '2026-12-22', recipients: [] })
    render(<Settings {...props} />)
    expect(await screen.findByText('December 22, 2026')).toBeInTheDocument()
  })

  it('refetches the calendar after an override is removed', async () => {
    vi.mocked(api.deleteOverride).mockResolvedValue({})
    const onOverrideRemoved = vi.fn()
    const date = new Date().toISOString().slice(0, 10)
    render(<Settings {...props} overrides={{ [date]: true }} onOverrideRemoved={onOverrideRemoved} />)
    fireEvent.click(screen.getByRole('button', { name: `Remove override for ${date}` }))
    await waitFor(() => expect(onOverrideRemoved).toHaveBeenCalledTimes(1))
  })

  it('makes no API calls in demo mode', async () => {
    render(<Settings {...props} isDemoMode={true} token={null} />)
    await waitFor(() => expect(screen.getByText('Simrah')).toBeInTheDocument())
    expect(api.fetchSystemStatus).not.toHaveBeenCalled()
  })
})
