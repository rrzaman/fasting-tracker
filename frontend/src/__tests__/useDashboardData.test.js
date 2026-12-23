import { act, renderHook, waitFor } from '@testing-library/react'

import * as api from '../api'
import { useDashboardData } from '../hooks/useDashboardData'

vi.mock('../api', () => ({ fetchFastingData: vi.fn(), fetchHealthData: vi.fn() }))

it('loads once per sign-in, and later reloads use the renewed token', async () => {
  vi.mocked(api.fetchFastingData).mockResolvedValue([])
  vi.mocked(api.fetchHealthData).mockResolvedValue([])
  const { result, rerender } = renderHook(({ token }) => useDashboardData(false, token), {
    initialProps: { token: 'first' },
  })
  await waitFor(() => expect(result.current.loadingFasting).toBe(false))

  rerender({ token: 'renewed' })
  expect(result.current.loadingFasting).toBe(false)
  expect(api.fetchFastingData).toHaveBeenCalledTimes(1)

  await act(() => result.current.reloadFasting())
  expect(api.fetchFastingData).toHaveBeenLastCalledWith('renewed', 365, 90)
})
