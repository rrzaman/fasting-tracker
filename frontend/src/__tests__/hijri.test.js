import { toHijri } from '../lib/hijri'

// Dates taken from the fasting-records table, which the reminder job fills from Aladhan.
describe('toHijri', () => {
  it('matches the stored calendar', () => {
    expect(toHijri('2026-02-18')).toEqual({ year: 1447, month: 9, day: 1 })
    expect(toHijri('2026-03-20')).toEqual({ year: 1447, month: 10, day: 1 })
    expect(toHijri('2026-12-23')).toEqual({ year: 1448, month: 7, day: 14 })
  })
})
