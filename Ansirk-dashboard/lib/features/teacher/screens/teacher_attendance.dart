import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/section_header.dart';
import '../../../core/widgets/stat_card.dart';

class TeacherAttendanceScreen extends StatefulWidget {
  final Teacher teacher;

  const TeacherAttendanceScreen({super.key, required this.teacher});

  @override
  State<TeacherAttendanceScreen> createState() =>
      _TeacherAttendanceScreenState();
}

class _TeacherAttendanceScreenState extends State<TeacherAttendanceScreen> {
  String? _selectedClassKey;
  Map<String, dynamic>? _selectedPeriodRecord;
  bool _selectedPeriodCanMark = false;
  DateTime _attendanceDate = DateTime.now();

  bool get _isPrincipal => widget.teacher.role == TeacherRole.principal;
  bool get _isInCharge => widget.teacher.role == TeacherRole.yearInCharge;
  bool get _isLeadership => _isPrincipal || _isInCharge;

  List<String> get _visibleClasses {
    if (_isPrincipal) return DummyData.classTimetable.keys.toList();

    final classes = <String>{};
    if (_isInCharge && widget.teacher.assignedClasses.contains('All Classes')) {
      classes.addAll(DummyData.classTimetable.keys);
    } else {
      classes.addAll(widget.teacher.assignedClasses);
    }

    final homeClass = widget.teacher.classTeacherOf;
    if (homeClass != null && homeClass.isNotEmpty) {
      classes.add(homeClass);
    }

    return DummyData.classTimetable.keys
        .where(classes.contains)
        .toList(growable: false);
  }

  String _dayKeyFor(DateTime date) {
    const days = [
      'Monday',
      'Tuesday',
      'Wednesday',
      'Thursday',
      'Friday',
      'Saturday',
      'Sunday',
    ];
    return days[date.weekday - 1];
  }

  String _dateStr(DateTime date) {
    final month = date.month.toString().padLeft(2, '0');
    final day = date.day.toString().padLeft(2, '0');
    return '${date.year}-$month-$day';
  }

  String get _selectedDayKey => _dayKeyFor(_attendanceDate);
  String get _selectedDateStr => _dateStr(_attendanceDate);

  List<Map<String, String>> _periodsForClass(
    String classKey, [
    DateTime? date,
  ]) {
    final schedule = DummyData.classTimetable[classKey] ?? {};
    return List<Map<String, String>>.from(
      schedule[_dayKeyFor(date ?? _attendanceDate)] ?? [],
    );
  }

  Future<void> _pickAttendanceDate() async {
    final now = DateTime.now();
    final picked = await showDatePicker(
      context: context,
      initialDate: _attendanceDate.isAfter(now) ? now : _attendanceDate,
      firstDate: DateTime(now.year - 1, now.month, now.day),
      lastDate: now,
      helpText: 'Select attendance date',
    );
    if (picked == null) return;
    setState(() {
      _attendanceDate = picked;
      _selectedPeriodRecord = null;
      _selectedPeriodCanMark = false;
    });
  }

  Map<String, dynamic>? _findAttendanceRecord(
    String classKey,
    String period,
    String date,
  ) {
    for (final record in DummyData.classAttendanceRecords) {
      final recordClass = '${record['class']}${record['section']}';
      if (recordClass == classKey &&
          record['period'] == period &&
          record['date'] == date) {
        return record;
      }
    }
    return null;
  }

  bool _isHomeroomClass(String classKey) {
    return widget.teacher.classTeacherOf == classKey;
  }

  bool _teachesPeriod(String classKey, Map<String, String> period) {
    if (widget.teacher.assignedClasses.contains('All Classes')) return true;
    final assignedToClass = widget.teacher.assignedClasses.contains(classKey);
    final teacherOwnsPeriod = period['teacherId'] == widget.teacher.employeeId;
    final teacherOwnsSubject =
        assignedToClass && widget.teacher.subjects.contains(period['subject']);
    return teacherOwnsPeriod || teacherOwnsSubject;
  }

  bool _canViewPeriod(String classKey, Map<String, String> period) {
    if (_isLeadership) return true;
    if (_isHomeroomClass(classKey)) return true;
    return _teachesPeriod(classKey, period);
  }

  bool _canMarkPeriod(String classKey, Map<String, String> period) {
    if (_isLeadership) return true;
    return _teachesPeriod(classKey, period);
  }

  List<Map<String, dynamic>> _studentsForClass(String classKey) {
    final classNumber = classKey.replaceAll(RegExp(r'[A-Za-z]'), '');
    final section = classKey.replaceAll(RegExp(r'[0-9]'), '');

    if (classKey == '7A') {
      return DummyData.class7AStudents.map((student) {
        return {
          'studentId':
              student['id'] ?? 'STU$classNumber${student['rollNumber']}',
          'name': student['name'],
          'rollNumber': student['rollNumber'],
          'photoUrl': student['photoUrl'] ?? '',
          'status': 'Present',
          'remarks': '',
        };
      }).toList();
    }

    final collected = <String, Map<String, dynamic>>{};
    for (final exam in DummyData.examResults) {
      if (exam['class']?.toString() != classNumber ||
          exam['section']?.toString() != section) {
        continue;
      }
      final results = exam['studentResults'];
      if (results is! List) continue;
      for (final result in results.whereType<Map>()) {
        final rollNumber = result['rollNumber']?.toString() ?? '';
        if (rollNumber.isEmpty || collected.containsKey(rollNumber)) continue;
        collected[rollNumber] = {
          'studentId': result['studentId']?.toString() ?? 'STU$rollNumber',
          'name': result['studentName']?.toString() ?? 'Student $rollNumber',
          'rollNumber': rollNumber,
          'photoUrl': result['photoUrl']?.toString() ?? '',
          'status': 'Present',
          'remarks': '',
        };
      }
    }

    if (collected.isEmpty) {
      for (final record in DummyData.classAttendanceRecords) {
        final recordClass = '${record['class']}${record['section']}';
        if (recordClass != classKey) continue;
        final records = record['records'];
        if (records is! List) continue;
        for (final item in records.whereType<Map>()) {
          final rollNumber = item['rollNumber']?.toString() ?? '';
          if (rollNumber.isEmpty || collected.containsKey(rollNumber)) {
            continue;
          }
          collected[rollNumber] = {
            'studentId': item['studentId']?.toString() ?? 'STU$rollNumber',
            'name': item['name']?.toString() ?? 'Student $rollNumber',
            'rollNumber': rollNumber,
            'photoUrl': item['photoUrl']?.toString() ?? '',
            'status': 'Present',
            'remarks': '',
          };
        }
      }
    }

    final students = collected.values.toList();
    students.sort(
      (a, b) =>
          a['rollNumber'].toString().compareTo(b['rollNumber'].toString()),
    );
    return students;
  }

  @override
  Widget build(BuildContext context) {
    if (_selectedPeriodRecord != null) {
      return _PeriodAttendanceView(
        record: _selectedPeriodRecord!,
        teacher: widget.teacher,
        canMark: _selectedPeriodCanMark,
        onBack: () => setState(() {
          _selectedPeriodRecord = null;
          _selectedPeriodCanMark = false;
        }),
        onSave: (updated) {
          setState(() {
            final index = DummyData.classAttendanceRecords.indexWhere(
              (record) => record['id'] == updated['id'],
            );
            if (index >= 0) {
              DummyData.classAttendanceRecords[index] = updated;
            } else {
              DummyData.classAttendanceRecords.add(updated);
            }
            _selectedPeriodRecord = null;
            _selectedPeriodCanMark = false;
          });
        },
      );
    }

    if (_selectedClassKey != null) {
      return _ClassPeriodsView(
        classKey: _selectedClassKey!,
        selectedDay: _selectedDayKey,
        selectedDate: _selectedDateStr,
        periods: _periodsForClass(_selectedClassKey!),
        teacher: widget.teacher,
        onBack: () => setState(() => _selectedClassKey = null),
        onPickDate: _pickAttendanceDate,
        canViewPeriod: (period) => _canViewPeriod(_selectedClassKey!, period),
        canMarkPeriod: (period) => _canMarkPeriod(_selectedClassKey!, period),
        onOpenPeriod: (period, canMark) {
          final existing = _findAttendanceRecord(
            _selectedClassKey!,
            period['period']!,
            _selectedDateStr,
          );

          if (existing != null) {
            setState(() {
              _selectedPeriodRecord = Map<String, dynamic>.from(existing);
              _selectedPeriodCanMark = canMark && existing['submitted'] != true;
            });
            return;
          }

          if (!canMark) return;

          final classNumber = _selectedClassKey!.replaceAll(
            RegExp(r'[A-Za-z]'),
            '',
          );
          final section = _selectedClassKey!.replaceAll(RegExp(r'[0-9]'), '');
          final freshRecord = {
            'id': 'ATT${DateTime.now().millisecondsSinceEpoch}',
            'class': classNumber,
            'section': section,
            'date': _selectedDateStr,
            'period': period['period'],
            'subject': period['subject'],
            'teacherId': widget.teacher.employeeId,
            'teacherName': widget.teacher.name,
            'submitted': false,
            'editHistory': <Map<String, dynamic>>[],
            'records': _studentsForClass(_selectedClassKey!),
          };
          setState(() {
            _selectedPeriodRecord = freshRecord;
            _selectedPeriodCanMark = true;
          });
        },
        findRecord: _findAttendanceRecord,
        historyRecords: _classSubmittedHistory(_selectedClassKey!),
        onOpenHistoryRecord: (record) {
          setState(() {
            _selectedPeriodRecord = Map<String, dynamic>.from(record);
            _selectedPeriodCanMark = false;
          });
        },
      );
    }

    return SafeArea(
      top: false,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const SectionHeader(
              title: 'Attendance',
              subtitle:
                  'Mark faculty self-attendance, then select a class to mark or view student attendance',
            ),
            const SizedBox(height: 16),
            _FacultyAttendanceCard(teacher: widget.teacher),
            const SizedBox(height: 16),
            Container(
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AnsirkColors.primaryBg,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(
                  color: AnsirkColors.primary.withValues(alpha: 0.3),
                ),
              ),
              child: Row(
                children: [
                  const Icon(
                    Icons.today_rounded,
                    color: AnsirkColors.primary,
                    size: 18,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'Attendance date: $_selectedDayKey, $_selectedDateStr',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: AnsirkColors.primary,
                        fontWeight: FontWeight.w700,
                        fontSize: 13,
                      ),
                    ),
                  ),
                  TextButton.icon(
                    onPressed: _pickAttendanceDate,
                    icon: const Icon(Icons.calendar_month_rounded, size: 16),
                    label: const Text('Change'),
                    style: TextButton.styleFrom(
                      foregroundColor: AnsirkColors.primary,
                      textStyle: const TextStyle(
                        fontWeight: FontWeight.w800,
                        fontSize: 12,
                      ),
                    ),
                  ),
                ],
              ),
            ),
            const SizedBox(height: 16),
            ..._visibleClasses.map((classKey) {
              final periods = _periodsForClass(classKey).where((period) {
                return !_isBreakPeriod(period) &&
                    _canViewPeriod(classKey, period);
              }).toList();
              final markable = periods
                  .where((period) => _canMarkPeriod(classKey, period))
                  .length;
              final submitted = periods.where((period) {
                final record = _findAttendanceRecord(
                  classKey,
                  period['period']!,
                  _selectedDateStr,
                );
                return record != null && record['submitted'] == true;
              }).length;
              final allDone = submitted == periods.length && periods.isNotEmpty;

              return InkWell(
                onTap: () => setState(() => _selectedClassKey = classKey),
                borderRadius: BorderRadius.circular(16),
                child: Container(
                  margin: const EdgeInsets.only(bottom: 12),
                  padding: const EdgeInsets.all(16),
                  decoration: BoxDecoration(
                    color: AnsirkColors.surface,
                    borderRadius: BorderRadius.circular(16),
                    border: Border.all(color: AnsirkColors.border),
                  ),
                  child: Row(
                    children: [
                      Container(
                        width: 48,
                        height: 48,
                        alignment: Alignment.center,
                        decoration: BoxDecoration(
                          color: AnsirkColors.primaryBg,
                          borderRadius: BorderRadius.circular(14),
                        ),
                        child: Text(
                          classKey,
                          style: const TextStyle(
                            color: AnsirkColors.primary,
                            fontWeight: FontWeight.w900,
                            fontSize: 16,
                          ),
                        ),
                      ),
                      const SizedBox(width: 14),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'Class $classKey',
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                                fontSize: 15,
                                color: AnsirkColors.textPrimary,
                              ),
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '${periods.length} visible periods - $markable markable',
                              style: const TextStyle(
                                fontSize: 12,
                                color: AnsirkColors.textMuted,
                              ),
                            ),
                          ],
                        ),
                      ),
                      BadgeChip(
                        label: allDone
                            ? 'Done'
                            : '$submitted/${periods.length}',
                        color: allDone
                            ? AnsirkColors.success
                            : AnsirkColors.warning,
                      ),
                      const SizedBox(width: 8),
                      const Icon(
                        Icons.chevron_right_rounded,
                        color: AnsirkColors.textMuted,
                      ),
                    ],
                  ),
                ),
              );
            }),
            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }

  List<Map<String, dynamic>> _classSubmittedHistory(String classKey) {
    final records = DummyData.classAttendanceRecords
        .where((record) {
          final recordClass = '${record['class']}${record['section']}';
          return recordClass == classKey && record['submitted'] == true;
        })
        .map((record) => Map<String, dynamic>.from(record))
        .toList();
    records.sort((a, b) {
      final left = '${b['date']}-${b['period']}';
      final right = '${a['date']}-${a['period']}';
      return left.compareTo(right);
    });
    return records;
  }
}

class _FacultyAttendanceCard extends StatefulWidget {
  final Teacher teacher;

  const _FacultyAttendanceCard({required this.teacher});

  @override
  State<_FacultyAttendanceCard> createState() => _FacultyAttendanceCardState();
}

class _FacultyAttendanceCardState extends State<_FacultyAttendanceCard> {
  bool _faceVerified = false;
  bool _withinCampus = true;
  bool _submitted = false;
  double _confidence = 0;
  String _markedAt = '';

  String get _today {
    final now = DateTime.now();
    return '${now.day.toString().padLeft(2, '0')}/${now.month.toString().padLeft(2, '0')}/${now.year}';
  }

  String _timeNow() {
    final now = DateTime.now();
    final hour = now.hour > 12
        ? now.hour - 12
        : (now.hour == 0 ? 12 : now.hour);
    final minute = now.minute.toString().padLeft(2, '0');
    final suffix = now.hour >= 12 ? 'PM' : 'AM';
    return '$hour:$minute $suffix';
  }

  void _scanFace() {
    setState(() {
      _faceVerified = true;
      _withinCampus = true;
      _confidence = 98.4;
    });
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text(
          'Face matched with ID-card photo. Campus location verified.',
        ),
        backgroundColor: AnsirkColors.success,
      ),
    );
  }

  void _submitFacultyAttendance() {
    if (!_faceVerified || !_withinCampus) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Complete face scan and campus location verification first.',
          ),
        ),
      );
      return;
    }

    setState(() {
      _submitted = true;
      _markedAt = _timeNow();
    });
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Faculty attendance marked for today.'),
        backgroundColor: AnsirkColors.success,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final photoUrl = widget.teacher.photoUrl;

    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(18),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              CircleAvatar(
                radius: 28,
                backgroundColor: AnsirkColors.primaryBg,
                backgroundImage: photoUrl.isNotEmpty
                    ? NetworkImage(photoUrl)
                    : null,
                child: photoUrl.isEmpty
                    ? Text(
                        widget.teacher.photoInitials,
                        style: const TextStyle(
                          color: AnsirkColors.primary,
                          fontWeight: FontWeight.w900,
                          fontSize: 18,
                        ),
                      )
                    : null,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Faculty Attendance',
                      style: TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontSize: 17,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 3),
                    Text(
                      '${widget.teacher.name} - ${widget.teacher.employeeId}',
                      style: const TextStyle(
                        color: AnsirkColors.textSecondary,
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                    const SizedBox(height: 8),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        BadgeChip(
                          label: _submitted
                              ? 'Marked $_markedAt'
                              : 'Not marked',
                          color: _submitted
                              ? AnsirkColors.success
                              : AnsirkColors.warning,
                        ),
                        BadgeChip(
                          label: _faceVerified ? 'FRS verified' : 'FRS pending',
                          color: _faceVerified
                              ? AnsirkColors.success
                              : AnsirkColors.warning,
                        ),
                        BadgeChip(
                          label: _withinCampus
                              ? 'Inside campus'
                              : 'Outside campus',
                          color: _withinCampus
                              ? AnsirkColors.success
                              : AnsirkColors.danger,
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ],
          ),
          const SizedBox(height: 14),
          LayoutBuilder(
            builder: (context, constraints) {
              final wide = constraints.maxWidth >= 680;
              final details = [
                _FacultyCheckTile(
                  icon: Icons.face_retouching_natural_outlined,
                  title: 'FRS Match',
                  value: _faceVerified
                      ? '${_confidence.toStringAsFixed(1)}% confidence'
                      : 'Awaiting face scan',
                  active: _faceVerified,
                ),
                _FacultyCheckTile(
                  icon: Icons.my_location_rounded,
                  title: 'Geo Satellite Location',
                  value: '17.3850, 78.4867 - school geofence',
                  active: _withinCampus,
                ),
                _FacultyCheckTile(
                  icon: Icons.calendar_today_rounded,
                  title: 'Date',
                  value: _today,
                  active: true,
                ),
              ];

              return GridView.count(
                crossAxisCount: wide ? 3 : 1,
                childAspectRatio: wide ? 3.2 : 4.2,
                crossAxisSpacing: 10,
                mainAxisSpacing: 10,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                children: details,
              );
            },
          ),
          const SizedBox(height: 14),
          Container(
            height: 132,
            width: double.infinity,
            decoration: BoxDecoration(
              color: AnsirkColors.infoBg,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(
                color: AnsirkColors.info.withValues(alpha: 0.22),
              ),
            ),
            child: Stack(
              children: [
                Positioned.fill(
                  child: CustomPaint(painter: _CampusMapPainter()),
                ),
                Positioned(
                  left: 16,
                  top: 14,
                  child: Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 10,
                      vertical: 6,
                    ),
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.86),
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: const Text(
                      'Campus geofence active',
                      style: TextStyle(
                        color: AnsirkColors.info,
                        fontWeight: FontWeight.w900,
                        fontSize: 11,
                      ),
                    ),
                  ),
                ),
                const Positioned(
                  right: 18,
                  bottom: 18,
                  child: Icon(
                    Icons.location_pin,
                    color: AnsirkColors.danger,
                    size: 34,
                  ),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  onPressed: _submitted ? null : _scanFace,
                  icon: const Icon(Icons.camera_alt_outlined, size: 18),
                  label: const Text('Scan Face'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AnsirkColors.primary,
                    side: const BorderSide(color: AnsirkColors.primary),
                  ),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: ElevatedButton.icon(
                  onPressed: _submitted ? null : _submitFacultyAttendance,
                  icon: const Icon(Icons.verified_user_outlined, size: 18),
                  label: Text(
                    _submitted ? 'Attendance Marked' : 'Mark Attendance',
                  ),
                  style: ElevatedButton.styleFrom(
                    backgroundColor: AnsirkColors.primary,
                    foregroundColor: Colors.white,
                    disabledBackgroundColor: AnsirkColors.successBg,
                    disabledForegroundColor: AnsirkColors.success,
                  ),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          const Text(
            'Frontend placeholder: backend camera matching, GPS/geofence validation, and attendance storage can be connected later.',
            style: TextStyle(
              color: AnsirkColors.textMuted,
              fontSize: 12,
              fontWeight: FontWeight.w600,
            ),
          ),
        ],
      ),
    );
  }
}

class _FacultyCheckTile extends StatelessWidget {
  final IconData icon;
  final String title;
  final String value;
  final bool active;

  const _FacultyCheckTile({
    required this.icon,
    required this.title,
    required this.value,
    required this.active,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: active ? AnsirkColors.successBg : AnsirkColors.warningBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: (active ? AnsirkColors.success : AnsirkColors.warning)
              .withValues(alpha: 0.28),
        ),
      ),
      child: Row(
        children: [
          Icon(
            icon,
            color: active ? AnsirkColors.success : AnsirkColors.warning,
            size: 22,
          ),
          const SizedBox(width: 10),
          Expanded(
            child: Column(
              mainAxisAlignment: MainAxisAlignment.center,
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontSize: 12,
                    fontWeight: FontWeight.w900,
                  ),
                ),
                const SizedBox(height: 2),
                Text(
                  value,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AnsirkColors.textMuted,
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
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

class _CampusMapPainter extends CustomPainter {
  @override
  void paint(Canvas canvas, Size size) {
    final roadPaint = Paint()
      ..color = AnsirkColors.info.withValues(alpha: 0.16)
      ..strokeWidth = 8
      ..strokeCap = StrokeCap.round;
    final campusPaint = Paint()
      ..color = AnsirkColors.success.withValues(alpha: 0.14)
      ..style = PaintingStyle.fill;
    final borderPaint = Paint()
      ..color = AnsirkColors.success.withValues(alpha: 0.34)
      ..strokeWidth = 2
      ..style = PaintingStyle.stroke;

    final roadOne = Path()
      ..moveTo(0, size.height * 0.72)
      ..quadraticBezierTo(
        size.width * 0.34,
        size.height * 0.26,
        size.width,
        size.height * 0.48,
      );
    final roadTwo = Path()
      ..moveTo(size.width * 0.12, 0)
      ..lineTo(size.width * 0.72, size.height);

    canvas.drawPath(roadOne, roadPaint);
    canvas.drawPath(roadTwo, roadPaint);

    final campus = RRect.fromRectAndRadius(
      Rect.fromCenter(
        center: Offset(size.width * 0.5, size.height * 0.52),
        width: size.width * 0.42,
        height: size.height * 0.58,
      ),
      const Radius.circular(18),
    );
    canvas.drawRRect(campus, campusPaint);
    canvas.drawRRect(campus, borderPaint);
  }

  @override
  bool shouldRepaint(covariant CustomPainter oldDelegate) => false;
}

class _ClassPeriodsView extends StatelessWidget {
  final String classKey;
  final String selectedDay;
  final String selectedDate;
  final List<Map<String, String>> periods;
  final Teacher teacher;
  final VoidCallback onBack;
  final VoidCallback onPickDate;
  final bool Function(Map<String, String>) canViewPeriod;
  final bool Function(Map<String, String>) canMarkPeriod;
  final void Function(Map<String, String>, bool) onOpenPeriod;
  final Map<String, dynamic>? Function(String, String, String) findRecord;
  final List<Map<String, dynamic>> historyRecords;
  final ValueChanged<Map<String, dynamic>> onOpenHistoryRecord;

  const _ClassPeriodsView({
    required this.classKey,
    required this.selectedDay,
    required this.selectedDate,
    required this.periods,
    required this.teacher,
    required this.onBack,
    required this.onPickDate,
    required this.canViewPeriod,
    required this.canMarkPeriod,
    required this.onOpenPeriod,
    required this.findRecord,
    required this.historyRecords,
    required this.onOpenHistoryRecord,
  });

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            decoration: const BoxDecoration(
              color: AnsirkColors.surface,
              border: Border(bottom: BorderSide(color: AnsirkColors.border)),
            ),
            child: Row(
              children: [
                IconButton(
                  onPressed: onBack,
                  icon: const Icon(
                    Icons.arrow_back_rounded,
                    color: AnsirkColors.textPrimary,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Class $classKey',
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 16,
                          color: AnsirkColors.textPrimary,
                        ),
                      ),
                      Text(
                        '$selectedDay - $selectedDate',
                        style: const TextStyle(
                          fontSize: 12,
                          color: AnsirkColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
                OutlinedButton.icon(
                  onPressed: onPickDate,
                  icon: const Icon(Icons.calendar_month_rounded, size: 16),
                  label: const Text('Change date'),
                  style: OutlinedButton.styleFrom(
                    foregroundColor: AnsirkColors.primary,
                    side: const BorderSide(color: AnsirkColors.primary),
                    padding: const EdgeInsets.symmetric(
                      horizontal: 12,
                      vertical: 9,
                    ),
                    textStyle: const TextStyle(
                      fontWeight: FontWeight.w800,
                      fontSize: 12,
                    ),
                  ),
                ),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                const Text(
                  'Selected Date Periods',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                    color: AnsirkColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 10),
                if (periods.isEmpty)
                  const _EmptyNotice(
                    message: 'No periods are scheduled for this class today.',
                  )
                else
                  ...periods
                      .where((period) {
                        return _isBreakPeriod(period) || canViewPeriod(period);
                      })
                      .map((period) {
                        if (_isBreakPeriod(period)) {
                          return _BreakPeriodTile(period: period);
                        }

                        final record = findRecord(
                          classKey,
                          period['period']!,
                          selectedDate,
                        );
                        final isSubmitted =
                            record != null && record['submitted'] == true;
                        final hasEdits =
                            record != null &&
                            (record['editHistory'] as List? ?? []).isNotEmpty;
                        final canMark = canMarkPeriod(period);
                        final isEditable = canMark && !isSubmitted;
                        final canOpen = canMark || record != null;

                        return InkWell(
                          onTap: canOpen
                              ? () => onOpenPeriod(period, canMark)
                              : null,
                          borderRadius: BorderRadius.circular(16),
                          child: Container(
                            margin: const EdgeInsets.only(bottom: 10),
                            padding: const EdgeInsets.all(14),
                            decoration: BoxDecoration(
                              color: AnsirkColors.surface,
                              borderRadius: BorderRadius.circular(16),
                              border: Border.all(
                                color: isSubmitted
                                    ? AnsirkColors.success.withValues(
                                        alpha: 0.4,
                                      )
                                    : AnsirkColors.border,
                              ),
                            ),
                            child: Row(
                              children: [
                                Container(
                                  width: 40,
                                  height: 40,
                                  alignment: Alignment.center,
                                  decoration: BoxDecoration(
                                    color: AnsirkColors.primaryBg,
                                    borderRadius: BorderRadius.circular(10),
                                  ),
                                  child: Text(
                                    'P${period['period']}',
                                    style: const TextStyle(
                                      color: AnsirkColors.primary,
                                      fontWeight: FontWeight.w900,
                                      fontSize: 12,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 12),
                                Expanded(
                                  child: Column(
                                    crossAxisAlignment:
                                        CrossAxisAlignment.start,
                                    children: [
                                      Row(
                                        children: [
                                          Flexible(
                                            child: Text(
                                              period['subject']!,
                                              style: const TextStyle(
                                                fontWeight: FontWeight.w800,
                                                fontSize: 14,
                                                color: AnsirkColors.textPrimary,
                                              ),
                                            ),
                                          ),
                                          if (hasEdits) ...[
                                            const SizedBox(width: 6),
                                            const Icon(
                                              Icons.edit_note_rounded,
                                              size: 14,
                                              color: AnsirkColors.warning,
                                            ),
                                          ],
                                        ],
                                      ),
                                      const SizedBox(height: 3),
                                      Text(
                                        '${period['time']} - ${period['teacher']}',
                                        style: const TextStyle(
                                          fontSize: 12,
                                          color: AnsirkColors.textMuted,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                                Column(
                                  crossAxisAlignment: CrossAxisAlignment.end,
                                  children: [
                                    BadgeChip(
                                      label: isSubmitted
                                          ? 'Marked'
                                          : (record != null
                                                ? 'Draft'
                                                : 'Pending'),
                                      color: isSubmitted
                                          ? AnsirkColors.success
                                          : (record != null
                                                ? AnsirkColors.warning
                                                : AnsirkColors.textMuted),
                                    ),
                                    const SizedBox(height: 4),
                                    BadgeChip(
                                      label: isEditable
                                          ? 'Can mark'
                                          : 'View only',
                                      color: isEditable
                                          ? AnsirkColors.primary
                                          : AnsirkColors.info,
                                    ),
                                    if (canOpen) ...[
                                      const SizedBox(height: 4),
                                      const Icon(
                                        Icons.chevron_right_rounded,
                                        color: AnsirkColors.textMuted,
                                        size: 18,
                                      ),
                                    ],
                                  ],
                                ),
                              ],
                            ),
                          ),
                        );
                      }),
                const SizedBox(height: 18),
                const Text(
                  'Submitted Attendance History',
                  style: TextStyle(
                    fontWeight: FontWeight.w800,
                    fontSize: 15,
                    color: AnsirkColors.textPrimary,
                  ),
                ),
                const SizedBox(height: 10),
                if (historyRecords.isEmpty)
                  const _EmptyNotice(
                    message:
                        'No submitted attendance records are available for this class yet.',
                  )
                else
                  ...historyRecords.map((record) {
                    final subject = record['subject']?.toString() ?? '';
                    final date = record['date']?.toString() ?? '';
                    final period = record['period']?.toString() ?? '';
                    final teacher = record['teacherName']?.toString() ?? '';
                    final counts = _recordCounts(record);
                    return InkWell(
                      onTap: () => onOpenHistoryRecord(record),
                      borderRadius: BorderRadius.circular(16),
                      child: Container(
                        margin: const EdgeInsets.only(bottom: 10),
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: AnsirkColors.surface,
                          borderRadius: BorderRadius.circular(16),
                          border: Border.all(color: AnsirkColors.border),
                        ),
                        child: Row(
                          children: [
                            Container(
                              width: 44,
                              height: 44,
                              alignment: Alignment.center,
                              decoration: BoxDecoration(
                                color: AnsirkColors.successBg,
                                borderRadius: BorderRadius.circular(12),
                              ),
                              child: const Icon(
                                Icons.fact_check_outlined,
                                color: AnsirkColors.success,
                              ),
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Column(
                                crossAxisAlignment: CrossAxisAlignment.start,
                                children: [
                                  Text(
                                    '$subject - Period $period',
                                    style: const TextStyle(
                                      color: AnsirkColors.textPrimary,
                                      fontWeight: FontWeight.w900,
                                    ),
                                  ),
                                  const SizedBox(height: 3),
                                  Text(
                                    '$date - $teacher',
                                    style: const TextStyle(
                                      color: AnsirkColors.textMuted,
                                      fontSize: 12,
                                    ),
                                  ),
                                ],
                              ),
                            ),
                            Wrap(
                              spacing: 6,
                              children: [
                                BadgeChip(
                                  label: 'P ${counts['Present']}',
                                  color: AnsirkColors.success,
                                ),
                                BadgeChip(
                                  label: 'L ${counts['Late']}',
                                  color: AnsirkColors.warning,
                                ),
                                BadgeChip(
                                  label: 'A ${counts['Absent']}',
                                  color: AnsirkColors.danger,
                                ),
                              ],
                            ),
                            const SizedBox(width: 8),
                            const Icon(
                              Icons.chevron_right_rounded,
                              color: AnsirkColors.textMuted,
                            ),
                          ],
                        ),
                      ),
                    );
                  }),
                const SizedBox(height: 80),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _PeriodAttendanceView extends StatefulWidget {
  final Map<String, dynamic> record;
  final Teacher teacher;
  final bool canMark;
  final VoidCallback onBack;
  final ValueChanged<Map<String, dynamic>> onSave;

  const _PeriodAttendanceView({
    required this.record,
    required this.teacher,
    required this.canMark,
    required this.onBack,
    required this.onSave,
  });

  @override
  State<_PeriodAttendanceView> createState() => _PeriodAttendanceViewState();
}

class _PeriodAttendanceViewState extends State<_PeriodAttendanceView> {
  late Map<String, dynamic> _record;
  late List<Map<String, dynamic>> _studentRecords;
  final _editReasonController = TextEditingController();
  bool _editMode = false;
  Map<String, String> _originalStatuses = {};

  bool get _isSubmitted => _record['submitted'] == true;
  bool get _canMark => widget.canMark;

  @override
  void initState() {
    super.initState();
    _record = Map<String, dynamic>.from(widget.record);
    _studentRecords = (_record['records'] as List<dynamic>)
        .map((record) => Map<String, dynamic>.from(record as Map))
        .toList();
  }

  @override
  void dispose() {
    _editReasonController.dispose();
    super.dispose();
  }

  void _setStatus(int index, String status) {
    if (!_canMark) return;
    if (!_editMode && _isSubmitted) return;
    setState(() => _studentRecords[index]['status'] = status);
  }

  void _setAll(String status) {
    if (!_canMark) return;
    setState(() {
      for (final record in _studentRecords) {
        record['status'] = status;
      }
    });
  }

  int _count(String status) {
    return _studentRecords.where((record) => record['status'] == status).length;
  }

  Color _statusColor(String status) {
    if (status == 'Present') return AnsirkColors.success;
    if (status == 'Absent') return AnsirkColors.danger;
    return AnsirkColors.warning;
  }

  void _submitAttendance() {
    if (!_canMark) return;
    final updated = Map<String, dynamic>.from(_record);
    updated['records'] = _studentRecords;
    updated['submitted'] = true;
    widget.onSave(updated);
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          'Attendance saved for ${_record['subject']} Period ${_record['period']}',
        ),
        backgroundColor: AnsirkColors.success,
        behavior: SnackBarBehavior.floating,
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
      ),
    );
  }

  void _startEdit() {
    _originalStatuses = {
      for (final record in _studentRecords)
        record['studentId'].toString(): record['status'].toString(),
    };
    setState(() {
      _editMode = true;
      _editReasonController.clear();
    });
  }

  void _saveEdit() {
    if (!_canMark) return;
    if (_editReasonController.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text('Please provide a reason for editing attendance.'),
        ),
      );
      return;
    }

    final changes = <String>[];
    for (final record in _studentRecords) {
      final oldStatus = _originalStatuses[record['studentId'].toString()] ?? '';
      if (oldStatus != record['status']) {
        changes.add('${record['name']}: $oldStatus -> ${record['status']}');
      }
    }

    final now = DateTime.now();
    final editEntry = {
      'editedBy': widget.teacher.name,
      'editedAt':
          '${now.day}/${now.month}/${now.year} ${now.hour}:${now.minute.toString().padLeft(2, '0')}',
      'reason': _editReasonController.text.trim(),
      'changes': changes.join(', '),
    };
    final history = List<dynamic>.from(_record['editHistory'] as List? ?? []);
    history.add(editEntry);

    final updated = Map<String, dynamic>.from(_record);
    updated['records'] = _studentRecords;
    updated['editHistory'] = history;
    updated['submitted'] = true;

    setState(() {
      _editMode = false;
      _record = updated;
    });
    widget.onSave(updated);
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Attendance updated. Edit reason recorded.'),
        backgroundColor: AnsirkColors.success,
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final editHistory = (_record['editHistory'] as List<dynamic>?) ?? [];

    return SafeArea(
      top: false,
      child: Column(
        children: [
          Container(
            padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 14),
            decoration: const BoxDecoration(
              color: AnsirkColors.surface,
              border: Border(bottom: BorderSide(color: AnsirkColors.border)),
            ),
            child: Row(
              children: [
                IconButton(
                  onPressed: widget.onBack,
                  icon: const Icon(
                    Icons.arrow_back_rounded,
                    color: AnsirkColors.textPrimary,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        '${_record['subject']} - Period ${_record['period']}',
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          fontSize: 15,
                          color: AnsirkColors.textPrimary,
                        ),
                      ),
                      Text(
                        'Class ${_record['class']}${_record['section']} - ${_record['date']}',
                        style: const TextStyle(
                          fontSize: 12,
                          color: AnsirkColors.textMuted,
                        ),
                      ),
                    ],
                  ),
                ),
                if (_isSubmitted && _canMark && !_editMode)
                  TextButton.icon(
                    onPressed: _startEdit,
                    icon: const Icon(Icons.edit_rounded, size: 16),
                    label: const Text('Edit'),
                    style: TextButton.styleFrom(
                      foregroundColor: AnsirkColors.warning,
                    ),
                  ),
              ],
            ),
          ),
          Expanded(
            child: ListView(
              padding: const EdgeInsets.all(16),
              children: [
                LayoutBuilder(
                  builder: (context, constraints) {
                    final crossAxisCount = constraints.maxWidth > 600 ? 4 : 2;
                    return GridView.count(
                      crossAxisCount: crossAxisCount,
                      childAspectRatio: 1.7,
                      crossAxisSpacing: 10,
                      mainAxisSpacing: 10,
                      shrinkWrap: true,
                      physics: const NeverScrollableScrollPhysics(),
                      children: [
                        StatCard(
                          title: 'Total',
                          value: '${_studentRecords.length}',
                          icon: Icons.groups_outlined,
                        ),
                        StatCard(
                          title: 'Present',
                          value: '${_count('Present')}',
                          icon: Icons.check_circle_outline,
                          color: AnsirkColors.success,
                        ),
                        StatCard(
                          title: 'Absent',
                          value: '${_count('Absent')}',
                          icon: Icons.cancel_outlined,
                          color: AnsirkColors.danger,
                        ),
                        StatCard(
                          title: 'Late',
                          value: '${_count('Late')}',
                          icon: Icons.schedule_outlined,
                          color: AnsirkColors.warning,
                        ),
                      ],
                    );
                  },
                ),
                const SizedBox(height: 14),
                if (!_canMark) ...[
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AnsirkColors.infoBg,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: AnsirkColors.info.withValues(alpha: 0.25),
                      ),
                    ),
                    child: const Text(
                      'View only: this attendance belongs to another subject. You can review it but cannot edit or submit it.',
                      style: TextStyle(
                        color: AnsirkColors.info,
                        fontSize: 12,
                        fontWeight: FontWeight.w700,
                      ),
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                if (_editMode) ...[
                  Container(
                    padding: const EdgeInsets.all(14),
                    decoration: BoxDecoration(
                      color: AnsirkColors.warningBg,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: AnsirkColors.warning.withValues(alpha: 0.4),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Reason for editing attendance (required)',
                          style: TextStyle(
                            fontWeight: FontWeight.w700,
                            color: AnsirkColors.warning,
                            fontSize: 13,
                          ),
                        ),
                        const SizedBox(height: 8),
                        TextField(
                          controller: _editReasonController,
                          maxLines: 2,
                          decoration: const InputDecoration(
                            hintText:
                                'Example: student came in late, correcting status',
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                if (editHistory.isNotEmpty) ...[
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AnsirkColors.infoBg,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: AnsirkColors.info.withValues(alpha: 0.25),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          children: [
                            const Icon(
                              Icons.history_rounded,
                              color: AnsirkColors.info,
                              size: 16,
                            ),
                            const SizedBox(width: 6),
                            Text(
                              'Edit History (${editHistory.length})',
                              style: const TextStyle(
                                fontWeight: FontWeight.w700,
                                color: AnsirkColors.info,
                                fontSize: 13,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 8),
                        ...editHistory.map((edit) {
                          final entry = edit as Map<String, dynamic>;
                          return Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  '${entry['editedBy']} - ${entry['editedAt']}',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    color: AnsirkColors.info,
                                  ),
                                ),
                                Text(
                                  'Reason: ${entry['reason']}',
                                  style: const TextStyle(
                                    fontSize: 11,
                                    color: AnsirkColors.textSecondary,
                                  ),
                                ),
                                if (entry['changes'] != null &&
                                    entry['changes'].toString().isNotEmpty)
                                  Text(
                                    'Changes: ${entry['changes']}',
                                    style: const TextStyle(
                                      fontSize: 11,
                                      color: AnsirkColors.textMuted,
                                    ),
                                  ),
                              ],
                            ),
                          );
                        }),
                      ],
                    ),
                  ),
                  const SizedBox(height: 12),
                ],
                if (_canMark && (!_isSubmitted || _editMode)) ...[
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () => _setAll('Present'),
                          icon: const Icon(Icons.done_all_rounded, size: 16),
                          label: const Text('All Present'),
                          style: OutlinedButton.styleFrom(
                            foregroundColor: AnsirkColors.success,
                            side: const BorderSide(color: AnsirkColors.success),
                          ),
                        ),
                      ),
                      const SizedBox(width: 10),
                      Expanded(
                        child: ElevatedButton.icon(
                          onPressed: _editMode ? _saveEdit : _submitAttendance,
                          icon: Icon(
                            _editMode
                                ? Icons.save_rounded
                                : Icons.check_rounded,
                            size: 16,
                          ),
                          label: Text(_editMode ? 'Save Edit' : 'Submit'),
                          style: ElevatedButton.styleFrom(
                            backgroundColor: AnsirkColors.primary,
                            foregroundColor: Colors.white,
                          ),
                        ),
                      ),
                    ],
                  ),
                  const SizedBox(height: 14),
                ],
                ..._studentRecords.asMap().entries.map((entry) {
                  final index = entry.key;
                  final student = entry.value;
                  final status = student['status'].toString();
                  final photoUrl = student['photoUrl']?.toString() ?? '';
                  final editable = _canMark && (!_isSubmitted || _editMode);

                  return Container(
                    margin: const EdgeInsets.only(bottom: 10),
                    padding: const EdgeInsets.all(14),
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
                              radius: 18,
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
                                        fontSize: 11,
                                      ),
                                    )
                                  : null,
                            ),
                            const SizedBox(width: 12),
                            Expanded(
                              child: Text(
                                student['name'].toString(),
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                  color: AnsirkColors.textPrimary,
                                ),
                              ),
                            ),
                            BadgeChip(
                              label: status,
                              color: _statusColor(status),
                            ),
                          ],
                        ),
                        if (editable) ...[
                          const SizedBox(height: 10),
                          Row(
                            children: ['Present', 'Absent', 'Late'].map((
                              option,
                            ) {
                              final selected = option == status;
                              return Expanded(
                                child: Padding(
                                  padding: const EdgeInsets.only(right: 6),
                                  child: OutlinedButton(
                                    onPressed: () => _setStatus(index, option),
                                    style: OutlinedButton.styleFrom(
                                      foregroundColor: selected
                                          ? Colors.white
                                          : AnsirkColors.textSecondary,
                                      backgroundColor: selected
                                          ? _statusColor(option)
                                          : Colors.transparent,
                                      side: BorderSide(
                                        color: selected
                                            ? _statusColor(option)
                                            : AnsirkColors.border,
                                      ),
                                      shape: RoundedRectangleBorder(
                                        borderRadius: BorderRadius.circular(10),
                                      ),
                                      padding: const EdgeInsets.symmetric(
                                        vertical: 8,
                                      ),
                                    ),
                                    child: Text(
                                      option,
                                      style: const TextStyle(fontSize: 12),
                                    ),
                                  ),
                                ),
                              );
                            }).toList(),
                          ),
                        ],
                      ],
                    ),
                  );
                }),
                const SizedBox(height: 80),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

class _BreakPeriodTile extends StatelessWidget {
  final Map<String, String> period;

  const _BreakPeriodTile({required this.period});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 8),
      padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
      decoration: BoxDecoration(
        color: AnsirkColors.warningBg,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AnsirkColors.warning.withValues(alpha: 0.2)),
      ),
      child: Row(
        children: [
          const Icon(
            Icons.free_breakfast_rounded,
            color: AnsirkColors.warning,
            size: 18,
          ),
          const SizedBox(width: 10),
          Text(
            period['subject'] ?? 'Break',
            style: const TextStyle(
              color: AnsirkColors.warning,
              fontWeight: FontWeight.w700,
              fontSize: 13,
            ),
          ),
          const SizedBox(width: 8),
          Text(
            period['time'] ?? '',
            style: const TextStyle(color: AnsirkColors.warning, fontSize: 12),
          ),
        ],
      ),
    );
  }
}

class _EmptyNotice extends StatelessWidget {
  final String message;

  const _EmptyNotice({required this.message});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Text(
        message,
        style: const TextStyle(
          color: AnsirkColors.textMuted,
          fontWeight: FontWeight.w700,
        ),
      ),
    );
  }
}

bool _isBreakPeriod(Map<String, String> period) {
  return period['subject'] == 'Break' || period['subject'] == 'Lunch';
}

Map<String, int> _recordCounts(Map<String, dynamic> record) {
  final counts = {'Present': 0, 'Late': 0, 'Absent': 0};
  final records = record['records'];
  if (records is! List) return counts;
  for (final item in records.whereType<Map>()) {
    final status = item['status']?.toString() ?? 'Present';
    counts[status] = (counts[status] ?? 0) + 1;
  }
  return counts;
}
