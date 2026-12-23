import { classifyDay, generateDemoData } from '../demoData'

const HEALTH_METRICS = 4

describe('demo data', () => {
  it('surrounds whatever day it is viewed on', () => {
    const { fastingMap, healthArray } = generateDemoData(new Date(2031, 4, 20, 23, 30))
    expect(fastingMap['2031-05-20']).toBeDefined()
    expect(fastingMap['2031-08-18']).toBeDefined()
    expect(healthArray.at(-1).date).toBe('2031-05-17')
    expect(healthArray.length % HEALTH_METRICS).toBe(0)
  })

  it('puts the 2026 dates where the real calendar has them', () => {
    const { fastingMap } = generateDemoData(new Date(2026, 5, 30))
    const type = d => fastingMap[d].celebration_type ?? fastingMap[d].fast_type
    expect(type('2026-02-18')).toBe('ramadan')
    expect(type('2026-03-20')).toBe('eid_al_fitr')
    expect(type('2026-05-26')).toBe('arafah')
    expect(type('2026-05-27')).toBe('eid_al_adha')
    expect(type('2026-05-30')).toBe('ayyam_al_tashreeq')
    expect(type('2026-06-25')).toBe('ashura')
  })

  it('never fasts on a prohibited day, even a Monday', () => {
    expect(classifyDay(12, 11, 1)).toMatchObject({ is_fasting: false, fast_type: 'prohibited' })
    expect(classifyDay(12, 16, 0).fast_type).toBe('ayyam_al_bid')
  })
})
