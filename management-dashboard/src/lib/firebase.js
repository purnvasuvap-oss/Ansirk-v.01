import { getApp, getApps, initializeApp } from 'firebase/app'
import { getAnalytics, isSupported } from 'firebase/analytics'
import { getAuth, onAuthStateChanged, signInAnonymously } from 'firebase/auth'
import { getFirestore } from 'firebase/firestore'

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

export const firebaseDb = getFirestore(firebaseApp)

export const firebaseAuth = getAuth(firebaseApp)

// Firestore security rules require request.auth != null to write school data.
// management-dashboard doesn't have real user accounts (school staff log in with a
// shared loginId/password checked against Firestore, not Firebase Auth), so every
// tab signs in anonymously in the background purely to satisfy that auth check --
// this is not what authorizes *which* school a session can touch, that's still
// gated by the custom loginId/password flow in auth/managementAuth.js.
let anonymousSignInPromise = null
export function ensureFirebaseAuthReady() {
  if (!anonymousSignInPromise) {
    anonymousSignInPromise = new Promise((resolve) => {
      if (firebaseAuth.currentUser) {
        resolve(firebaseAuth.currentUser)
        return
      }
      const unsubscribe = onAuthStateChanged(firebaseAuth, (user) => {
        if (user) {
          unsubscribe()
          resolve(user)
        }
      })
      signInAnonymously(firebaseAuth).catch(() => {
        unsubscribe()
        resolve(null)
      })
    })
  }
  return anonymousSignInPromise
}

export const firebaseAnalytics = isSupported()
  .then((supported) => (supported ? getAnalytics(firebaseApp) : null))
  .catch(() => null)
