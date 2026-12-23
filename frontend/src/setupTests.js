// Runs once before each test file. Configures the global test environment.

// Adds matchers like .toBeInTheDocument(), .toHaveTextContent(), etc.
import '@testing-library/jest-dom/vitest'

import { afterEach, vi } from 'vitest'
import { cleanup } from '@testing-library/react'

afterEach(() => {
  // Unmounts the rendered component and clears the JSDOM body between tests.
  // Without this, tests would leak DOM nodes into each other.
  cleanup()
  // Restores any vi.spyOn / vi.fn that a test set up. vi.mock() is unaffected.
  vi.restoreAllMocks()
})
