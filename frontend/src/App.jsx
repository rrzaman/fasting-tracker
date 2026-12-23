import { lazy, Suspense, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from 'react-oidc-context'
import { fetchOverrides } from './api'
import './App.css'
import CrescentMoon from './components/CrescentMoon'
import DemoBanner from './components/DemoBanner'
import ErrorBoundary from './components/ErrorBoundary'
import FastingCalendar from './components/FastingCalendar'
import LoadingSkeleton from './components/LoadingSkeleton'
import Settings from './components/Settings'
import AuroraBackground from './components/AuroraBackground'
import StarCanvas from './components/StarCanvas'
import { cognitoConfig } from './cognitoConfig'
import { generateDemoData } from './demoData'
import { useDashboardData } from './hooks/useDashboardData'

// Recharts is most of the bundle, so it loads after the dashboard is on screen.
const loadHealthTrends = () => import('./components/HealthTrends')
const HealthTrends = lazy(loadHealthTrends)

const TABS = ['calendar', 'health', 'settings']

function LoadError({ message, onRetry }) {
  return (
    <div role="alert" style={{ textAlign: 'center', padding: '2rem' }}>
      <h2 style={{ color: 'var(--prohibited)' }}>Error Loading Data</h2>
      <p style={{ margin: '0.75rem 0 1.25rem' }}>{message}</p>
      <button className="badge badge--extra" onClick={onRetry}>Try again</button>
    </div>
  )
}

function App() {
  const isLowPower = navigator.hardwareConcurrency <= 4
  const auth = useAuth()
  const [isDemoMode, setIsDemoMode] = useState(false)
  const [activeTab, setActiveTab] = useState('calendar')
  const [focusDate, setFocusDate] = useState(null)
  const [overrides, setOverrides] = useState({})
  const [overridesFailed, setOverridesFailed] = useState(false)
  const tabRefs = useRef([])
  const [indicator, setIndicator] = useState({ left: 0, width: 0, ready: false })

  const showDashboard = isDemoMode || (auth.isAuthenticated && !auth.isLoading)
  const demo = useMemo(() => isDemoMode ? generateDemoData() : null, [isDemoMode])

  // Fetch the charts early so the Health tab opens instantly.
  useEffect(() => {
    if (showDashboard) loadHealthTrends().catch(() => {})  // opening the tab reports a failure
  }, [showDashboard])

  // showDashboard: the tabs don't exist until the login screen is gone.
  useLayoutEffect(() => {
    const update = () => {
      const el = tabRefs.current[TABS.indexOf(activeTab)]
      if (el) setIndicator({ left: el.offsetLeft, width: el.offsetWidth, ready: true })
    }
    update()
    window.addEventListener('resize', update)
    return () => window.removeEventListener('resize', update)
  }, [activeTab, showDashboard])

  const token = auth.user?.id_token
  const realData = useDashboardData(isDemoMode, token)

  useEffect(() => {
    if (isDemoMode || !token) return
    fetchOverrides(token).then(data => {
      const map = {}
      data.forEach(o => { map[o.date] = o.override_type === 'extra' })
      setOverrides(map)
      setOverridesFailed(false)
    }).catch(err => {
      console.error('Failed to load overrides:', err)
      setOverridesFailed(true)
    })
  }, [isDemoMode, token])

  const effectiveFastingData = useMemo(() => {
    const merged = { ...(demo ? demo.fastingMap : realData.fastingData) }
    Object.entries(overrides).forEach(([date, isExtra]) => {
      if (isExtra) {
        // A fast kept on a scheduled day keeps its type; anything else is an extra.
        const scheduled = merged[date]?.fast_type
        merged[date] = {
          ...merged[date],
          date,
          is_fasting: true,
          fast_type: scheduled && scheduled !== 'prohibited' ? scheduled : 'extra',
        }
      } else {
        // Skipped fast — mark as not fasting but keep the entry
        if (merged[date]) {
          merged[date] = { ...merged[date], is_fasting: false, skipped: true }
        }
      }
    })
    return merged
  }, [realData.fastingData, overrides, demo])

  if (auth.isLoading) {
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        width: '100vw',
        background: 'var(--bg-primary)',
        color: 'var(--text-secondary)',
        fontFamily: 'var(--font-body)',
        position: 'fixed',
        top: 0,
        left: 0,
      }}>
        Loading...
      </div>
    )
  }

  if (!auth.isAuthenticated && !isDemoMode) {
    return (
      <div role="main" style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        height: '100vh',
        background: 'var(--bg-primary)',
        gap: '1.5rem',
      }}>
        <CrescentMoon />
        <h1 style={{ fontFamily: 'var(--font-display)', color: 'var(--text-primary)' }}>
          Fasting <span className="text-gold-metallic">Dashboard</span>
        </h1>
        <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
          Personal health & Islamic fasting tracker
        </p>
        {auth.error && (
          <p role="alert" style={{ color: '#f87171', fontSize: '0.9rem' }}>
            Sign-in didn't work. Please try again.
          </p>
        )}
        <div style={{ display: 'flex', gap: '1rem' }}>
          <button
            onClick={() => auth.signinRedirect()}
            style={{
              background: 'rgba(240,192,64,0.1)',
              border: '1px solid var(--gold)',
              borderRadius: '8px',
              color: 'var(--gold)',
              cursor: 'pointer',
              fontFamily: 'var(--font-body)',
              fontSize: '0.9rem',
              padding: '0.75rem 2rem',
              transition: 'all 0.2s ease',
            }}
          >
            Sign in
          </button>
          <button
            onClick={() => setIsDemoMode(true)}
            style={{
              background: 'rgba(61,189,128,0.1)',
              border: '1px solid var(--emerald)',
              borderRadius: '8px',
              color: 'var(--emerald-light)',
              cursor: 'pointer',
              fontFamily: 'var(--font-body)',
              fontSize: '0.9rem',
              padding: '0.75rem 2rem',
              transition: 'all 0.2s ease',
            }}
          >
            Try Demo
          </button>
        </div>
      </div>
    )
  }

  const healthData = demo ? demo.healthArray : realData.healthData
  const loadingFasting = isDemoMode ? false : realData.loadingFasting
  const loadingHealth = isDemoMode ? false : realData.loadingHealth
  const fastingError = isDemoMode ? null : realData.fastingError
  // Without the calendar every day would be charted as non-fasting.
  const healthError = isDemoMode ? null : (realData.healthError ?? realData.fastingError)

  // Extract a Set of dates that have health data to validate calendar clicks
  const healthDates = new Set((healthData || []).map(d => d.date))

  return (
    <>
      <StarCanvas />
      {!isLowPower && <AuroraBackground />}

      {isDemoMode && (
        <DemoBanner onExit={() => { setIsDemoMode(false); setOverrides({}) }} />
      )}
      <main>
        <div>
          <header className="app-header">
            <CrescentMoon />
            <p lang="ar" dir="rtl" style={{
              color: 'var(--emerald-light)',
              fontFamily: "'Amiri', serif",
              fontSize: '1.1rem',
              letterSpacing: '0.04em',
              marginBottom: '0.75rem',
              opacity: 0.8
            }}>
              بسم الله الرحمن الرحيم
            </p>
            <h1>
              Fasting{' '}
              <span className="text-gold-metallic">Dashboard</span>
            </h1>
            <p style={{
              color: 'var(--text-secondary)',
              marginTop: '0.5rem',
              fontSize: '1.15rem',
              letterSpacing: '0.08em'
            }}>
              Personal health & Islamic fasting tracker
            </p>
          </header>

          <div className="divider">
            <span style={{ color: 'var(--gold)', fontSize: '0.6rem', opacity: 0.6 }}>◆</span>
          </div>

          <nav className="tabs">
            {TABS.map((tab, i) => (
              <button
                key={tab}
                ref={el => { tabRefs.current[i] = el }}
                className={`tab ${activeTab === tab ? 'tab--active' : ''}`}
                aria-current={activeTab === tab ? 'page' : undefined}
                onClick={() => setActiveTab(tab)}
              >
                {tab}
              </button>
            ))}
            <span
              className="tab-indicator"
              style={{ left: indicator.left, width: indicator.width, opacity: indicator.ready ? 1 : 0 }}
            />
          </nav>

            <div className="card card--glow glassmorphism">
              {activeTab === 'calendar' && (
                <ErrorBoundary tabName="calendar">
                  <div key="calendar" className="tab-content">
                    {fastingError ? (
                      <LoadError message={fastingError} onRetry={realData.reloadFasting} />
                    ) : (
                      <FastingCalendar
                        fastingData={effectiveFastingData}
                        healthDates={healthDates}
                        loading={loadingFasting}
                        onDateClick={(date) => {
                          setFocusDate(date);
                          setActiveTab('health');
                        }}
                      />
                    )}
                  </div>
                </ErrorBoundary>
              )}
              {activeTab === 'health' && (
                <ErrorBoundary tabName="health">
                  <div key="health" className="tab-content">
                    <h2 style={{ marginBottom: '1.5rem' }}>Health Trends</h2>
                    {healthError ? (
                      <LoadError message={healthError} onRetry={() => {
                        if (realData.healthError) realData.reloadHealth()
                        if (realData.fastingError) realData.reloadFasting()
                      }} />
                    ) : (
                      <Suspense fallback={<LoadingSkeleton variant="healthTrends" />}>
                        <HealthTrends
                          healthData={healthData}
                          fastingData={effectiveFastingData}
                          loading={loadingHealth}
                          focusDate={focusDate}
                          clearFocus={() => setFocusDate(null)}
                        />
                      </Suspense>
                    )}
                  </div>
                </ErrorBoundary>
              )}
              {activeTab === 'settings' && (
                <ErrorBoundary tabName="settings">
                  <div key="settings" className="tab-content">
                    <h2 style={{ marginBottom: '1.5rem' }}>Settings</h2>
                    <Settings
                      healthData={healthData}
                      loadingHealth={loadingHealth}
                      healthFailed={Boolean(realData.healthError)}
                      fastingData={effectiveFastingData}
                      isDemoMode={isDemoMode}
                      token={token}
                      overrides={overrides}
                      overridesFailed={overridesFailed}
                      onOverridesChange={setOverrides}
                      onScheduleChanged={realData.reloadFasting}
                      // Cognito's logout endpoint needs these two and ignores the standard OIDC names.
                      onSignOut={() => auth.signoutRedirect({
                        extraQueryParams: {
                          client_id: cognitoConfig.client_id,
                          logout_uri: window.location.origin,
                        },
                      })} />
                  </div>
                </ErrorBoundary>
              )}
            </div>
        </div>
      </main>
    </>
  )
}

export default App