enum TeacherRole { principal, classTeacher, subjectTeacher, yearInCharge }

TeacherRole teacherRoleFromJson(String? role) {
  switch (role) {
    case 'principal':
      return TeacherRole.principal;
    case 'class_teacher':
      return TeacherRole.classTeacher;
    case 'year_in_charge':
      return TeacherRole.yearInCharge;
    case 'subject_teacher':
    default:
      return TeacherRole.subjectTeacher;
  }
}

String teacherRoleLabel(TeacherRole role) {
  switch (role) {
    case TeacherRole.principal:
      return 'Principal';
    case TeacherRole.classTeacher:
      return 'Class Teacher';
    case TeacherRole.subjectTeacher:
      return 'Subject Teacher';
    case TeacherRole.yearInCharge:
      return 'Year In-charge';
  }
}

// The real management-dashboard teacher document supports multiple roles at once
// (roles: List<String>) and stores them as free-text management-dashboard labels
// ("Vice Principal", "Headmaster / Headmistress", "Floor In-charge", etc.), while
// this app's TeacherRole enum only has 4 slots. Leadership roles win over
// Class Teacher, which wins over the In-charge bucket, which wins over Subject
// Teacher -- matching the priority a real school would want reflected on Home.
TeacherRole primaryTeacherRoleFromRoles(List<String> roles) {
  final leadership = {'Principal', 'Vice Principal', 'Headmaster / Headmistress'};
  final inCharge = {'Year In-charge', 'Floor In-charge', 'Division In-charge'};
  if (roles.any(leadership.contains)) return TeacherRole.principal;
  if (roles.contains('Class Teacher')) return TeacherRole.classTeacher;
  if (roles.any(inCharge.contains)) return TeacherRole.yearInCharge;
  return TeacherRole.subjectTeacher;
}

class Teacher {
  final String id;
  final String name;
  final String employeeId;
  final TeacherRole role;
  final String? classTeacherOf;
  final String? yearInChargeOf;
  final List<String> subjects;
  final List<String> assignedClasses;
  final String contact;
  final String email;
  final String qualification;
  final String experience;
  final String joinDate;
  final String photoInitials;
  final String photoUrl;
  // Only set for a teacher loaded from real Firestore data (via
  // TeacherAuthService.findTeacher) -- null/empty for the bundled demo fixtures.
  // Screens use this to decide whether to show real-data placeholders instead of
  // demo content for features that have no real-data source wired up yet.
  final String schoolId;

  const Teacher({
    required this.id,
    required this.name,
    required this.employeeId,
    required this.role,
    this.classTeacherOf,
    this.yearInChargeOf,
    required this.subjects,
    required this.assignedClasses,
    required this.contact,
    required this.email,
    required this.qualification,
    required this.experience,
    this.joinDate = '',
    required this.photoInitials,
    this.photoUrl = '',
    this.schoolId = '',
  });

  bool get isRealTeacher => schoolId.isNotEmpty;

  factory Teacher.fromJson(Map<String, dynamic> json) {
    return Teacher(
      id: json['id'].toString(),
      name: json['name'].toString(),
      employeeId: json['employeeId'].toString(),
      role: teacherRoleFromJson(json['role']?.toString()),
      classTeacherOf: json['classTeacherOf']?.toString(),
      yearInChargeOf: json['yearInChargeOf']?.toString(),
      subjects: List<String>.from(json['subjects'] as List<dynamic>? ?? []),
      assignedClasses: List<String>.from(
        json['assignedClasses'] as List<dynamic>? ?? [],
      ),
      contact: json['contact']?.toString() ?? '',
      email: json['email']?.toString() ?? '',
      qualification: json['qualification']?.toString() ?? '',
      experience: json['experience']?.toString() ?? '',
      joinDate: json['joinDate']?.toString() ?? '',
      photoInitials: json['photoInitials']?.toString() ?? 'AN',
      photoUrl: json['photoUrl']?.toString() ?? '',
    );
  }

  // Reconciles the real schools/{schoolId}/teachers/{employeeId} document shape
  // (roles: List, qualifications: List, phone instead of contact, etc.) against
  // this fixture-shaped model. schoolId comes from the flat users/{loginId}
  // lookup document, not this doc, so it's passed in separately.
  factory Teacher.fromFirestore(Map<String, dynamic> data, {required String schoolId}) {
    final roles = List<String>.from(data['roles'] as List<dynamic>? ?? []);
    final qualifications = List<String>.from(
      data['qualifications'] as List<dynamic>? ?? [],
    );
    final pastWorkExperience = List<String>.from(
      data['pastWorkExperience'] as List<dynamic>? ?? [],
    );
    final name = data['name']?.toString() ?? '';
    final initials = name
        .trim()
        .split(RegExp(r'\s+'))
        .where((part) => part.isNotEmpty)
        .take(2)
        .map((part) => part[0].toUpperCase())
        .join();

    return Teacher(
      id: data['employeeId']?.toString() ?? '',
      name: name,
      employeeId: data['employeeId']?.toString() ?? '',
      role: primaryTeacherRoleFromRoles(roles),
      classTeacherOf: data['classTeacherOf']?.toString(),
      yearInChargeOf: data['yearInchargeOf']?.toString(),
      subjects: List<String>.from(data['subjects'] as List<dynamic>? ?? []),
      assignedClasses: List<String>.from(
        data['assignedClasses'] as List<dynamic>? ?? [],
      ),
      contact: data['phone']?.toString() ?? '',
      email: data['email']?.toString() ?? '',
      qualification: qualifications.join(', '),
      experience: [
        data['experienceAtSchool']?.toString() ?? '',
        ...pastWorkExperience,
      ].where((entry) => entry.isNotEmpty).join(', '),
      photoInitials: initials.isEmpty ? 'AN' : initials,
      photoUrl: data['photoUrl']?.toString() ?? '',
      schoolId: schoolId,
    );
  }
}
