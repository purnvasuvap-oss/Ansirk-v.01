import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/custom_button.dart';
import '../../../core/widgets/section_header.dart';
import '../../auth/role_select_screen.dart';

class TeacherProfileScreen extends StatelessWidget {
  final Teacher teacher;

  const TeacherProfileScreen({super.key, required this.teacher});

  void _switchAccount(BuildContext context) {
    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute(builder: (_) => const RoleSelectScreen()),
      (route) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    final permissions = _permissionsForRole(teacher.role);
    final photoUrl = teacher.photoUrl;

    return SafeArea(
      top: false,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SectionHeader(
              title: 'Profile',
              subtitle: 'Teacher account and access permissions',
            ),
            const SizedBox(height: 14),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(18),
              decoration: BoxDecoration(
                color: AnsirkColors.surface,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: AnsirkColors.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.center,
                children: [
                  CircleAvatar(
                    radius: 42,
                    backgroundColor: AnsirkColors.primaryBg,
                    backgroundImage: photoUrl.isNotEmpty
                        ? NetworkImage(photoUrl)
                        : null,
                    child: photoUrl.isEmpty
                        ? Text(
                            teacher.photoInitials,
                            style: const TextStyle(
                              color: AnsirkColors.primary,
                              fontSize: 26,
                              fontWeight: FontWeight.w900,
                            ),
                          )
                        : null,
                  ),
                  const SizedBox(height: 12),
                  Text(
                    teacher.name,
                    textAlign: TextAlign.center,
                    style: const TextStyle(
                      color: AnsirkColors.textPrimary,
                      fontSize: 22,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const SizedBox(height: 5),
                  Text(
                    teacher.employeeId,
                    style: const TextStyle(
                      color: AnsirkColors.textMuted,
                      fontSize: 13,
                    ),
                  ),
                  const SizedBox(height: 12),
                  BadgeChip(
                    label: teacherRoleLabel(teacher.role),
                    icon: Icons.verified_user_outlined,
                  ),
                ],
              ),
            ),
            const SizedBox(height: 14),
            _InfoCard(
              title: 'Contact',
              rows: {
                'Phone': teacher.contact,
                'Email': teacher.email,
                'Qualification': teacher.qualification,
                'Experience': teacher.experience,
              },
            ),
            const SizedBox(height: 14),
            _TagCard(
              title: 'Subjects',
              values: teacher.subjects,
              color: AnsirkColors.violet,
            ),
            const SizedBox(height: 14),
            _TagCard(
              title: 'Assigned Classes',
              values: teacher.assignedClasses,
              color: AnsirkColors.info,
            ),
            const SizedBox(height: 14),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(16),
              decoration: BoxDecoration(
                color: AnsirkColors.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AnsirkColors.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Permissions',
                    style: TextStyle(
                      color: AnsirkColors.textPrimary,
                      fontWeight: FontWeight.w900,
                      fontSize: 16,
                    ),
                  ),
                  const SizedBox(height: 12),
                  ...permissions.map(
                    (permission) => Padding(
                      padding: const EdgeInsets.only(bottom: 10),
                      child: Row(
                        children: [
                          const Icon(
                            Icons.check_circle_outline,
                            color: AnsirkColors.success,
                            size: 18,
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Text(
                              permission,
                              style: const TextStyle(
                                color: AnsirkColors.textSecondary,
                                fontSize: 13,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            SizedBox(
              width: double.infinity,
              child: CustomButton(
                label: 'Switch Account',
                icon: Icons.swap_horiz_rounded,
                onPressed: () => _switchAccount(context),
                outlined: true,
              ),
            ),
            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }

  List<String> _permissionsForRole(TeacherRole role) {
    switch (role) {
      case TeacherRole.principal:
        return [
          'View all teacher dashboard pages and school-wide records.',
          'Review student leave requests and common gallery uploads.',
          'Send notices to school management, parents, and students.',
        ];
      case TeacherRole.classTeacher:
        return [
          'Mark attendance for assigned class.',
          'Review student leave requests for assigned class.',
          'Add homework, tests, achievements, gallery, and notices for assigned class.',
        ];
      case TeacherRole.subjectTeacher:
        return [
          'Create tests and homework for assigned subject and classes.',
          'Upload learning resources and send subject notifications.',
          'View student attendance and class information.',
        ];
      case TeacherRole.yearInCharge:
        return [
          'Review year-level classes and leave workflows.',
          'Coordinate timetable, notices, and resources.',
          'Monitor achievements and student activity across assigned year.',
        ];
    }
  }
}

class _InfoCard extends StatelessWidget {
  final String title;
  final Map<String, String> rows;

  const _InfoCard({required this.title, required this.rows});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
              fontSize: 16,
            ),
          ),
          const SizedBox(height: 12),
          ...rows.entries.map(
            (entry) => Padding(
              padding: const EdgeInsets.only(bottom: 10),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    width: 112,
                    child: Text(
                      entry.key,
                      style: const TextStyle(
                        color: AnsirkColors.textMuted,
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  Expanded(
                    child: Text(
                      entry.value,
                      style: const TextStyle(
                        color: AnsirkColors.textSecondary,
                        fontSize: 13,
                      ),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _TagCard extends StatelessWidget {
  final String title;
  final List<String> values;
  final Color color;

  const _TagCard({
    required this.title,
    required this.values,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
              fontSize: 16,
            ),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: values
                .map((value) => BadgeChip(label: value, color: color))
                .toList(),
          ),
        ],
      ),
    );
  }
}
