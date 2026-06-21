let globalAchievements = [
  {
    id: 'ACH001',
    studentId: 'STU001',
    studentName: 'Arjun Reddy',
    studentRollNumber: '2526001',
    class: '7',
    section: 'A',
    title: 'Science Fair Participation',
    category: 'Academic',
    date: '2026-05-20',
    description: 'Represented Grade 7A in the school science fair.',
    uploadedBy: 'Praveen Reddy',
    uploadDate: '2026-05-20',
    source: 'student_profile',
    locked: true,
  },
  {
    id: 'ACH002',
    studentId: 'STU009',
    studentName: 'Aditya Singh',
    studentRollNumber: '2526009',
    class: '10',
    section: 'B',
    title: 'Mathematics Improvement Award',
    category: 'Academic',
    date: '2026-06-01',
    description: 'Recognized for outstanding improvement in Mathematics.',
    uploadedBy: 'Principal Office',
    uploadDate: '2026-06-01',
    source: 'achievements_page',
    locked: true,
  },
  {
    id: 'ACH003',
    studentId: 'STU006',
    studentName: 'Sneha Patel',
    studentRollNumber: '2526006',
    class: '5',
    section: 'B',
    title: 'Art Competition Winner',
    category: 'Arts',
    date: '2026-05-15',
    description: 'First place in inter-school art competition.',
    uploadedBy: 'Mary Joseph',
    uploadDate: '2026-05-15',
    source: 'achievements_page',
    locked: true,
  },
]

let listeners = []

export function getAchievements() {
  return globalAchievements
}

export function getAchievementsForStudent(studentId) {
  return globalAchievements.filter((achievement) => achievement.studentId === studentId)
}

export function addAchievement(achievement) {
  const record = { ...achievement, id: `ACH${Date.now()}`, locked: true }
  globalAchievements = [...globalAchievements, record]
  listeners.forEach((listener) => listener(globalAchievements))
  return record
}

export function subscribeToAchievements(listener) {
  listeners.push(listener)
  return () => {
    listeners = listeners.filter((item) => item !== listener)
  }
}
