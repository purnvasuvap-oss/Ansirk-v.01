import 'package:cloud_firestore/cloud_firestore.dart';

import '../models/teacher.dart';

// Every teacher login ID is prefixed with a permanent, school-unique
// "{schoolSequence}{schoolCode}" (assigned once in admin-dashboard when the
// school is created), so the flat users/{loginId} document is a safe,
// collision-free single lookup -- no "select your school" step needed here.
class TeacherAuthService {
  Future<Teacher?> findTeacher(String loginId, String password) async {
    final trimmedLoginId = loginId.trim();
    if (trimmedLoginId.isEmpty) return null;

    final flat = await FirebaseFirestore.instance
        .collection('users')
        .doc(trimmedLoginId)
        .get();
    if (!flat.exists) return null;

    final flatData = flat.data();
    if (flatData == null) return null;
    if (flatData['type']?.toString() != 'teacher') return null;
    if (flatData['password']?.toString() != password) return null;

    final schoolId = flatData['schoolId']?.toString() ?? '';
    final employeeId = flatData['employeeId']?.toString() ?? '';
    if (schoolId.isEmpty || employeeId.isEmpty) return null;

    final full = await FirebaseFirestore.instance
        .collection('schools')
        .doc(schoolId)
        .collection('teachers')
        .doc(employeeId)
        .get();
    final fullData = full.data();
    if (!full.exists || fullData == null) return null;

    return Teacher.fromFirestore(fullData, schoolId: schoolId);
  }
}
