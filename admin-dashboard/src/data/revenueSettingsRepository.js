import { doc, getDoc, onSnapshot, serverTimestamp, setDoc } from 'firebase/firestore'
import { firebaseDb } from '../lib/firebase'

export const REVENUE_SETTINGS_COLLECTION = 'appSettings'
export const REVENUE_SETTINGS_DOCUMENT = 'revenuePricing'

export const defaultRevenueSettings = {
  academicYear: '2026-27',
  ansirkSharePerStudent: 300,
  collectionRatePerStudent: 500,
  minimumSubscription: 10000,
}

export function revenueSettingsRef() {
  return doc(firebaseDb, REVENUE_SETTINGS_COLLECTION, REVENUE_SETTINGS_DOCUMENT)
}

export async function ensureRevenueSettings() {
  const snapshot = await getDoc(revenueSettingsRef())

  if (!snapshot.exists()) {
    await setDoc(revenueSettingsRef(), {
      ...defaultRevenueSettings,
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    })
    return defaultRevenueSettings
  }

  return {
    ...defaultRevenueSettings,
    ...snapshot.data(),
  }
}

export function subscribeToRevenueSettings(onData, onError) {
  return onSnapshot(
    revenueSettingsRef(),
    (snapshot) => {
      onData(snapshot.exists() ? { ...defaultRevenueSettings, ...snapshot.data() } : defaultRevenueSettings)
    },
    onError,
  )
}

export async function saveRevenueSettings(settings) {
  await setDoc(
    revenueSettingsRef(),
    {
      academicYear: settings.academicYear || defaultRevenueSettings.academicYear,
      ansirkSharePerStudent: Number(settings.ansirkSharePerStudent || 0),
      collectionRatePerStudent: Number(settings.collectionRatePerStudent || 0),
      minimumSubscription: Number(settings.minimumSubscription || 0),
      updatedAt: serverTimestamp(),
    },
    { merge: true },
  )
}
