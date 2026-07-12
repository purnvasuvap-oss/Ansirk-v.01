import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/services/youtube_service.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/section_header.dart';
import '../../../core/widgets/stat_card.dart';
import '../../../core/widgets/youtube_player.dart';
import '../student_practice_models.dart';

class StudentDashboardHelpers {
  static const days = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ];

  static String studentId(Map<String, dynamic> student) {
    return student['id']?.toString() ?? student['studentId']?.toString() ?? '';
  }

  static String photoUrl(Map<String, dynamic> student) {
    return student['photoUrl']?.toString() ?? '';
  }

  static String initial(Map<String, dynamic> student) {
    final name = student['name']?.toString() ?? '';
    return name.isEmpty ? 'S' : name.substring(0, 1);
  }

  static String classKey(Map<String, dynamic> student) {
    final rawClass = student['class']?.toString() ?? '';
    if (rawClass.contains(RegExp(r'[A-Z]'))) return rawClass;
    final section = student['section']?.toString() ?? '';
    return '$rawClass$section';
  }

  static String todayKey() {
    return days[(DateTime.now().weekday - 1).clamp(0, 6).toInt()];
  }

  static String todayDate() {
    final now = DateTime.now();
    return '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
  }

  static String busRoute(Map<String, dynamic> student) {
    return student['busRoute']?.toString() ?? 'Route 2';
  }

  static String busStop(Map<String, dynamic> student) {
    final stop = student['busStop']?.toString();
    if (stop != null && stop.isNotEmpty) return stop;
    final route = busRoute(student);
    if (route == 'Route 4') return 'Banjara Hills Junior Stop 2';
    if (route == 'Route 1') return 'Jubilee Hills Stop 1';
    if (route == 'Route 3') return 'Kondapur Stop 4';
    return 'Banjara Hills Stop 3';
  }

  static List<Map<String, dynamic>> homeworkFor(Map<String, dynamic> student) {
    final className = classKey(student);
    return DummyData.homeworkList
        .where((item) => item['class']?.toString() == className)
        .toList();
  }

  static Map<String, dynamic>? homeworkSubmission(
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

  static String homeworkStatus(
    Map<String, dynamic> homework,
    String studentId,
  ) {
    return homeworkSubmission(homework, studentId)?['status']?.toString() ??
        'Pending';
  }

  static bool isCarryOver(Map<String, dynamic> homework, String status) {
    if ([
      'Done',
      'Correct',
      'Submitted',
      'Forgiven',
      'Completed',
    ].contains(status)) {
      return false;
    }
    final dueDate = DateTime.tryParse(homework['dueDate']?.toString() ?? '');
    if (dueDate == null) return false;
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    return dueDate.isBefore(today);
  }

  static Color homeworkColor(String status, bool isCarryOver) {
    if (isCarryOver) return AnsirkColors.warning;
    if ([
      'Done',
      'Correct',
      'Submitted',
      'Forgiven',
      'Completed',
    ].contains(status)) {
      return AnsirkColors.success;
    }
    if (status == 'Not Done') return AnsirkColors.danger;
    return AnsirkColors.warning;
  }

  static List<Map<String, dynamic>> testsFor(Map<String, dynamic> student) {
    final className = classKey(student);
    return DummyData.tests
        .where((item) => item['class']?.toString() == className)
        .toList();
  }

  static List<Map<String, dynamic>> resourcesFor(Map<String, dynamic> student) {
    final className = classKey(student);
    return DummyData.resources
        .where((item) => item['class']?.toString() == className)
        .toList();
  }

  static List<Map<String, dynamic>> notificationsFor(
    Map<String, dynamic> student,
  ) {
    final className = classKey(student);
    return DummyData.sentNotifications.where((item) {
      final targetClass = item['targetClass']?.toString() ?? '';
      final sentTo = item['sentTo']?.toString() ?? '';
      return targetClass == className || sentTo.contains(className);
    }).toList();
  }

  static List<Map<String, dynamic>> achievementsFor(
    Map<String, dynamic> student,
  ) {
    final id = studentId(student);
    return DummyData.achievements
        .where((item) => item['studentId']?.toString() == id)
        .toList();
  }

  static List<StudentResultEntry> resultsFor(Map<String, dynamic> student) {
    final id = studentId(student);
    final results = <StudentResultEntry>[];
    for (final exam in DummyData.examResults) {
      final studentResults = exam['studentResults'];
      if (studentResults is! List) continue;
      for (final result in studentResults.whereType<Map>()) {
        if (result['studentId']?.toString() == id) {
          results.add(
            StudentResultEntry(
              exam: exam,
              result: Map<String, dynamic>.from(result),
            ),
          );
        }
      }
    }
    return results;
  }

  static List<StudentAttendanceRow> attendanceRowsFor(
    Map<String, dynamic> student,
  ) {
    final id = studentId(student);
    final rows = <StudentAttendanceRow>[];
    for (final record in DummyData.classAttendanceRecords) {
      final records = record['records'];
      if (records is! List) continue;
      final className =
          '${record['class']?.toString() ?? ''}${record['section']?.toString() ?? ''}';
      final date = record['date']?.toString() ?? '';
      final day = dayForDate(date);
      final period = record['period']?.toString() ?? '';
      final subject = record['subject']?.toString() ?? '';
      for (final item in records.whereType<Map>()) {
        if (item['studentId']?.toString() == id) {
          rows.add(
            StudentAttendanceRow(
              date: date,
              day: day,
              period: period,
              time: periodTimeFor(className, day, period),
              subject: subject,
              teacherName: record['teacherName']?.toString() ?? '',
              status: item['status']?.toString() ?? 'Present',
              remarks: item['remarks']?.toString() ?? '',
            ),
          );
        }
      }
    }
    rows.sort(
      (a, b) => '${b.date}-${b.period}'.compareTo('${a.date}-${a.period}'),
    );
    return rows;
  }

  static String dayForDate(String value) {
    final date = DateTime.tryParse(value);
    if (date == null) return 'Recorded day';
    return days[(date.weekday - 1).clamp(0, 6).toInt()];
  }

  static String periodTimeFor(String className, String day, String period) {
    final periods = DummyData.classTimetable[className]?[day] ?? const [];
    for (final item in periods) {
      if (item['period']?.toString() == period) {
        return item['time']?.toString() ?? 'Timing not mapped';
      }
    }
    return 'Timing not mapped';
  }

  static int attendancePercentage(Map<String, dynamic> student) {
    final summary = student['attendanceSummary'];
    if (summary is Map) {
      return int.tryParse(summary['percentage']?.toString() ?? '') ?? 0;
    }
    return int.tryParse(student['attendance']?.toString() ?? '') ?? 0;
  }

  static int averageScore(Map<String, dynamic> student) {
    final performance = student['overallPerformance'];
    if (performance is Map) {
      return int.tryParse(performance['averageScore']?.toString() ?? '') ?? 0;
    }
    final results = resultsFor(student);
    if (results.isEmpty) return 0;
    final total = results.fold<double>(0, (sum, item) {
      final marks =
          double.tryParse(item.result['marksObtained']?.toString() ?? '') ?? 0;
      final maxMarks =
          double.tryParse(item.result['maxMarks']?.toString() ?? '') ?? 1;
      return sum + ((marks / maxMarks) * 100);
    });
    return (total / results.length).round();
  }

  static List<StudentTopicInsight> topicInsightsFor(
    Map<String, dynamic> student,
  ) {
    final className = classKey(student);
    if (className == '4C') {
      return const [
        StudentTopicInsight(
          subject: 'Mathematics',
          strongTopics: ['Place value', 'Addition'],
          weakTopics: ['Multiplication tables 8-12', 'Word problems'],
        ),
        StudentTopicInsight(
          subject: 'Environmental Studies',
          strongTopics: ['Plants around us', 'Water uses'],
          weakTopics: ['Food chains'],
        ),
        StudentTopicInsight(
          subject: 'English',
          strongTopics: ['Reading aloud'],
          weakTopics: ['Paragraph writing', 'Vocabulary'],
        ),
      ];
    }

    return const [
      StudentTopicInsight(
        subject: 'Mathematics',
        strongTopics: ['Basic fractions', 'Number line'],
        weakTopics: ['Fraction addition', 'Mixed numbers'],
      ),
      StudentTopicInsight(
        subject: 'English',
        strongTopics: ['Comprehension', 'Grammar basics'],
        weakTopics: ['Long-form writing'],
      ),
      StudentTopicInsight(
        subject: 'Science',
        strongTopics: ['Nutrition in plants'],
        weakTopics: ['Labelling diagrams'],
      ),
    ];
  }
}

class StudentResultEntry {
  final Map<String, dynamic> exam;
  final Map<String, dynamic> result;

  const StudentResultEntry({required this.exam, required this.result});
}

class StudentAttendanceRow {
  final String date;
  final String day;
  final String period;
  final String time;
  final String subject;
  final String teacherName;
  final String status;
  final String remarks;

  const StudentAttendanceRow({
    required this.date,
    required this.day,
    required this.period,
    required this.time,
    required this.subject,
    required this.teacherName,
    required this.status,
    required this.remarks,
  });
}

class StudentTopicInsight {
  final String subject;
  final List<String> strongTopics;
  final List<String> weakTopics;

  const StudentTopicInsight({
    required this.subject,
    required this.strongTopics,
    required this.weakTopics,
  });
}

class StudentHomeScreen extends StatelessWidget {
  final Map<String, dynamic> student;
  final ValueChanged<String> onOpenPage;
  final List<StudentPracticeAttempt> attempts;

  const StudentHomeScreen({
    super.key,
    required this.student,
    required this.onOpenPage,
    this.attempts = const [],
  });

  @override
  Widget build(BuildContext context) {
    final studentId = StudentDashboardHelpers.studentId(student);
    final className = StudentDashboardHelpers.classKey(student);
    final homework = StudentDashboardHelpers.homeworkFor(student);
    final pendingHomework = homework.where((item) {
      final status = StudentDashboardHelpers.homeworkStatus(item, studentId);
      return status == 'Pending' ||
          status == 'Not Done' ||
          StudentDashboardHelpers.isCarryOver(item, status);
    }).toList();
    final tests = StudentDashboardHelpers.testsFor(student);
    final upcomingTests = tests
        .where((item) => item['status']?.toString() != 'Completed')
        .toList();
    final today = StudentDashboardHelpers.todayKey();
    final periods = DummyData.classTimetable[className]?[today] ?? const [];
    final notifications = StudentDashboardHelpers.notificationsFor(student);
    final streakDays = attempts
        .map(
          (item) =>
              '${item.dateTime.year}-${item.dateTime.month}-${item.dateTime.day}',
        )
        .toSet()
        .length
        .clamp(1, 999);

    return _StudentPage(
      children: [
        _StudentHeroCard(student: student),
        const SizedBox(height: 16),
        _ResponsiveStatGrid(
          cards: [
            StatCard(
              title: 'Attendance',
              value:
                  '${StudentDashboardHelpers.attendancePercentage(student)}%',
              icon: Icons.fact_check_outlined,
              color: AnsirkColors.success,
            ),
            StatCard(
              title: 'Homework Due',
              value: '${pendingHomework.length}',
              icon: Icons.assignment_outlined,
              color: pendingHomework.isEmpty
                  ? AnsirkColors.success
                  : AnsirkColors.warning,
            ),
            StatCard(
              title: 'Upcoming Tests',
              value: '${upcomingTests.length}',
              icon: Icons.quiz_outlined,
              color: AnsirkColors.violet,
            ),
            StatCard(
              title: 'Streak',
              value: '$streakDays days',
              icon: Icons.local_fire_department_outlined,
              color: AnsirkColors.warning,
            ),
            StatCard(
              title: 'Practice',
              value: '${attempts.length}',
              icon: Icons.sports_esports_outlined,
              color: AnsirkColors.info,
            ),
          ],
        ),
        const SizedBox(height: 20),
        const SectionHeader(
          title: 'Today',
          subtitle: 'Timetable, homework, tests, and teacher updates',
        ),
        const SizedBox(height: 10),
        _DigestCard(
          title: "Today's Timetable",
          icon: Icons.calendar_today_outlined,
          actionLabel: 'Open',
          onAction: () => onOpenPage('Timetable'),
          child: periods.isEmpty
              ? const _MutedText('No periods scheduled today.')
              : Column(
                  children: periods
                      .take(4)
                      .map((period) => _MiniScheduleRow(period: period))
                      .toList(),
                ),
        ),
        _DigestCard(
          title: 'Homework To Finish',
          icon: Icons.assignment_late_outlined,
          actionLabel: 'View',
          onAction: () => onOpenPage('Homework'),
          child: pendingHomework.isEmpty
              ? const _MutedText('No pending or carried-over homework.')
              : Column(
                  children: pendingHomework.take(3).map((item) {
                    final status = StudentDashboardHelpers.homeworkStatus(
                      item,
                      studentId,
                    );
                    final isCarry = StudentDashboardHelpers.isCarryOver(
                      item,
                      status,
                    );
                    return _MiniTextRow(
                      title: item['title']?.toString() ?? 'Homework',
                      subtitle: '${item['subject']} - Due ${item['dueDate']}',
                      trailing: isCarry ? 'Carry-over' : status,
                    );
                  }).toList(),
                ),
        ),
        _DigestCard(
          title: 'Tests & Practice',
          icon: Icons.psychology_alt_outlined,
          actionLabel: 'Review',
          onAction: () => onOpenPage('Practice'),
          child: upcomingTests.isEmpty
              ? const _MutedText('No upcoming tests for your class.')
              : Column(
                  children: upcomingTests.take(3).map((test) {
                    return _MiniTextRow(
                      title: test['title']?.toString() ?? 'Test',
                      subtitle: '${test['subject']} - ${test['scheduledDate']}',
                      trailing: test['type']?.toString() ?? 'Test',
                    );
                  }).toList(),
                ),
        ),
        _DigestCard(
          title: 'Practice Records',
          icon: Icons.history_outlined,
          actionLabel: 'Open',
          onAction: () => onOpenPage('Practice'),
          child: attempts.isEmpty
              ? const _MutedText(
                  'No practice attempts yet. Start from Practice Zone.',
                )
              : Column(
                  children: attempts.reversed.take(3).map((attempt) {
                    return _MiniTextRow(
                      title: '${attempt.subject} - ${attempt.type}',
                      subtitle:
                          '${attempt.chapter} - Level ${attempt.levelReached}',
                      trailing: '${attempt.percentage}%',
                    );
                  }).toList(),
                ),
        ),
        _DigestCard(
          title: 'Latest Notices',
          icon: Icons.notifications_none_outlined,
          actionLabel: 'Open',
          onAction: () => onOpenPage('Notifications'),
          child: notifications.isEmpty
              ? const _MutedText('No class notices right now.')
              : Column(
                  children: notifications.take(2).map((notice) {
                    return _MiniTextRow(
                      title: notice['title']?.toString() ?? 'Notice',
                      subtitle: notice['message']?.toString() ?? '',
                      trailing: notice['sentOn']?.toString() ?? '',
                    );
                  }).toList(),
                ),
        ),
        const SizedBox(height: 80),
      ],
    );
  }
}

class StudentHomeworkScreen extends StatelessWidget {
  final Map<String, dynamic> student;

  const StudentHomeworkScreen({super.key, required this.student});

  @override
  Widget build(BuildContext context) {
    final studentId = StudentDashboardHelpers.studentId(student);
    final homework = StudentDashboardHelpers.homeworkFor(student);
    final pending = homework.where((item) {
      final status = StudentDashboardHelpers.homeworkStatus(item, studentId);
      return status == 'Pending' ||
          status == 'Not Done' ||
          StudentDashboardHelpers.isCarryOver(item, status);
    }).toList();
    final completed = homework
        .where((item) => !pending.contains(item))
        .toList();

    return _StudentPage(
      children: [
        SectionHeader(
          title: 'Homework',
          subtitle:
              '${pending.length} pending or carried over, ${completed.length} completed/marked',
        ),
        const SizedBox(height: 12),
        if (homework.isEmpty)
          const _EmptyState(
            icon: Icons.assignment_outlined,
            title: 'No homework assigned',
            message: 'Assigned homework will appear here class-wise.',
          )
        else ...[
          if (pending.isNotEmpty) ...[
            const _SmallLabel('Needs Attention'),
            const SizedBox(height: 8),
            ...pending.map(
              (item) =>
                  _StudentHomeworkCard(homework: item, studentId: studentId),
            ),
            const SizedBox(height: 12),
          ],
          if (completed.isNotEmpty) ...[
            const _SmallLabel('Completed / Marked'),
            const SizedBox(height: 8),
            ...completed.map(
              (item) =>
                  _StudentHomeworkCard(homework: item, studentId: studentId),
            ),
          ],
        ],
        const SizedBox(height: 80),
      ],
    );
  }
}

class StudentTestsScreen extends StatefulWidget {
  final Map<String, dynamic> student;

  const StudentTestsScreen({super.key, required this.student});

  @override
  State<StudentTestsScreen> createState() => _StudentTestsScreenState();
}

class _StudentTestsScreenState extends State<StudentTestsScreen> {
  Map<String, dynamic>? _activeTest;

  String get _studentId => StudentDashboardHelpers.studentId(widget.student);

  Map<String, dynamic>? _attemptFor(Map<String, dynamic> test) {
    final attempts = test['attempts'];
    if (attempts is! List) return null;
    for (final item in attempts.whereType<Map>()) {
      if (item['studentId']?.toString() == _studentId) {
        return Map<String, dynamic>.from(item);
      }
    }
    return null;
  }

  bool _isClosed(Map<String, dynamic> test) {
    final closeAt = _parseTestDateTime(test['closeAt']);
    if (closeAt == null) return false;
    return DateTime.now().isAfter(closeAt);
  }

  void _saveAttempt(Map<String, dynamic> test, Map<String, dynamic> attempt) {
    final attempts = test['attempts'];
    final list = attempts is List ? attempts : <Map<String, dynamic>>[];
    final existingIndex = list.indexWhere(
      (item) =>
          item is Map && item['studentId']?.toString() == attempt['studentId'],
    );
    if (existingIndex >= 0) {
      list[existingIndex] = attempt;
    } else {
      list.add(attempt);
    }
    setState(() {
      test['attempts'] = list;
      _activeTest = null;
    });
  }

  @override
  Widget build(BuildContext context) {
    if (_activeTest != null) {
      return _StudentTestAttemptScreen(
        student: widget.student,
        test: _activeTest!,
        onBack: () => setState(() => _activeTest = null),
        onSubmitted: (attempt) => _saveAttempt(_activeTest!, attempt),
      );
    }

    final tests = StudentDashboardHelpers.testsFor(widget.student);
    return _StudentPage(
      children: [
        const SectionHeader(
          title: 'Tests',
          subtitle: 'Attempt assigned tests before the closing time',
        ),
        const SizedBox(height: 12),
        if (tests.isEmpty)
          const _EmptyState(
            icon: Icons.quiz_outlined,
            title: 'No tests assigned',
            message: 'Upcoming and completed class tests will appear here.',
          )
        else
          ...tests.map(
            (test) => _StudentTestCard(
              test: test,
              attempt: _attemptFor(test),
              closed: _isClosed(test),
              onStart: () {
                Navigator.of(context).push(
                  MaterialPageRoute(
                    fullscreenDialog: true,
                    builder: (_) => _StudentTestAttemptScreen(
                      student: widget.student,
                      test: test,
                      onBack: () => Navigator.of(context).pop(),
                      onSubmitted: (attempt) {
                        _saveAttempt(test, attempt);
                      },
                    ),
                  ),
                );
              },
            ),
          ),
        const SizedBox(height: 80),
      ],
    );
  }
}

class StudentProgressScreen extends StatelessWidget {
  final Map<String, dynamic> student;

  const StudentProgressScreen({super.key, required this.student});

  @override
  Widget build(BuildContext context) {
    final results = StudentDashboardHelpers.resultsFor(student);
    final performance = student['overallPerformance'] as Map?;
    final strongSubjects =
        (performance?['strongSubjects'] as List?)?.join(', ') ?? 'Updating';
    final weakSubjects =
        (performance?['weakSubjects'] as List?)?.join(', ') ?? 'None marked';
    final topics = StudentDashboardHelpers.topicInsightsFor(student);

    return _StudentPage(
      children: [
        SectionHeader(
          title: 'Progress & Results',
          subtitle:
              'Average ${StudentDashboardHelpers.averageScore(student)}% based on uploaded marks',
        ),
        const SizedBox(height: 12),
        _InfoCard(
          icon: Icons.insights_outlined,
          title: 'Learning Focus',
          subtitle: 'Strong: $strongSubjects\nNeeds support: $weakSubjects',
          color: AnsirkColors.info,
        ),
        const SizedBox(height: 12),
        const _SmallLabel('Topic & Chapter Focus'),
        const SizedBox(height: 8),
        ...topics.map((topic) => _TopicInsightCard(topic: topic)),
        const SizedBox(height: 12),
        const _SmallLabel('Uploaded Results'),
        const SizedBox(height: 8),
        if (results.isEmpty)
          const _EmptyState(
            icon: Icons.trending_up_outlined,
            title: 'No results uploaded',
            message: 'Exam marks uploaded by teachers will appear here.',
          )
        else
          ...results.map((entry) => _StudentResultCard(entry: entry)),
        const SizedBox(height: 80),
      ],
    );
  }
}

class StudentTimetableScreen extends StatelessWidget {
  final Map<String, dynamic> student;

  const StudentTimetableScreen({super.key, required this.student});

  @override
  Widget build(BuildContext context) {
    final className = StudentDashboardHelpers.classKey(student);
    final timetable = DummyData.classTimetable[className] ?? {};

    return _StudentPage(
      children: [
        SectionHeader(
          title: 'Timetable',
          subtitle: 'Class $className weekly schedule',
        ),
        const SizedBox(height: 12),
        if (timetable.isEmpty)
          const _EmptyState(
            icon: Icons.calendar_month_outlined,
            title: 'No timetable available',
            message: 'Class timetable will appear after it is uploaded.',
          )
        else
          ...StudentDashboardHelpers.days.map((day) {
            final periods = timetable[day] ?? const [];
            return _DayScheduleCard(day: day, periods: periods);
          }),
        const SizedBox(height: 12),
        const SectionHeader(
          title: 'Academic Calendar',
          subtitle: 'Upcoming exams, holidays, and school events',
        ),
        const SizedBox(height: 10),
        ...DummyData.calendarEvents.map(
          (event) => _MiniTextRowCard(
            title: event['title'] ?? 'Calendar Event',
            subtitle: event['date'] ?? '',
            trailing: event['type'] ?? 'Event',
            color: event['type'] == 'Exam'
                ? AnsirkColors.danger
                : event['type'] == 'Holiday'
                ? AnsirkColors.success
                : AnsirkColors.violet,
            icon: Icons.event_outlined,
          ),
        ),
        const SizedBox(height: 80),
      ],
    );
  }
}

class StudentAttendanceScreen extends StatelessWidget {
  final Map<String, dynamic> student;

  const StudentAttendanceScreen({super.key, required this.student});

  @override
  Widget build(BuildContext context) {
    final summary = student['attendanceSummary'] as Map<String, dynamic>? ?? {};
    final rows = StudentDashboardHelpers.attendanceRowsFor(student);
    final present =
        summary['present'] ??
        rows.where((row) => row.status == 'Present').length;
    final absent =
        summary['absent'] ?? rows.where((row) => row.status == 'Absent').length;
    final late =
        summary['late'] ?? rows.where((row) => row.status == 'Late').length;
    final subjectGroups = <String, List<StudentAttendanceRow>>{};
    for (final row in rows) {
      subjectGroups.putIfAbsent(row.subject, () => []).add(row);
    }
    final subjects = subjectGroups.keys.toList()..sort();

    return _StudentPage(
      children: [
        const SectionHeader(
          title: 'Attendance',
          subtitle: 'Subject-wise attendance records uploaded by teachers',
        ),
        const SizedBox(height: 12),
        _ResponsiveStatGrid(
          cards: [
            StatCard(
              title: 'Present',
              value: '$present',
              icon: Icons.check_circle_outline_rounded,
              color: AnsirkColors.success,
            ),
            StatCard(
              title: 'Absent',
              value: '$absent',
              icon: Icons.cancel_outlined,
              color: AnsirkColors.danger,
            ),
            StatCard(
              title: 'Late',
              value: '$late',
              icon: Icons.schedule_outlined,
              color: AnsirkColors.warning,
            ),
            StatCard(
              title: 'Monthly %',
              value:
                  '${StudentDashboardHelpers.attendancePercentage(student)}%',
              icon: Icons.percent_outlined,
              color: AnsirkColors.primary,
            ),
          ],
        ),
        const SizedBox(height: 16),
        if (rows.isEmpty)
          const _EmptyState(
            icon: Icons.fact_check_outlined,
            title: 'No attendance records',
            message: 'Attendance records will appear after teacher submission.',
          )
        else
          ...subjects.map(
            (subject) => _StudentSubjectAttendanceCard(
              subject: subject,
              rows: subjectGroups[subject] ?? const [],
            ),
          ),
        const SizedBox(height: 80),
      ],
    );
  }
}

class StudentResourcesScreen extends StatelessWidget {
  final Map<String, dynamic> student;

  const StudentResourcesScreen({super.key, required this.student});

  @override
  Widget build(BuildContext context) {
    final resources = StudentDashboardHelpers.resourcesFor(student);
    return _StudentPage(
      children: [
        const SectionHeader(
          title: 'Resources',
          subtitle: 'Teacher-uploaded notes, videos, and study material',
        ),
        const SizedBox(height: 12),
        if (resources.isEmpty)
          const _EmptyState(
            icon: Icons.folder_copy_outlined,
            title: 'No resources yet',
            message: 'Class resources uploaded by teachers will appear here.',
          )
        else
          ...resources.map((resource) => _ResourceCard(resource: resource)),
        const SizedBox(height: 12),
        const SectionHeader(
          title: 'Admin Enrichment',
          subtitle:
              'Extra revision material added by Ansirk/admin content team',
        ),
        const SizedBox(height: 10),
        ..._enrichmentResources(
          student,
        ).map((resource) => _ResourceCard(resource: resource)),
        const SizedBox(height: 80),
      ],
    );
  }
}

class StudentNotificationsScreen extends StatelessWidget {
  final Map<String, dynamic> student;

  const StudentNotificationsScreen({super.key, required this.student});

  @override
  Widget build(BuildContext context) {
    final notices = StudentDashboardHelpers.notificationsFor(student);
    return _StudentPage(
      children: [
        const SectionHeader(
          title: 'Notifications',
          subtitle: 'Teacher and management notices for your class',
        ),
        const SizedBox(height: 12),
        if (notices.isEmpty)
          const _EmptyState(
            icon: Icons.notifications_none_outlined,
            title: 'No notifications',
            message: 'Class notices and teacher updates will appear here.',
          )
        else
          ...notices.map((notice) => _NotificationCard(notice: notice)),
        const SizedBox(height: 80),
      ],
    );
  }
}

class StudentBusScreen extends StatelessWidget {
  final Map<String, dynamic> student;

  const StudentBusScreen({super.key, required this.student});

  @override
  Widget build(BuildContext context) {
    final route = StudentDashboardHelpers.busRoute(student);
    final stop = StudentDashboardHelpers.busStop(student);
    final stops = [
      'School Gate',
      route == 'Route 4' ? 'Kondapur Junction' : 'Jubilee Checkpoint',
      stop,
      'Final Loop',
    ];

    return _StudentPage(
      children: [
        const SectionHeader(
          title: 'Bus Tracking',
          subtitle: 'Live GPS placeholder with route checkpoints',
        ),
        const SizedBox(height: 12),
        Container(
          height: 220,
          padding: const EdgeInsets.all(18),
          decoration: _cardDecoration(),
          child: Stack(
            children: [
              Positioned.fill(child: CustomPaint(painter: _RoutePainter())),
              const Positioned(
                left: 26,
                top: 32,
                child: _RouteDot(label: 'School', active: true),
              ),
              const Positioned(left: 116, top: 92, child: _MovingBusDot()),
              const Positioned(
                right: 22,
                bottom: 34,
                child: _RouteDot(label: 'Your Stop', active: true),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _InfoCard(
          icon: Icons.directions_bus_outlined,
          title: '$route - $stop',
          subtitle: 'Morning pickup 7:15 AM. Return ETA 4:18 PM.',
          color: AnsirkColors.info,
        ),
        const SizedBox(height: 12),
        const _SmallLabel('Route Checkpoints'),
        const SizedBox(height: 8),
        ...stops.asMap().entries.map((entry) {
          return _MiniTextRowCard(
            title: entry.value,
            subtitle: entry.key == 2
                ? 'Assigned stop for ${student['name']}'
                : 'Checkpoint ${entry.key + 1}',
            trailing: entry.key == 2 ? 'Your stop' : '${entry.key + 1}',
          );
        }),
        const SizedBox(height: 80),
      ],
    );
  }
}

class StudentAchievementsScreen extends StatelessWidget {
  final Map<String, dynamic> student;

  const StudentAchievementsScreen({super.key, required this.student});

  @override
  Widget build(BuildContext context) {
    final achievements = StudentDashboardHelpers.achievementsFor(student);
    return _StudentPage(
      children: [
        const SectionHeader(
          title: 'Achievements',
          subtitle: 'Certificates and recognitions uploaded by school',
        ),
        const SizedBox(height: 12),
        if (achievements.isEmpty)
          const _EmptyState(
            icon: Icons.emoji_events_outlined,
            title: 'No achievements uploaded',
            message: 'Certificates and recognitions will appear here.',
          )
        else
          ...achievements.map(
            (achievement) => _AchievementCard(achievement: achievement),
          ),
        const SizedBox(height: 80),
      ],
    );
  }
}

class StudentProfileScreen extends StatelessWidget {
  final Map<String, dynamic> student;

  const StudentProfileScreen({super.key, required this.student});

  @override
  Widget build(BuildContext context) {
    final father = student['father'] as Map?;
    final mother = student['mother'] as Map?;
    final health = student['healthInfo'] as Map?;
    final photoUrl = StudentDashboardHelpers.photoUrl(student);

    return _StudentPage(
      children: [
        const SectionHeader(
          title: 'Profile',
          subtitle: 'Student, parent, transport, and health information',
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(16),
          decoration: _cardDecoration(),
          child: Row(
            children: [
              CircleAvatar(
                radius: 34,
                backgroundColor: AnsirkColors.primaryBg,
                backgroundImage: photoUrl.isNotEmpty
                    ? NetworkImage(photoUrl)
                    : null,
                child: photoUrl.isEmpty
                    ? Text(
                        StudentDashboardHelpers.initial(student),
                        style: const TextStyle(
                          color: AnsirkColors.primary,
                          fontSize: 24,
                          fontWeight: FontWeight.w900,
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
                      student['name']?.toString() ?? 'Student',
                      style: const TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontSize: 20,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 4),
                    const Text(
                      'ID-card photo linked to student profile',
                      style: TextStyle(
                        color: AnsirkColors.textMuted,
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _ProfileBlock(
          title: 'Student Details',
          rows: {
            'Name': student['name']?.toString() ?? '-',
            'Class': StudentDashboardHelpers.classKey(student),
            'Roll No': student['rollNumber']?.toString() ?? '-',
            'Admission No': student['admissionNumber']?.toString() ?? '-',
            'DOB': student['dateOfBirth']?.toString() ?? '-',
            'Blood Group': student['bloodGroup']?.toString() ?? '-',
          },
        ),
        _ProfileBlock(
          title: 'Parent Details',
          rows: {
            'Father': father?['name']?.toString() ?? '-',
            'Father Phone': father?['contact']?.toString() ?? '-',
            'Mother': mother?['name']?.toString() ?? '-',
            'Mother Phone': mother?['contact']?.toString() ?? '-',
          },
        ),
        _ProfileBlock(
          title: 'Transport & Health',
          rows: {
            'Bus Route': StudentDashboardHelpers.busRoute(student),
            'Bus Stop': StudentDashboardHelpers.busStop(student),
            'Allergies': health?['allergies']?.toString() ?? '-',
            'Medical Conditions':
                health?['medicalConditions']?.toString() ?? '-',
          },
        ),
        const _StudentAccountSettingsCard(),
        const SizedBox(height: 80),
      ],
    );
  }
}

class _StudentPage extends StatelessWidget {
  final List<Widget> children;

  const _StudentPage({required this.children});

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: ListView(padding: const EdgeInsets.all(16), children: children),
    );
  }
}

class _StudentHeroCard extends StatelessWidget {
  final Map<String, dynamic> student;

  const _StudentHeroCard({required this.student});

  @override
  Widget build(BuildContext context) {
    final photoUrl = StudentDashboardHelpers.photoUrl(student);

    return Container(
      padding: const EdgeInsets.all(18),
      decoration: _cardDecoration(),
      child: Row(
        children: [
          CircleAvatar(
            radius: 31,
            backgroundColor: AnsirkColors.successBg,
            backgroundImage: photoUrl.isNotEmpty
                ? NetworkImage(photoUrl)
                : null,
            child: photoUrl.isEmpty
                ? Text(
                    StudentDashboardHelpers.initial(student),
                    style: const TextStyle(
                      color: AnsirkColors.success,
                      fontSize: 22,
                      fontWeight: FontWeight.w900,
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
                  'Welcome, ${student['name'] ?? 'Student'}',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 19,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  'Class ${StudentDashboardHelpers.classKey(student)} - Roll ${student['rollNumber'] ?? '-'}',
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
                    const BadgeChip(
                      label: 'Student Portal',
                      color: AnsirkColors.success,
                      icon: Icons.verified_outlined,
                    ),
                    BadgeChip(
                      label: StudentDashboardHelpers.busRoute(student),
                      color: AnsirkColors.info,
                      icon: Icons.directions_bus_outlined,
                    ),
                    const BadgeChip(
                      label: 'Sri Vidya School',
                      color: AnsirkColors.violet,
                      icon: Icons.school_outlined,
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

class _ResponsiveStatGrid extends StatelessWidget {
  final List<StatCard> cards;

  const _ResponsiveStatGrid({required this.cards});

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final crossAxisCount = constraints.maxWidth > 720 ? 4 : 2;
        return GridView.count(
          crossAxisCount: crossAxisCount,
          childAspectRatio: constraints.maxWidth > 720 ? 2.05 : 1.5,
          crossAxisSpacing: 10,
          mainAxisSpacing: 10,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          children: cards,
        );
      },
    );
  }
}

class _DigestCard extends StatelessWidget {
  final String title;
  final IconData icon;
  final String actionLabel;
  final VoidCallback onAction;
  final Widget child;

  const _DigestCard({
    required this.title,
    required this.icon,
    required this.actionLabel,
    required this.onAction,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Icon(icon, color: AnsirkColors.primary, size: 20),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  title,
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              TextButton(onPressed: onAction, child: Text(actionLabel)),
            ],
          ),
          const SizedBox(height: 8),
          child,
        ],
      ),
    );
  }
}

class _MiniScheduleRow extends StatelessWidget {
  final Map<String, dynamic> period;

  const _MiniScheduleRow({required this.period});

  @override
  Widget build(BuildContext context) {
    return _MiniTextRow(
      title: '${period['period']}. ${period['subject']}',
      subtitle: '${period['time']} - ${period['teacherName']}',
      trailing: period['teacherId']?.toString() ?? '',
    );
  }
}

class _MiniTextRow extends StatelessWidget {
  final String title;
  final String subtitle;
  final String trailing;

  const _MiniTextRow({
    required this.title,
    required this.subtitle,
    required this.trailing,
  });

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 7),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AnsirkColors.textMuted,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          BadgeChip(label: trailing, color: AnsirkColors.primary),
        ],
      ),
    );
  }
}

class _StudentHomeworkCard extends StatelessWidget {
  final Map<String, dynamic> homework;
  final String studentId;

  const _StudentHomeworkCard({required this.homework, required this.studentId});

  @override
  Widget build(BuildContext context) {
    final submission = StudentDashboardHelpers.homeworkSubmission(
      homework,
      studentId,
    );
    final status = submission?['status']?.toString() ?? 'Pending';
    final isCarryOver = StudentDashboardHelpers.isCarryOver(homework, status);
    final color = StudentDashboardHelpers.homeworkColor(status, isCarryOver);
    final reason = submission?['reason']?.toString() ?? '';

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(
        borderColor: isCarryOver
            ? AnsirkColors.warning.withValues(alpha: 0.45)
            : null,
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  homework['title']?.toString() ?? 'Homework',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                  ),
                ),
              ),
              BadgeChip(
                label: isCarryOver ? 'Carry-over' : status,
                color: color,
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            homework['description']?.toString() ?? '',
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
                label: homework['subject']?.toString() ?? 'Subject',
                color: AnsirkColors.violet,
              ),
              BadgeChip(
                label: 'Given ${homework['givenDate']}',
                color: AnsirkColors.info,
              ),
              BadgeChip(
                label: 'Due ${homework['dueDate']}',
                color: AnsirkColors.warning,
              ),
            ],
          ),
          if (isCarryOver) ...[
            const SizedBox(height: 10),
            const Text(
              'This previous homework is still pending and has been added to today.',
              style: TextStyle(
                color: AnsirkColors.warning,
                fontSize: 12,
                fontWeight: FontWeight.w800,
              ),
            ),
          ],
          if (reason.isNotEmpty) ...[
            const SizedBox(height: 8),
            Text(
              'Teacher note: $reason',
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
}

class _StudentTestCard extends StatelessWidget {
  final Map<String, dynamic> test;
  final Map<String, dynamic>? attempt;
  final bool closed;
  final VoidCallback onStart;

  const _StudentTestCard({
    required this.test,
    required this.attempt,
    required this.closed,
    required this.onStart,
  });

  @override
  Widget build(BuildContext context) {
    final questions = test['questions'];
    final questionCount = questions is List
        ? questions.length
        : int.tryParse(test['totalQuestions']?.toString() ?? '') ?? 0;
    final submitted = attempt != null;
    final canAttempt = !submitted && !closed && questionCount > 0;
    final statusLabel = submitted
        ? 'Submitted'
        : closed
        ? 'Closed'
        : 'Available';
    final statusColor = submitted
        ? AnsirkColors.success
        : closed
        ? AnsirkColors.danger
        : AnsirkColors.warning;
    final score = attempt == null
        ? null
        : '${attempt!['score']}/${attempt!['total']}';

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Expanded(
                child: Text(
                  test['title']?.toString() ?? 'Test',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              BadgeChip(label: statusLabel, color: statusColor),
            ],
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              BadgeChip(
                label: test['type']?.toString() ?? 'Test',
                color: AnsirkColors.violet,
              ),
              BadgeChip(
                label: '$questionCount questions',
                color: AnsirkColors.primary,
              ),
              BadgeChip(label: '${test['duration']}', color: AnsirkColors.info),
              BadgeChip(
                label: test['scheduledDate']?.toString() ?? '',
                color: AnsirkColors.warning,
              ),
              if ((test['closeAt']?.toString() ?? '').isNotEmpty)
                BadgeChip(
                  label: 'Closes ${test['closeAt']}',
                  color: AnsirkColors.danger,
                  icon: Icons.lock_clock_outlined,
                ),
              if (score != null)
                BadgeChip(
                  label: 'Score $score',
                  color: AnsirkColors.success,
                  icon: Icons.check_circle_outline,
                ),
            ],
          ),
          const SizedBox(height: 14),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: canAttempt
                  ? AnsirkColors.primaryBg
                  : AnsirkColors.surfaceVariant.withValues(alpha: 0.45),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: canAttempt
                    ? AnsirkColors.primary.withValues(alpha: 0.25)
                    : AnsirkColors.border,
              ),
            ),
            child: Text(
              submitted
                  ? 'You have submitted this test. The teacher can view your score, wrong answers, and disturbance count.'
                  : closed
                  ? 'This test is closed. Students who did not attempt it can no longer start.'
                  : 'Once you start, the timer begins. Leaving the app or changing tabs is counted as a disturbance.',
              style: TextStyle(
                color: canAttempt
                    ? AnsirkColors.primary
                    : AnsirkColors.textSecondary,
                fontSize: 12,
                fontWeight: FontWeight.w800,
              ),
            ),
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: ElevatedButton.icon(
              onPressed: canAttempt ? onStart : null,
              icon: Icon(
                submitted
                    ? Icons.done_all_rounded
                    : closed
                    ? Icons.lock_clock_outlined
                    : Icons.play_arrow_rounded,
              ),
              label: Text(
                submitted
                    ? 'Submitted'
                    : closed
                    ? 'Closed'
                    : 'Start Test',
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _StudentTestAttemptScreen extends StatefulWidget {
  final Map<String, dynamic> student;
  final Map<String, dynamic> test;
  final VoidCallback onBack;
  final ValueChanged<Map<String, dynamic>> onSubmitted;

  const _StudentTestAttemptScreen({
    required this.student,
    required this.test,
    required this.onBack,
    required this.onSubmitted,
  });

  @override
  State<_StudentTestAttemptScreen> createState() =>
      _StudentTestAttemptScreenState();
}

class _StudentTestAttemptScreenState extends State<_StudentTestAttemptScreen>
    with WidgetsBindingObserver {
  late final List<Map<String, dynamic>> _questions = _testQuestions();
  late final List<TextEditingController> _answerControllers = _questions
      .map((_) => TextEditingController())
      .toList(growable: false);
  final Map<int, int> _mcqAnswers = {};
  Timer? _timer;
  late Duration _remaining = _durationForTest(widget.test);
  int _disturbanceCount = 0;
  bool _awayFromTest = false;
  bool _submitted = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _timer = Timer.periodic(const Duration(seconds: 1), (_) {
      if (_submitted) return;
      if (_remaining.inSeconds <= 1) {
        _submit(autoSubmitted: true, reason: 'Test timer ended.');
      } else {
        setState(() => _remaining -= const Duration(seconds: 1));
      }
    });
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _timer?.cancel();
    for (final controller in _answerControllers) {
      controller.dispose();
    }
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (_submitted) return;
    if (state == AppLifecycleState.resumed) {
      _awayFromTest = false;
      return;
    }
    if (_awayFromTest) return;
    _awayFromTest = true;
    _recordDisturbance('App/tab change detected.');
  }

  List<Map<String, dynamic>> _testQuestions() {
    final rawQuestions = widget.test['questions'];
    if (rawQuestions is! List) return <Map<String, dynamic>>[];
    return rawQuestions
        .whereType<Map>()
        .map((question) => Map<String, dynamic>.from(question))
        .toList(growable: false);
  }

  void _recordDisturbance(String message) {
    if (_submitted) return;
    setState(() => _disturbanceCount += 1);
    if (_disturbanceCount >= 3) {
      _submit(
        autoSubmitted: true,
        reason:
            'Auto submitted because app/tab change was detected $_disturbanceCount times.',
      );
      return;
    }
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('$message Attempt $_disturbanceCount of 3 recorded.'),
        backgroundColor: AnsirkColors.warning,
      ),
    );
  }

  void _submit({required bool autoSubmitted, String? reason}) {
    if (_submitted) return;
    _timer?.cancel();
    _submitted = true;

    var score = 0;
    var total = 0;
    final answers = <Map<String, dynamic>>[];
    final wrongAnswers = <Map<String, dynamic>>[];

    for (var index = 0; index < _questions.length; index += 1) {
      final question = _questions[index];
      final type = _questionType(question);
      final maxPoints = _maxPointsFor(question);
      total += maxPoints;
      final studentAnswer = _studentAnswerFor(index, question);
      final correctAnswer = _correctAnswerFor(question);
      final correct = _isAnswerCorrect(question, studentAnswer);
      final earned = correct ? maxPoints : 0;
      score += earned;

      final answerRecord = {
        'questionNumber': index + 1,
        'type': type,
        'question': question['question']?.toString() ?? 'Question',
        'studentAnswer': studentAnswer,
        'correctAnswer': correctAnswer,
        'correct': correct,
        'marks': earned,
        'maxMarks': maxPoints,
      };
      answers.add(answerRecord);
      if (!correct) wrongAnswers.add(answerRecord);
    }

    final attempt = {
      'studentId': StudentDashboardHelpers.studentId(widget.student),
      'studentName': widget.student['name']?.toString() ?? 'Student',
      'rollNumber': widget.student['rollNumber']?.toString() ?? '',
      'score': score,
      'total': total,
      'submittedAt': _formatDateTime(DateTime.now()),
      'violationCount': _disturbanceCount,
      'autoSubmitted': autoSubmitted,
      'proctoringNote': reason ?? 'Submitted by student.',
      'answers': answers,
      'wrongAnswers': wrongAnswers,
    };

    widget.onSubmitted(attempt);
    if (!mounted) return;
    showDialog<void>(
      context: context,
      barrierDismissible: false,
      builder: (dialogContext) {
        return AlertDialog(
          title: Text(autoSubmitted ? 'Test Auto Submitted' : 'Test Submitted'),
          content: Text(
            '${reason ?? 'Your answers have been submitted.'}\n\nScore: $score/$total',
          ),
          actions: [
            TextButton(
              onPressed: () {
                Navigator.of(dialogContext).pop();
                Navigator.of(context).pop();
              },
              child: const Text('Done'),
            ),
          ],
        );
      },
    );
  }

  String _studentAnswerFor(int index, Map<String, dynamic> question) {
    final type = _questionType(question);
    if (type == 'MCQ') {
      final selected = _mcqAnswers[index];
      if (selected == null) return '';
      final options = question['options'];
      if (options is List && selected >= 0 && selected < options.length) {
        return options[selected].toString();
      }
      return 'Option ${selected + 1}';
    }
    return _answerControllers[index].text.trim();
  }

  bool _isAnswerCorrect(Map<String, dynamic> question, String answer) {
    final type = _questionType(question);
    if (type == 'MCQ') {
      final options = question['options'];
      final correctIndex =
          int.tryParse(question['correctOption']?.toString() ?? '') ?? -1;
      if (options is! List ||
          correctIndex < 0 ||
          correctIndex >= options.length) {
        return false;
      }
      return _normalizeAnswer(answer) ==
          _normalizeAnswer(options[correctIndex].toString());
    }

    if (type == 'Q&A') {
      final keywords = question['keywords'];
      final keywordList = keywords is List
          ? keywords.map((item) => item.toString()).toList(growable: false)
          : <String>[];
      if (keywordList.isEmpty) {
        return _normalizeAnswer(
          answer,
        ).contains(_normalizeAnswer(question['answer']?.toString() ?? ''));
      }
      final normalizedAnswer = _normalizeAnswer(answer);
      final matches = keywordList.where((keyword) {
        return normalizedAnswer.contains(_normalizeAnswer(keyword));
      }).length;
      return matches >= math.max(1, (keywordList.length / 2).ceil());
    }

    return _normalizeAnswer(answer) ==
        _normalizeAnswer(question['answer']?.toString() ?? '');
  }

  String _correctAnswerFor(Map<String, dynamic> question) {
    final type = _questionType(question);
    if (type == 'MCQ') {
      final options = question['options'];
      final correctIndex =
          int.tryParse(question['correctOption']?.toString() ?? '') ?? -1;
      if (options is List &&
          correctIndex >= 0 &&
          correctIndex < options.length) {
        return options[correctIndex].toString();
      }
      return 'Correct option';
    }
    return question['answer']?.toString() ?? 'Teacher answer';
  }

  String _questionType(Map<String, dynamic> question) {
    final type = question['type']?.toString().toLowerCase() ?? '';
    if (type.contains('mcq')) return 'MCQ';
    if (type.contains('fill') || type.contains('blank')) {
      return 'Fill in the Blanks';
    }
    if (type.contains('math') || type.contains('solution')) {
      return 'Math Solution';
    }
    return 'Q&A';
  }

  int _maxPointsFor(Map<String, dynamic> question) {
    final value = int.tryParse(question['maxMarks']?.toString() ?? '');
    if (value != null && value > 0) return value;
    return 1;
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AnsirkColors.background,
      body: SafeArea(
        child: Column(
          children: [
            Container(
              padding: const EdgeInsets.all(14),
              decoration: const BoxDecoration(
                color: AnsirkColors.surface,
                border: Border(bottom: BorderSide(color: AnsirkColors.border)),
              ),
              child: Row(
                children: [
                  IconButton(
                    onPressed: () => _recordDisturbance(
                      'Leaving the test screen is not allowed.',
                    ),
                    icon: const Icon(Icons.lock_outline_rounded),
                    tooltip: 'Navigation locked',
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          widget.test['title']?.toString() ?? 'Test',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: AnsirkColors.textPrimary,
                            fontWeight: FontWeight.w900,
                            fontSize: 16,
                          ),
                        ),
                        Text(
                          'Class ${widget.test['class']} - ${widget.test['subject']}',
                          style: const TextStyle(
                            color: AnsirkColors.textMuted,
                            fontSize: 12,
                          ),
                        ),
                      ],
                    ),
                  ),
                  BadgeChip(
                    label: _formatDuration(_remaining),
                    color: _remaining.inMinutes < 3
                        ? AnsirkColors.danger
                        : AnsirkColors.primary,
                    icon: Icons.timer_outlined,
                  ),
                ],
              ),
            ),
            Expanded(
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AnsirkColors.warningBg,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: AnsirkColors.warning.withValues(alpha: 0.24),
                      ),
                    ),
                    child: Row(
                      children: [
                        const Icon(
                          Icons.privacy_tip_outlined,
                          color: AnsirkColors.warning,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            'Disturbances recorded: $_disturbanceCount/3. The test auto-submits at 3 app/tab changes.',
                            style: const TextStyle(
                              color: AnsirkColors.warning,
                              fontSize: 12,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 14),
                  ..._questions.asMap().entries.map((entry) {
                    return _StudentAttemptQuestionCard(
                      index: entry.key,
                      question: entry.value,
                      controller: _answerControllers[entry.key],
                      selectedOption: _mcqAnswers[entry.key],
                      onOptionChanged: (value) {
                        if (value == null) return;
                        setState(() => _mcqAnswers[entry.key] = value);
                      },
                    );
                  }),
                  const SizedBox(height: 12),
                  SizedBox(
                    width: double.infinity,
                    child: ElevatedButton.icon(
                      onPressed: () => _submit(autoSubmitted: false),
                      icon: const Icon(Icons.check_circle_outline_rounded),
                      label: const Text('Submit Test'),
                    ),
                  ),
                  const SizedBox(height: 30),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _StudentAttemptQuestionCard extends StatelessWidget {
  final int index;
  final Map<String, dynamic> question;
  final TextEditingController controller;
  final int? selectedOption;
  final ValueChanged<int?> onOptionChanged;

  const _StudentAttemptQuestionCard({
    required this.index,
    required this.question,
    required this.controller,
    required this.selectedOption,
    required this.onOptionChanged,
  });

  String get _type {
    final type = question['type']?.toString().toLowerCase() ?? '';
    if (type.contains('mcq')) return 'MCQ';
    if (type.contains('fill') || type.contains('blank')) {
      return 'Fill in the Blanks';
    }
    if (type.contains('math') || type.contains('solution')) {
      return 'Math Solution';
    }
    return 'Q&A';
  }

  @override
  Widget build(BuildContext context) {
    final options = question['options'] is List
        ? List<String>.from(question['options'] as List)
        : <String>[];

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              BadgeChip(label: 'Q${index + 1}', color: AnsirkColors.primary),
              const SizedBox(width: 8),
              BadgeChip(label: _type, color: AnsirkColors.violet),
            ],
          ),
          const SizedBox(height: 10),
          Text(
            question['question']?.toString() ?? 'Question',
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
              fontSize: 15,
            ),
          ),
          const SizedBox(height: 12),
          if (_type == 'MCQ')
            ...options.asMap().entries.map((entry) {
              final selected = selectedOption == entry.key;
              return InkWell(
                onTap: () => onOptionChanged(entry.key),
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  margin: const EdgeInsets.only(bottom: 8),
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: selected
                        ? AnsirkColors.primaryBg
                        : AnsirkColors.surfaceVariant.withValues(alpha: 0.4),
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color: selected
                          ? AnsirkColors.primary
                          : AnsirkColors.border,
                    ),
                  ),
                  child: Row(
                    children: [
                      Icon(
                        selected
                            ? Icons.check_circle_rounded
                            : Icons.circle_outlined,
                        color: selected
                            ? AnsirkColors.primary
                            : AnsirkColors.textMuted,
                        size: 20,
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: Text(
                          entry.value,
                          style: TextStyle(
                            color: selected
                                ? AnsirkColors.primary
                                : AnsirkColors.textSecondary,
                            fontWeight: selected
                                ? FontWeight.w900
                                : FontWeight.w600,
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              );
            })
          else
            TextField(
              controller: controller,
              minLines: _type == 'Fill in the Blanks' ? 1 : 3,
              maxLines: _type == 'Fill in the Blanks' ? 1 : 7,
              decoration: InputDecoration(
                labelText: _type == 'Fill in the Blanks'
                    ? 'Type your answer'
                    : 'Write your answer',
                alignLabelWithHint: true,
              ),
            ),
        ],
      ),
    );
  }
}

class _TopicInsightCard extends StatelessWidget {
  final StudentTopicInsight topic;

  const _TopicInsightCard({required this.topic});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            topic.subject,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
              fontSize: 16,
            ),
          ),
          const SizedBox(height: 10),
          _TopicLine(
            label: 'Strong',
            topics: topic.strongTopics,
            color: AnsirkColors.success,
          ),
          const SizedBox(height: 8),
          _TopicLine(
            label: 'Needs Support',
            topics: topic.weakTopics,
            color: AnsirkColors.warning,
          ),
        ],
      ),
    );
  }
}

class _TopicLine extends StatelessWidget {
  final String label;
  final List<String> topics;
  final Color color;

  const _TopicLine({
    required this.label,
    required this.topics,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          label,
          style: TextStyle(
            color: color,
            fontSize: 12,
            fontWeight: FontWeight.w900,
          ),
        ),
        const SizedBox(height: 6),
        Wrap(
          spacing: 8,
          runSpacing: 8,
          children: topics
              .map((topic) => BadgeChip(label: topic, color: color))
              .toList(),
        ),
      ],
    );
  }
}

class _StudentResultCard extends StatelessWidget {
  final StudentResultEntry entry;

  const _StudentResultCard({required this.entry});

  @override
  Widget build(BuildContext context) {
    final marks = entry.result['marksObtained']?.toString() ?? '-';
    final maxMarks = entry.result['maxMarks']?.toString() ?? '-';
    return _MiniTextRowCard(
      title: entry.exam['examName']?.toString() ?? 'Exam',
      subtitle: '${entry.exam['subject']} - ${entry.exam['examDate']}',
      trailing: '$marks/$maxMarks (${entry.result['grade'] ?? '-'})',
    );
  }
}

class _DayScheduleCard extends StatelessWidget {
  final String day;
  final List<Map<String, dynamic>> periods;

  const _DayScheduleCard({required this.day, required this.periods});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            day,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 8),
          if (periods.isEmpty)
            const _MutedText('No periods scheduled.')
          else
            ...periods.map((period) => _MiniScheduleRow(period: period)),
        ],
      ),
    );
  }
}

class _StudentSubjectAttendanceCard extends StatelessWidget {
  final String subject;
  final List<StudentAttendanceRow> rows;

  const _StudentSubjectAttendanceCard({
    required this.subject,
    required this.rows,
  });

  @override
  Widget build(BuildContext context) {
    final present = rows.where((row) => row.status == 'Present').length;
    final absent = rows.where((row) => row.status == 'Absent').length;
    final late = rows.where((row) => row.status == 'Late').length;
    final latest = rows.isEmpty ? null : rows.first;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      decoration: _cardDecoration(),
      child: Theme(
        data: Theme.of(context).copyWith(dividerColor: Colors.transparent),
        child: ExpansionTile(
          tilePadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
          childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
          leading: Container(
            width: 44,
            height: 44,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: AnsirkColors.successBg,
              borderRadius: BorderRadius.circular(14),
            ),
            child: const Icon(
              Icons.menu_book_outlined,
              color: AnsirkColors.success,
            ),
          ),
          title: Text(
            subject,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
              fontSize: 16,
            ),
          ),
          subtitle: Text(
            latest == null
                ? 'No records'
                : 'Latest: ${latest.date}, ${latest.day}, Period ${latest.period} (${latest.time})',
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
          trailing: SizedBox(
            width: 132,
            child: Wrap(
              alignment: WrapAlignment.end,
              spacing: 6,
              runSpacing: 4,
              children: [
                BadgeChip(label: 'P $present', color: AnsirkColors.success),
                BadgeChip(label: 'L $late', color: AnsirkColors.warning),
                BadgeChip(label: 'A $absent', color: AnsirkColors.danger),
              ],
            ),
          ),
          children: rows.map((row) => _AttendanceRowCard(row: row)).toList(),
        ),
      ),
    );
  }
}

class _AttendanceRowCard extends StatelessWidget {
  final StudentAttendanceRow row;

  const _AttendanceRowCard({required this.row});

  @override
  Widget build(BuildContext context) {
    return _MiniTextRowCard(
      title: '${row.date} - ${row.day}',
      subtitle:
          'Period ${row.period} - ${row.time} - ${row.teacherName}'
          '${row.remarks.isEmpty ? '' : ' - ${row.remarks}'}',
      trailing: row.status,
      color: row.status == 'Present'
          ? AnsirkColors.success
          : row.status == 'Late'
          ? AnsirkColors.warning
          : AnsirkColors.danger,
    );
  }
}

class _ResourceCard extends StatelessWidget {
  final Map<String, dynamic> resource;

  const _ResourceCard({required this.resource});

  @override
  Widget build(BuildContext context) {
    final videoId =
        resource['videoId']?.toString() ??
        YouTubeService.videoIdFromUrl(
          resource['youtubeLink']?.toString() ?? '',
        );

    if (resource['type'] == 'Video' && videoId != null) {
      return Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(14),
        decoration: _cardDecoration(),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Icon(
                  Icons.play_circle_outline_rounded,
                  color: AnsirkColors.violet,
                  size: 22,
                ),
                const SizedBox(width: 10),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        resource['title']?.toString() ?? 'Resource',
                        style: const TextStyle(
                          color: AnsirkColors.textPrimary,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                      const SizedBox(height: 3),
                      Text(
                        '${resource['subject']} - Uploaded ${resource['uploadedOn']}',
                        style: const TextStyle(
                          color: AnsirkColors.textMuted,
                          fontSize: 12,
                        ),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 8),
                const BadgeChip(label: 'Video', color: AnsirkColors.violet),
              ],
            ),
            const SizedBox(height: 12),
            YouTubePlayerWidget(
              videoId: videoId,
              title: resource['title']?.toString(),
            ),
          ],
        ),
      );
    }

    return _MiniTextRowCard(
      title: resource['title']?.toString() ?? 'Resource',
      subtitle: '${resource['subject']} - Uploaded ${resource['uploadedOn']}',
      trailing: resource['type']?.toString() ?? 'File',
      color: AnsirkColors.violet,
      icon: resource['type'] == 'Video'
          ? Icons.play_circle_outline_rounded
          : Icons.description_outlined,
    );
  }
}

class _NotificationCard extends StatelessWidget {
  final Map<String, dynamic> notice;

  const _NotificationCard({required this.notice});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Icon(
                Icons.notifications_none_outlined,
                color: AnsirkColors.primary,
                size: 20,
              ),
              const SizedBox(width: 8),
              Expanded(
                child: Text(
                  notice['title']?.toString() ?? 'Notice',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                  ),
                ),
              ),
              BadgeChip(
                label: notice['sentAt']?.toString() ?? '',
                color: AnsirkColors.info,
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            notice['message']?.toString() ?? '',
            style: const TextStyle(
              color: AnsirkColors.textSecondary,
              fontSize: 13,
            ),
          ),
        ],
      ),
    );
  }
}

class _AchievementCard extends StatelessWidget {
  final Map<String, dynamic> achievement;

  const _AchievementCard({required this.achievement});

  @override
  Widget build(BuildContext context) {
    return _InfoCard(
      icon: Icons.emoji_events_outlined,
      title: achievement['title']?.toString() ?? 'Achievement',
      subtitle:
          '${achievement['category']} - ${achievement['date']}\n${achievement['description']}',
      color: AnsirkColors.warning,
    );
  }
}

class _MiniTextRowCard extends StatelessWidget {
  final String title;
  final String subtitle;
  final String trailing;
  final Color color;
  final IconData? icon;

  const _MiniTextRowCard({
    required this.title,
    required this.subtitle,
    required this.trailing,
    this.color = AnsirkColors.primary,
    this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: _cardDecoration(),
      child: Row(
        children: [
          if (icon != null) ...[
            Icon(icon, color: color, size: 22),
            const SizedBox(width: 10),
          ],
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  subtitle,
                  style: const TextStyle(
                    color: AnsirkColors.textMuted,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(width: 8),
          BadgeChip(label: trailing, color: color),
        ],
      ),
    );
  }
}

class _InfoCard extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;
  final Color color;

  const _InfoCard({
    required this.icon,
    required this.title,
    required this.subtitle,
    required this.color,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 44,
            height: 44,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.14),
              borderRadius: BorderRadius.circular(13),
            ),
            child: Icon(icon, color: color),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 15,
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  subtitle,
                  style: const TextStyle(
                    color: AnsirkColors.textMuted,
                    fontSize: 12,
                    height: 1.35,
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

class _ProfileBlock extends StatelessWidget {
  final String title;
  final Map<String, String> rows;

  const _ProfileBlock({required this.title, required this.rows});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            title,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 10),
          ...rows.entries.map((entry) {
            return Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  SizedBox(
                    width: 126,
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
                        color: AnsirkColors.textPrimary,
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                      ),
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

class _StudentAccountSettingsCard extends StatefulWidget {
  const _StudentAccountSettingsCard();

  @override
  State<_StudentAccountSettingsCard> createState() =>
      _StudentAccountSettingsCardState();
}

class _StudentAccountSettingsCardState
    extends State<_StudentAccountSettingsCard> {
  String _language = 'English';
  bool _passwordChanged = false;

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Account Preferences',
            style: TextStyle(
              color: AnsirkColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 12),
          DropdownButtonFormField<String>(
            initialValue: _language,
            decoration: const InputDecoration(
              labelText: 'Language',
              prefixIcon: Icon(Icons.language_outlined),
            ),
            items:
                const [
                      'English',
                      'Telugu',
                      'Hindi',
                      'Malayalam',
                      'Kannada',
                      'Sanskrit',
                    ]
                    .map(
                      (item) =>
                          DropdownMenuItem(value: item, child: Text(item)),
                    )
                    .toList(),
            onChanged: (value) =>
                setState(() => _language = value ?? 'English'),
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: OutlinedButton.icon(
              onPressed: () => setState(() => _passwordChanged = true),
              icon: const Icon(Icons.lock_reset_rounded),
              label: Text(
                _passwordChanged
                    ? 'Password change saved locally'
                    : 'Change Password',
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _SmallLabel extends StatelessWidget {
  final String text;

  const _SmallLabel(this.text);

  @override
  Widget build(BuildContext context) {
    return Text(
      text,
      style: const TextStyle(
        color: AnsirkColors.textSecondary,
        fontSize: 13,
        fontWeight: FontWeight.w900,
      ),
    );
  }
}

class _MutedText extends StatelessWidget {
  final String text;

  const _MutedText(this.text);

  @override
  Widget build(BuildContext context) {
    return Text(
      text,
      style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 13),
    );
  }
}

class _EmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String message;

  const _EmptyState({
    required this.icon,
    required this.title,
    required this.message,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: _cardDecoration(),
      child: Column(
        children: [
          Icon(icon, color: AnsirkColors.textMuted, size: 34),
          const SizedBox(height: 10),
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            message,
            textAlign: TextAlign.center,
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
        ],
      ),
    );
  }
}

class _RouteDot extends StatelessWidget {
  final String label;
  final bool active;

  const _RouteDot({required this.label, required this.active});

  @override
  Widget build(BuildContext context) {
    return Column(
      mainAxisSize: MainAxisSize.min,
      children: [
        Container(
          width: 18,
          height: 18,
          decoration: BoxDecoration(
            color: active ? AnsirkColors.primary : AnsirkColors.textMuted,
            shape: BoxShape.circle,
            border: Border.all(color: Colors.white, width: 3),
          ),
        ),
        const SizedBox(height: 4),
        Text(
          label,
          style: const TextStyle(
            color: AnsirkColors.textSecondary,
            fontSize: 11,
            fontWeight: FontWeight.w800,
          ),
        ),
      ],
    );
  }
}

class _MovingBusDot extends StatefulWidget {
  const _MovingBusDot();

  @override
  State<_MovingBusDot> createState() => _MovingBusDotState();
}

class _MovingBusDotState extends State<_MovingBusDot>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 2),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return AnimatedBuilder(
      animation: _controller,
      builder: (context, child) {
        return Transform.translate(
          offset: Offset(math.sin(_controller.value * math.pi) * 18, 0),
          child: child,
        );
      },
      child: Container(
        width: 42,
        height: 42,
        decoration: BoxDecoration(
          color: AnsirkColors.info,
          borderRadius: BorderRadius.circular(14),
          boxShadow: [
            BoxShadow(
              color: AnsirkColors.info.withValues(alpha: 0.25),
              blurRadius: 16,
              offset: const Offset(0, 8),
            ),
          ],
        ),
        child: const Icon(
          Icons.directions_bus_filled_outlined,
          color: Colors.white,
          size: 24,
        ),
      ),
    );
  }
}

class _RoutePainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = AnsirkColors.primary.withValues(alpha: 0.28)
      ..strokeWidth = 4
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round;
    final path = Path()
      ..moveTo(36, 48)
      ..cubicTo(
        size.width * 0.35,
        32,
        size.width * 0.42,
        size.height * 0.72,
        size.width - 42,
        size.height - 48,
      );
    canvas.drawPath(path, paint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

DateTime? _parseTestDateTime(Object? value) {
  final raw = value?.toString().trim() ?? '';
  if (raw.isEmpty) return null;
  final normalized = raw.contains('T') ? raw : raw.replaceFirst(' ', 'T');
  return DateTime.tryParse(normalized);
}

Duration _durationForTest(Map<String, dynamic> test) {
  final minutes = int.tryParse(test['durationMinutes']?.toString() ?? '');
  if (minutes != null && minutes > 0) return Duration(minutes: minutes);
  final durationText = test['duration']?.toString() ?? '';
  final parsed = int.tryParse(durationText.replaceAll(RegExp(r'[^0-9]'), ''));
  return Duration(minutes: parsed == null || parsed <= 0 ? 20 : parsed);
}

String _formatDuration(Duration value) {
  final minutes = value.inMinutes.remainder(60).toString().padLeft(2, '0');
  final seconds = value.inSeconds.remainder(60).toString().padLeft(2, '0');
  final hours = value.inHours;
  if (hours > 0) return '$hours:$minutes:$seconds';
  return '$minutes:$seconds';
}

String _formatDateTime(DateTime value) {
  return '${value.year}-${value.month.toString().padLeft(2, '0')}-${value.day.toString().padLeft(2, '0')} ${value.hour.toString().padLeft(2, '0')}:${value.minute.toString().padLeft(2, '0')}';
}

String _normalizeAnswer(String value) {
  return value.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), ' ').trim();
}

BoxDecoration _cardDecoration({Color? borderColor}) {
  return BoxDecoration(
    color: AnsirkColors.surface,
    borderRadius: BorderRadius.circular(16),
    border: Border.all(color: borderColor ?? AnsirkColors.border),
  );
}

List<Map<String, dynamic>> _enrichmentResources(Map<String, dynamic> student) {
  final className = StudentDashboardHelpers.classKey(student);
  return [
    {
      'title': className == '4C'
          ? 'Multiplication Table Audio Drill'
          : 'Fractions Visual Revision Pack',
      'subject': 'Mathematics',
      'type': className == '4C' ? 'Audio' : 'PDF',
      'uploadedOn': '2026-06-16',
    },
    {
      'title': 'Vocabulary Builder Practice Video',
      'subject': 'English',
      'type': 'Video',
      'uploadedOn': '2026-06-16',
      'videoId': 'ansirkvocab01',
      'youtubeLink': 'https://youtube.com/watch?v=ansirkvocab01',
    },
  ];
}
