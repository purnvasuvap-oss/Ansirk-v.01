import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/custom_button.dart';
import '../../../core/widgets/section_header.dart';
import '../../../core/widgets/stat_card.dart';

class TeacherDashboardScreen extends StatelessWidget {
  final Teacher teacher;
  final ValueChanged<String> onOpenPage;

  const TeacherDashboardScreen({
    super.key,
    required this.teacher,
    required this.onOpenPage,
  });

  @override
  Widget build(BuildContext context) {
    // DummyData.leaveRequests and DummyData.calendarEvents are demo-school
    // fixtures with no real-data source wired up yet for a teacher loaded from
    // Firestore -- show an honest placeholder instead of fabricated numbers.
    final pendingLeaves = teacher.isRealTeacher
        ? null
        : DummyData.leaveRequests
              .where((item) => item['status'] == 'Pending')
              .length;
    final days = [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ];
    final now = DateTime.now();
    final todayKey = days[now.weekday - 1];
    final todayPeriods = DummyData.teacherTimetable[todayKey] ?? const [];

    return SafeArea(
      top: false,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            _buildHeroCard(),
            const SizedBox(height: 16),
            LayoutBuilder(
              builder: (context, constraints) {
                final crossAxisCount = constraints.maxWidth > 700 ? 4 : 2;
                return GridView.count(
                  crossAxisCount: crossAxisCount,
                  childAspectRatio: 1.55,
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  children: [
                    StatCard(
                      title: 'Assigned Classes',
                      value: '${teacher.assignedClasses.length}',
                      icon: Icons.class_outlined,
                    ),
                    StatCard(
                      title: 'Subjects',
                      value: '${teacher.subjects.length}',
                      icon: Icons.menu_book_outlined,
                      color: AnsirkColors.violet,
                    ),
                    StatCard(
                      title: 'Pending Leaves',
                      value: pendingLeaves == null ? '-' : '$pendingLeaves',
                      icon: Icons.event_busy_outlined,
                      color: AnsirkColors.warning,
                    ),
                    StatCard(
                      title: 'Today Periods',
                      value: '${todayPeriods.length}',
                      icon: Icons.schedule_outlined,
                      color: AnsirkColors.success,
                    ),
                  ],
                );
              },
            ),
            const SizedBox(height: 20),
            const SectionHeader(
              title: 'Quick Actions',
              subtitle: 'Common teacher operations',
            ),
            const SizedBox(height: 10),
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                CustomButton(
                  label: 'Mark Attendance',
                  icon: Icons.how_to_reg_outlined,
                  onPressed: () => onOpenPage('Attendance'),
                ),
                CustomButton(
                  label: 'Create Test',
                  icon: Icons.quiz_outlined,
                  onPressed: () => onOpenPage('Tests'),
                  outlined: true,
                ),
                CustomButton(
                  label: 'Assign Homework',
                  icon: Icons.assignment_outlined,
                  onPressed: () => onOpenPage('Homework'),
                  outlined: true,
                ),
                CustomButton(
                  label: 'Send Notice',
                  icon: Icons.notifications_none_outlined,
                  onPressed: () => onOpenPage('Notifications'),
                  outlined: true,
                ),
              ],
            ),
            const SizedBox(height: 22),
            SectionHeader(
              title: 'Today Timetable',
              subtitle: '$todayKey - ${now.day}/${now.month}/${now.year}',
            ),
            const SizedBox(height: 10),
            ...todayPeriods.map((period) => _PeriodTile(period: period)),
            const SizedBox(height: 22),
            const SectionHeader(
              title: 'School Calendar',
              subtitle: 'Upcoming events and holidays',
            ),
            const SizedBox(height: 10),
            if (teacher.isRealTeacher)
              const _EmptyStateTile(
                message: 'School calendar is not available here yet.',
              )
            else
              ...DummyData.calendarEvents.map(
                (event) => _CalendarTile(event: event),
              ),
            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }

  Widget _buildHeroCard() {
    final classLine = teacher.classTeacherOf == null
        ? teacher.assignedClasses.join(', ')
        : 'Class teacher of ${teacher.classTeacherOf}';
    final photoUrl = teacher.photoUrl;

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Row(
        children: [
          CircleAvatar(
            radius: 32,
            backgroundColor: AnsirkColors.primaryBg,
            backgroundImage: photoUrl.isNotEmpty
                ? NetworkImage(photoUrl)
                : null,
            child: photoUrl.isEmpty
                ? Text(
                    teacher.photoInitials,
                    style: const TextStyle(
                      color: AnsirkColors.primary,
                      fontWeight: FontWeight.w900,
                      fontSize: 20,
                    ),
                  )
                : null,
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Good day, ${teacher.name}',
                  style: const TextStyle(
                    fontSize: 20,
                    fontWeight: FontWeight.w900,
                    color: AnsirkColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  classLine,
                  style: const TextStyle(
                    color: AnsirkColors.textSecondary,
                    fontSize: 13,
                  ),
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    BadgeChip(
                      label: teacherRoleLabel(teacher.role),
                      icon: Icons.verified_user_outlined,
                    ),
                    BadgeChip(
                      label: teacher.employeeId,
                      color: AnsirkColors.info,
                      icon: Icons.badge_outlined,
                    ),
                  ],
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _PeriodTile extends StatelessWidget {
  final Map<String, String> period;

  const _PeriodTile({required this.period});

  @override
  Widget build(BuildContext context) {
    final isBreak = period['subject'] == 'Break';
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: isBreak ? AnsirkColors.warningBg : AnsirkColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: isBreak
              ? AnsirkColors.warning.withValues(alpha: 0.25)
              : AnsirkColors.border,
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: isBreak
                  ? AnsirkColors.warning.withValues(alpha: 0.14)
                  : AnsirkColors.primaryBg,
              borderRadius: BorderRadius.circular(12),
            ),
            child: Text(
              period['period'] ?? '-',
              style: TextStyle(
                color: isBreak ? AnsirkColors.warning : AnsirkColors.primary,
                fontWeight: FontWeight.w900,
              ),
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  period['subject'] ?? '-',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  '${period['time']}  ${period['class']}',
                  style: const TextStyle(
                    color: AnsirkColors.textMuted,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _EmptyStateTile extends StatelessWidget {
  final String message;

  const _EmptyStateTile({required this.message});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Row(
        children: [
          const Icon(Icons.info_outline_rounded, color: AnsirkColors.textMuted),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(
                color: AnsirkColors.textMuted,
                fontSize: 12,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _CalendarTile extends StatelessWidget {
  final Map<String, String> event;

  const _CalendarTile({required this.event});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Row(
        children: [
          const Icon(Icons.event_note_outlined, color: AnsirkColors.primary),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  event['title'] ?? '-',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  event['date'] ?? '-',
                  style: const TextStyle(
                    color: AnsirkColors.textMuted,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          BadgeChip(label: event['type'] ?? 'Event'),
        ],
      ),
    );
  }
}
