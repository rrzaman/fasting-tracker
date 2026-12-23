// Umm al-Qura calendar, built into the browser. It matched the server's Aladhan
// dates on all 634 stored days (checked 2026-12-23), so no request is needed.
const format = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', {
    year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC',
})

// 'YYYY-MM-DD' -> { year, month, day } as numbers. The string parses as UTC
// midnight, so the viewer's time zone can't shift the day.
export function toHijri(dateStr) {
    const parts = Object.fromEntries(format.formatToParts(new Date(dateStr)).map(p => [p.type, Number(p.value)]))
    return { year: parts.year, month: parts.month, day: parts.day }
}
