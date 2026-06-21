import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/custom_button.dart';
import '../../../core/widgets/section_header.dart';
import '../../../core/widgets/stat_card.dart';

class ParentStudentHelpers {
  static const days = [
    'Monday',
    'Tuesday',
    'Wednesday',
    'Thursday',
    'Friday',
    'Saturday',
    'Sunday',
  ];

  static String studentId(Map<String, dynamic> child) {
    return child['id']?.toString() ?? child['studentId']?.toString() ?? '';
  }

  static String photoUrl(Map<String, dynamic> child) {
    return child['photoUrl']?.toString() ?? '';
  }

  static String initial(Map<String, dynamic> child) {
    final name = child['name']?.toString() ?? '';
    return name.isEmpty ? 'S' : name.substring(0, 1);
  }

  static String classKey(Map<String, dynamic> child) {
    final rawClass = child['class']?.toString() ?? '';
    if (rawClass.contains(RegExp(r'[A-Z]'))) return rawClass;
    final section = child['section']?.toString() ?? '';
    return '$rawClass$section';
  }

  static String todayKey() {
    return days[(DateTime.now().weekday - 1).clamp(0, 6).toInt()];
  }

  static String todayDate() {
    final now = DateTime.now();
    return '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
  }

  static String displayDate(DateTime date) {
    return '${date.day.toString().padLeft(2, '0')}/${date.month.toString().padLeft(2, '0')}/${date.year}';
  }

  static String busRoute(Map<String, dynamic> child) {
    return child['busRoute']?.toString() ?? 'Route 2';
  }

  static String busStop(Map<String, dynamic> child) {
    final directStop = child['busStop']?.toString();
    if (directStop != null && directStop.isNotEmpty) return directStop;
    final route = busRoute(child);
    if (route == 'Route 4') return 'Banjara Hills Junior Stop 2';
    if (route == 'Route 1') return 'Jubilee Hills Stop 1';
    if (route == 'Route 3') return 'Kondapur Stop 4';
    return 'Banjara Hills Stop 3';
  }

  static List<Map<String, dynamic>> homeworkFor(Map<String, dynamic> child) {
    final className = classKey(child);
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
    final submission = homeworkSubmission(homework, studentId);
    return submission?['status']?.toString() ?? 'Pending';
  }

  static bool isCarryOver(Map<String, dynamic> homework, String status) {
    if (status == 'Done' ||
        status == 'Correct' ||
        status == 'Submitted' ||
        status == 'Forgiven') {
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
    if (status == 'Done' ||
        status == 'Correct' ||
        status == 'Submitted' ||
        status == 'Forgiven') {
      return AnsirkColors.success;
    }
    if (status == 'Not Done') return AnsirkColors.danger;
    return AnsirkColors.warning;
  }

  static List<ParentStudentResult> resultsFor(Map<String, dynamic> child) {
    final id = studentId(child);
    final results = <ParentStudentResult>[];
    for (final exam in DummyData.examResults) {
      final studentResults = exam['studentResults'];
      if (studentResults is! List) continue;
      for (final item in studentResults.whereType<Map>()) {
        if (item['studentId']?.toString() == id) {
          results.add(
            ParentStudentResult(
              exam: exam,
              result: Map<String, dynamic>.from(item),
            ),
          );
        }
      }
    }
    return results;
  }

  static List<ParentAttendanceRow> attendanceRowsFor(
    Map<String, dynamic> child,
  ) {
    final id = studentId(child);
    final rows = <ParentAttendanceRow>[];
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
            ParentAttendanceRow(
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
}

class ParentChildSelectionScreen extends StatelessWidget {
  final Map<String, dynamic> parent;
  final List<Map<String, dynamic>> children;
  final ValueChanged<Map<String, dynamic>> onSelected;
  final VoidCallback onLogout;

  const ParentChildSelectionScreen({
    super.key,
    required this.parent,
    required this.children,
    required this.onSelected,
    required this.onLogout,
  });

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AnsirkColors.background,
      appBar: AppBar(
        title: const Text('Select Child'),
        actions: [
          IconButton(
            tooltip: 'Logout',
            onPressed: onLogout,
            icon: const Icon(Icons.logout_rounded),
          ),
        ],
      ),
      body: SafeArea(
        top: false,
        child: ListView(
          padding: const EdgeInsets.all(16),
          children: [
            SectionHeader(
              title: 'Welcome, ${parent['name'] ?? 'Parent'}',
              subtitle: children.length <= 1
                  ? 'Choose the child profile you want to view'
                  : '${children.length} linked child dashboards. Choose one to continue.',
            ),
            const SizedBox(height: 14),
            if (children.isEmpty)
              const _EmptyState(
                icon: Icons.family_restroom_outlined,
                title: 'No linked child found',
                message: 'Ask school management to link your parent account.',
              )
            else
              ...children.asMap().entries.map(
                (entry) => _ChildSelectCard(
                  child: entry.value,
                  label: 'Child ${entry.key + 1} of ${children.length}',
                  onTap: () => onSelected(entry.value),
                ),
              ),
          ],
        ),
      ),
    );
  }
}

class ParentHomeScreen extends StatelessWidget {
  final Map<String, dynamic> parent;
  final Map<String, dynamic> child;
  final List<Map<String, dynamic>> children;
  final ValueChanged<String> onOpenPage;
  final ValueChanged<Map<String, dynamic>>? onSelectChild;

  const ParentHomeScreen({
    super.key,
    required this.parent,
    required this.child,
    required this.children,
    required this.onOpenPage,
    required this.onSelectChild,
  });

  @override
  Widget build(BuildContext context) {
    final classKey = ParentStudentHelpers.classKey(child);
    final today = ParentStudentHelpers.todayKey();
    final todayPeriods = DummyData.classTimetable[classKey]?[today] ?? const [];
    final homework = ParentStudentHelpers.homeworkFor(child);
    final studentId = ParentStudentHelpers.studentId(child);
    final pendingHomework = homework.where((item) {
      final status = ParentStudentHelpers.homeworkStatus(item, studentId);
      return status == 'Pending' ||
          status == 'Not Done' ||
          ParentStudentHelpers.isCarryOver(item, status);
    }).toList();
    final upcomingTests = DummyData.tests
        .where(
          (item) =>
              item['class']?.toString() == classKey &&
              item['status']?.toString() != 'Completed',
        )
        .toList();
    final rows = ParentStudentHelpers.attendanceRowsFor(child);
    final absentToday = rows.any(
      (row) =>
          row.date == ParentStudentHelpers.todayDate() &&
          row.status == 'Absent',
    );

    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          _ParentHeroCard(
            parent: parent,
            child: child,
            absentToday: absentToday,
          ),
          if (children.length > 1 && onSelectChild != null) ...[
            const SizedBox(height: 12),
            _ParentChildSwitcherPanel(
              currentChild: child,
              children: children,
              onSelected: onSelectChild!,
            ),
          ],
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
                    title: 'Attendance',
                    value: '${_attendancePercentage(child)}%',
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
                  const StatCard(
                    title: 'Bus ETA',
                    value: '18 min',
                    icon: Icons.directions_bus_outlined,
                    color: AnsirkColors.info,
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 20),
          const SectionHeader(
            title: 'Daily Digest',
            subtitle: 'Today timetable, homework, bus, and tests',
          ),
          const SizedBox(height: 10),
          _DigestCard(
            title: "Today's Timetable",
            icon: Icons.calendar_today_outlined,
            actionLabel: 'View',
            onAction: () => onOpenPage('Timetable'),
            child: todayPeriods.isEmpty
                ? const Text(
                    'No periods scheduled today.',
                    style: TextStyle(color: AnsirkColors.textMuted),
                  )
                : Column(
                    children: todayPeriods.take(4).map((period) {
                      return _MiniScheduleRow(period: period);
                    }).toList(),
                  ),
          ),
          _DigestCard(
            title: 'Homework Due',
            icon: Icons.assignment_late_outlined,
            actionLabel: 'Open',
            onAction: () => onOpenPage('Homework'),
            child: pendingHomework.isEmpty
                ? const Text(
                    'No pending homework for today.',
                    style: TextStyle(color: AnsirkColors.textMuted),
                  )
                : Column(
                    children: pendingHomework.take(3).map((item) {
                      final status = ParentStudentHelpers.homeworkStatus(
                        item,
                        studentId,
                      );
                      final isCarry = ParentStudentHelpers.isCarryOver(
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
            title: 'Bus Timing',
            icon: Icons.route_outlined,
            actionLabel: 'Track',
            onAction: () => onOpenPage('Bus'),
            child: _MiniTextRow(
              title:
                  '${ParentStudentHelpers.busRoute(child)} - ${ParentStudentHelpers.busStop(child)}',
              subtitle: 'Morning pickup 7:15 AM - Return ETA 4:18 PM',
              trailing: 'Live',
            ),
          ),
          _DigestCard(
            title: 'Upcoming Tests',
            icon: Icons.upcoming_outlined,
            actionLabel: 'Results',
            onAction: () => onOpenPage('Progress'),
            child: upcomingTests.isEmpty
                ? const Text(
                    'No upcoming tests scheduled.',
                    style: TextStyle(color: AnsirkColors.textMuted),
                  )
                : Column(
                    children: upcomingTests.take(3).map((test) {
                      return _MiniTextRow(
                        title: test['title']?.toString() ?? 'Test',
                        subtitle:
                            '${test['subject']} - ${test['scheduledDate']}',
                        trailing: test['type']?.toString() ?? 'Test',
                      );
                    }).toList(),
                  ),
          ),
          const SizedBox(height: 80),
        ],
      ),
    );
  }

  int _attendancePercentage(Map<String, dynamic> child) {
    final summary = child['attendanceSummary'];
    if (summary is Map) {
      return int.tryParse(summary['percentage']?.toString() ?? '') ?? 0;
    }
    return int.tryParse(child['attendance']?.toString() ?? '') ?? 0;
  }
}

class ParentAttendanceScreen extends StatelessWidget {
  final Map<String, dynamic> child;

  const ParentAttendanceScreen({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    final summary = child['attendanceSummary'] as Map<String, dynamic>? ?? {};
    final rows = ParentStudentHelpers.attendanceRowsFor(child);
    final present =
        summary['present'] ?? rows.where((r) => r.status == 'Present').length;
    final absent =
        summary['absent'] ?? rows.where((r) => r.status == 'Absent').length;
    final late =
        summary['late'] ?? rows.where((r) => r.status == 'Late').length;
    final total = summary['total'] ?? rows.length;
    final percentage = summary['percentage'] ?? 0;
    final subjectGroups = <String, List<ParentAttendanceRow>>{};
    for (final row in rows) {
      subjectGroups.putIfAbsent(row.subject, () => []).add(row);
    }
    final subjects = subjectGroups.keys.toList()..sort();

    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SectionHeader(
            title: 'Attendance',
            subtitle: 'Day-by-day attendance and monthly percentage',
          ),
          const SizedBox(height: 14),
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
                    title: 'Monthly %',
                    value: '$percentage%',
                    icon: Icons.percent_rounded,
                    color: AnsirkColors.success,
                  ),
                  StatCard(
                    title: 'Present',
                    value: '$present',
                    icon: Icons.check_circle_outline,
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
                    value: '$late/$total',
                    icon: Icons.schedule_outlined,
                    color: AnsirkColors.warning,
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 16),
          _MonthBar(percentage: (percentage as num).toDouble()),
          const SizedBox(height: 16),
          const Text(
            'Subject-wise Attendance',
            style: TextStyle(
              color: AnsirkColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 10),
          if (rows.isEmpty)
            const _EmptyState(
              icon: Icons.fact_check_outlined,
              title: 'No attendance records yet',
              message: 'Attendance marked by teachers will appear here.',
            )
          else
            ...subjects.map(
              (subject) => _ParentSubjectAttendanceCard(
                subject: subject,
                rows: subjectGroups[subject] ?? const [],
              ),
            ),
          const SizedBox(height: 80),
        ],
      ),
    );
  }
}

class ParentTimetableScreen extends StatelessWidget {
  final Map<String, dynamic> child;

  const ParentTimetableScreen({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    final classKey = ParentStudentHelpers.classKey(child);
    final schedule = DummyData.classTimetable[classKey] ?? {};
    final today = ParentStudentHelpers.todayKey();

    return DefaultTabController(
      length: ParentStudentHelpers.days.length,
      initialIndex: ParentStudentHelpers.days.indexOf(today).clamp(0, 6),
      child: SafeArea(
        top: false,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Padding(
              padding: EdgeInsets.fromLTRB(16, 16, 16, 10),
              child: SectionHeader(
                title: 'Timetable',
                subtitle: 'Class timetable and academic calendar',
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
                tabs: ParentStudentHelpers.days.map((day) {
                  final isToday = day == today;
                  return Tab(
                    child: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(day.substring(0, 3)),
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
                }).toList(),
              ),
            ),
            Expanded(
              child: TabBarView(
                children: ParentStudentHelpers.days.map((day) {
                  final periods =
                      schedule[day] ?? const <Map<String, String>>[];
                  return ListView(
                    padding: const EdgeInsets.all(16),
                    children: [
                      if (periods.isEmpty)
                        _EmptyState(
                          icon: Icons.weekend_outlined,
                          title: '$day has no classes',
                          message: 'Calendar events are still shown below.',
                        )
                      else
                        ...periods.map((period) {
                          return _TimetablePeriodCard(period: period);
                        }),
                      const SizedBox(height: 12),
                      const Text(
                        'Academic Calendar',
                        style: TextStyle(
                          color: AnsirkColors.textPrimary,
                          fontWeight: FontWeight.w900,
                          fontSize: 16,
                        ),
                      ),
                      const SizedBox(height: 10),
                      ...DummyData.calendarEvents.map(
                        (event) => _CalendarEventCard(event: event),
                      ),
                      const SizedBox(height: 80),
                    ],
                  );
                }).toList(),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class ParentLeaveScreen extends StatefulWidget {
  final Map<String, dynamic> parent;
  final Map<String, dynamic> child;

  const ParentLeaveScreen({
    super.key,
    required this.parent,
    required this.child,
  });

  @override
  State<ParentLeaveScreen> createState() => _ParentLeaveScreenState();
}

class _ParentLeaveScreenState extends State<ParentLeaveScreen> {
  String _type = 'Normal Leave';
  final _fromController = TextEditingController(text: '2026-06-17');
  final _toController = TextEditingController(text: '2026-06-17');
  final _reasonController = TextEditingController();

  @override
  void dispose() {
    _fromController.dispose();
    _toController.dispose();
    _reasonController.dispose();
    super.dispose();
  }

  List<Map<String, dynamic>> get _requests {
    final studentId = ParentStudentHelpers.studentId(widget.child);
    return DummyData.leaveRequests.where((request) {
      if (request['studentId']?.toString() == studentId) return true;
      return request['studentName']?.toString() ==
          widget.child['name']?.toString();
    }).toList();
  }

  void _submitLeave() {
    final reason = _reasonController.text.trim();
    if (reason.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter a reason before submitting.')),
      );
      return;
    }

    final isDeclaration = _type == 'Leave Declaration';
    final request = {
      'id':
          'LR${(DummyData.leaveRequests.length + 1).toString().padLeft(3, '0')}',
      'studentId': ParentStudentHelpers.studentId(widget.child),
      'studentName': widget.child['name']?.toString() ?? '',
      'rollNumber': widget.child['rollNumber']?.toString() ?? '',
      'class': ParentStudentHelpers.classKey(widget.child),
      'fromDate': _fromController.text.trim(),
      'toDate': _toController.text.trim(),
      'reason': reason,
      'type': isDeclaration
          ? 'Declaration'
          : _type == 'Urgent Leave'
          ? 'Urgent'
          : 'Normal',
      'status': isDeclaration ? 'Acknowledged' : 'Pending',
      'appliedOn': ParentStudentHelpers.todayDate(),
      'parentName': widget.parent['name']?.toString() ?? 'Parent',
      'parentContact': _parentContact(widget.child),
      'reviewNote': isDeclaration ? 'Parent declaration recorded' : '',
    };

    setState(() {
      DummyData.leaveRequests.insert(0, request);
      _reasonController.clear();
    });

    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          isDeclaration
              ? 'Leave declaration recorded.'
              : 'Leave request sent to class teacher.',
        ),
      ),
    );
  }

  String _parentContact(Map<String, dynamic> child) {
    final father = child['father'];
    if (father is Map && father['contact'] != null) {
      return father['contact'].toString();
    }
    return '+91 98765 43210';
  }

  @override
  Widget build(BuildContext context) {
    final isDeclaration = _type == 'Leave Declaration';
    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SectionHeader(
            title: 'Leave Application',
            subtitle: 'Normal, urgent, and declaration leave types',
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: _cardDecoration(),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Create Leave',
                  style: TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                  ),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: _type,
                  dropdownColor: AnsirkColors.surface,
                  decoration: const InputDecoration(labelText: 'Leave type'),
                  items:
                      const [
                            'Normal Leave',
                            'Urgent Leave',
                            'Leave Declaration',
                          ]
                          .map(
                            (item) => DropdownMenuItem(
                              value: item,
                              child: Text(item),
                            ),
                          )
                          .toList(),
                  onChanged: (value) {
                    if (value == null) return;
                    setState(() => _type = value);
                  },
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _fromController,
                        decoration: const InputDecoration(labelText: 'From'),
                      ),
                    ),
                    const SizedBox(width: 10),
                    Expanded(
                      child: TextField(
                        controller: _toController,
                        decoration: const InputDecoration(labelText: 'To'),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _reasonController,
                  minLines: 3,
                  maxLines: 5,
                  decoration: const InputDecoration(labelText: 'Reason'),
                ),
                const SizedBox(height: 10),
                Container(
                  padding: const EdgeInsets.all(12),
                  decoration: BoxDecoration(
                    color: isDeclaration
                        ? AnsirkColors.infoBg
                        : AnsirkColors.primaryBg,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(
                      color:
                          (isDeclaration
                                  ? AnsirkColors.info
                                  : AnsirkColors.primary)
                              .withValues(alpha: 0.25),
                    ),
                  ),
                  child: Text(
                    isDeclaration
                        ? 'Declaration informs the school only. It does not need class teacher approval.'
                        : 'This request goes to the class teacher. Approval or rejection will appear here.',
                    style: TextStyle(
                      color: isDeclaration
                          ? AnsirkColors.info
                          : AnsirkColors.primary,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
                const SizedBox(height: 14),
                SizedBox(
                  width: double.infinity,
                  child: CustomButton(
                    label: isDeclaration
                        ? 'Submit Declaration'
                        : 'Send Request',
                    icon: Icons.send_outlined,
                    onPressed: _submitLeave,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 18),
          const Text(
            'Leave History',
            style: TextStyle(
              color: AnsirkColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 10),
          if (_requests.isEmpty)
            const _EmptyState(
              icon: Icons.event_available_outlined,
              title: 'No leave history',
              message: 'Submitted leave requests will be shown here.',
            )
          else
            ..._requests.map((request) => _ParentLeaveCard(request: request)),
          const SizedBox(height: 80),
        ],
      ),
    );
  }
}

class ParentProgressScreen extends StatelessWidget {
  final Map<String, dynamic> child;

  const ParentProgressScreen({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    final results = ParentStudentHelpers.resultsFor(child);
    final analytics = _subjectAnalytics(results);
    final performance =
        child['overallPerformance'] as Map<String, dynamic>? ?? {};
    final strong = (performance['strongSubjects'] as List<dynamic>? ?? [])
        .map((item) => item.toString())
        .toList();
    final weak = (performance['weakSubjects'] as List<dynamic>? ?? [])
        .map((item) => item.toString())
        .toList();
    final topicInsights = _topicInsightsFor(
      classKey: ParentStudentHelpers.classKey(child),
      strongSubjects: strong,
      weakSubjects: weak,
      subjectAverages: analytics,
    );

    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SectionHeader(
            title: 'Progress & Results',
            subtitle: 'Exam results, subject analytics, and topic insights',
          ),
          const SizedBox(height: 14),
          LayoutBuilder(
            builder: (context, constraints) {
              final crossAxisCount = constraints.maxWidth > 700 ? 3 : 1;
              return GridView.count(
                crossAxisCount: crossAxisCount,
                childAspectRatio: constraints.maxWidth > 700 ? 1.8 : 3.3,
                crossAxisSpacing: 10,
                mainAxisSpacing: 10,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                children: [
                  StatCard(
                    title: 'Average Score',
                    value: '${performance['averageScore'] ?? 0}%',
                    icon: Icons.trending_up_outlined,
                    color: AnsirkColors.primary,
                  ),
                  StatCard(
                    title: 'Strong Subjects',
                    value: '${strong.length}',
                    icon: Icons.star_outline_rounded,
                    color: AnsirkColors.success,
                  ),
                  StatCard(
                    title: 'Needs Support',
                    value: '${weak.length}',
                    icon: Icons.support_outlined,
                    color: weak.isEmpty
                        ? AnsirkColors.success
                        : AnsirkColors.warning,
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 16),
          _InsightPanel(strong: strong, weak: weak),
          const SizedBox(height: 16),
          _TopicChapterFocusSection(insights: topicInsights),
          const SizedBox(height: 16),
          const Text(
            'Subject Analytics',
            style: TextStyle(
              color: AnsirkColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 10),
          if (analytics.isEmpty)
            const _EmptyState(
              icon: Icons.analytics_outlined,
              title: 'No analytics yet',
              message: 'Exam uploads will build subject-wise analytics.',
            )
          else
            ...analytics.entries.map(
              (entry) => _SubjectAnalyticsCard(
                subject: entry.key,
                average: entry.value,
                isWeak: weak.contains(entry.key),
                isStrong: strong.contains(entry.key),
              ),
            ),
          const SizedBox(height: 16),
          const Text(
            'Exam Results',
            style: TextStyle(
              color: AnsirkColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 10),
          if (results.isEmpty)
            const _EmptyState(
              icon: Icons.receipt_long_outlined,
              title: 'No results uploaded',
              message: 'Locked teacher-uploaded results will appear here.',
            )
          else
            ...results.map((result) => _ResultCard(result: result)),
          const SizedBox(height: 80),
        ],
      ),
    );
  }

  Map<String, double> _subjectAnalytics(List<ParentStudentResult> results) {
    final totals = <String, List<double>>{};
    for (final result in results) {
      final subject = result.exam['subject']?.toString() ?? 'Subject';
      final obtained =
          double.tryParse(result.result['marksObtained']?.toString() ?? '') ??
          0;
      final max =
          double.tryParse(result.result['maxMarks']?.toString() ?? '') ?? 0;
      if (max <= 0) continue;
      totals.putIfAbsent(subject, () => []).add(obtained / max * 100);
    }
    return totals.map((subject, values) {
      final average = values.reduce((a, b) => a + b) / values.length;
      return MapEntry(subject, average);
    });
  }

  List<_SubjectTopicInsight> _topicInsightsFor({
    required String classKey,
    required List<String> strongSubjects,
    required List<String> weakSubjects,
    required Map<String, double> subjectAverages,
  }) {
    final strong = strongSubjects.toSet();
    final weak = weakSubjects.toSet();
    final data = classKey.startsWith('4')
        ? _grade4TopicInsights
        : _grade7TopicInsights;

    return data.map((item) {
      final average = subjectAverages[item.subject];
      final subjectIsStrong = strong.contains(item.subject);
      final subjectIsWeak = weak.contains(item.subject);
      return item.copyWith(
        average: average,
        subjectStatus: subjectIsWeak
            ? _TopicSubjectStatus.needsSupport
            : subjectIsStrong
            ? _TopicSubjectStatus.strong
            : _TopicSubjectStatus.building,
      );
    }).toList();
  }

  static const _grade7TopicInsights = [
    _SubjectTopicInsight(
      subject: 'Mathematics',
      studied: [
        'Fractions',
        'Decimals',
        'Integers',
        'Algebra Basics',
        'Geometry Lines and Angles',
      ],
      completed: ['Fractions', 'Decimals', 'Integers'],
      strongTopics: ['Decimals', 'Integers operations'],
      weakTopics: [
        'Fraction word problems',
        'LCM based fraction addition',
        'Algebra variable expressions',
      ],
    ),
    _SubjectTopicInsight(
      subject: 'English',
      studied: [
        'Reading Comprehension',
        'Grammar Tenses',
        'Letter Writing',
        'Prose: The Tiny Teacher',
      ],
      completed: [
        'Reading Comprehension',
        'Letter Writing',
        'Prose: The Tiny Teacher',
      ],
      strongTopics: ['Vocabulary', 'Reading comprehension'],
      weakTopics: ['Past perfect tense', 'Long answer framing'],
    ),
    _SubjectTopicInsight(
      subject: 'Science',
      studied: [
        'Nutrition in Plants',
        'Heat',
        'Acids, Bases and Salts',
        'Physical and Chemical Changes',
      ],
      completed: ['Nutrition in Plants', 'Heat'],
      strongTopics: ['Nutrition diagrams', 'Acids and bases examples'],
      weakTopics: ['Heat transfer diagrams'],
    ),
    _SubjectTopicInsight(
      subject: 'Telugu',
      studied: ['Poem Recitation', 'Padyam Meaning', 'Grammar Sandhi'],
      completed: ['Poem Recitation', 'Padyam Meaning'],
      strongTopics: ['Poem recitation'],
      weakTopics: ['Sandhi identification'],
    ),
    _SubjectTopicInsight(
      subject: 'Social',
      studied: [
        'Indian Constitution',
        'Maps and Directions',
        'Medieval Kingdoms',
      ],
      completed: ['Indian Constitution', 'Maps and Directions'],
      strongTopics: ['Civics definitions'],
      weakTopics: ['Map marking accuracy'],
    ),
    _SubjectTopicInsight(
      subject: 'Hindi',
      studied: ['Vyakaran', 'Patra Lekhan', 'Kavita Path'],
      completed: ['Patra Lekhan', 'Kavita Path'],
      strongTopics: ['Reading fluency'],
      weakTopics: ['Vyakaran gender agreement'],
    ),
  ];

  static const _grade4TopicInsights = [
    _SubjectTopicInsight(
      subject: 'Mathematics',
      studied: [
        'Multiplication Tables',
        'Division Basics',
        'Money',
        'Time',
        'Shapes and Patterns',
      ],
      completed: ['Multiplication Tables', 'Money', 'Shapes and Patterns'],
      strongTopics: ['Money word problems', 'Shape identification'],
      weakTopics: ['Tables 8 to 12 speed', 'Division with remainder'],
    ),
    _SubjectTopicInsight(
      subject: 'English',
      studied: [
        'Reading Fluency',
        'Simple Past Tense',
        'Picture Composition',
        'Poem Recitation',
      ],
      completed: ['Reading Fluency', 'Poem Recitation'],
      strongTopics: ['Reading aloud', 'Vocabulary recall'],
      weakTopics: ['Picture composition sequencing'],
    ),
    _SubjectTopicInsight(
      subject: 'Environmental Studies',
      studied: [
        'Plants Around Us',
        'Water Sources',
        'Healthy Food',
        'Our Neighbourhood',
      ],
      completed: ['Plants Around Us', 'Healthy Food'],
      strongTopics: ['Plant parts', 'Healthy food groups'],
      weakTopics: ['Water conservation examples'],
    ),
    _SubjectTopicInsight(
      subject: 'Telugu',
      studied: ['Akshara Writing', 'Small Poems', 'Simple Sentences'],
      completed: ['Akshara Writing', 'Small Poems'],
      strongTopics: ['Poem recitation'],
      weakTopics: ['Sentence formation'],
    ),
    _SubjectTopicInsight(
      subject: 'Hindi',
      studied: ['Varnamala Revision', 'Short Words', 'Simple Poem'],
      completed: ['Varnamala Revision', 'Simple Poem'],
      strongTopics: ['Poem reading'],
      weakTopics: ['Matra usage'],
    ),
  ];
}

class ParentHomeworkScreen extends StatelessWidget {
  final Map<String, dynamic> child;

  const ParentHomeworkScreen({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    final homework = ParentStudentHelpers.homeworkFor(child);
    final studentId = ParentStudentHelpers.studentId(child);
    final pending = homework.where((item) {
      final status = ParentStudentHelpers.homeworkStatus(item, studentId);
      return status == 'Pending' ||
          status == 'Not Done' ||
          ParentStudentHelpers.isCarryOver(item, status);
    }).length;

    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SectionHeader(
            title: 'Homework',
            subtitle: '$pending pending or carried-over assignments',
          ),
          const SizedBox(height: 14),
          if (homework.isEmpty)
            const _EmptyState(
              icon: Icons.assignment_outlined,
              title: 'No homework assigned',
              message: 'Teacher-assigned homework will appear here.',
            )
          else
            ...homework.map(
              (item) =>
                  _ParentHomeworkCard(homework: item, studentId: studentId),
            ),
          const SizedBox(height: 80),
        ],
      ),
    );
  }
}

class ParentFeesScreen extends StatefulWidget {
  final Map<String, dynamic> parent;
  final Map<String, dynamic> child;

  const ParentFeesScreen({
    super.key,
    required this.parent,
    required this.child,
  });

  @override
  State<ParentFeesScreen> createState() => _ParentFeesScreenState();
}

class _ParentFeesScreenState extends State<ParentFeesScreen> {
  late final List<Map<String, dynamic>> _fees = [
    {
      'id': 'FEE001',
      'title': 'Tuition Fee - Term 1',
      'amount': 24000,
      'paid': 16000,
      'dueDate': '2026-06-30',
      'status': 'Partially Paid',
      'receipt': 'RCP-T1-001',
    },
    {
      'id': 'FEE002',
      'title': 'Annual Day Event Fee',
      'amount': 1500,
      'paid': 0,
      'dueDate': '2026-06-20',
      'status': 'Pending',
      'receipt': '',
    },
    {
      'id': 'FEE003',
      'title': 'Library and Activity Fee',
      'amount': 2200,
      'paid': 2200,
      'dueDate': '2026-05-15',
      'status': 'Paid',
      'receipt': 'RCP-LIB-004',
    },
  ];

  @override
  Widget build(BuildContext context) {
    final total = _fees.fold<int>(0, (sum, fee) => sum + fee['amount'] as int);
    final paid = _fees.fold<int>(0, (sum, fee) => sum + fee['paid'] as int);
    final pending = total - paid;

    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SectionHeader(
            title: 'Fees',
            subtitle: 'Paid, pending, dummy Razorpay payment and receipts',
          ),
          const SizedBox(height: 14),
          LayoutBuilder(
            builder: (context, constraints) {
              final crossAxisCount = constraints.maxWidth > 700 ? 3 : 1;
              return GridView.count(
                crossAxisCount: crossAxisCount,
                childAspectRatio: constraints.maxWidth > 700 ? 1.8 : 3.3,
                crossAxisSpacing: 10,
                mainAxisSpacing: 10,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                children: [
                  StatCard(
                    title: 'Total Fees',
                    value: 'Rs. $total',
                    icon: Icons.account_balance_wallet_outlined,
                  ),
                  StatCard(
                    title: 'Paid',
                    value: 'Rs. $paid',
                    icon: Icons.check_circle_outline,
                    color: AnsirkColors.success,
                  ),
                  StatCard(
                    title: 'Pending',
                    value: 'Rs. $pending',
                    icon: Icons.pending_actions_outlined,
                    color: pending == 0
                        ? AnsirkColors.success
                        : AnsirkColors.warning,
                  ),
                ],
              );
            },
          ),
          const SizedBox(height: 16),
          ..._fees.map(
            (fee) =>
                _FeeCard(fee: fee, onPay: _payFee, onDownload: _showReceipt),
          ),
          const SizedBox(height: 80),
        ],
      ),
    );
  }

  void _payFee(Map<String, dynamic> fee) {
    final balance = (fee['amount'] as int) - (fee['paid'] as int);
    if (balance <= 0) return;
    setState(() {
      fee['paid'] = fee['amount'];
      fee['status'] = 'Paid';
      fee['receipt'] =
          'RCP-${DateTime.now().millisecondsSinceEpoch.toString().substring(7)}';
    });
    _showReceipt(fee, paidNow: balance);
  }

  void _showReceipt(Map<String, dynamic> fee, {int? paidNow}) {
    showDialog<void>(
      context: context,
      builder: (context) => AlertDialog(
        backgroundColor: AnsirkColors.surface,
        title: const Text('Payment Receipt'),
        content: _ReceiptView(
          parent: widget.parent,
          child: widget.child,
          fee: fee,
          paidNow: paidNow,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.pop(context),
            child: const Text('Close'),
          ),
        ],
      ),
    );
  }
}

class ParentBusTrackingScreen extends StatefulWidget {
  final Map<String, dynamic> child;

  const ParentBusTrackingScreen({super.key, required this.child});

  @override
  State<ParentBusTrackingScreen> createState() =>
      _ParentBusTrackingScreenState();
}

class _ParentBusTrackingScreenState extends State<ParentBusTrackingScreen>
    with SingleTickerProviderStateMixin {
  late final AnimationController _controller;

  @override
  void initState() {
    super.initState();
    _controller = AnimationController(
      vsync: this,
      duration: const Duration(seconds: 7),
    )..repeat(reverse: true);
  }

  @override
  void dispose() {
    _controller.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final route = ParentStudentHelpers.busRoute(widget.child);
    final childStop = ParentStudentHelpers.busStop(widget.child);
    final stops = [
      'Sri Vidya School',
      'Jubilee Hills Checkpoint',
      route == 'Route 4'
          ? 'Banjara Hills Junior Stop 1'
          : 'Banjara Hills Stop 1',
      childStop,
      'Madhapur Junction',
    ];

    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SectionHeader(
            title: 'Bus Tracking',
            subtitle: 'Google Maps styled live tracking placeholder',
          ),
          const SizedBox(height: 14),
          _LiveBusMap(controller: _controller),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: _cardDecoration(),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        '$route - $childStop',
                        style: const TextStyle(
                          color: AnsirkColors.textPrimary,
                          fontSize: 16,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                    ),
                    const BadgeChip(
                      label: 'Live',
                      color: AnsirkColors.success,
                      icon: Icons.sensors_outlined,
                    ),
                  ],
                ),
                const SizedBox(height: 8),
                const Text(
                  'Driver: Ramesh | Phone: +91 90000 22441 | ETA: 18 minutes',
                  style: TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
                ),
                const SizedBox(height: 16),
                ...stops.asMap().entries.map((entry) {
                  final reached = entry.key < 3;
                  final isChildStop = entry.value == childStop;
                  return _RouteStopRow(
                    stop: entry.value,
                    reached: reached,
                    isChildStop: isChildStop,
                  );
                }),
              ],
            ),
          ),
          const SizedBox(height: 80),
        ],
      ),
    );
  }
}

class ParentGalleryScreen extends StatelessWidget {
  final Map<String, dynamic> child;

  const ParentGalleryScreen({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    final classKey = ParentStudentHelpers.classKey(child);
    final items = DummyData.galleryItems.where((item) {
      final tag = item['class']?.toString() ?? '';
      return tag == 'common' || tag == classKey;
    }).toList();

    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          SectionHeader(
            title: 'Gallery',
            subtitle: 'Common school media and Class $classKey uploads',
          ),
          const SizedBox(height: 14),
          if (items.isEmpty)
            const _EmptyState(
              icon: Icons.photo_library_outlined,
              title: 'No gallery media',
              message: 'Filtered school media will appear here.',
            )
          else
            LayoutBuilder(
              builder: (context, constraints) {
                final crossAxisCount = constraints.maxWidth > 800 ? 3 : 2;
                return GridView.count(
                  crossAxisCount: crossAxisCount,
                  childAspectRatio: 1.05,
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  children: items
                      .map((item) => _GalleryTile(item: item))
                      .toList(),
                );
              },
            ),
          const SizedBox(height: 80),
        ],
      ),
    );
  }
}

class ParentNotificationsScreen extends StatelessWidget {
  final Map<String, dynamic> parent;
  final Map<String, dynamic> child;

  const ParentNotificationsScreen({
    super.key,
    required this.parent,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    final classKey = ParentStudentHelpers.classKey(child);
    final notifications = DummyData.sentNotifications.where((item) {
      final target = item['sentTo']?.toString() ?? '';
      return target.contains(classKey) || target.contains('Parents');
    }).toList();

    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SectionHeader(
            title: 'Notifications',
            subtitle: 'Messages from management and teachers',
          ),
          const SizedBox(height: 14),
          if (notifications.isEmpty)
            const _EmptyState(
              icon: Icons.notifications_none_outlined,
              title: 'No notifications',
              message: 'School messages will appear here.',
            )
          else
            ...notifications.map(
              (item) => _NotificationParentCard(
                notification: item,
                onWhatsApp: () => _showWhatsAppSnack(context),
              ),
            ),
          const SizedBox(height: 80),
        ],
      ),
    );
  }

  void _showWhatsAppSnack(BuildContext context) {
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(content: Text('Dummy WhatsApp link: wa.me/91980112345')),
    );
  }
}

class ParentContactsScreen extends StatelessWidget {
  final Map<String, dynamic> parent;
  final Map<String, dynamic> child;

  const ParentContactsScreen({
    super.key,
    required this.parent,
    required this.child,
  });

  @override
  Widget build(BuildContext context) {
    final contacts = _buildContacts();
    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SectionHeader(
            title: 'Contacts',
            subtitle:
                'Class teachers, subject teachers, in-charge and principal',
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AnsirkColors.primaryBg,
              borderRadius: BorderRadius.circular(14),
              border: Border.all(
                color: AnsirkColors.primary.withValues(alpha: 0.25),
              ),
            ),
            child: const Row(
              children: [
                Icon(Icons.chat_outlined, color: AnsirkColors.primary),
                SizedBox(width: 10),
                Expanded(
                  child: Text(
                    'Tap WhatsApp to open a prefilled message for that faculty contact.',
                    style: TextStyle(
                      color: AnsirkColors.primary,
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          ...contacts.map(
            (contact) => _FacultyContactCard(
              contact: contact,
              parent: parent,
              child: child,
              onWhatsApp: () => _openWhatsApp(context, contact),
            ),
          ),
          const SizedBox(height: 80),
        ],
      ),
    );
  }

  List<ParentFacultyContact> _buildContacts() {
    final contacts = <ParentFacultyContact>[];
    final seen = <String>{};

    void addContact(ParentFacultyContact contact) {
      final key = '${contact.role}|${contact.subject}|${contact.name}';
      if (seen.contains(key)) return;
      seen.add(key);
      contacts.add(contact);
    }

    final principal = DummyData.demoTeachers
        .where((teacher) => teacher.role == TeacherRole.principal)
        .firstOrNull;
    if (principal != null) {
      addContact(
        ParentFacultyContact(
          name: principal.name,
          role: 'Principal / School In-charge',
          subject: 'School leadership',
          phone: principal.contact,
          email: principal.email,
          icon: Icons.admin_panel_settings_outlined,
          color: AnsirkColors.violet,
        ),
      );
    }

    final classKey = ParentStudentHelpers.classKey(child);
    final classTeacher = DummyData.demoTeachers
        .where((teacher) => teacher.classTeacherOf == classKey)
        .firstOrNull;
    if (classTeacher != null) {
      addContact(
        ParentFacultyContact(
          name: classTeacher.name,
          role: 'Class Teacher',
          subject: 'Class $classKey coordination',
          phone: classTeacher.contact,
          email: classTeacher.email,
          icon: Icons.assignment_ind_outlined,
          color: AnsirkColors.success,
        ),
      );
    }

    final year = classKey.replaceAll(RegExp(r'[^0-9]'), '');
    final yearInCharge = DummyData.demoTeachers
        .where(
          (teacher) =>
              teacher.role == TeacherRole.yearInCharge &&
              (teacher.yearInChargeOf == null ||
                  teacher.yearInChargeOf == year),
        )
        .firstOrNull;
    if (yearInCharge != null) {
      addContact(
        ParentFacultyContact(
          name: yearInCharge.name,
          role: 'Year In-charge',
          subject: 'Grade $year support',
          phone: yearInCharge.contact,
          email: yearInCharge.email,
          icon: Icons.supervisor_account_outlined,
          color: AnsirkColors.info,
        ),
      );
    } else if (principal != null) {
      addContact(
        ParentFacultyContact(
          name: principal.name,
          role: 'Year In-charge',
          subject: 'Grade $year escalation',
          phone: principal.contact,
          email: principal.email,
          icon: Icons.supervisor_account_outlined,
          color: AnsirkColors.info,
        ),
      );
    }

    final subjectTeachers = _subjectTeachersForClass(classKey);
    for (final entry in subjectTeachers.entries) {
      final subject = entry.key;
      final teacherData = entry.value;
      final teacherName = teacherData['teacher'] ?? 'Faculty';
      final teacherId = teacherData['teacherId'] ?? '';
      final teacher = DummyData.demoTeachers
          .where(
            (item) => item.employeeId == teacherId || item.name == teacherName,
          )
          .firstOrNull;
      final role = classTeacher?.name == teacherName
          ? 'Class Teacher / Subject Teacher'
          : 'Subject Teacher';
      addContact(
        ParentFacultyContact(
          name: teacher?.name ?? teacherName,
          role: role,
          subject: subject,
          phone: teacher?.contact ?? _fallbackPhoneForSubject(subject),
          email: teacher?.email ?? _fallbackEmailForName(teacherName),
          icon: Icons.menu_book_outlined,
          color: _subjectColor(subject),
        ),
      );
    }

    return contacts;
  }

  Map<String, Map<String, String>> _subjectTeachersForClass(String classKey) {
    final schedule = DummyData.classTimetable[classKey] ?? {};
    final subjects = <String, Map<String, String>>{};
    for (final dayPeriods in schedule.values) {
      for (final period in dayPeriods) {
        final subject = period['subject'] ?? '';
        if (subject.isEmpty || subject == 'Break' || subject == 'Lunch') {
          continue;
        }
        subjects.putIfAbsent(subject, () => period);
      }
    }
    return subjects;
  }

  String _fallbackPhoneForSubject(String subject) {
    const phones = {
      'Science': '+91 90000 33110',
      'Telugu': '+91 90000 33111',
      'Social': '+91 90000 33112',
      'Hindi': '+91 90000 33113',
      'Computer': '+91 90000 33114',
    };
    return phones[subject] ?? '+91 90000 33000';
  }

  String _fallbackEmailForName(String name) {
    final slug = name
        .toLowerCase()
        .replaceAll(RegExp(r'[^a-z0-9]+'), '.')
        .replaceAll(RegExp(r'^\.|\.$'), '');
    return '$slug@srividya.edu';
  }

  Color _subjectColor(String subject) {
    if (subject == 'Mathematics') return AnsirkColors.primary;
    if (subject == 'English') return AnsirkColors.violet;
    if (subject == 'Science') return AnsirkColors.success;
    if (subject == 'Hindi' || subject == 'Telugu') return AnsirkColors.warning;
    return AnsirkColors.info;
  }

  Future<void> _openWhatsApp(
    BuildContext context,
    ParentFacultyContact contact,
  ) async {
    final phone = contact.phone.replaceAll(RegExp(r'[^0-9]'), '');
    final message =
        'Hello ${contact.name}, I am ${parent['name'] ?? 'a parent'}, parent of ${child['name']} '
        '(Class ${ParentStudentHelpers.classKey(child)}, Roll ${child['rollNumber'] ?? '-'}). '
        'I would like to discuss ${contact.subject}.';
    final uri = Uri.parse(
      'https://wa.me/$phone?text=${Uri.encodeComponent(message)}',
    );

    final launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
    if (launched || !context.mounted) return;

    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text('WhatsApp link ready: $uri')));
  }
}

class ParentAchievementsScreen extends StatelessWidget {
  final Map<String, dynamic> child;

  const ParentAchievementsScreen({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    final classKey = ParentStudentHelpers.classKey(child);
    final achievements = DummyData.achievements.where((item) {
      if (item['studentName']?.toString() == child['name']?.toString()) {
        return true;
      }
      return '${item['class']}${item['section'] ?? ''}' == classKey;
    }).toList();

    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SectionHeader(
            title: 'Achievements',
            subtitle: 'Certificates and recognitions uploaded by school',
          ),
          const SizedBox(height: 14),
          if (achievements.isEmpty)
            const _EmptyState(
              icon: Icons.emoji_events_outlined,
              title: 'No achievements yet',
              message: 'Certificates uploaded for your child will appear here.',
            )
          else
            ...achievements.map(
              (item) => _AchievementCertificateCard(achievement: item),
            ),
          const SizedBox(height: 80),
        ],
      ),
    );
  }
}

class ParentDigitalDiaryScreen extends StatefulWidget {
  final Map<String, dynamic> child;

  const ParentDigitalDiaryScreen({super.key, required this.child});

  @override
  State<ParentDigitalDiaryScreen> createState() =>
      _ParentDigitalDiaryScreenState();
}

class _ParentDigitalDiaryScreenState extends State<ParentDigitalDiaryScreen> {
  final Set<String> _acknowledged = {};

  List<Map<String, String>> get _entries {
    return [
      {
        'id': 'D001',
        'title': 'Mathematics Revision Note',
        'message':
            'Please ensure Exercise 4.2 is revised before the next class.',
        'teacher': 'Kavitha Sharma',
        'date': '2026-06-16',
      },
      {
        'id': 'D002',
        'title': 'Annual Day Practice Circular',
        'message':
            'Annual Day practice begins this week. Students should bring water bottles.',
        'teacher': 'Management',
        'date': '2026-06-15',
      },
      {
        'id': 'D003',
        'title': 'English Reading Reminder',
        'message':
            'Read the assigned prose chapter aloud for fluency practice.',
        'teacher': 'Meena Rao',
        'date': '2026-06-14',
      },
    ];
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SectionHeader(
            title: 'Digital Diary',
            subtitle: 'Read circulars and acknowledge with one tap',
          ),
          const SizedBox(height: 14),
          ..._entries.map(
            (entry) => _DiaryCard(
              entry: entry,
              acknowledged: _acknowledged.contains(entry['id']),
              onAcknowledge: () {
                setState(() => _acknowledged.add(entry['id']!));
              },
            ),
          ),
          const SizedBox(height: 80),
        ],
      ),
    );
  }
}

class ParentCareerGuidanceScreen extends StatelessWidget {
  final Map<String, dynamic> child;

  const ParentCareerGuidanceScreen({super.key, required this.child});

  @override
  Widget build(BuildContext context) {
    final classKey = ParentStudentHelpers.classKey(child);
    final grade = int.tryParse(classKey.replaceAll(RegExp(r'[^0-9]'), '')) ?? 0;
    const highestGrade = 10;
    final fullReportUnlocked = grade >= highestGrade;
    final performance =
        child['overallPerformance'] as Map<String, dynamic>? ?? {};
    final strong = (performance['strongSubjects'] as List<dynamic>? ?? [])
        .map((item) => item.toString())
        .toSet();
    final weak = (performance['weakSubjects'] as List<dynamic>? ?? [])
        .map((item) => item.toString())
        .toSet();
    final topicInsights = classKey.startsWith('4')
        ? ParentProgressScreen._grade4TopicInsights
        : ParentProgressScreen._grade7TopicInsights;
    final childId = ParentStudentHelpers.studentId(child);
    final achievements = DummyData.achievements
        .where((item) => item['studentId']?.toString() == childId)
        .toList();
    final results = ParentStudentHelpers.resultsFor(child);

    const careers = [
      ParentCareerOption(
        'Science Research',
        'Science',
        Icons.science_outlined,
        secondarySubjects: ['Mathematics'],
        skills: ['Observation', 'Experiment thinking', 'Diagrams'],
      ),
      ParentCareerOption(
        'Mathematics and Data',
        'Mathematics',
        Icons.functions,
        secondarySubjects: ['Computer Science'],
        skills: ['Patterns', 'Numbers', 'Logical reasoning'],
      ),
      ParentCareerOption(
        'Language and Writing',
        'English',
        Icons.edit_note_outlined,
        secondarySubjects: ['Telugu', 'Hindi', 'Sanskrit'],
        skills: ['Reading', 'Expression', 'Vocabulary'],
      ),
      ParentCareerOption(
        'Public Services',
        'Social Studies',
        Icons.account_balance_outlined,
        secondarySubjects: ['English'],
        skills: ['Civics', 'Communication', 'Decision making'],
      ),
      ParentCareerOption(
        'Design and Arts',
        'Art',
        Icons.palette_outlined,
        secondarySubjects: ['English', 'Computer Science'],
        skills: ['Creativity', 'Presentation', 'Visual thinking'],
      ),
      ParentCareerOption(
        'Sports and Fitness',
        'Physical Education',
        Icons.sports_cricket_outlined,
        skills: ['Discipline', 'Fitness', 'Competition'],
      ),
      ParentCareerOption(
        'Technology and Robotics',
        'Computer Science',
        Icons.memory_outlined,
        secondarySubjects: ['Mathematics', 'Science'],
        skills: ['Logic', 'Problem solving', 'Building'],
      ),
      ParentCareerOption(
        'Business and Finance',
        'Mathematics',
        Icons.business_center_outlined,
        secondarySubjects: ['English', 'Social Studies'],
        skills: ['Numbers', 'Planning', 'Communication'],
      ),
      ParentCareerOption(
        'Healthcare',
        'Science',
        Icons.health_and_safety_outlined,
        secondarySubjects: ['English'],
        skills: ['Biology basics', 'Care', 'Observation'],
      ),
      ParentCareerOption(
        'Teaching and Mentoring',
        'English',
        Icons.school_outlined,
        secondarySubjects: ['Science', 'Mathematics'],
        skills: ['Explanation', 'Patience', 'Subject clarity'],
      ),
    ];
    final rankedCareers = careers.map((career) {
      final score = _parentCareerScore(
        career: career,
        strong: strong,
        weak: weak,
        insights: topicInsights,
        achievements: achievements,
        results: results,
      );
      return (career: career, score: score);
    }).toList()..sort((a, b) => b.score.compareTo(a.score));

    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SectionHeader(
            title: 'Career Guidance',
            subtitle:
                'Broad options now, narrowed by results, achievements, and topic strength',
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: fullReportUnlocked
                  ? AnsirkColors.successBg
                  : AnsirkColors.warningBg,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color:
                    (fullReportUnlocked
                            ? AnsirkColors.success
                            : AnsirkColors.warning)
                        .withValues(alpha: 0.28),
              ),
            ),
            child: Row(
              children: [
                Icon(
                  fullReportUnlocked
                      ? Icons.auto_awesome_outlined
                      : Icons.lock_clock_outlined,
                  color: fullReportUnlocked
                      ? AnsirkColors.success
                      : AnsirkColors.warning,
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(
                    fullReportUnlocked
                        ? 'Full Gemini career suitability report is unlocked for highest grade students.'
                        : 'AI report unlocks in Grade $highestGrade. For now, all paths stay visible and are ranked from available school data.',
                    style: TextStyle(
                      color: fullReportUnlocked
                          ? AnsirkColors.success
                          : AnsirkColors.warning,
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          ...rankedCareers.map((entry) {
            final career = entry.career;
            final score = entry.score;
            final aligned =
                strong.contains(career.subject) ||
                career.secondarySubjects.any(strong.contains);
            return _CareerCard(
              career: career,
              unlocked: fullReportUnlocked || score >= 55,
              aligned: aligned,
              score: score,
              fullReportUnlocked: fullReportUnlocked,
            );
          }),
          const SizedBox(height: 80),
        ],
      ),
    );
  }
}

int _parentCareerScore({
  required ParentCareerOption career,
  required Set<String> strong,
  required Set<String> weak,
  required List<_SubjectTopicInsight> insights,
  required List<Map<String, dynamic>> achievements,
  required List<ParentStudentResult> results,
}) {
  var score = 35;
  final subjects = {career.subject, ...career.secondarySubjects};
  if (subjects.any(strong.contains)) score += 25;
  if (subjects.any(weak.contains)) score -= 12;

  for (final insight in insights) {
    if (!subjects.contains(insight.subject)) continue;
    score += insight.strongTopics.length * 3;
    score -= insight.weakTopics.length * 2;
  }

  for (final result in results) {
    final subject = result.exam['subject']?.toString() ?? '';
    if (!subjects.contains(subject)) continue;
    final marks =
        int.tryParse(result.result['marksObtained']?.toString() ?? '') ?? 0;
    final max = int.tryParse(result.result['maxMarks']?.toString() ?? '') ?? 0;
    if (max > 0 && marks / max >= 0.75) score += 8;
  }

  for (final achievement in achievements) {
    final title = achievement['title']?.toString().toLowerCase() ?? '';
    final subject = achievement['subject']?.toString() ?? '';
    if (subjects.contains(subject)) score += 10;
    if (career.title.toLowerCase().contains('sports') &&
        title.contains('sports')) {
      score += 18;
    }
    if (career.title.toLowerCase().contains('design') &&
        (title.contains('art') || title.contains('drawing'))) {
      score += 18;
    }
  }

  return score.clamp(0, 100);
}

class ParentProfileScreen extends StatefulWidget {
  final Map<String, dynamic> parent;
  final Map<String, dynamic> child;

  const ParentProfileScreen({
    super.key,
    required this.parent,
    required this.child,
  });

  @override
  State<ParentProfileScreen> createState() => _ParentProfileScreenState();
}

class _ParentProfileScreenState extends State<ParentProfileScreen> {
  String _language = 'English + Telugu';
  bool _notifications = true;
  final _passwordController = TextEditingController();

  @override
  void dispose() {
    _passwordController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final father = widget.child['father'] as Map<String, dynamic>? ?? {};
    final mother = widget.child['mother'] as Map<String, dynamic>? ?? {};
    final childPhotoUrl = ParentStudentHelpers.photoUrl(widget.child);

    return SafeArea(
      top: false,
      child: ListView(
        padding: const EdgeInsets.all(16),
        children: [
          const SectionHeader(
            title: 'Profile',
            subtitle: 'Account settings, language, and child details',
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: _cardDecoration(),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    CircleAvatar(
                      radius: 28,
                      backgroundColor: AnsirkColors.primaryBg,
                      child: Text(
                        widget.parent['name']?.toString().substring(0, 1) ??
                            'P',
                        style: const TextStyle(
                          color: AnsirkColors.primary,
                          fontSize: 22,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                    ),
                    const SizedBox(width: 14),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            widget.parent['name']?.toString() ?? 'Parent',
                            style: const TextStyle(
                              color: AnsirkColors.textPrimary,
                              fontSize: 18,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          Text(
                            'Login ID ${widget.parent['loginId'] ?? '-'}',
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
                const SizedBox(height: 16),
                _ProfileLine('Child', widget.child['name']?.toString() ?? '-'),
                _ProfileLine(
                  'Class',
                  '${ParentStudentHelpers.classKey(widget.child)} - Roll ${widget.child['rollNumber'] ?? '-'}',
                ),
                _ProfileLine('Father', father['name']?.toString() ?? '-'),
                _ProfileLine('Mother', mother['name']?.toString() ?? '-'),
                _ProfileLine(
                  'Medical',
                  _medicalLine(widget.child['healthInfo'] as Map?),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    CircleAvatar(
                      radius: 26,
                      backgroundColor: AnsirkColors.primaryBg,
                      backgroundImage: childPhotoUrl.isNotEmpty
                          ? NetworkImage(childPhotoUrl)
                          : null,
                      child: childPhotoUrl.isEmpty
                          ? Text(
                              ParentStudentHelpers.initial(widget.child),
                              style: const TextStyle(
                                color: AnsirkColors.primary,
                                fontSize: 20,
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
                            widget.child['name']?.toString() ?? 'Student',
                            style: const TextStyle(
                              color: AnsirkColors.textPrimary,
                              fontSize: 16,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          const SizedBox(height: 3),
                          const Text(
                            'Child ID-card photo linked to this profile',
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
              ],
            ),
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: _cardDecoration(),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Preferences',
                  style: TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 12),
                DropdownButtonFormField<String>(
                  initialValue: _language,
                  dropdownColor: AnsirkColors.surface,
                  decoration: const InputDecoration(labelText: 'Language'),
                  items:
                      const [
                            'English',
                            'English + Telugu',
                            'English + Hindi',
                            'English + Tamil',
                            'English + Malayalam',
                            'English + Kannada',
                          ]
                          .map(
                            (item) => DropdownMenuItem(
                              value: item,
                              child: Text(item),
                            ),
                          )
                          .toList(),
                  onChanged: (value) {
                    if (value == null) return;
                    setState(() => _language = value);
                  },
                ),
                const SizedBox(height: 12),
                SwitchListTile(
                  value: _notifications,
                  onChanged: (value) => setState(() => _notifications = value),
                  title: const Text('Daily digest notifications'),
                  subtitle: const Text(
                    'Timetable, homework, bus, and fee reminders',
                  ),
                  contentPadding: EdgeInsets.zero,
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Container(
            padding: const EdgeInsets.all(16),
            decoration: _cardDecoration(),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Change Password',
                  style: TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _passwordController,
                  obscureText: true,
                  decoration: const InputDecoration(labelText: 'New password'),
                ),
                const SizedBox(height: 12),
                SizedBox(
                  width: double.infinity,
                  child: CustomButton(
                    label: 'Save Password',
                    icon: Icons.lock_reset_outlined,
                    onPressed: () {
                      _passwordController.clear();
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text(
                            'Password change saved as dummy state.',
                          ),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 80),
        ],
      ),
    );
  }

  String _medicalLine(Map? health) {
    if (health == null) return 'No records';
    final allergies = health['allergies']?.toString() ?? 'None';
    final conditions = health['medicalConditions']?.toString() ?? 'None';
    return 'Allergies: $allergies | Conditions: $conditions';
  }
}

class ParentStudentResult {
  final Map<String, dynamic> exam;
  final Map<String, dynamic> result;

  const ParentStudentResult({required this.exam, required this.result});
}

class ParentAttendanceRow {
  final String date;
  final String day;
  final String period;
  final String time;
  final String subject;
  final String teacherName;
  final String status;
  final String remarks;

  const ParentAttendanceRow({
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

class ParentCareerOption {
  final String title;
  final String subject;
  final IconData icon;
  final List<String> secondarySubjects;
  final List<String> skills;

  const ParentCareerOption(
    this.title,
    this.subject,
    this.icon, {
    this.secondarySubjects = const [],
    this.skills = const [],
  });
}

class ParentFacultyContact {
  final String name;
  final String role;
  final String subject;
  final String phone;
  final String email;
  final IconData icon;
  final Color color;

  const ParentFacultyContact({
    required this.name,
    required this.role,
    required this.subject,
    required this.phone,
    required this.email,
    required this.icon,
    required this.color,
  });
}

enum _TopicSubjectStatus { strong, building, needsSupport }

class _SubjectTopicInsight {
  final String subject;
  final List<String> studied;
  final List<String> completed;
  final List<String> strongTopics;
  final List<String> weakTopics;
  final double? average;
  final _TopicSubjectStatus subjectStatus;

  const _SubjectTopicInsight({
    required this.subject,
    required this.studied,
    required this.completed,
    required this.strongTopics,
    required this.weakTopics,
    this.average,
    this.subjectStatus = _TopicSubjectStatus.building,
  });

  _SubjectTopicInsight copyWith({
    double? average,
    _TopicSubjectStatus? subjectStatus,
  }) {
    return _SubjectTopicInsight(
      subject: subject,
      studied: studied,
      completed: completed,
      strongTopics: strongTopics,
      weakTopics: weakTopics,
      average: average ?? this.average,
      subjectStatus: subjectStatus ?? this.subjectStatus,
    );
  }
}

class _ChildSelectCard extends StatelessWidget {
  final Map<String, dynamic> child;
  final String label;
  final VoidCallback onTap;

  const _ChildSelectCard({
    required this.child,
    required this.label,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(16),
      child: Container(
        margin: const EdgeInsets.only(bottom: 12),
        padding: const EdgeInsets.all(16),
        decoration: _cardDecoration(),
        child: Row(
          children: [
            CircleAvatar(
              radius: 26,
              backgroundColor: AnsirkColors.primaryBg,
              child: Text(
                child['name']?.toString().substring(0, 1) ?? 'S',
                style: const TextStyle(
                  color: AnsirkColors.primary,
                  fontWeight: FontWeight.w900,
                  fontSize: 20,
                ),
              ),
            ),
            const SizedBox(width: 14),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    label,
                    style: const TextStyle(
                      color: AnsirkColors.primary,
                      fontSize: 11,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    child['name']?.toString() ?? 'Student',
                    style: const TextStyle(
                      color: AnsirkColors.textPrimary,
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Class ${ParentStudentHelpers.classKey(child)} - Roll ${child['rollNumber'] ?? '-'}',
                    style: const TextStyle(
                      color: AnsirkColors.textMuted,
                      fontSize: 12,
                    ),
                  ),
                  const SizedBox(height: 8),
                  const BadgeChip(
                    label: 'Open dashboard',
                    color: AnsirkColors.primary,
                    icon: Icons.dashboard_customize_outlined,
                  ),
                ],
              ),
            ),
            const Icon(
              Icons.arrow_forward_ios_rounded,
              color: AnsirkColors.textMuted,
              size: 16,
            ),
          ],
        ),
      ),
    );
  }
}

class _ParentHeroCard extends StatelessWidget {
  final Map<String, dynamic> parent;
  final Map<String, dynamic> child;
  final bool absentToday;

  const _ParentHeroCard({
    required this.parent,
    required this.child,
    required this.absentToday,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(18),
      decoration: _cardDecoration(),
      child: Row(
        children: [
          Container(
            width: 58,
            height: 58,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: absentToday
                  ? AnsirkColors.dangerBg
                  : AnsirkColors.primaryBg,
              borderRadius: BorderRadius.circular(18),
            ),
            child: Icon(
              absentToday
                  ? Icons.notification_important_outlined
                  : Icons.family_restroom_outlined,
              color: absentToday ? AnsirkColors.danger : AnsirkColors.primary,
              size: 30,
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Good day, ${parent['name'] ?? 'Parent'}',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 19,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  '${child['name']} - Class ${ParentStudentHelpers.classKey(child)} - Roll ${child['rollNumber'] ?? '-'}',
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
                      label: absentToday ? 'Absent alert' : 'Active',
                      color: absentToday
                          ? AnsirkColors.danger
                          : AnsirkColors.success,
                      icon: absentToday
                          ? Icons.warning_amber_outlined
                          : Icons.verified_outlined,
                    ),
                    BadgeChip(
                      label: ParentStudentHelpers.busRoute(child),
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

class _ParentChildSwitcherPanel extends StatelessWidget {
  final Map<String, dynamic> currentChild;
  final List<Map<String, dynamic>> children;
  final ValueChanged<Map<String, dynamic>> onSelected;

  const _ParentChildSwitcherPanel({
    required this.currentChild,
    required this.children,
    required this.onSelected,
  });

  @override
  Widget build(BuildContext context) {
    final currentId = ParentStudentHelpers.studentId(currentChild);

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      'Select Another Child',
                      style: TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontSize: 16,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    SizedBox(height: 4),
                    Text(
                      'Open another linked child dashboard without logging in again.',
                      style: TextStyle(
                        color: AnsirkColors.textMuted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              BadgeChip(
                label: '${children.length} children',
                color: AnsirkColors.primary,
                icon: Icons.family_restroom_outlined,
              ),
            ],
          ),
          const SizedBox(height: 12),
          LayoutBuilder(
            builder: (context, constraints) {
              final wide = constraints.maxWidth >= 620;
              final tileWidth = wide
                  ? (constraints.maxWidth - 10) / 2
                  : constraints.maxWidth;

              return Wrap(
                spacing: 10,
                runSpacing: 10,
                children: children.asMap().entries.map((entry) {
                  final child = entry.value;
                  final childId = ParentStudentHelpers.studentId(child);
                  final selected = childId == currentId;

                  return SizedBox(
                    width: tileWidth,
                    child: InkWell(
                      onTap: selected ? null : () => onSelected(child),
                      borderRadius: BorderRadius.circular(14),
                      child: Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: selected
                              ? AnsirkColors.primaryBg
                              : AnsirkColors.surfaceVariant,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: selected
                                ? AnsirkColors.primary.withValues(alpha: 0.42)
                                : AnsirkColors.border,
                          ),
                        ),
                        child: Row(
                          children: [
                            CircleAvatar(
                              radius: 20,
                              backgroundColor: selected
                                  ? AnsirkColors.primary
                                  : AnsirkColors.primaryBg,
                              child: Text(
                                child['name']?.toString().substring(0, 1) ??
                                    'S',
                                style: TextStyle(
                                  color: selected
                                      ? Colors.white
                                      : AnsirkColors.primary,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    'Child ${entry.key + 1}',
                                    style: const TextStyle(
                                      color: AnsirkColors.primary,
                                      fontSize: 11,
                                      fontWeight: FontWeight.w900,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    child['name']?.toString() ?? 'Student',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: AnsirkColors.textPrimary,
                                      fontSize: 14,
                                      fontWeight: FontWeight.w900,
                                    ),
                                  ),
                                  const SizedBox(height: 2),
                                  Text(
                                    'Class ${ParentStudentHelpers.classKey(child)} - Roll ${child['rollNumber'] ?? '-'}',
                                    maxLines: 1,
                                    overflow: TextOverflow.ellipsis,
                                    style: const TextStyle(
                                      color: AnsirkColors.textMuted,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            BadgeChip(
                              label: selected ? 'Current' : 'Open',
                              color: selected
                                  ? AnsirkColors.success
                                  : AnsirkColors.primary,
                              icon: selected
                                  ? Icons.check_circle_outline_rounded
                                  : Icons.arrow_forward_rounded,
                            ),
                          ],
                        ),
                      ),
                    ),
                  );
                }).toList(),
              );
            },
          ),
        ],
      ),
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
  final Map<String, String> period;

  const _MiniScheduleRow({required this.period});

  @override
  Widget build(BuildContext context) {
    final subject = period['subject'] ?? '-';
    final isBreak = subject == 'Break' || subject == 'Lunch';
    return Padding(
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: [
          SizedBox(
            width: 36,
            child: Text(
              period['period'] ?? '-',
              style: TextStyle(
                color: isBreak ? AnsirkColors.warning : AnsirkColors.primary,
                fontWeight: FontWeight.w900,
              ),
            ),
          ),
          const SizedBox(width: 8),
          Expanded(
            child: Text(
              '$subject - ${period['time'] ?? '-'}',
              style: const TextStyle(
                color: AnsirkColors.textSecondary,
                fontSize: 13,
              ),
            ),
          ),
          if ((period['teacher'] ?? '').isNotEmpty)
            Text(
              period['teacher']!,
              style: const TextStyle(
                color: AnsirkColors.textMuted,
                fontSize: 12,
              ),
            ),
        ],
      ),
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
      padding: const EdgeInsets.only(bottom: 8),
      child: Row(
        children: [
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                const SizedBox(height: 2),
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
          BadgeChip(label: trailing, color: AnsirkColors.info),
        ],
      ),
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
      width: double.infinity,
      padding: const EdgeInsets.all(18),
      decoration: _cardDecoration(),
      child: Column(
        children: [
          Icon(icon, color: AnsirkColors.textMuted, size: 42),
          const SizedBox(height: 10),
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 5),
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

class _MonthBar extends StatelessWidget {
  final double percentage;

  const _MonthBar({required this.percentage});

  @override
  Widget build(BuildContext context) {
    final normalized = (percentage / 100).clamp(0.0, 1.0);
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              const Expanded(
                child: Text(
                  'Current Month Attendance',
                  style: TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              Text(
                '${percentage.toStringAsFixed(0)}%',
                style: const TextStyle(
                  color: AnsirkColors.success,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: normalized,
              minHeight: 10,
              backgroundColor: AnsirkColors.border,
              color: AnsirkColors.success,
            ),
          ),
        ],
      ),
    );
  }
}

class _AttendanceRecordCard extends StatelessWidget {
  final ParentAttendanceRow row;

  const _AttendanceRecordCard({required this.row});

  @override
  Widget build(BuildContext context) {
    final color = _statusColor(row.status);
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: _cardDecoration(),
      child: Row(
        children: [
          Container(
            width: 44,
            height: 44,
            alignment: Alignment.center,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.12),
              borderRadius: BorderRadius.circular(14),
            ),
            child: Icon(_statusIcon(row.status), color: color),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  '${row.date} - ${row.day}',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 3),
                Text(
                  'Period ${row.period} - ${row.time} - ${row.teacherName}'
                  '${row.remarks.isEmpty ? '' : ' - ${row.remarks}'}',
                  style: const TextStyle(
                    color: AnsirkColors.textMuted,
                    fontSize: 12,
                  ),
                ),
              ],
            ),
          ),
          BadgeChip(label: row.status, color: color),
        ],
      ),
    );
  }
}

class _ParentSubjectAttendanceCard extends StatelessWidget {
  final String subject;
  final List<ParentAttendanceRow> rows;

  const _ParentSubjectAttendanceCard({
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
              color: AnsirkColors.primaryBg,
              borderRadius: BorderRadius.circular(14),
            ),
            child: const Icon(
              Icons.menu_book_outlined,
              color: AnsirkColors.primary,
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
          children: rows.map((row) => _AttendanceRecordCard(row: row)).toList(),
        ),
      ),
    );
  }
}

class _TimetablePeriodCard extends StatelessWidget {
  final Map<String, String> period;

  const _TimetablePeriodCard({required this.period});

  @override
  Widget build(BuildContext context) {
    final subject = period['subject'] ?? '-';
    final isBreak = subject == 'Break' || subject == 'Lunch';
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: isBreak ? AnsirkColors.warningBg : AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isBreak
              ? AnsirkColors.warning.withValues(alpha: 0.28)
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
              color: isBreak ? AnsirkColors.surface : AnsirkColors.primaryBg,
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
                  subject,
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 15,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 3),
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
  }
}

class _CalendarEventCard extends StatelessWidget {
  final Map<String, String> event;

  const _CalendarEventCard({required this.event});

  @override
  Widget build(BuildContext context) {
    final type = event['type'] ?? 'Event';
    final color = type == 'Exam'
        ? AnsirkColors.violet
        : type == 'Holiday'
        ? AnsirkColors.warning
        : AnsirkColors.info;
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: _cardDecoration(),
      child: Row(
        children: [
          Icon(Icons.event_note_outlined, color: color),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  event['title'] ?? 'Event',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                  ),
                ),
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
          BadgeChip(label: type, color: color),
        ],
      ),
    );
  }
}

class _ParentLeaveCard extends StatelessWidget {
  final Map<String, dynamic> request;

  const _ParentLeaveCard({required this.request});

  @override
  Widget build(BuildContext context) {
    final status = request['status']?.toString() ?? 'Pending';
    final type = request['type']?.toString() ?? 'Normal';
    final rejectionReason = request['rejectionReason']?.toString() ?? '';
    final reviewNote = request['reviewNote']?.toString() ?? '';
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  '$type Leave',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              BadgeChip(label: status),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            '${request['fromDate']} to ${request['toDate']} - Applied ${request['appliedOn']}',
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
          const SizedBox(height: 8),
          Text(
            request['reason']?.toString() ?? '-',
            style: const TextStyle(color: AnsirkColors.textSecondary),
          ),
          if (rejectionReason.isNotEmpty || reviewNote.isNotEmpty) ...[
            const SizedBox(height: 10),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: rejectionReason.isNotEmpty
                    ? AnsirkColors.dangerBg
                    : AnsirkColors.infoBg,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Text(
                rejectionReason.isNotEmpty
                    ? 'Rejection reason: $rejectionReason'
                    : reviewNote,
                style: TextStyle(
                  color: rejectionReason.isNotEmpty
                      ? AnsirkColors.danger
                      : AnsirkColors.info,
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _InsightPanel extends StatelessWidget {
  final List<String> strong;
  final List<String> weak;

  const _InsightPanel({required this.strong, required this.weak});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Learning Insights',
            style: TextStyle(
              color: AnsirkColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 10),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              ...strong.map(
                (subject) => BadgeChip(
                  label: 'Strong: $subject',
                  color: AnsirkColors.success,
                  icon: Icons.star_outline_rounded,
                ),
              ),
              if (strong.isEmpty)
                const BadgeChip(
                  label: 'Strong topics building',
                  color: AnsirkColors.info,
                ),
              ...weak.map(
                (subject) => BadgeChip(
                  label: 'Needs support: $subject',
                  color: AnsirkColors.warning,
                  icon: Icons.support_outlined,
                ),
              ),
              if (weak.isEmpty)
                const BadgeChip(
                  label: 'No weak subject flagged',
                  color: AnsirkColors.success,
                ),
            ],
          ),
        ],
      ),
    );
  }
}

class _TopicChapterFocusSection extends StatelessWidget {
  final List<_SubjectTopicInsight> insights;

  const _TopicChapterFocusSection({required this.insights});

  @override
  Widget build(BuildContext context) {
    final weakTopicCount = insights.fold<int>(
      0,
      (sum, item) => sum + item.weakTopics.length,
    );
    final completedCount = insights.fold<int>(
      0,
      (sum, item) => sum + item.completed.length,
    );

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            const Expanded(
              child: Text(
                'Topic & Chapter Focus',
                style: TextStyle(
                  color: AnsirkColors.textPrimary,
                  fontSize: 16,
                  fontWeight: FontWeight.w900,
                ),
              ),
            ),
            BadgeChip(
              label: '$weakTopicCount support topics',
              color: weakTopicCount == 0
                  ? AnsirkColors.success
                  : AnsirkColors.warning,
              icon: Icons.center_focus_strong_outlined,
            ),
          ],
        ),
        const SizedBox(height: 6),
        Text(
          '$completedCount chapters/topics completed. Weak points are shown even inside otherwise strong subjects.',
          style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
        ),
        const SizedBox(height: 10),
        ...insights.map((insight) => _SubjectTopicFocusCard(insight: insight)),
      ],
    );
  }
}

class _SubjectTopicFocusCard extends StatelessWidget {
  final _SubjectTopicInsight insight;

  const _SubjectTopicFocusCard({required this.insight});

  @override
  Widget build(BuildContext context) {
    final statusColor = _topicStatusColor(insight.subjectStatus);
    final progress = insight.studied.isEmpty
        ? 0.0
        : insight.completed.length / insight.studied.length;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Container(
                width: 42,
                height: 42,
                decoration: BoxDecoration(
                  color: statusColor.withValues(alpha: 0.13),
                  borderRadius: BorderRadius.circular(13),
                ),
                child: Icon(Icons.topic_outlined, color: statusColor),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      insight.subject,
                      style: const TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontSize: 16,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      insight.average == null
                          ? '${insight.completed.length}/${insight.studied.length} topics completed'
                          : '${insight.average!.toStringAsFixed(1)}% exam average - ${insight.completed.length}/${insight.studied.length} topics completed',
                      style: const TextStyle(
                        color: AnsirkColors.textMuted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              BadgeChip(
                label: _topicStatusLabel(insight.subjectStatus),
                color: statusColor,
              ),
            ],
          ),
          const SizedBox(height: 12),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: progress.clamp(0.0, 1.0),
              minHeight: 8,
              backgroundColor: AnsirkColors.border,
              color: statusColor,
            ),
          ),
          const SizedBox(height: 14),
          _TopicChipGroup(
            title: 'Studied',
            topics: insight.studied,
            color: AnsirkColors.primary,
            icon: Icons.menu_book_outlined,
          ),
          const SizedBox(height: 10),
          _TopicChipGroup(
            title: 'Completed',
            topics: insight.completed,
            color: AnsirkColors.success,
            icon: Icons.task_alt_outlined,
          ),
          const SizedBox(height: 10),
          _TopicChipGroup(
            title: 'Strong',
            topics: insight.strongTopics,
            color: AnsirkColors.violet,
            icon: Icons.star_outline_rounded,
          ),
          const SizedBox(height: 10),
          _TopicChipGroup(
            title: 'Needs Support',
            topics: insight.weakTopics,
            color: AnsirkColors.warning,
            icon: Icons.support_outlined,
          ),
        ],
      ),
    );
  }

  Color _topicStatusColor(_TopicSubjectStatus status) {
    switch (status) {
      case _TopicSubjectStatus.strong:
        return AnsirkColors.success;
      case _TopicSubjectStatus.needsSupport:
        return AnsirkColors.warning;
      case _TopicSubjectStatus.building:
        return AnsirkColors.primary;
    }
  }

  String _topicStatusLabel(_TopicSubjectStatus status) {
    switch (status) {
      case _TopicSubjectStatus.strong:
        return 'Strong subject';
      case _TopicSubjectStatus.needsSupport:
        return 'Subject support';
      case _TopicSubjectStatus.building:
        return 'Building';
    }
  }
}

class _TopicChipGroup extends StatelessWidget {
  final String title;
  final List<String> topics;
  final Color color;
  final IconData icon;

  const _TopicChipGroup({
    required this.title,
    required this.topics,
    required this.color,
    required this.icon,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Row(
          children: [
            Icon(icon, color: color, size: 15),
            const SizedBox(width: 6),
            Text(
              title,
              style: TextStyle(
                color: color,
                fontSize: 12,
                fontWeight: FontWeight.w900,
              ),
            ),
          ],
        ),
        const SizedBox(height: 7),
        if (topics.isEmpty)
          Text(
            'No topics marked yet.',
            style: TextStyle(
              color: color.withValues(alpha: 0.75),
              fontSize: 12,
            ),
          )
        else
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

class _SubjectAnalyticsCard extends StatelessWidget {
  final String subject;
  final double average;
  final bool isWeak;
  final bool isStrong;

  const _SubjectAnalyticsCard({
    required this.subject,
    required this.average,
    required this.isWeak,
    required this.isStrong,
  });

  @override
  Widget build(BuildContext context) {
    final color = isWeak
        ? AnsirkColors.warning
        : isStrong
        ? AnsirkColors.success
        : AnsirkColors.primary;
    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  subject,
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              BadgeChip(
                label: isWeak
                    ? 'Support'
                    : isStrong
                    ? 'Strong'
                    : 'Building',
                color: color,
              ),
            ],
          ),
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: (average / 100).clamp(0.0, 1.0),
              minHeight: 8,
              backgroundColor: AnsirkColors.border,
              color: color,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            '${average.toStringAsFixed(1)}% average',
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
        ],
      ),
    );
  }
}

class _ResultCard extends StatelessWidget {
  final ParentStudentResult result;

  const _ResultCard({required this.result});

  @override
  Widget build(BuildContext context) {
    final obtained =
        int.tryParse(result.result['marksObtained']?.toString() ?? '') ?? 0;
    final max = int.tryParse(result.result['maxMarks']?.toString() ?? '') ?? 0;
    final grade = result.result['grade']?.toString() ?? '-';
    final pct = max == 0 ? 0.0 : obtained / max * 100;
    final color = _gradeColor(grade);

    return Container(
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      result.exam['examName']?.toString() ?? 'Exam',
                      style: const TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    Text(
                      '${result.exam['subject']} - ${result.exam['examDate']}',
                      style: const TextStyle(
                        color: AnsirkColors.textMuted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              BadgeChip(label: grade, color: color),
            ],
          ),
          const SizedBox(height: 10),
          ClipRRect(
            borderRadius: BorderRadius.circular(999),
            child: LinearProgressIndicator(
              value: max == 0 ? 0 : obtained / max,
              minHeight: 8,
              backgroundColor: AnsirkColors.border,
              color: color,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            '$obtained/$max (${pct.toStringAsFixed(1)}%) - Locked result',
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
        ],
      ),
    );
  }
}

class _ParentHomeworkCard extends StatelessWidget {
  final Map<String, dynamic> homework;
  final String studentId;

  const _ParentHomeworkCard({required this.homework, required this.studentId});

  @override
  Widget build(BuildContext context) {
    final submission = ParentStudentHelpers.homeworkSubmission(
      homework,
      studentId,
    );
    final status = submission?['status']?.toString() ?? 'Pending';
    final isCarry = ParentStudentHelpers.isCarryOver(homework, status);
    final color = ParentStudentHelpers.homeworkColor(status, isCarry);

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(
          color: isCarry
              ? AnsirkColors.warning.withValues(alpha: 0.45)
              : AnsirkColors.border,
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  homework['title']?.toString() ?? 'Homework',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              BadgeChip(label: isCarry ? 'Carry-over' : status, color: color),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            homework['description']?.toString() ?? '-',
            style: const TextStyle(color: AnsirkColors.textSecondary),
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
          if (isCarry) ...[
            const SizedBox(height: 10),
            const Text(
              'Previous pending homework is carried into the current day.',
              style: TextStyle(
                color: AnsirkColors.warning,
                fontSize: 12,
                fontWeight: FontWeight.w800,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _FeeCard extends StatelessWidget {
  final Map<String, dynamic> fee;
  final ValueChanged<Map<String, dynamic>> onPay;
  final ValueChanged<Map<String, dynamic>> onDownload;

  const _FeeCard({
    required this.fee,
    required this.onPay,
    required this.onDownload,
  });

  @override
  Widget build(BuildContext context) {
    final amount = fee['amount'] as int;
    final paid = fee['paid'] as int;
    final balance = amount - paid;
    final status = fee['status']?.toString() ?? 'Pending';
    final color = balance == 0 ? AnsirkColors.success : AnsirkColors.warning;

    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: _cardDecoration(),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  fee['title']?.toString() ?? 'Fee',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              BadgeChip(label: status, color: color),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            'Amount Rs. $amount | Paid Rs. $paid | Balance Rs. $balance',
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
          const SizedBox(height: 6),
          Text(
            'Due date ${fee['dueDate']}',
            style: const TextStyle(color: AnsirkColors.textSecondary),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: CustomButton(
                  label: balance == 0 ? 'Paid' : 'Pay Now',
                  icon: Icons.payments_outlined,
                  onPressed: balance == 0 ? null : () => onPay(fee),
                  color: AnsirkColors.success,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: CustomButton(
                  label: 'Receipt',
                  icon: Icons.download_outlined,
                  onPressed: paid == 0 ? null : () => onDownload(fee),
                  outlined: true,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _ReceiptView extends StatelessWidget {
  final Map<String, dynamic> parent;
  final Map<String, dynamic> child;
  final Map<String, dynamic> fee;
  final int? paidNow;

  const _ReceiptView({
    required this.parent,
    required this.child,
    required this.fee,
    required this.paidNow,
  });

  @override
  Widget build(BuildContext context) {
    final paidAmount = paidNow ?? fee['paid'] as int;
    return Container(
      width: 360,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AnsirkColors.surfaceVariant,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Center(
            child: Text(
              'Sri Vidya School',
              style: TextStyle(
                color: AnsirkColors.textPrimary,
                fontSize: 18,
                fontWeight: FontWeight.w900,
              ),
            ),
          ),
          const Center(
            child: Text(
              'Dummy Razorpay Payment Success',
              style: TextStyle(color: AnsirkColors.success, fontSize: 12),
            ),
          ),
          const Divider(height: 24),
          _ReceiptLine('Receipt No', fee['receipt']?.toString() ?? '-'),
          _ReceiptLine('Parent', parent['name']?.toString() ?? '-'),
          _ReceiptLine('Student', child['name']?.toString() ?? '-'),
          _ReceiptLine('Fee', fee['title']?.toString() ?? '-'),
          _ReceiptLine('Paid Amount', 'Rs. $paidAmount'),
          _ReceiptLine('Date', ParentStudentHelpers.todayDate()),
          const Divider(height: 24),
          const Center(
            child: Text(
              'This is a dummy receipt preview.',
              style: TextStyle(color: AnsirkColors.textMuted, fontSize: 11),
            ),
          ),
        ],
      ),
    );
  }
}

class _LiveBusMap extends StatelessWidget {
  final Animation<double> controller;

  const _LiveBusMap({required this.controller});

  @override
  Widget build(BuildContext context) {
    return Container(
      height: 260,
      decoration: BoxDecoration(
        color: const Color(0xFFEAF4FF),
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(18),
        child: LayoutBuilder(
          builder: (context, constraints) {
            final width = constraints.maxWidth;
            return Stack(
              children: [
                Positioned.fill(child: CustomPaint(painter: _MapGridPainter())),
                Positioned(
                  left: 26,
                  right: 26,
                  top: 120,
                  child: Container(
                    height: 9,
                    decoration: BoxDecoration(
                      color: AnsirkColors.primary.withValues(alpha: 0.18),
                      borderRadius: BorderRadius.circular(999),
                    ),
                  ),
                ),
                ...[
                  const Offset(0.08, 0.49),
                  const Offset(0.30, 0.49),
                  const Offset(0.52, 0.49),
                  const Offset(0.74, 0.49),
                  const Offset(0.92, 0.49),
                ].asMap().entries.map((entry) {
                  final isChildStop = entry.key == 3;
                  return Positioned(
                    left: 26 + entry.value.dx * (width - 70),
                    top: 108,
                    child: Container(
                      width: isChildStop ? 24 : 18,
                      height: isChildStop ? 24 : 18,
                      decoration: BoxDecoration(
                        color: isChildStop
                            ? AnsirkColors.warning
                            : AnsirkColors.surface,
                        shape: BoxShape.circle,
                        border: Border.all(
                          color: isChildStop
                              ? AnsirkColors.warning
                              : AnsirkColors.primary,
                          width: 3,
                        ),
                      ),
                    ),
                  );
                }),
                AnimatedBuilder(
                  animation: controller,
                  builder: (context, _) {
                    final t = controller.value;
                    final left = 34 + t * (width - 110);
                    final top = 102 + math.sin(t * math.pi * 2) * 5;
                    return Positioned(
                      left: left.clamp(34.0, math.max(34.0, width - 88)),
                      top: top,
                      child: Container(
                        width: 42,
                        height: 42,
                        decoration: BoxDecoration(
                          color: AnsirkColors.primary,
                          borderRadius: BorderRadius.circular(14),
                          boxShadow: [
                            BoxShadow(
                              color: AnsirkColors.primary.withValues(
                                alpha: 0.28,
                              ),
                              blurRadius: 16,
                              offset: const Offset(0, 8),
                            ),
                          ],
                        ),
                        child: const Icon(
                          Icons.directions_bus_filled_outlined,
                          color: Colors.white,
                          size: 23,
                        ),
                      ),
                    );
                  },
                ),
                Positioned(
                  left: 16,
                  top: 16,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 8,
                    ),
                    decoration: BoxDecoration(
                      color: AnsirkColors.surface,
                      borderRadius: BorderRadius.circular(999),
                      border: Border.all(color: AnsirkColors.border),
                    ),
                    child: const Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Icon(
                          Icons.sensors_outlined,
                          color: AnsirkColors.success,
                          size: 15,
                        ),
                        SizedBox(width: 6),
                        Text(
                          'Live GPS dummy',
                          style: TextStyle(
                            color: AnsirkColors.textSecondary,
                            fontSize: 12,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ],
            );
          },
        ),
      ),
    );
  }
}

class _MapGridPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = AnsirkColors.info.withValues(alpha: 0.10)
      ..strokeWidth = 1;
    for (var x = 0.0; x < size.width; x += 38) {
      canvas.drawLine(Offset(x, 0), Offset(x, size.height), paint);
    }
    for (var y = 0.0; y < size.height; y += 34) {
      canvas.drawLine(Offset(0, y), Offset(size.width, y), paint);
    }
    final roadPaint = Paint()
      ..color = Colors.white.withValues(alpha: 0.9)
      ..strokeWidth = 26
      ..strokeCap = StrokeCap.round;
    canvas.drawLine(
      Offset(20, size.height * 0.50),
      Offset(size.width - 20, size.height * 0.50),
      roadPaint,
    );
    canvas.drawLine(
      Offset(size.width * 0.62, 24),
      Offset(size.width * 0.62, size.height - 24),
      roadPaint,
    );
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _RouteStopRow extends StatelessWidget {
  final String stop;
  final bool reached;
  final bool isChildStop;

  const _RouteStopRow({
    required this.stop,
    required this.reached,
    required this.isChildStop,
  });

  @override
  Widget build(BuildContext context) {
    final color = isChildStop
        ? AnsirkColors.warning
        : reached
        ? AnsirkColors.success
        : AnsirkColors.textMuted;
    return Padding(
      padding: const EdgeInsets.only(bottom: 12),
      child: Row(
        children: [
          Container(
            width: 22,
            height: 22,
            decoration: BoxDecoration(
              color: color.withValues(alpha: 0.14),
              shape: BoxShape.circle,
              border: Border.all(color: color),
            ),
            child: Icon(
              reached ? Icons.check_rounded : Icons.location_on_outlined,
              size: 14,
              color: color,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Text(
              stop,
              style: const TextStyle(
                color: AnsirkColors.textPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
          if (isChildStop)
            const BadgeChip(label: 'Child stop', color: AnsirkColors.warning),
        ],
      ),
    );
  }
}

class _GalleryTile extends StatelessWidget {
  final Map<String, dynamic> item;

  const _GalleryTile({required this.item});

  @override
  Widget build(BuildContext context) {
    final color = item['class'] == 'common'
        ? AnsirkColors.info
        : AnsirkColors.violet;
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: color.withValues(alpha: 0.10),
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: color.withValues(alpha: 0.24)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Center(
              child: Icon(Icons.image_outlined, color: color, size: 44),
            ),
          ),
          Text(
            item['title']?.toString() ?? 'Media',
            maxLines: 2,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            '${item['class']} - ${item['date']}',
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
        ],
      ),
    );
  }
}

class _NotificationParentCard extends StatelessWidget {
  final Map<String, dynamic> notification;
  final VoidCallback onWhatsApp;

  const _NotificationParentCard({
    required this.notification,
    required this.onWhatsApp,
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
          Text(
            notification['title']?.toString() ?? 'Notification',
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontSize: 16,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            notification['message']?.toString() ?? '-',
            style: const TextStyle(color: AnsirkColors.textSecondary),
          ),
          const SizedBox(height: 12),
          Row(
            children: [
              Expanded(
                child: Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    BadgeChip(
                      label: notification['sentTo']?.toString() ?? '-',
                      color: AnsirkColors.info,
                    ),
                    BadgeChip(
                      label:
                          '${notification['sentOn']} ${notification['sentAt']}',
                      color: AnsirkColors.violet,
                    ),
                  ],
                ),
              ),
              IconButton(
                tooltip: 'Reply on WhatsApp',
                onPressed: onWhatsApp,
                icon: const Icon(
                  Icons.chat_outlined,
                  color: AnsirkColors.success,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _FacultyContactCard extends StatelessWidget {
  final ParentFacultyContact contact;
  final Map<String, dynamic> parent;
  final Map<String, dynamic> child;
  final VoidCallback onWhatsApp;

  const _FacultyContactCard({
    required this.contact,
    required this.parent,
    required this.child,
    required this.onWhatsApp,
  });

  @override
  Widget build(BuildContext context) {
    final classKey = ParentStudentHelpers.classKey(child);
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
              Container(
                width: 48,
                height: 48,
                decoration: BoxDecoration(
                  color: contact.color.withValues(alpha: 0.14),
                  borderRadius: BorderRadius.circular(15),
                ),
                child: Icon(contact.icon, color: contact.color),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      contact.name,
                      style: const TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontSize: 16,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      contact.subject,
                      style: const TextStyle(
                        color: AnsirkColors.textSecondary,
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ],
                ),
              ),
              BadgeChip(label: contact.role, color: contact.color),
            ],
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              BadgeChip(
                label: 'Class $classKey',
                color: AnsirkColors.primary,
                icon: Icons.school_outlined,
              ),
              BadgeChip(
                label: contact.phone,
                color: AnsirkColors.success,
                icon: Icons.phone_outlined,
              ),
              BadgeChip(
                label: contact.email,
                color: AnsirkColors.info,
                icon: Icons.mail_outline,
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AnsirkColors.surfaceVariant,
              borderRadius: BorderRadius.circular(12),
              border: Border.all(color: AnsirkColors.border),
            ),
            child: Text(
              'Prefilled message: Hello ${contact.name}, I am ${parent['name'] ?? 'a parent'}, parent of ${child['name']}...',
              style: const TextStyle(
                color: AnsirkColors.textMuted,
                fontSize: 12,
                fontWeight: FontWeight.w600,
              ),
            ),
          ),
          const SizedBox(height: 12),
          SizedBox(
            width: double.infinity,
            child: CustomButton(
              label: 'WhatsApp',
              icon: Icons.chat_outlined,
              color: AnsirkColors.success,
              onPressed: onWhatsApp,
            ),
          ),
        ],
      ),
    );
  }
}

class _AchievementCertificateCard extends StatelessWidget {
  final Map<String, dynamic> achievement;

  const _AchievementCertificateCard({required this.achievement});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(18),
      decoration: BoxDecoration(
        color: AnsirkColors.warningBg,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AnsirkColors.warning.withValues(alpha: 0.28)),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 54,
            height: 54,
            decoration: BoxDecoration(
              color: AnsirkColors.surface,
              borderRadius: BorderRadius.circular(16),
            ),
            child: const Icon(
              Icons.workspace_premium_outlined,
              color: AnsirkColors.warning,
              size: 30,
            ),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  achievement['title']?.toString() ?? 'Achievement',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  achievement['description']?.toString() ?? '-',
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
                      label: achievement['category']?.toString() ?? 'Category',
                      color: AnsirkColors.violet,
                    ),
                    BadgeChip(
                      label: achievement['date']?.toString() ?? '-',
                      color: AnsirkColors.warning,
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

class _DiaryCard extends StatelessWidget {
  final Map<String, String> entry;
  final bool acknowledged;
  final VoidCallback onAcknowledge;

  const _DiaryCard({
    required this.entry,
    required this.acknowledged,
    required this.onAcknowledge,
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
              Expanded(
                child: Text(
                  entry['title'] ?? 'Diary',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 16,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              BadgeChip(
                label: acknowledged ? 'Acknowledged' : 'Unread',
                color: acknowledged
                    ? AnsirkColors.success
                    : AnsirkColors.warning,
              ),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            '${entry['teacher']} - ${entry['date']}',
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
          const SizedBox(height: 8),
          Text(
            entry['message'] ?? '-',
            style: const TextStyle(color: AnsirkColors.textSecondary),
          ),
          if (!acknowledged) ...[
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: CustomButton(
                label: 'Acknowledge',
                icon: Icons.check_circle_outline,
                onPressed: onAcknowledge,
                color: AnsirkColors.success,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _CareerCard extends StatelessWidget {
  final ParentCareerOption career;
  final bool unlocked;
  final bool aligned;
  final int score;
  final bool fullReportUnlocked;

  const _CareerCard({
    required this.career,
    required this.unlocked,
    required this.aligned,
    required this.score,
    required this.fullReportUnlocked,
  });

  @override
  Widget build(BuildContext context) {
    final color = score >= 70
        ? AnsirkColors.success
        : score >= 55
        ? AnsirkColors.primary
        : AnsirkColors.textMuted;
    return Opacity(
      opacity: unlocked ? 1 : 0.72,
      child: Container(
        margin: const EdgeInsets.only(bottom: 10),
        padding: const EdgeInsets.all(16),
        decoration: BoxDecoration(
          color: unlocked ? AnsirkColors.surface : AnsirkColors.surfaceVariant,
          borderRadius: BorderRadius.circular(16),
          border: Border.all(
            color: unlocked
                ? AnsirkColors.border
                : AnsirkColors.borderLight.withValues(alpha: 0.6),
          ),
        ),
        child: Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Container(
              width: 44,
              height: 44,
              decoration: BoxDecoration(
                color: color.withValues(alpha: 0.12),
                borderRadius: BorderRadius.circular(14),
              ),
              child: Icon(
                unlocked ? career.icon : Icons.lock_outline,
                color: color,
              ),
            ),
            const SizedBox(width: 12),
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(
                          career.title,
                          style: const TextStyle(
                            color: AnsirkColors.textPrimary,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                      ),
                      BadgeChip(
                        label: '$score%',
                        color: color,
                        icon: Icons.auto_graph_outlined,
                      ),
                    ],
                  ),
                  const SizedBox(height: 3),
                  Text(
                    aligned
                        ? 'Recommended from ${career.subject} strength and related signals'
                        : score >= 55
                        ? 'Building path from related subjects and activities'
                        : 'Visible now, narrows as marks and practice data improve',
                    style: const TextStyle(
                      color: AnsirkColors.textMuted,
                      fontSize: 12,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Wrap(
                    spacing: 6,
                    runSpacing: 6,
                    children: [
                      BadgeChip(
                        label: career.subject,
                        color: AnsirkColors.info,
                      ),
                      ...career.skills
                          .take(3)
                          .map(
                            (skill) => BadgeChip(
                              label: skill,
                              color: AnsirkColors.violet,
                            ),
                          ),
                    ],
                  ),
                ],
              ),
            ),
            const SizedBox(width: 8),
            BadgeChip(
              label: fullReportUnlocked
                  ? 'AI Ready'
                  : unlocked
                  ? 'Suggested'
                  : 'Explore',
              color: unlocked ? AnsirkColors.success : AnsirkColors.textMuted,
            ),
          ],
        ),
      ),
    );
  }
}

class _ProfileLine extends StatelessWidget {
  final String label;
  final String value;

  const _ProfileLine(this.label, this.value);

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: const EdgeInsets.only(bottom: 10),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          SizedBox(
            width: 92,
            child: Text(
              label,
              style: const TextStyle(
                color: AnsirkColors.textMuted,
                fontSize: 12,
              ),
            ),
          ),
          Expanded(
            child: Text(
              value,
              style: const TextStyle(
                color: AnsirkColors.textPrimary,
                fontWeight: FontWeight.w700,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _ReceiptLine extends StatelessWidget {
  final String label;
  final String value;

  const _ReceiptLine(this.label, this.value);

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
                fontSize: 12,
              ),
            ),
          ),
          Text(
            value,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w800,
            ),
          ),
        ],
      ),
    );
  }
}

BoxDecoration _cardDecoration() {
  return BoxDecoration(
    color: AnsirkColors.surface,
    borderRadius: BorderRadius.circular(16),
    border: Border.all(color: AnsirkColors.border),
  );
}

Color _statusColor(String status) {
  if (status == 'Present') return AnsirkColors.success;
  if (status == 'Absent') return AnsirkColors.danger;
  if (status == 'Late') return AnsirkColors.warning;
  return AnsirkColors.primary;
}

IconData _statusIcon(String status) {
  if (status == 'Present') return Icons.check_circle_outline;
  if (status == 'Absent') return Icons.cancel_outlined;
  if (status == 'Late') return Icons.schedule_outlined;
  return Icons.info_outline;
}

Color _gradeColor(String grade) {
  if (grade == 'A+' || grade == 'A') return AnsirkColors.success;
  if (grade == 'B+' || grade == 'B') return AnsirkColors.primary;
  if (grade == 'C' || grade == 'D') return AnsirkColors.warning;
  return AnsirkColors.danger;
}
