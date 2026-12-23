import { useCallback, useEffect, useRef, useState } from 'react';
import { fetchFastingData, fetchHealthData } from '../api';

export function useDashboardData(isDemoMode = false, token = null) {
  const [fastingData, setFastingData] = useState({});
  const [healthData, setHealthData] = useState([]);
  const [loadingFasting, setLoadingFasting] = useState(true);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [fastingError, setFastingError] = useState(null);
  const [healthError, setHealthError] = useState(null);

  // Sign-in renews the token every hour. Reading it from a ref means a renewal
  // doesn't reload everything and flash the loading screen.
  const tokenRef = useRef(token);
  useEffect(() => { tokenRef.current = token; }, [token]);
  const signedIn = Boolean(token);

  const reloadFasting = useCallback(async () => {
    try {
      setLoadingFasting(true);
      setFastingError(null);

      // Fetch 90 days forward as Hijri dates rely on moon sightings
      // and predicting further ahead leads to inaccuracies.
      const fasting = await fetchFastingData(tokenRef.current, 365, 90);
      const fastingMap = {};
      fasting.forEach(f => { fastingMap[f.date] = f; });
      setFastingData(fastingMap);
    } catch (err) {
      console.error('Failed to load fasting data:', err);
      setFastingError('Failed to load fasting data.');
    } finally {
      setLoadingFasting(false);
    }
  }, []);

  const reloadHealth = useCallback(async () => {
    try {
      setLoadingHealth(true);
      setHealthError(null);
      setHealthData(await fetchHealthData(tokenRef.current, 365));
    } catch (err) {
      console.error('Failed to load health data:', err);
      setHealthError('Failed to load health data.');
    } finally {
      setLoadingHealth(false);
    }
  }, []);

  useEffect(() => {
    if (isDemoMode || !signedIn) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load
    reloadFasting();
    reloadHealth();
  }, [isDemoMode, signedIn, reloadFasting, reloadHealth]);

  return {
    fastingData, healthData, loadingFasting, loadingHealth,
    fastingError, healthError, reloadFasting, reloadHealth,
  };
}
