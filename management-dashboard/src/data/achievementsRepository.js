import { addDoc, collection, deleteDoc, doc, getDocs, serverTimestamp } from 'firebase/firestore'
import { ensureFirebaseAuthReady, firebaseDb } from '../lib/firebase'

export const achievementLevels = ['School', 'District', 'State', 'National', 'International']
export const achievementCategories = ['Academic', 'Sports', 'Arts', 'Cultural', 'Leadership', 'Other']

function achievementsRef(schoolId) {
  return collection(firebaseDb, 'schools', schoolId, 'achievements')
}

export async function fetchAchievements(schoolId) {
  if (!schoolId) return []
  const snapshot = await getDocs(achievementsRef(schoolId))
  return snapshot.docs.map((item) => ({ id: item.id, ...item.data() }))
}

// Achievements are add-only, never edited once recorded -- a "National Level" claim
// can't quietly be softened or inflated later. studentName/grade/section/academicYear
// are captured as a permanent snapshot at creation time (not a live student lookup),
// so the record stays an accurate historical entry even after the student is promoted
// to later grades or their profile details change.
export async function createAchievement(schoolId, achievement) {
  if (!schoolId) throw new Error('School ID is required.')
  await ensureFirebaseAuthReady()

  const docRef = await addDoc(achievementsRef(schoolId), {
    ...achievement,
    createdAt: serverTimestamp(),
  })
  return docRef.id
}

export async function deleteAchievement(schoolId, achievementId) {
  if (!schoolId || !achievementId) throw new Error('School ID and achievement ID are required.')
  await ensureFirebaseAuthReady()
  await deleteDoc(doc(firebaseDb, 'schools', schoolId, 'achievements', achievementId))
}

// Team achievements (a whole sports team, a group project, etc.) store a `students`
// array snapshot instead of a single student. Records saved before team support only
// have the old singular studentId/studentName/grade/section fields -- fall back to
// those so nothing already saved goes missing from any view.
export function getAchievementMembers(achievement) {
  if (achievement.students?.length) return achievement.students
  if (achievement.studentId) {
    return [{ studentId: achievement.studentId, studentName: achievement.studentName, grade: achievement.grade, section: achievement.section }]
  }
  return []
}
