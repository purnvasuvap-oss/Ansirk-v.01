import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAnalytics, isSupported } from 'firebase/analytics'

export const firebaseConfig = {
  apiKey: 'AIzaSyBh7_O_FhywUbvq1WNtrAcuVIp8la4eUyk',
  authDomain: 'ansirk-f3754.firebaseapp.com',
  projectId: 'ansirk-f3754',
  storageBucket: 'ansirk-f3754.firebasestorage.app',
  messagingSenderId: '324867499056',
  appId: '1:324867499056:web:f2b4acc6a515aa6603f9f5',
  measurementId: 'G-E40MK7K869',
}

export const firebaseApp = getApps().length
  ? getApp()
  : initializeApp(firebaseConfig)

export const firebaseAnalytics = isSupported()
  .then((supported) => (supported ? getAnalytics(firebaseApp) : null))
  .catch(() => null)
