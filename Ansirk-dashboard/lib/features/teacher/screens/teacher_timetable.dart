import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/section_header.dart';

class TeacherTimetableScreen extends StatelessWidget {
  final Teacher teacher;

  const TeacherTimetableScreen({super.key, required this.teacher});

  @override
  Widget build(BuildContext context) {
    const days = [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ];
    final todayIndex = (DateTime.now().weekday - 1).clamp(0, 6).toInt();

    return DefaultTabController(
      length: days.length,
      initialIndex: todayIndex,
      child: SafeArea(
        top: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Padding(
              padding: EdgeInsets.fromLTRB(16, 16, 16, 10),
              child: SectionHeader(
                title: 'Timetable',
                subtitle: 'Seven-day cycle with period and break timings',
              ),
            ),
            Container(
              margin: const EdgeInsets.symmetric(horizontal: 16),
              decoration: BoxDecoration(
                color: AnsirkColors.surface,
                borderRadius: BorderRadius.circular(16),
                border: Border.all(color: AnsirkColors.border),
              ),
              child: TabBar(
                isScrollable: true,
                tabAlignment: TabAlignment.start,
                indicatorColor: AnsirkColors.primary,
                labelColor: AnsirkColors.primary,
                unselectedLabelColor: AnsirkColors.textMuted,
                tabs: List.generate(days.length, (index) {
                  final isToday = index == todayIndex;
                  return Tab(
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(days[index].substring(0, 3)),
                        if (isToday) ...[
                          const SizedBox(width: 6),
                          Container(
                            width: 7,
                            height: 7,
                            decoration: const BoxDecoration(
                              color: AnsirkColors.success,
                              shape: BoxShape.circle,
                            ),
                          ),
                        ],
                      ],
                    ),
                  );
                }),
              ),
            ),
            Expanded(
              child: TabBarView(
                children: days
                    .map(
                      (day) => _DayTimetable(
                        day: day,
                        periods: DummyData.teacherTimetable[day] ?? const [],
                        classTimetable: DummyData.classTimetable,
                        teacher: teacher,
                      ),
                    )
                    .toList(),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _DayTimetable extends StatelessWidget {
  final String day;
  final List<Map<String, String>> periods;
  final Map<String, Map<String, List<Map<String, String>>>> classTimetable;
  final Teacher teacher;

  const _DayTimetable({
    required this.day,
    required this.periods,
    required this.classTimetable,
    required this.teacher,
  });

  @override
  Widget build(BuildContext context) {
    final classSchedules = _classSchedulesForDay();

    return ListView(
      padding: const EdgeInsets.all(16),
      children: [
        const Text(
          'My Periods',
          style: TextStyle(
            color: AnsirkColors.textPrimary,
            fontSize: 16,
            fontWeight: FontWeight.w900,
          ),
        ),
        const SizedBox(height: 10),
        if (periods.isEmpty)
          _EmptyDayCard(day: day)
        else
          ...periods.map((period) => _TeacherPeriodTile(period: period)),
        if (classSchedules.isNotEmpty) ...[
          const SizedBox(height: 10),
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Class Cycle Preview',
                  style: TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              BadgeChip(
                label: '${classSchedules.length} class views',
                color: AnsirkColors.info,
                icon: Icons.calendar_view_week_outlined,
              ),
            ],
          ),
          const SizedBox(height: 10),
          ...classSchedules.map(
            (schedule) => _ClassCycleCard(
              classKey: schedule.key,
              periods: schedule.value,
              fullDay: _canSeeFullDay(schedule.key),
            ),
          ),
        ],
      ],
    );
  }

  List<MapEntry<String, List<Map<String, String>>>> _classSchedulesForDay() {
    final schedules = <MapEntry<String, List<Map<String, String>>>>[];

    for (final entry in classTimetable.entries) {
      if (!_canSeeClass(entry.key)) continue;
      final dayPeriods = entry.value[day] ?? const <Map<String, String>>[];
      final visiblePeriods = _visiblePeriodsForClass(entry.key, dayPeriods);
      if (visiblePeriods.isEmpty) continue;
      schedules.add(MapEntry(entry.key, visiblePeriods));
    }

    return schedules;
  }

  List<Map<String, String>> _visiblePeriodsForClass(
    String classKey,
    List<Map<String, String>> dayPeriods,
  ) {
    if (_canSeeFullDay(classKey)) return dayPeriods;
    return dayPeriods.where(_isTeachersPeriod).toList();
  }

  bool _canSeeClass(String classKey) {
    if (teacher.role == TeacherRole.principal ||
        teacher.assignedClasses.contains('All Classes')) {
      return true;
    }
    if (teacher.role == TeacherRole.yearInCharge) {
      final year = teacher.yearInChargeOf;
      return year == null || year.isEmpty || classKey.startsWith(year);
    }
    if (teacher.classTeacherOf == classKey) return true;
    return teacher.assignedClasses.contains(classKey);
  }

  bool _canSeeFullDay(String classKey) {
    if (teacher.role == TeacherRole.principal ||
        teacher.assignedClasses.contains('All Classes')) {
      return true;
    }
    if (teacher.role == TeacherRole.yearInCharge) return true;
    return teacher.classTeacherOf == classKey;
  }

  bool _isTeachersPeriod(Map<String, String> period) {
    final subject = period['subject'] ?? '';
    return period['teacherId'] == teacher.employeeId ||
        period['teacher'] == teacher.name ||
        teacher.subjects.contains(subject);
  }
}

class _EmptyDayCard extends StatelessWidget {
  final String day;

  const _EmptyDayCard({required this.day});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        children: [
          const Icon(
            Icons.weekend_outlined,
            color: AnsirkColors.textMuted,
            size: 42,
          ),
          const SizedBox(height: 10),
          Text(
            '$day has no assigned periods.',
            style: const TextStyle(
              color: AnsirkColors.textSecondary,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }
}

class _TeacherPeriodTile extends StatelessWidget {
  final Map<String, String> period;

  const _TeacherPeriodTile({required this.period});

  @override
  Widget build(BuildContext context) {
    final isBreak = period['subject'] == 'Break';
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isBreak
              ? AnsirkColors.warning.withValues(alpha: 0.35)
              : AnsirkColors.border,
        ),
      ),
      child: Row(
        children: [
          Container(
            width: 48,
            height: 48,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: isBreak ? AnsirkColors.warningBg : AnsirkColors.primaryBg,
              borderRadius: BorderRadius.circular(14),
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
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  period['time'] ?? '-',
                  style: const TextStyle(
                    color: AnsirkColors.textMuted,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          if (!isBreak)
            BadgeChip(
              label: 'Class ${period['class']}',
              color: AnsirkColors.info,
            ),
        ],
      ),
    );
  }
}

class _ClassCycleCard extends StatelessWidget {
  final String classKey;
  final List<Map<String, String>> periods;
  final bool fullDay;

  const _ClassCycleCard({
    required this.classKey,
    required this.periods,
    required this.fullDay,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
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
              Expanded(
                child: Text(
                  'Class $classKey',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 15,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              BadgeChip(
                label: fullDay ? 'Full day' : 'My periods',
                color: fullDay ? AnsirkColors.success : AnsirkColors.primary,
              ),
            ],
          ),
          const SizedBox(height: 12),
          ...periods.map((period) {
            final isBreak =
                period['subject'] == 'Break' || period['subject'] == 'Lunch';
            return Container(
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: isBreak
                    ? AnsirkColors.warningBg
                    : AnsirkColors.surfaceVariant,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: isBreak
                      ? AnsirkColors.warning.withValues(alpha: 0.22)
                      : AnsirkColors.border,
                ),
              ),
              child: Row(
                children: [
                  SizedBox(
                    width: 34,
                    child: Text(
                      period['period'] ?? '-',
                      style: TextStyle(
                        color: isBreak
                            ? AnsirkColors.warning
                            : AnsirkColors.primary,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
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
                        const SizedBox(height: 2),
                        Text(
                          '${period['time'] ?? '-'}${(period['teacher'] ?? '').isEmpty ? '' : ' - ${period['teacher']}'}',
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
          }),
        ],
      ),
    );
  }
}
