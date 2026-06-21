import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/section_header.dart';

class TeacherStudentsScreen extends StatefulWidget {
  final Teacher teacher;

  const TeacherStudentsScreen({super.key, required this.teacher});

  @override
  State<TeacherStudentsScreen> createState() => _TeacherStudentsScreenState();
}

class _TeacherStudentsScreenState extends State<TeacherStudentsScreen> {
  final _searchController = TextEditingController();
  String _filter = 'All';
  String? _selectedClassKey;

  @override
  void dispose() {
    _searchController.dispose();
    super.dispose();
  }

  bool get _isLeadership {
    return widget.teacher.role == TeacherRole.principal ||
        widget.teacher.role == TeacherRole.yearInCharge;
  }

  List<_StudentClassAccess> get _classAccesses {
    final classKeys = <String>{};

    if (widget.teacher.role == TeacherRole.principal ||
        widget.teacher.assignedClasses.contains('All Classes')) {
      classKeys.addAll(DummyData.classTimetable.keys);
    } else {
      classKeys.addAll(widget.teacher.assignedClasses);
      final homeClass = widget.teacher.classTeacherOf;
      if (homeClass != null && homeClass.isNotEmpty) {
        classKeys.add(homeClass);
      }
    }

    return DummyData.classTimetable.keys
        .where(classKeys.contains)
        .map(_accessForClass)
        .toList(growable: false);
  }

  _StudentClassAccess _accessForClass(String classKey) {
    final classSubjects = _subjectsForClass(classKey);
    final teacherSubjects = widget.teacher.subjects
        .where((subject) => subject != 'All Subjects')
        .toSet();
    final isHomeroom = widget.teacher.classTeacherOf == classKey;

    if (_isLeadership || widget.teacher.subjects.contains('All Subjects')) {
      return _StudentClassAccess(
        classKey: classKey,
        title: 'Class $classKey',
        label: 'All subjects',
        note: 'Can view and upload reports for every subject.',
        canViewAllSubjects: true,
        uploadSubjects: classSubjects,
        isHomeroom: isHomeroom,
      );
    }

    if (isHomeroom) {
      final uploadSubjects = classSubjects
          .where(teacherSubjects.contains)
          .toList(growable: false);
      return _StudentClassAccess(
        classKey: classKey,
        title: 'Class $classKey',
        label: 'Homeroom',
        note:
            'Can view all student reports for this class and upload only assigned subjects.',
        canViewAllSubjects: true,
        uploadSubjects: uploadSubjects,
        isHomeroom: true,
      );
    }

    final uploadSubjects = classSubjects
        .where(teacherSubjects.contains)
        .toList(growable: false);
    return _StudentClassAccess(
      classKey: classKey,
      title: 'Class $classKey',
      label: uploadSubjects.isEmpty ? 'View only' : uploadSubjects.join(', '),
      note: uploadSubjects.isEmpty
          ? 'No assigned result subject is configured for this class.'
          : 'Can view and upload reports for assigned subject students.',
      canViewAllSubjects: false,
      uploadSubjects: uploadSubjects,
      isHomeroom: false,
    );
  }

  List<String> _subjectsForClass(String classKey) {
    final subjects = <String>{};
    final schedule = DummyData.classTimetable[classKey] ?? {};
    for (final periods in schedule.values) {
      for (final period in periods) {
        final subject = period['subject'] ?? '';
        if (subject.isNotEmpty && subject != 'Break' && subject != 'Lunch') {
          subjects.add(subject);
        }
      }
    }
    return subjects.toList(growable: false);
  }

  List<Map<String, dynamic>> _studentsForClass(_StudentClassAccess access) {
    final query = _searchController.text.trim().toLowerCase();
    return DummyData.class7AStudents
        .map((student) {
          return {...student, 'class': access.classKey};
        })
        .where((student) {
          final attendance = (student['attendance'] as num?)?.toInt() ?? 0;
          final status = student['status'].toString();
          final matchesFilter =
              _filter == 'All' ||
              (_filter == 'Present Today' && status == 'Present') ||
              (_filter == 'Absent Today' && status == 'Absent') ||
              (_filter == 'Low Attendance' && attendance < 75);
          final matchesQuery =
              query.isEmpty ||
              student['name'].toString().toLowerCase().contains(query) ||
              student['rollNumber'].toString().contains(query);
          return matchesFilter && matchesQuery;
        })
        .toList();
  }

  String _studentIdFor(Map<String, dynamic> student) {
    final id = student['id']?.toString() ?? '';
    if (id.isNotEmpty) return id;

    final rollNumber = student['rollNumber']?.toString() ?? '';
    if (rollNumber.isEmpty) return '';
    return 'STU${rollNumber.padLeft(3, '0')}';
  }

  @override
  Widget build(BuildContext context) {
    final accesses = _classAccesses;
    final selectedAccess = _selectedClassKey == null
        ? null
        : _findAccess(accesses, _selectedClassKey!);

    return SafeArea(
      top: false,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            if (selectedAccess == null)
              const SectionHeader(
                title: 'Students',
                subtitle:
                    'Open class-wise student reports, results, and progress views',
              )
            else
              Row(
                children: [
                  IconButton(
                    onPressed: () {
                      setState(() {
                        _selectedClassKey = null;
                        _searchController.clear();
                        _filter = 'All';
                      });
                    },
                    icon: const Icon(Icons.arrow_back_rounded),
                  ),
                  const SizedBox(width: 6),
                  Expanded(
                    child: SectionHeader(
                      title: selectedAccess.title,
                      subtitle: selectedAccess.note,
                    ),
                  ),
                ],
              ),
            const SizedBox(height: 14),
            if (selectedAccess == null)
              ...accesses.map(_ClassAccessCard.new).map((card) {
                return Padding(
                  padding: const EdgeInsets.only(bottom: 12),
                  child: InkWell(
                    onTap: () => setState(
                      () => _selectedClassKey = card.access.classKey,
                    ),
                    borderRadius: BorderRadius.circular(16),
                    child: card,
                  ),
                );
              })
            else ...[
              TextField(
                controller: _searchController,
                onChanged: (_) => setState(() {}),
                decoration: const InputDecoration(
                  hintText: 'Search by name or roll number',
                  prefixIcon: Icon(Icons.search_rounded),
                ),
              ),
              const SizedBox(height: 12),
              Wrap(
                spacing: 8,
                runSpacing: 8,
                children:
                    ['All', 'Present Today', 'Absent Today', 'Low Attendance']
                        .map(
                          (filter) => ChoiceChip(
                            label: Text(filter),
                            selected: _filter == filter,
                            onSelected: (_) => setState(() => _filter = filter),
                          ),
                        )
                        .toList(),
              ),
              const SizedBox(height: 14),
              ..._studentsForClass(selectedAccess).map(
                (student) => _StudentCard(
                  student: student,
                  access: selectedAccess,
                  onTap: () =>
                      _showStudentProfile(context, student, selectedAccess),
                ),
              ),
            ],
            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }

  void _showStudentProfile(
    BuildContext context,
    Map<String, dynamic> student,
    _StudentClassAccess access,
  ) {
    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: AnsirkColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (context) => StatefulBuilder(
        builder: (context, refreshSheet) => DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.88,
          minChildSize: 0.55,
          maxChildSize: 0.95,
          builder: (context, controller) {
            final father =
                student['father'] as Map<String, dynamic>? ?? const {};
            final mother =
                student['mother'] as Map<String, dynamic>? ?? const {};
            final health =
                student['healthInfo'] as Map<String, dynamic>? ?? const {};
            final performance =
                student['overallPerformance'] as Map<String, dynamic>? ??
                const {};
            final studentId = _studentIdFor(student);
            final photoUrl = student['photoUrl']?.toString() ?? '';

            return ListView(
              controller: controller,
              padding: const EdgeInsets.all(18),
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      radius: 28,
                      backgroundColor: AnsirkColors.primaryBg,
                      backgroundImage: photoUrl.isNotEmpty
                          ? NetworkImage(photoUrl)
                          : null,
                      child: photoUrl.isEmpty
                          ? Text(
                              student['rollNumber'].toString(),
                              style: const TextStyle(
                                color: AnsirkColors.primary,
                                fontWeight: FontWeight.w900,
                              ),
                            )
                          : null,
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            student['name'].toString(),
                            style: const TextStyle(
                              fontSize: 20,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          Text(
                            'Roll ${student['rollNumber']} - Class ${student['class']}',
                            style: const TextStyle(
                              color: AnsirkColors.textSecondary,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                _ProfileSection(
                  title: 'Personal',
                  rows: [
                    ('Admission No', student['admissionNumber'] ?? '-'),
                    ('DOB', student['dateOfBirth'] ?? '-'),
                    ('Blood Group', student['bloodGroup'] ?? '-'),
                    ('Address', student['address'] ?? '-'),
                    (
                      'Health',
                      '${health['allergies']} / ${health['medicalConditions']}',
                    ),
                  ],
                ),
                _ProfileSection(
                  title: 'Parents',
                  rows: [
                    ('Father', '${father['name']} - ${father['contact']}'),
                    ('Mother', '${mother['name']} - ${mother['contact']}'),
                  ],
                ),
                _ProfileSection(
                  title: 'Performance',
                  rows: [
                    ('Average Score', '${performance['averageScore'] ?? '-'}%'),
                    (
                      'Strong Subjects',
                      '${performance['strongSubjects'] ?? '-'}',
                    ),
                    ('Weak Subjects', '${performance['weakSubjects'] ?? '-'}'),
                  ],
                ),
                _LearningReportSection(student: student, access: access),
                _HomeworkReviewSection(
                  studentId: studentId,
                  studentName: student['name']?.toString() ?? '',
                  access: access,
                  teacher: widget.teacher,
                  onChanged: () {
                    if (!mounted) return;
                    refreshSheet(() {});
                    setState(() {});
                  },
                ),
                _ResultsSection(
                  studentId: studentId,
                  classKey: access.classKey,
                  canViewAllSubjects: access.canViewAllSubjects,
                  subjects: access.uploadSubjects,
                ),
                const SizedBox(height: 12),
                _UploadResultButton(
                  studentId: studentId,
                  studentName: student['name']?.toString() ?? '',
                  classKey: access.classKey,
                  teacher: widget.teacher,
                  availableSubjects: access.uploadSubjects,
                  onResultAdded: () {
                    if (!mounted) return;
                    refreshSheet(() {});
                    setState(() {});
                  },
                ),
                const SizedBox(height: 30),
              ],
            );
          },
        ),
      ),
    );
  }

  _StudentClassAccess? _findAccess(
    List<_StudentClassAccess> accesses,
    String classKey,
  ) {
    for (final access in accesses) {
      if (access.classKey == classKey) return access;
    }
    return null;
  }
}

class _StudentCard extends StatelessWidget {
  final Map<String, dynamic> student;
  final _StudentClassAccess access;
  final VoidCallback onTap;

  const _StudentCard({
    required this.student,
    required this.access,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    final attendance = (student['attendance'] as num?)?.toInt() ?? 0;
    final photoUrl = student['photoUrl']?.toString() ?? '';
    final color = attendance >= 90
        ? AnsirkColors.success
        : attendance >= 75
        ? AnsirkColors.warning
        : AnsirkColors.danger;

    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: AnsirkColors.surface,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(color: AnsirkColors.border),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                CircleAvatar(
                  backgroundColor: AnsirkColors.primaryBg,
                  backgroundImage: photoUrl.isNotEmpty
                      ? NetworkImage(photoUrl)
                      : null,
                  child: photoUrl.isEmpty
                      ? Text(
                          student['rollNumber'].toString(),
                          style: const TextStyle(
                            color: AnsirkColors.primary,
                            fontWeight: FontWeight.w900,
                          ),
                        )
                      : null,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        student['name'].toString(),
                        style: const TextStyle(
                          color: AnsirkColors.textPrimary,
                          fontWeight: FontWeight.w900,
                          fontSize: 16,
                        ),
                      ),
                      Text(
                        'Class ${student['class']} - ${student['gender']}',
                        style: const TextStyle(
                          color: AnsirkColors.textMuted,
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                ),
                BadgeChip(label: student['status'].toString()),
              ],
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                BadgeChip(
                  label: access.canViewAllSubjects
                      ? 'All reports'
                      : access.uploadSubjects.join(', '),
                  color: access.canViewAllSubjects
                      ? AnsirkColors.success
                      : AnsirkColors.primary,
                  icon: Icons.analytics_outlined,
                ),
                if (access.isHomeroom)
                  const BadgeChip(
                    label: 'Homeroom',
                    color: AnsirkColors.info,
                    icon: Icons.home_work_outlined,
                  ),
              ],
            ),
            const SizedBox(height: 12),
            Row(
              children: [
                Expanded(
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(999),
                    child: LinearProgressIndicator(
                      value: attendance / 100,
                      minHeight: 8,
                      backgroundColor: AnsirkColors.surfaceVariant,
                      color: color,
                    ),
                  ),
                ),
                const SizedBox(width: 10),
                Text(
                  '$attendance%',
                  style: TextStyle(color: color, fontWeight: FontWeight.w900),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}

class _ClassAccessCard extends StatelessWidget {
  final _StudentClassAccess access;

  const _ClassAccessCard(this.access);

  @override
  Widget build(BuildContext context) {
    final subjectsLabel = access.canViewAllSubjects
        ? 'All subjects'
        : access.uploadSubjects.join(', ');

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Row(
        children: [
          Container(
            width: 52,
            height: 52,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: access.isHomeroom
                  ? AnsirkColors.infoBg
                  : AnsirkColors.primaryBg,
              borderRadius: BorderRadius.circular(14),
            ),
            child: Text(
              access.classKey,
              style: TextStyle(
                color: access.isHomeroom
                    ? AnsirkColors.info
                    : AnsirkColors.primary,
                fontWeight: FontWeight.w900,
              ),
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        access.title,
                        style: const TextStyle(
                          color: AnsirkColors.textPrimary,
                          fontWeight: FontWeight.w900,
                          fontSize: 16,
                        ),
                      ),
                    ),
                    BadgeChip(
                      label: access.label,
                      color: access.isHomeroom
                          ? AnsirkColors.info
                          : AnsirkColors.primary,
                    ),
                  ],
                ),
                const SizedBox(height: 5),
                Text(
                  access.note,
                  style: const TextStyle(
                    color: AnsirkColors.textMuted,
                    fontSize: 12,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  subjectsLabel.isEmpty
                      ? 'No upload subjects configured'
                      : 'Result scope: $subjectsLabel',
                  style: const TextStyle(
                    color: AnsirkColors.textSecondary,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          const Icon(
            Icons.chevron_right_rounded,
            color: AnsirkColors.textMuted,
          ),
        ],
      ),
    );
  }
}

class _LearningReportSection extends StatelessWidget {
  final Map<String, dynamic> student;
  final _StudentClassAccess access;

  const _LearningReportSection({required this.student, required this.access});

  @override
  Widget build(BuildContext context) {
    final attendance = (student['attendance'] as num?)?.toInt() ?? 0;
    final performance =
        student['overallPerformance'] as Map<String, dynamic>? ?? const {};
    final average = (performance['averageScore'] as num?)?.toInt() ?? 72;
    final practice = (average + 8).clamp(0, 100);
    final improvement = average >= 80 ? '+6%' : '+14%';

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AnsirkColors.surfaceVariant,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Reports & Practice',
            style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15),
          ),
          const SizedBox(height: 10),
          _MiniReportRow(
            label: 'Practice Completion',
            value: '$practice%',
            color: AnsirkColors.primary,
          ),
          _MiniReportRow(
            label: 'Weekly Improvement',
            value: improvement,
            color: AnsirkColors.success,
          ),
          _MiniReportRow(
            label: 'Attendance Support',
            value: '$attendance%',
            color: attendance >= 75
                ? AnsirkColors.success
                : AnsirkColors.warning,
          ),
          const SizedBox(height: 8),
          Text(
            access.canViewAllSubjects
                ? 'This profile includes all subject reports for ${access.classKey}.'
                : 'This profile is scoped to ${access.uploadSubjects.join(', ')} reports.',
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
        ],
      ),
    );
  }
}

class _MiniReportRow extends StatelessWidget {
  final String label;
  final String value;
  final Color color;

  const _MiniReportRow({
    required this.label,
    required this.value,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: [
          Expanded(
            child: Text(
              label,
              style: const TextStyle(
                color: AnsirkColors.textMuted,
                fontWeight: FontWeight.w700,
                fontSize: 12,
              ),
            ),
          ),
          Text(
            value,
            style: TextStyle(color: color, fontWeight: FontWeight.w900),
          ),
        ],
      ),
    );
  }
}

class _HomeworkReviewSection extends StatefulWidget {
  final String studentId;
  final String studentName;
  final _StudentClassAccess access;
  final Teacher teacher;
  final VoidCallback onChanged;

  const _HomeworkReviewSection({
    required this.studentId,
    required this.studentName,
    required this.access,
    required this.teacher,
    required this.onChanged,
  });

  @override
  State<_HomeworkReviewSection> createState() => _HomeworkReviewSectionState();
}

class _HomeworkReviewSectionState extends State<_HomeworkReviewSection> {
  List<Map<String, dynamic>> get _homeworkItems {
    return DummyData.homeworkList
        .where((homework) {
          if (homework['class'] != widget.access.classKey) return false;
          if (widget.access.canViewAllSubjects) return true;
          return widget.access.uploadSubjects.contains(homework['subject']);
        })
        .toList(growable: false);
  }

  @override
  Widget build(BuildContext context) {
    final items = _homeworkItems;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AnsirkColors.surfaceVariant,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Homework Review',
                  style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15),
                ),
              ),
              BadgeChip(
                label: '${items.length} assigned',
                color: AnsirkColors.info,
                icon: Icons.assignment_outlined,
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (items.isEmpty)
            const Text(
              'No homework is assigned in this class scope.',
              style: TextStyle(color: AnsirkColors.textMuted),
            )
          else
            ...items.map(_buildHomeworkTile),
        ],
      ),
    );
  }

  Widget _buildHomeworkTile(Map<String, dynamic> homework) {
    final submission = _submissionFor(homework);
    final status = submission?['status']?.toString() ?? 'Pending';
    final subject = homework['subject']?.toString() ?? '';
    final canMark = widget.access.uploadSubjects.contains(subject);
    final isCarryOver = _isCarryOver(homework, status);

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(
          color: isCarryOver
              ? AnsirkColors.warning.withValues(alpha: 0.45)
              : AnsirkColors.border,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      homework['title']?.toString() ?? 'Homework',
                      style: const TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '$subject - Due ${homework['dueDate']}',
                      style: const TextStyle(
                        color: AnsirkColors.textMuted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              BadgeChip(
                label: isCarryOver ? 'Carry-over' : status,
                color: _statusColor(status, isCarryOver),
              ),
            ],
          ),
          if (submission?['reason']?.toString().isNotEmpty ?? false) ...[
            const SizedBox(height: 8),
            Text(
              'Reason: ${submission!['reason']}',
              style: const TextStyle(
                color: AnsirkColors.textMuted,
                fontSize: 12,
              ),
            ),
          ],
          const SizedBox(height: 10),
          if (canMark)
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                OutlinedButton.icon(
                  onPressed: () => _saveSubmission(homework, 'Done'),
                  icon: const Icon(Icons.check_circle_outline, size: 16),
                  label: const Text('Done'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AnsirkColors.success,
                  ),
                ),
                OutlinedButton.icon(
                  onPressed: () => _saveSubmission(homework, 'Not Done'),
                  icon: const Icon(Icons.cancel_outlined, size: 16),
                  label: const Text('Not Done'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AnsirkColors.danger,
                  ),
                ),
                OutlinedButton.icon(
                  onPressed: () => _showForgiveDialog(homework),
                  icon: const Icon(Icons.verified_outlined, size: 16),
                  label: const Text('Forgiven'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AnsirkColors.info,
                  ),
                ),
              ],
            )
          else
            const Text(
              'View only: another subject teacher owns this homework.',
              style: TextStyle(
                color: AnsirkColors.textMuted,
                fontSize: 12,
                fontWeight: FontWeight.w700,
              ),
            ),
        ],
      ),
    );
  }

  Future<void> _showForgiveDialog(Map<String, dynamic> homework) async {
    final reasonController = TextEditingController();
    final reason = await showDialog<String>(
      context: context,
      builder: (context) => AlertDialog(
        title: const Text('Forgive Homework'),
        content: TextField(
          controller: reasonController,
          minLines: 2,
          maxLines: 4,
          decoration: const InputDecoration(
            labelText: 'Reason',
            hintText: 'Medical issue, permitted leave, or approved reason',
          ),
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () {
              final value = reasonController.text.trim();
              if (value.isEmpty) return;
              Navigator.pop(context, value);
            },
            child: const Text('Save'),
          ),
        ],
      ),
    );
    reasonController.dispose();
    if (reason == null || reason.isEmpty) return;
    _saveSubmission(homework, 'Forgiven', reason: reason);
  }

  void _saveSubmission(
    Map<String, dynamic> homework,
    String status, {
    String reason = '',
  }) {
    final submissions = _submissionsFor(homework);
    final now = DateTime.now();
    final markedOn =
        '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
    final record = {
      'studentId': widget.studentId,
      'studentName': widget.studentName,
      'status': status,
      'reason': reason,
      'markedBy': widget.teacher.employeeId,
      'markedByName': widget.teacher.name,
      'markedOn': markedOn,
    };

    final index = submissions.indexWhere(
      (item) => item['studentId']?.toString() == widget.studentId,
    );
    setState(() {
      if (index >= 0) {
        submissions[index] = record;
      } else {
        submissions.add(record);
      }
      homework['submissions'] = submissions;
    });
    widget.onChanged();
  }

  List<Map<String, dynamic>> _submissionsFor(Map<String, dynamic> homework) {
    final submissions = homework['submissions'];
    if (submissions is! List) return <Map<String, dynamic>>[];
    return submissions
        .whereType<Map>()
        .map((item) => Map<String, dynamic>.from(item))
        .toList();
  }

  Map<String, dynamic>? _submissionFor(Map<String, dynamic> homework) {
    final submissions = homework['submissions'];
    if (submissions is! List) return null;
    for (final item in submissions.whereType<Map>()) {
      if (item['studentId']?.toString() == widget.studentId) {
        return Map<String, dynamic>.from(item);
      }
    }
    return null;
  }

  bool _isCarryOver(Map<String, dynamic> homework, String status) {
    if (status == 'Done' || status == 'Forgiven') return false;
    final dueDate = DateTime.tryParse(homework['dueDate']?.toString() ?? '');
    if (dueDate == null) return false;
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    return dueDate.isBefore(today);
  }

  Color _statusColor(String status, bool isCarryOver) {
    if (isCarryOver) return AnsirkColors.warning;
    if (status == 'Done' || status == 'Forgiven') return AnsirkColors.success;
    if (status == 'Not Done') return AnsirkColors.danger;
    return AnsirkColors.warning;
  }
}

class _ProfileSection extends StatelessWidget {
  final String title;
  final List<(String, Object?)> rows;

  const _ProfileSection({required this.title, required this.rows});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AnsirkColors.surfaceVariant,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(fontWeight: FontWeight.w900, fontSize: 15),
          ),
          const SizedBox(height: 10),
          ...rows.map(
            (row) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    width: 116,
                    child: Text(
                      row.$1,
                      style: const TextStyle(
                        color: AnsirkColors.textMuted,
                        fontWeight: FontWeight.w700,
                        fontSize: 12,
                      ),
                    ),
                  ),
                  Expanded(child: Text(row.$2.toString())),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ResultsSection extends StatelessWidget {
  final String studentId;
  final String classKey;
  final bool canViewAllSubjects;
  final List<String> subjects;

  const _ResultsSection({
    required this.studentId,
    required this.classKey,
    required this.canViewAllSubjects,
    required this.subjects,
  });

  @override
  Widget build(BuildContext context) {
    final results = _resultsForStudent();

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AnsirkColors.surfaceVariant,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Exam Results',
                  style: TextStyle(fontWeight: FontWeight.w900, fontSize: 15),
                ),
              ),
              BadgeChip(
                label: '${results.length} locked',
                color: AnsirkColors.primary,
                icon: Icons.lock_outline,
              ),
            ],
          ),
          const SizedBox(height: 10),
          if (results.isEmpty)
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AnsirkColors.surface,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AnsirkColors.border),
              ),
              child: const Text(
                'No exam results have been uploaded in this report scope yet.',
                style: TextStyle(color: AnsirkColors.textMuted),
              ),
            )
          else
            ...results.map(_ResultTile.new),
        ],
      ),
    );
  }

  List<_StudentExamResult> _resultsForStudent() {
    final matches = <_StudentExamResult>[];

    for (final exam in DummyData.examResults) {
      if (_classKeyForExam(exam) != classKey) continue;
      final subject = exam['subject']?.toString() ?? '';
      if (!canViewAllSubjects && !subjects.contains(subject)) continue;

      final studentResults = exam['studentResults'];
      if (studentResults is! List) continue;

      for (final item in studentResults.whereType<Map>()) {
        final result = Map<String, dynamic>.from(item);
        if (result['studentId']?.toString() == studentId) {
          matches.add(_StudentExamResult(exam: exam, result: result));
          break;
        }
      }
    }

    return matches;
  }

  String _classKeyForExam(Map<String, dynamic> exam) {
    final classValue = exam['class']?.toString() ?? '';
    final section = exam['section']?.toString() ?? '';
    if (section.isNotEmpty && !classValue.endsWith(section)) {
      return '$classValue$section';
    }
    return classValue;
  }
}

class _ResultTile extends StatelessWidget {
  final _StudentExamResult data;

  const _ResultTile(this.data);

  @override
  Widget build(BuildContext context) {
    final exam = data.exam;
    final result = data.result;
    final totalMarks = _numberValue(
      result['maxMarks'] ?? exam['totalMarks'] ?? exam['maxMarks'],
    );
    final marksObtained = _numberValue(result['marksObtained']);
    final percentage = totalMarks <= 0 ? 0.0 : (marksObtained / totalMarks);
    final grade = result['grade']?.toString() ?? '-';
    final gradeColor = _gradeColorValue(grade);

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      exam['examName']?.toString() ?? 'Exam',
                      style: const TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '${exam['subject']} - ${exam['examDate']}',
                      style: const TextStyle(
                        color: AnsirkColors.textMuted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              BadgeChip(label: grade, color: gradeColor),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: ClipRRect(
                  borderRadius: BorderRadius.circular(999),
                  child: LinearProgressIndicator(
                    value: percentage.clamp(0.0, 1.0).toDouble(),
                    minHeight: 8,
                    backgroundColor: AnsirkColors.surfaceVariant,
                    color: gradeColor,
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Text(
                '${_cleanNumber(marksObtained)} / ${_cleanNumber(totalMarks)}',
                style: TextStyle(
                  color: gradeColor,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ],
          ),
          if ((result['remarks']?.toString() ?? '').isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              result['remarks'].toString(),
              style: const TextStyle(
                color: AnsirkColors.textSecondary,
                fontSize: 12,
              ),
            ),
          ] else if ((exam['uploadedByName']?.toString() ?? '').isNotEmpty) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                const Icon(
                  Icons.lock_outline_rounded,
                  size: 13,
                  color: AnsirkColors.textMuted,
                ),
                const SizedBox(width: 5),
                Text(
                  'Uploaded by ${exam['uploadedByName']} - Locked',
                  style: const TextStyle(
                    color: AnsirkColors.textMuted,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ],
        ],
      ),
    );
  }

  static double _numberValue(Object? value) {
    if (value is num) return value.toDouble();
    return double.tryParse(value?.toString() ?? '') ?? 0;
  }

  static Color _gradeColorValue(String grade) {
    if (grade.startsWith('A')) return AnsirkColors.success;
    if (grade.startsWith('B')) return AnsirkColors.primary;
    if (grade.startsWith('C')) return AnsirkColors.warning;
    return AnsirkColors.danger;
  }

  static String _cleanNumber(num value) {
    return value % 1 == 0 ? value.toInt().toString() : value.toStringAsFixed(1);
  }
}

class _UploadResultButton extends StatefulWidget {
  final String studentId;
  final String studentName;
  final String classKey;
  final Teacher teacher;
  final List<String> availableSubjects;
  final VoidCallback onResultAdded;

  const _UploadResultButton({
    required this.studentId,
    required this.studentName,
    required this.classKey,
    required this.teacher,
    required this.availableSubjects,
    required this.onResultAdded,
  });

  @override
  State<_UploadResultButton> createState() => _UploadResultButtonState();
}

class _UploadResultButtonState extends State<_UploadResultButton> {
  @override
  Widget build(BuildContext context) {
    return SizedBox(
      width: double.infinity,
      child: FilledButton.icon(
        onPressed: widget.studentId.isEmpty ? null : _openUploadSheet,
        icon: const Icon(Icons.upload_file_outlined),
        label: Text(
          widget.availableSubjects.isEmpty
              ? 'No Result Upload Access'
              : 'Upload Result',
        ),
      ),
    );
  }

  Future<void> _openUploadSheet() async {
    if (widget.availableSubjects.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('No assigned subject is available for result upload.'),
        ),
      );
      return;
    }

    await showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AnsirkColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (context) => _ResultUploadForm(
        studentId: widget.studentId,
        studentName: widget.studentName,
        classKey: widget.classKey,
        teacher: widget.teacher,
        availableSubjects: widget.availableSubjects,
        onResultAdded: widget.onResultAdded,
      ),
    );
  }
}

class _ResultUploadForm extends StatefulWidget {
  final String studentId;
  final String studentName;
  final String classKey;
  final Teacher teacher;
  final List<String> availableSubjects;
  final VoidCallback onResultAdded;

  const _ResultUploadForm({
    required this.studentId,
    required this.studentName,
    required this.classKey,
    required this.teacher,
    required this.availableSubjects,
    required this.onResultAdded,
  });

  @override
  State<_ResultUploadForm> createState() => _ResultUploadFormState();
}

class _ResultUploadFormState extends State<_ResultUploadForm> {
  final _formKey = GlobalKey<FormState>();
  final _marksController = TextEditingController();
  final _totalController = TextEditingController(text: '100');
  final _remarksController = TextEditingController();

  final _examNames = const [
    'Unit Test',
    'Internal Assessment',
    'Quarterly Examination',
    'Half Yearly Examination',
    'Final Examination',
  ];
  String _examName = 'Unit Test';
  late String _subject;
  DateTime _examDate = DateTime.now();

  @override
  void initState() {
    super.initState();
    _subject = widget.availableSubjects.first;
  }

  @override
  void dispose() {
    _marksController.dispose();
    _totalController.dispose();
    _remarksController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.of(context).viewInsets.bottom;

    return Padding(
      padding: EdgeInsets.fromLTRB(18, 18, 18, bottomInset + 18),
      child: Form(
        key: _formKey,
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  const Expanded(
                    child: Text(
                      'Upload Exam Result',
                      style: TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontWeight: FontWeight.w900,
                        fontSize: 18,
                      ),
                    ),
                  ),
                  IconButton(
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.close_rounded),
                  ),
                ],
              ),
              Text(
                widget.studentName,
                style: const TextStyle(color: AnsirkColors.textMuted),
              ),
              const SizedBox(height: 16),
              DropdownButtonFormField<String>(
                initialValue: _examName,
                decoration: const InputDecoration(labelText: 'Exam'),
                items: _examNames
                    .map(
                      (name) =>
                          DropdownMenuItem(value: name, child: Text(name)),
                    )
                    .toList(),
                onChanged: (value) {
                  if (value == null) return;
                  setState(() => _examName = value);
                },
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                initialValue: _subject,
                decoration: const InputDecoration(labelText: 'Subject'),
                items: widget.availableSubjects
                    .map(
                      (subject) => DropdownMenuItem(
                        value: subject,
                        child: Text(subject),
                      ),
                    )
                    .toList(),
                onChanged: (value) {
                  if (value == null) return;
                  setState(() => _subject = value);
                },
              ),
              const SizedBox(height: 12),
              InkWell(
                borderRadius: BorderRadius.circular(12),
                onTap: _pickDate,
                child: InputDecorator(
                  decoration: const InputDecoration(
                    labelText: 'Exam Date',
                    prefixIcon: Icon(Icons.calendar_month_outlined),
                  ),
                  child: Text(_formatDate(_examDate)),
                ),
              ),
              const SizedBox(height: 12),
              Row(
                children: [
                  Expanded(
                    child: TextFormField(
                      controller: _marksController,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(
                        labelText: 'Marks Obtained',
                      ),
                      validator: _validateMarks,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: TextFormField(
                      controller: _totalController,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Total'),
                      validator: _validateTotal,
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              TextFormField(
                controller: _remarksController,
                minLines: 2,
                maxLines: 4,
                decoration: const InputDecoration(
                  labelText: 'Teacher Remarks',
                  alignLabelWithHint: true,
                ),
              ),
              const SizedBox(height: 16),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: _saveResult,
                  icon: const Icon(Icons.lock_outline),
                  label: const Text('Save Locked Result'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _pickDate() async {
    final pickedDate = await showDatePicker(
      context: context,
      initialDate: _examDate,
      firstDate: DateTime(2020),
      lastDate: DateTime(2035),
    );

    if (!mounted || pickedDate == null) return;
    setState(() => _examDate = pickedDate);
  }

  String? _validateMarks(String? value) {
    final marks = num.tryParse(value ?? '');
    final total = num.tryParse(_totalController.text);
    if (marks == null) return 'Enter marks';
    if (marks < 0) return 'Marks cannot be negative';
    if (total != null && marks > total) return 'Cannot exceed total';
    return null;
  }

  String? _validateTotal(String? value) {
    final total = num.tryParse(value ?? '');
    if (total == null) return 'Enter total';
    if (total <= 0) return 'Total must be above 0';
    return null;
  }

  void _saveResult() {
    if (!(_formKey.currentState?.validate() ?? false)) return;

    final marks = num.parse(_marksController.text);
    final total = num.parse(_totalController.text);
    final percentage = total <= 0 ? 0.0 : marks / total * 100;
    final now = DateTime.now();
    final classParts = _splitClassKey(widget.classKey);

    DummyData.examResults.insert(0, {
      'id':
          'EXAM${(DummyData.examResults.length + 1).toString().padLeft(3, '0')}',
      'examName': _examName,
      'examType': _examName,
      'subject': _subject,
      'class': classParts.$1,
      'section': classParts.$2,
      'examDate': _formatDate(_examDate),
      'uploadedBy': widget.teacher.employeeId,
      'uploadedByName': widget.teacher.name,
      'uploadDate': _formatDate(now),
      'locked': true,
      'totalMarks': total,
      'studentResults': [
        {
          'studentId': widget.studentId,
          'studentName': widget.studentName,
          'rollNumber': '',
          'marksObtained': marks,
          'maxMarks': total,
          'grade': _gradeFor(percentage),
          'remarks': _remarksController.text.trim(),
          'locked': true,
          'uploadedAt': now.toIso8601String(),
        },
      ],
    });

    final messenger = ScaffoldMessenger.of(context);
    widget.onResultAdded();
    Navigator.pop(context);
    messenger.showSnackBar(
      const SnackBar(content: Text('Result uploaded and locked.')),
    );
  }

  String _gradeFor(num percentage) {
    if (percentage >= 90) return 'A+';
    if (percentage >= 80) return 'A';
    if (percentage >= 70) return 'B+';
    if (percentage >= 60) return 'B';
    if (percentage >= 50) return 'C';
    return 'D';
  }

  String _formatDate(DateTime value) {
    final month = value.month.toString().padLeft(2, '0');
    final day = value.day.toString().padLeft(2, '0');
    return '${value.year}-$month-$day';
  }

  (String, String) _splitClassKey(String classKey) {
    final classNumber = classKey.replaceAll(RegExp(r'[A-Za-z]'), '');
    final section = classKey.replaceAll(RegExp(r'[0-9]'), '');
    return (classNumber, section);
  }
}

class _StudentExamResult {
  final Map<String, dynamic> exam;
  final Map<String, dynamic> result;

  const _StudentExamResult({required this.exam, required this.result});
}

class _StudentClassAccess {
  final String classKey;
  final String title;
  final String label;
  final String note;
  final bool canViewAllSubjects;
  final List<String> uploadSubjects;
  final bool isHomeroom;

  const _StudentClassAccess({
    required this.classKey,
    required this.title,
    required this.label,
    required this.note,
    required this.canViewAllSubjects,
    required this.uploadSubjects,
    required this.isHomeroom,
  });
}
