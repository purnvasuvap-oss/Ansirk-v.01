import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAnalytics, isSupported } from 'firebase/analytics'

export const firebaseConfig = {
  apiKey: 'AIzaSyBh7_O_FhywUbvq1WNtrAcuVIp8la4eUyk',
  authDomain: 'ansirk-f3754.firebaseapp.com',
  projectId: 'ansirk-f3754',
  storageBucket: 'ansirk-f3754.firebasestorage.app',
  messagingSenderId: '324867499056',
  appId: '1:324867499056:web:19233f6b54fea4cb03f9f5',
  measurementId: 'G-06CW08BKQ1',
}

export const firebaseApp = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig)

export const firebaseAnalytics = isSupported()
  .then((supported) => (supported ? getAnalytics(firebaseApp) : null))
  .catch(() => null)
