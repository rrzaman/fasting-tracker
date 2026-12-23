import { useCallback, useEffect, useState } from 'react';
import { fetchFastingData, fetchHealthData } from '../api';

export function useDashboardData(isDemoMode = false, token = null) {
  const [fastingData, setFastingData] = useState({});
  const [healthData, setHealthData] = useState([]);
  const [loadingFasting, setLoadingFasting] = useState(true);
  const [loadingHealth, setLoadingHealth] = useState(true);
  const [fastingError, setFastingError] = useState(null);
  const [healthError, setHealthError] = useState(null);

  const reloadFasting = useCallback(async () => {
    try {
      setLoadingFasting(true);
      setFastingError(null);

      // Fetch 90 days forward as Hijri dates rely on moon sightings
      // and predicting further ahead leads to inaccuracies.
      const fasting = await fetchFastingData(token, 365, 90);
      const fastingMap = {};
      fasting.forEach(f => { fastingMap[f.date] = f; });
      setFastingData(fastingMap);
    } catch (err) {
      console.error('Failed to load fasting data:', err);
      setFastingError('Failed to load fasting data.');
    } finally {
      setLoadingFasting(false);
    }
  }, [token]);

  const reloadHealth = useCallback(async () => {
    try {
      setLoadingHealth(true);
      setHealthError(null);
      setHealthData(await fetchHealthData(token, 365));
    } catch (err) {
      console.error('Failed to load health data:', err);
      setHealthError('Failed to load health data.');
    } finally {
      setLoadingHealth(false);
    }
  }, [token]);

  useEffect(() => {
    if (isDemoMode || !token) return
    // eslint-disable-next-line react-hooks/set-state-in-effect -- first load
    reloadFasting();
    reloadHealth();
  }, [isDemoMode, token, reloadFasting, reloadHealth]);

  return {
    fastingData, healthData, loadingFasting, loadingHealth,
    fastingError, healthError, reloadFasting, reloadHealth,
  };
}
