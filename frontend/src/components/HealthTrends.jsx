import { useEffect, useMemo, useRef, useState } from 'react'
import LoadingSkeleton from './LoadingSkeleton'
import {
    Bar,
    BarChart,
    CartesianGrid,
    Cell,
    ComposedChart, ErrorBar, Line,
    ReferenceLine,
    ResponsiveContainer,
    Tooltip,
    XAxis, YAxis
} from 'recharts'
import { FAST_COLORS, FAST_LABELS } from '../constants'
import { computeInsights, aggregateByWeek, ramadanComparisons, NEIGHBOUR_DAYS } from '../lib/healthInsights'

// Chart configs 
const METRICS = [
    {
        key: 'resting_heart_rate',
        label: 'Resting Heart Rate',
        unit: 'bpm',
        color: '#f87171',
        type: 'line',
    },
    {
        key: 'steps',
        label: 'Steps',
        unit: 'steps',
        color: '#7dd3fc',
        type: 'bar',
    },
    {
        key: 'active_calories',
        label: 'Active Calories',
        unit: 'kcal',
        color: '#6ee7b7',
        type: 'bar',
    },
    {
        key: 'sleep',
        label: 'Sleep',
        unit: 'hrs',
        color: '#a78bfa',
        type: 'bar',
    },
]


// Custom tooltip 
function CustomTooltip({ active, payload, label, unit, isFasting, isAggregated, fastingDaysCount, tooltipDate, fastType, fastTypes }) {
    if (!active || !payload?.length) return null
    return (
        <div style={{
            background: '#0e1a12',
            border: `1px solid ${isFasting ? 'var(--gold)' : 'var(--border)'}`,
            borderRadius: '8px',
            padding: '0.75rem 1rem',
            fontSize: '0.8rem',
            zIndex: 100,
        }}>
            <p style={{ color: 'var(--text-secondary)', marginBottom: '0.25rem' }}>{isAggregated ? tooltipDate : label}</p>
            <p style={{ color: payload[0]?.color, fontWeight: 500 }}>
                {payload[0]?.value?.toFixed(1)} {unit}
            </p>
            {isAggregated && isFasting && (
                <div style={{ marginTop: '0.5rem' }}>
                    <p style={{ color: 'var(--gold)', fontSize: '0.7rem', fontWeight: 500 }}>
                        ★ {fastingDaysCount} fasting days this week
                    </p>
                    {fastTypes && Object.entries(fastTypes).map(([type, count]) => (
                        <p key={type} style={{ color: 'var(--text-muted)', fontSize: '0.65rem', marginLeft: '0.8rem', marginTop: '0.2rem' }}>
                            • {count}x {FAST_LABELS[type] || 'Fast'}
                        </p>
                    ))}
                </div>
            )}
            {!isAggregated && isFasting && (
                <p style={{ color: 'var(--gold)', fontSize: '0.7rem', marginTop: '0.25rem', fontWeight: 500 }}>
                    ★ {fastType ? FAST_LABELS[fastType] || 'Fasting day' : 'Fasting day'}
                </p>
            )}
        </div>
    )
}


function InsightsPanel({ insights, ramadan, metric }) {
    const [expanded, setExpanded] = useState(true)
    if (!insights && !ramadan.length) return null

    const { diff, pctDiff, significant, p, d, dLabel, slope, consistency, n, monthly } = insights ?? {}
    const isLowerBetter = metric.key === 'resting_heart_rate'
    const direction = diff < 0 ? 'lower' : 'higher'
    const isGood = isLowerBetter ? diff < 0 : diff > 0
    const goodColor = 'var(--emerald-light)'
    const badColor = '#f87171'
    const neutralColor = 'var(--text-secondary)'

    const diffColor = Math.abs(diff) < 0.5 ? neutralColor : isGood ? goodColor : badColor

    const slopeLabel = !slope ? null
        : Math.abs(slope) < 0.01 ? 'Stable over this period'
            : slope < 0 ? `Trending down ${Math.abs(slope * 7).toFixed(2)} ${metric.unit}/week`
                : `Trending up ${(slope * 7).toFixed(2)} ${metric.unit}/week`

    const slopeColor = !slope || Math.abs(slope) < 0.01 ? neutralColor
        : (isLowerBetter ? slope < 0 : slope > 0) ? goodColor : badColor

    return (
        <div style={{
            background: 'rgba(255,255,255,0.02)',
            border: '1px solid var(--border)',
            borderRadius: '8px',
            marginBottom: '1.25rem',
            overflow: 'hidden',
        }}>
            <button
                aria-expanded={expanded}
                onClick={() => setExpanded(e => !e)}
                style={{
                    alignItems: 'center',
                    background: 'transparent',
                    border: 'none',
                    color: 'var(--text-secondary)',
                    cursor: 'pointer',
                    display: 'flex',
                    fontSize: '0.75rem',
                    fontFamily: 'var(--font-body)',
                    gap: '0.5rem',
                    justifyContent: 'space-between',
                    letterSpacing: '0.08em',
                    padding: '0.6rem 1rem',
                    textTransform: 'uppercase',
                    width: '100%',
                }}
            >
                <span>✦ Insights ({insights ? `${n} fasts vs non-fasting days within ${NEIGHBOUR_DAYS} days` : 'Ramadan'})</span>
                <span style={{ opacity: 0.5 }}>{expanded ? '▲' : '▼'}</span>
            </button>

            {expanded && (
                <div style={{
                    borderTop: '1px solid var(--border)',
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.75rem',
                    padding: '0.75rem 1rem',
                }}>
                    {/* Fasting difference vs each fast's own nearby days */}
                    {insights && <div style={chipStyle}>
                        <span style={{ color: diffColor, fontWeight: 500 }}>
                            {Math.abs(diff).toFixed(1)} {metric.unit} {direction}
                        </span>
                        <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>
                            {' '}on fasting days than nearby days ({pctDiff > 0 ? '+' : ''}{pctDiff}%)
                        </span>
                        <span style={{
                            ...pillStyle,
                            background: significant ? 'rgba(61,189,128,0.1)' : 'rgba(255,255,255,0.05)',
                            borderColor: significant ? 'var(--emerald-muted)' : 'var(--border)',
                            color: significant ? goodColor : 'var(--text-muted)',
                        }}>
                            {p < 0.001 ? 'p < 0.001' : `p = ${p.toFixed(3)}`}
                        </span>
                        {d != null && (
                            <span style={{
                                ...pillStyle,
                                background: dLabel === 'large' ? 'rgba(61,189,128,0.1)'
                                    : dLabel === 'medium' ? 'rgba(240,192,64,0.1)'
                                    : 'rgba(255,255,255,0.05)',
                                borderColor: dLabel === 'large' ? 'var(--emerald-muted)'
                                    : dLabel === 'medium' ? 'var(--gold-muted)'
                                    : 'var(--border)',
                                color: dLabel === 'large' ? goodColor
                                    : dLabel === 'medium' ? 'var(--gold)'
                                    : 'var(--text-muted)',
                            }}>
                                d = {Math.abs(d).toFixed(2)} {dLabel}
                            </span>
                        )}
                    </div>}

                    {/* Consistency */}
                    {insights && consistency != null && (
                        <div style={chipStyle}>
                            <span style={{ color: consistency >= 60 ? goodColor : neutralColor, fontWeight: 500 }}>
                                {consistency}%
                            </span>
                            <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>
                                {' '}of fasts {isLowerBetter ? 'below' : 'above'} their nearby days
                            </span>
                        </div>
                    )}

                    {/* Trend */}
                    {slopeLabel && (
                        <div style={chipStyle}>
                            <span style={{ color: slopeColor, fontWeight: 500 }}>
                                {slopeLabel}
                            </span>
                        </div>
                    )}

                    {/* Ramadan: whole month vs the 30 days either side */}
                    {ramadan.map(r => {
                        const good = isLowerBetter ? r.diff < 0 : r.diff > 0
                        return (
                            <div key={r.year} style={chipStyle}>
                                <span style={{ color: Math.abs(r.diff) < 0.5 ? neutralColor : good ? goodColor : badColor, fontWeight: 500 }}>
                                    Ramadan {r.year}: {Math.abs(r.diff).toFixed(1)} {metric.unit} {r.diff < 0 ? 'lower' : 'higher'}
                                </span>
                                <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem' }}>
                                    {' '}than the 30 days around it
                                </span>
                                <span style={{ ...pillStyle, color: 'var(--text-muted)', borderColor: 'var(--border)' }}>
                                    {r.p < 0.001 ? 'p < 0.001' : `p = ${r.p.toFixed(3)}`}
                                </span>
                            </div>
                        )
                    })}
                </div>
            )}

            {expanded && monthly?.length >= 2 && (
                <MonthlyDiffChart monthly={monthly} metric={metric} isLowerBetter={isLowerBetter} />
            )}
        </div>
    )
}

// One bar per month: how far that month's fasts sat from their nearby days.
// Bars staying on one side of zero month after month suggest a real effect.
function MonthlyDiffChart({ monthly, metric, isLowerBetter }) {
    const data = monthly.map(m => ({
        ...m,
        label: new Date(`${m.month}-15`).toLocaleDateString('en-CA', { month: 'short', year: '2-digit' }),
    }))
    return (
        <div style={{ borderTop: '1px solid var(--border)', padding: '0.75rem 1rem 0.5rem' }}>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.7rem', marginBottom: '0.5rem' }}>
                Month by month: fasting days minus nearby days ({metric.unit})
            </p>
            <ResponsiveContainer width="100%" height={140}>
                <BarChart data={data} margin={{ top: 5, right: 10, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.05)" vertical={false} />
                    <XAxis dataKey="label" tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} />
                    {/* Symmetric around 0, so bars read up = higher, down = lower */}
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 10 }} axisLine={false} tickLine={false} width={45}
                        domain={([lo, hi]) => { const m = Math.max(Math.abs(lo), Math.abs(hi), 0.5); return [-m, m] }}
                        tickFormatter={v => +v.toFixed(1)} />
                    <ReferenceLine y={0} stroke="var(--border)" />
                    <Tooltip
                        cursor={{ fill: 'rgba(255,255,255,0.03)' }}
                        content={({ active, payload }) => active && payload?.length ? (
                            <div style={{ background: '#0e1a12', border: '1px solid var(--border)', borderRadius: '8px', padding: '0.5rem 0.75rem', fontSize: '0.75rem' }}>
                                <p style={{ color: 'var(--text-secondary)' }}>{payload[0].payload.label}</p>
                                <p style={{ color: 'var(--text-primary)' }}>
                                    {payload[0].payload.mean > 0 ? '+' : ''}{payload[0].payload.mean.toFixed(1)} {metric.unit} · {payload[0].payload.n} fasts
                                </p>
                            </div>
                        ) : null}
                    />
                    <Bar dataKey="mean" radius={[3, 3, 0, 0]}>
                        {data.map(m => (
                            <Cell key={m.month}
                                fill={(isLowerBetter ? m.mean < 0 : m.mean > 0) ? 'var(--emerald-light)' : '#f87171'}
                                opacity={0.7} />
                        ))}
                        <ErrorBar dataKey="se" stroke="var(--text-secondary)" width={4} />
                    </Bar>
                </BarChart>
            </ResponsiveContainer>
            <p style={{ color: 'var(--text-muted)', fontSize: '0.65rem', textAlign: 'center', marginTop: '0.25rem' }}>
                Whiskers: ±1 standard error · Ramadan shown separately above
            </p>
        </div>
    )
}

const chipStyle = {
    alignItems: 'center',
    background: 'rgba(255,255,255,0.03)',
    border: '1px solid var(--border)',
    borderRadius: '6px',
    display: 'flex',
    flexWrap: 'wrap',
    fontSize: '0.78rem',
    gap: '0.2rem',
    padding: '0.4rem 0.75rem',
}

const pillStyle = {
    border: '1px solid',
    borderRadius: '4px',
    fontSize: '0.6rem',
    marginLeft: '0.4rem',
    padding: '1px 5px',
}

// Animates between numeric values. On first mount counts from 0;
// on subsequent changes animates from the current displayed position.
function CountUp({ value }) {
    const [display, setDisplay] = useState('0')
    const raf = useRef(null)
    const fromRef = useRef(0)  // tracks live animated position

    useEffect(() => {
        cancelAnimationFrame(raf.current)
        const target = parseFloat(value)
        if (isNaN(target)) return  // non-numbers like '—' render as-is below

        const from = fromRef.current
        const decimals = String(value).includes('.') ? String(value).split('.')[1].length : 0
        const start = performance.now()
        const duration = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches ? 1 : 600

        const tick = (now) => {
            const t = Math.min((now - start) / duration, 1)
            const eased = -(Math.cos(Math.PI * t) - 1) / 2  // sine ease-in-out
            const current = from + (target - from) * eased
            fromRef.current = current
            setDisplay(current.toFixed(decimals))
            if (t < 1) raf.current = requestAnimationFrame(tick)
            else {
                fromRef.current = target
                setDisplay(String(value))
            }
        }
        raf.current = requestAnimationFrame(tick)
        return () => cancelAnimationFrame(raf.current)
    }, [value])

    return isNaN(parseFloat(value)) ? value : display
}

// Main component
export default function HealthTrends({ healthData: rawHealthData, fastingData, loading, focusDate, clearFocus }) {
    const [activeMetric, setActiveMetric] = useState('resting_heart_rate')
    const [dateRange, setDateRange] = useState(90)
    const [aggregated, setAggregated] = useState(true)

    // Every day with health data, merged with the fasting calendar.
    const allRows = useMemo(() => {
        const byDate = {}
        rawHealthData.forEach(({ date, metric, value }) => {
            if (!byDate[date]) byDate[date] = { date }
            byDate[date][metric] = value
        })
        return Object.values(byDate)
            .sort((a, b) => a.date.localeCompare(b.date))
            .map(row => {
                const [y, m, dayOfMonth] = row.date.split('-')
                const localD = new Date(parseInt(y), parseInt(m) - 1, parseInt(dayOfMonth))
                return {
                    ...row,
                    is_fasting: !!fastingData[row.date]?.is_fasting,
                    fast_type: fastingData[row.date]?.fast_type || null,
                    displayDate: localD.toLocaleDateString('en-CA', {
                        month: 'short',
                        day: 'numeric',
                    }),
                }
            })
    }, [rawHealthData, fastingData])

    // The selected window of allRows.
    const processedData = useMemo(() => {
        if (!allRows.length) return []

        let startDate, endDate;
        if (focusDate) {
            const [y, m, d] = focusDate.split('-');
            const fd = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
            startDate = new Date(fd);
            startDate.setDate(startDate.getDate() - 15);
            endDate = new Date(fd);
            endDate.setDate(endDate.getDate() + 15);
        } else {
            // Count back from the newest data, not today, so stale data still shows.
            const [y, m, d] = allRows.at(-1).date.split('-');
            endDate = new Date(parseInt(y), parseInt(m) - 1, parseInt(d));
            startDate = new Date(endDate);
            startDate.setDate(startDate.getDate() - dateRange);
        }

        return allRows.filter(row => {
            const [y, m, d] = row.date.split('-')
            const rowDate = new Date(parseInt(y), parseInt(m) - 1, parseInt(d))
            return rowDate >= startDate && rowDate <= endDate
        })
    }, [allRows, dateRange, focusDate])

    const chartData = useMemo(() => {
        return (!focusDate && dateRange >= 180 && aggregated)
            ? aggregateByWeek(processedData)
            : processedData
    }, [processedData, aggregated, dateRange, focusDate])

    const handleDateRange = (d) => {
        setDateRange(d)
        setAggregated(d >= 180)
    }

    const metric = METRICS.find(m => m.key === activeMetric)

    const fastingRows = processedData.filter(d => d.is_fasting && d[activeMetric] != null)
    const nonFastingRows = processedData.filter(d => !d.is_fasting && d[activeMetric] != null)
    const avg = arr => arr.length
        ? (arr.reduce((s, d) => s + d[activeMetric], 0) / arr.length).toFixed(1)
        : '—'

    const insights = useMemo(() => computeInsights(allRows, processedData, activeMetric), [allRows, processedData, activeMetric])
    const ramadan = useMemo(() => ramadanComparisons(allRows, activeMetric), [allRows, activeMetric])
    // Too thin to see once the bars get narrow.
    const showGoldBorders = Boolean(focusDate) || dateRange < 180

    const fastingAvg = avg(fastingRows)
    const nonFastingAvg = avg(nonFastingRows)

    if (loading) return <LoadingSkeleton variant="healthTrends" />

    return (
        <div>
            <div style={{ display: 'flex', gap: '0.5rem', flexWrap: 'wrap', marginBottom: '1.5rem' }}>
                {METRICS.map(m => (
                    <button
                        key={m.key}
                        aria-pressed={activeMetric === m.key}
                        onClick={() => setActiveMetric(m.key)}
                        style={{
                            background: activeMetric === m.key ? `${m.color}22` : 'transparent',
                            border: `1px solid ${activeMetric === m.key ? m.color : 'var(--border)'}`,
                            borderRadius: '6px',
                            color: activeMetric === m.key ? m.color : 'var(--text-secondary)',
                            cursor: 'pointer',
                            fontSize: '0.8rem',
                            fontFamily: 'var(--font-body)',
                            padding: '0.4rem 1rem',
                            transition: 'all 0.2s ease',
                        }}
                    >
                        {m.label}
                    </button>
                ))}
            </div>

            <div style={{
                display: 'grid',
                gridTemplateColumns: '1fr 1fr',
                gap: '1rem',
                marginBottom: '1.5rem',
            }}>
                <div style={{
                    background: 'rgba(240,192,64,0.06)',
                    border: '1px solid var(--gold-muted)',
                    borderRadius: '8px',
                    padding: '1rem',
                    textAlign: 'center',
                }}>
                    <p style={{ color: 'var(--gold)', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                        Fasting days avg
                    </p>
                    <p style={{ color: 'var(--text-primary)', fontSize: '1.5rem', fontFamily: 'var(--font-display)', marginTop: '0.25rem' }}>
                        <CountUp value={fastingAvg} /> <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{metric.unit}</span>
                    </p>
                </div>
                <div style={{
                    background: 'rgba(61,189,128,0.06)',
                    border: '1px solid var(--emerald-muted)',
                    borderRadius: '8px',
                    padding: '1rem',
                    textAlign: 'center',
                }}>
                    <p style={{ color: 'var(--emerald-light)', fontSize: '0.7rem', letterSpacing: '0.1em', textTransform: 'uppercase' }}>
                        Non-fasting days avg
                    </p>
                    <p style={{ color: 'var(--text-primary)', fontSize: '1.5rem', fontFamily: 'var(--font-display)', marginTop: '0.25rem' }}>
                        <CountUp value={nonFastingAvg} /> <span style={{ fontSize: '0.8rem', color: 'var(--text-secondary)' }}>{metric.unit}</span>
                    </p>
                </div>
            </div>

            <InsightsPanel insights={insights} ramadan={ramadan} metric={metric} />

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '0.5rem', marginBottom: '1rem', justifyContent: 'flex-end', alignItems: 'center' }}>
                {focusDate && (
                    <div style={{ marginRight: 'auto', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
                        <span style={{ color: 'var(--gold)', fontSize: '0.85rem', fontWeight: 500 }}>
                            Focused: {new Date(focusDate.split('-')[0], focusDate.split('-')[1] - 1, focusDate.split('-')[2]).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                            {(() => {
                                const focusedRow = processedData.find(d => d.date === focusDate);
                                return focusedRow?.is_fasting ? (
                                    <span style={{ color: FAST_COLORS[focusedRow.fast_type] || 'var(--gold)' }}>
                                        {` (${FAST_LABELS[focusedRow.fast_type] || 'Fasting'})`}
                                    </span>
                                ) : null;
                            })()}
                        </span>
                        <button
                            onClick={clearFocus}
                            style={{
                                background: 'transparent',
                                border: '1px solid var(--emerald-muted)',
                                borderRadius: '4px',
                                color: 'var(--text-secondary)',
                                cursor: 'pointer',
                                fontSize: '0.75rem',
                                padding: '0.25rem 0.6rem',
                                transition: 'all 0.2s ease'
                            }}
                            onMouseEnter={(e) => {
                                e.target.style.background = 'rgba(82, 212, 148, 0.1)';
                                e.target.style.color = 'var(--text-primary)';
                            }}
                            onMouseLeave={(e) => {
                                e.target.style.background = 'transparent';
                                e.target.style.color = 'var(--text-secondary)';
                            }}
                        >
                            Clear Focus
                        </button>
                    </div>
                )}

                {!focusDate && [30, 90, 180, 365].map(d => (
                    <button
                        key={d}
                        aria-pressed={dateRange === d}
                        onClick={() => handleDateRange(d)}
                        style={{
                            background: dateRange === d ? 'rgba(240,192,64,0.1)' : 'transparent',
                            border: `1px solid ${dateRange === d ? 'var(--gold)' : 'var(--border)'}`,
                            borderRadius: '4px',
                            color: dateRange === d ? 'var(--gold)' : 'var(--text-secondary)',
                            cursor: 'pointer',
                            fontSize: '0.75rem',
                            fontFamily: 'var(--font-body)',
                            padding: '0.25rem 0.6rem',
                            transition: 'all 0.2s ease',
                        }}
                    >
                        {d}d
                    </button>
                ))}

                {!focusDate && dateRange >= 180 && (
                    <button
                        onClick={() => setAggregated(a => !a)}
                        style={{
                            background: aggregated ? 'rgba(240,192,64,0.08)' : 'transparent',
                            border: `1px solid ${aggregated ? 'var(--gold)' : 'var(--border)'}`,
                            borderRadius: '4px',
                            color: aggregated ? 'var(--gold)' : 'var(--text-secondary)',
                            cursor: 'pointer',
                            fontSize: '0.75rem',
                            fontFamily: 'var(--font-body)',
                            padding: '0.25rem 0.6rem',
                            transition: 'all 0.2s ease',
                        }}
                    >
                        {aggregated ? 'Weekly avg' : 'Daily'}
                    </button>
                )}
            </div>

            {fastingRows.length + nonFastingRows.length === 0 ? (
                <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem', padding: '4rem 1rem', textAlign: 'center' }}>
                    No {metric.label.toLowerCase()} data for this period.
                </p>
            ) : <ResponsiveContainer width="100%" height={300}>
                <ComposedChart data={chartData} margin={{ top: 5, right: 10, left: 0, bottom: 5 }}>
                    <defs>
                        {aggregated && dateRange >= 180 && chartData.map((week, index) => {
                            if (!week.is_aggregated || !week.is_fasting) return null;
                            const gradientId = `grad-${index}`;
                            const totalDays = 7;
                            const nonFastingCount = totalDays - week.fasting_days_count;
                            const stops = [];
                            let currentPct = 0;
                            Object.entries(week.fast_types).forEach(([type, count]) => {
                                if (count > 0 && FAST_COLORS[type]) {
                                    const pctStrStart = `${currentPct}%`;
                                    currentPct += (count / totalDays) * 100;
                                    const pctStrEnd = `${currentPct}%`;
                                    stops.push(<stop key={`${type}-start`} offset={pctStrStart} stopColor={FAST_COLORS[type]} />);
                                    stops.push(<stop key={`${type}-end`} offset={pctStrEnd} stopColor={FAST_COLORS[type]} />);
                                }
                            });
                            if (nonFastingCount > 0) {
                                const pctStrStart = `${currentPct}%`;
                                stops.push(<stop key="non-fasting-start" offset={pctStrStart} stopColor={metric.type === 'bar' ? 'rgba(255, 255, 255, 0.12)' : metric.color} />);
                                stops.push(<stop key="non-fasting-end" offset="100%" stopColor={metric.type === 'bar' ? 'rgba(255, 255, 255, 0.12)' : metric.color} />);
                            }
                            return (
                                <linearGradient key={gradientId} id={gradientId} x1="0" y1="1" x2="0" y2="0">
                                    {stops}
                                </linearGradient>
                            );
                        })}
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(255,255,255,0.04)" />
                    <XAxis
                        dataKey="displayDate"
                        tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
                        axisLine={{ stroke: 'var(--border)' }}
                        tickLine={false}
                        interval="preserveStart"
                        minTickGap={24}
                    />
                    <YAxis
                        tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
                        axisLine={false}
                        tickLine={false}
                        width={45}
                        // Heart rate moves by a few bpm: a zero baseline would flatten it.
                        // Bars keep zero, since their length is the value.
                        domain={metric.type === 'line'
                            ? [min => Math.floor(min - 2), max => Math.ceil(max + 2)]
                            : undefined}
                        allowDecimals={false}
                    />

                    {focusDate && (
                        <ReferenceLine
                            x={new Date(focusDate.split('-')[0], focusDate.split('-')[1] - 1, focusDate.split('-')[2]).toLocaleDateString('en-CA', { month: 'short', day: 'numeric' })}
                            stroke="var(--gold)"
                            strokeDasharray="3 3"
                            opacity={0.6}
                        />
                    )}

                    <Tooltip
                        content={({ active, payload, label }) => {
                            const data = payload?.[0]?.payload;
                            return (
                                <CustomTooltip
                                    active={active}
                                    payload={payload}
                                    label={label}
                                    unit={metric.unit}
                                    isFasting={data?.is_fasting}
                                    isAggregated={data?.is_aggregated}
                                    fastingDaysCount={data?.fasting_days_count}
                                    tooltipDate={data?.tooltipDate}
                                    fastType={data?.fast_type}
                                    fastTypes={data?.fast_types}
                                />
                            )
                        }}
                    />

                    {metric.type === 'line' ? (
                        <Line
                            type="monotone"
                            dataKey={activeMetric}
                            stroke={metric.color}
                            animationDuration={400}
                            strokeWidth={1.5}
                            dot={(props) => {
                                const { cx, cy, payload, index } = props
                                if (!payload[activeMetric]) return <g key={`empty-${payload.date}`} />
                                if (payload.is_aggregated) {
                                    if (payload.is_fasting) {
                                        return (
                                            <g key={`dot-${payload.date}`} style={{ pointerEvents: 'none' }}>
                                                <circle cx={cx} cy={cy} r={6.5} fill={`url(#grad-${index})`} stroke="var(--gold)" strokeWidth={1} />
                                            </g>
                                        )
                                    }
                                } else if (payload.is_fasting) {
                                    const innerColor = FAST_COLORS[payload.fast_type] || metric.color
                                    return (
                                        <g key={`dot-${payload.date}`} style={{ pointerEvents: 'none' }}>
                                            <circle cx={cx} cy={cy} r={5.5} fill="var(--gold)" stroke="none" />
                                            <circle cx={cx} cy={cy} r={3.5} fill={innerColor} stroke="none" />
                                        </g>
                                    )
                                }
                                return (
                                    <g key={`dot-${payload.date}`} style={{ pointerEvents: 'none' }}>
                                        <circle cx={cx} cy={cy} r={4.5} fill={metric.color} stroke="none" />
                                    </g>
                                )
                            }}
                            activeDot={(props) => {
                                const { cx, cy, payload, index } = props
                                if (payload.is_aggregated && payload.is_fasting) {
                                    return (
                                        <g key={`active-${payload.date}`}>
                                            <circle cx={cx} cy={cy} r={11} fill="var(--gold)" stroke="none" opacity={0.2} />
                                            <circle cx={cx} cy={cy} r={7.5} fill={`url(#grad-${index})`} stroke="var(--gold)" strokeWidth={1.5} />
                                        </g>
                                    )
                                }
                                const innerColor = payload.is_fasting && !payload.is_aggregated
                                    ? (FAST_COLORS[payload.fast_type] || metric.color)
                                    : metric.color
                                return (
                                    <g key={`active-${payload.date}`}>
                                        <circle cx={cx} cy={cy} r={9} fill={payload.is_fasting ? "var(--gold)" : metric.color} stroke="none" opacity={0.2} />
                                        <circle cx={cx} cy={cy} r={6.5} fill={payload.is_fasting ? "var(--gold)" : metric.color} stroke="none" />
                                        <circle cx={cx} cy={cy} r={4.5} fill={innerColor} stroke="none" />
                                    </g>
                                )
                            }}
                            connectNulls
                        />
                    ) : (
                        <Bar
                            dataKey={activeMetric}
                            radius={[2, 2, 0, 0]}
                            animationDuration={400}
                        >
                            {chartData.map((entry, index) => {
                                let fill = 'rgba(255, 255, 255, 0.12)';
                                let stroke = "none";
                                if (entry.is_aggregated && entry.is_fasting) {
                                    fill = `url(#grad-${index})`;
                                    stroke = "var(--border)";
                                } else if (entry.is_fasting) {
                                    fill = FAST_COLORS[entry.fast_type] || 'var(--gold)';
                                    if (showGoldBorders) {
                                        stroke = "var(--gold)";
                                    }
                                }
                                return (
                                    <Cell
                                        key={`cell-${index}`}
                                        fill={fill}
                                        stroke={stroke}
                                        strokeWidth={1}
                                        opacity={entry.is_fasting ? 0.85 : 0.55}
                                    />
                                )
                            })}
                        </Bar>
                    )}
                </ComposedChart>
            </ResponsiveContainer>}

            {metric.type === 'bar' && (
                <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.6rem',
                    justifyContent: 'center',
                    marginTop: '1rem',
                }}>
                    {[
                        { color: FAST_COLORS.ramadan, label: 'Ramadan' },
                        { color: FAST_COLORS.weekly_sunnah, label: 'Weekly Sunnah' },
                        { color: FAST_COLORS.ayyam_al_bid, label: 'Ayyam al-Bid' },
                        { color: FAST_COLORS.arafah, label: 'Arafah' },
                        { color: FAST_COLORS.ashura, label: 'Ashura' },
                        { color: FAST_COLORS.dhul_hijjah_early, label: 'Dhul Hijjah' },
                    ].map(({ color, label }) => (
                        <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <div style={{ width: 10, height: 10, borderRadius: 2, background: color, opacity: 0.85 }} />
                            <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>{label}</span>
                        </div>
                    ))}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <div style={{ width: 10, height: 10, borderRadius: 2, background: 'rgba(255, 255, 255, 0.12)' }} />
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>Non-fasting</span>
                    </div>
                </div>
            )}

            {metric.type === 'line' && (
                <div style={{
                    display: 'flex',
                    flexWrap: 'wrap',
                    gap: '0.6rem',
                    justifyContent: 'center',
                    marginTop: '1rem',
                }}>
                    {[
                        { type: 'ramadan', color: FAST_COLORS.ramadan, label: 'Ramadan' },
                        { type: 'weekly_sunnah', color: FAST_COLORS.weekly_sunnah, label: 'Weekly Sunnah' },
                        { type: 'ayyam_al_bid', color: FAST_COLORS.ayyam_al_bid, label: 'Ayyam al-Bid' },
                        { type: 'arafah', color: FAST_COLORS.arafah, label: 'Arafah' },
                        { type: 'ashura', color: FAST_COLORS.ashura, label: 'Ashura' },
                        { type: 'dhul_hijjah_early', color: FAST_COLORS.dhul_hijjah_early, label: 'Dhul Hijjah' },
                    ].map(({ color, label }) => (
                        <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                            <svg width="16" height="16" style={{ flexShrink: 0 }}>
                                <circle cx="8" cy="8" r="5.5" fill="var(--gold)" />
                                <circle cx="8" cy="8" r="3.5" fill={color} />
                            </svg>
                            <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>{label}</span>
                        </div>
                    ))}
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.3rem' }}>
                        <svg width="16" height="16">
                            <circle cx="8" cy="8" r="5.5" fill={metric.color} />
                        </svg>
                        <span style={{ fontSize: '0.65rem', color: 'var(--text-secondary)' }}>Non-fasting</span>
                    </div>
                </div>
            )}

            {/* Chart note */}
            {metric.type !== 'line' ? (
                <p style={{
                    color: 'var(--text-muted)',
                    fontSize: '0.7rem',
                    textAlign: 'center',
                    marginTop: '0.75rem'
                }}>
                    {showGoldBorders ? 'Gold borders' : 'Colours'} indicate fasting days · Data from Apple Health
                </p>
            ) : (
                <p style={{
                    color: 'var(--text-muted)',
                    fontSize: '0.7rem',
                    textAlign: 'center',
                    marginTop: '0.75rem'
                }}>
                    Gold dots indicate fasting days · Data from Apple Health
                </p>
            )}
        </div>
    )
}