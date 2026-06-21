import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/widgets/badge_chip.dart';

class StudentPlaceholder extends StatelessWidget {
  final Map<String, dynamic> user;

  const StudentPlaceholder({super.key, required this.user});

  @override
  Widget build(BuildContext context) {
    final student = _studentForUser();
    final studentId = student['id']?.toString() ?? user['id']?.toString() ?? '';
    final classKey =
        student['class']?.toString() ??
        '${user['class'] ?? ''}${user['section'] ?? ''}';
    final homework = DummyData.homeworkList
        .where((item) => item['class'] == classKey)
        .toList(growable: false);
    final pending = homework.where((item) {
      final status = _homeworkStatus(item, studentId);
      return status == 'Pending' || status == 'Not Done';
    }).length;

    return Scaffold(
      backgroundColor: AnsirkColors.background,
      appBar: AppBar(
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(student['name']?.toString() ?? user['name'].toString()),
            Text(
              'Class $classKey',
              style: const TextStyle(
                color: AnsirkColors.textMuted,
                fontSize: 12,
              ),
            ),
          ],
        ),
      ),
      body: SafeArea(
        top: false,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            Container(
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
                      color: AnsirkColors.primaryBg,
                      borderRadius: BorderRadius.circular(16),
                    ),
                    child: const Icon(
                      Icons.assignment_outlined,
                      color: AnsirkColors.primary,
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Homework',
                          style: TextStyle(
                            color: AnsirkColors.textPrimary,
                            fontSize: 18,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                        Text(
                          '$pending pending including carried-over work',
                          style: const TextStyle(
                            color: AnsirkColors.textMuted,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                  BadgeChip(
                    label: '$pending pending',
                    color: pending == 0
                        ? AnsirkColors.success
                        : AnsirkColors.warning,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            if (homework.isEmpty)
              const _EmptyHomework()
            else
              ...homework.map(
                (item) =>
                    _StudentHomeworkCard(homework: item, studentId: studentId),
              ),
          ],
        ),
      ),
    );
  }

  Map<String, dynamic> _studentForUser() {
    for (final student in DummyData.class7AStudents) {
      if (student['id']?.toString() == user['id']?.toString()) {
        return student;
      }
      if (student['rollNumber']?.toString() == user['loginId']?.toString()) {
        return student;
      }
    }
    return user;
  }

  String _homeworkStatus(Map<String, dynamic> homework, String studentId) {
    final submission = _submissionFor(homework, studentId);
    if (submission == null) return 'Pending';
    return submission['status']?.toString() ?? 'Pending';
  }

  Map<String, dynamic>? _submissionFor(
    Map<String, dynamic> homework,
    String studentId,
  ) {
    final submissions = homework['submissions'];
    if (submissions is! List) return null;
    for (final item in submissions.whereType<Map>()) {
      if (item['studentId']?.toString() == studentId) {
        return Map<String, dynamic>.from(item);
      }
    }
    return null;
  }
}

class _StudentHomeworkCard extends StatelessWidget {
  final Map<String, dynamic> homework;
  final String studentId;

  const _StudentHomeworkCard({required this.homework, required this.studentId});

  @override
  Widget build(BuildContext context) {
    final submission = _submissionFor(homework, studentId);
    final status = submission?['status']?.toString() ?? 'Pending';
    final isCarryOver = _isCarryOver(homework, status);
    final statusColor = _statusColor(status, isCarryOver);

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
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
                child: Text(
                  homework['title'].toString(),
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                  ),
                ),
              ),
              BadgeChip(
                label: isCarryOver ? 'Carry-over' : status,
                color: statusColor,
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            homework['description'].toString(),
            style: const TextStyle(
              color: AnsirkColors.textSecondary,
              fontSize: 13,
            ),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              BadgeChip(
                label: homework['subject'].toString(),
                color: AnsirkColors.violet,
              ),
              BadgeChip(
                label: 'Due ${homework['dueDate']}',
                color: AnsirkColors.warning,
              ),
              if (submission?['reason']?.toString().isNotEmpty ?? false)
                const BadgeChip(
                  label: 'Reason saved',
                  color: AnsirkColors.info,
                  icon: Icons.note_alt_outlined,
                ),
            ],
          ),
          if (isCarryOver) ...[
            const SizedBox(height: 10),
            const Text(
              'This previous homework is still pending and is added to today.',
              style: TextStyle(
                color: AnsirkColors.warning,
                fontSize: 12,
                fontWeight: FontWeight.w800,
              ),
            ),
          ],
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
        ],
      ),
    );
  }

  Map<String, dynamic>? _submissionFor(
    Map<String, dynamic> homework,
    String studentId,
  ) {
    final submissions = homework['submissions'];
    if (submissions is! List) return null;
    for (final item in submissions.whereType<Map>()) {
      if (item['studentId']?.toString() == studentId) {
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

class _EmptyHomework extends StatelessWidget {
  const _EmptyHomework();

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: const Text(
        'No homework is assigned for this class yet.',
        style: TextStyle(color: AnsirkColors.textMuted),
      ),
    );
  }
}
