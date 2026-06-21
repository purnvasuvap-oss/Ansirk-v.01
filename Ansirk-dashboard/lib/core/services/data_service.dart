import 'dart:convert';

import 'package:flutter/services.dart';

import '../constants/dummy_data.dart';

class DataService {
  static final DataService _instance = DataService._internal();

  factory DataService() => _instance;

  DataService._internal();

  final Map<String, Map<String, dynamic>> _cache = {};
  bool _baseHydrated = false;

  Future<Map<String, dynamic>> loadJson(String path) async {
    final cached = _cache[path];
    if (cached != null) return cached;
    final data = await rootBundle.loadString(path);
    final decoded = jsonDecode(data) as Map<String, dynamic>;
    _cache[path] = decoded;
    return decoded;
  }

  Future<List<Map<String, dynamic>>> getUsers() async {
    final data = await loadJson('assets/data/users.json');
    return _asMapList(data['users']);
  }

  Future<Map<String, dynamic>?> findUser(
    String loginId,
    String password,
  ) async {
    final users = await getUsers();
    for (final user in users) {
      if (user['loginId'] == loginId && user['password'] == password) {
        return user;
      }
    }
    return null;
  }

  Future<void> hydrateDemoData({String activeTeacherId = 'TCH001'}) async {
    final users = await getUsers();
    DummyData.demoTeachers = users
        .where((user) => user['type'] == 'teacher')
        .map(Teacher.fromJson)
        .toList();

    if (_baseHydrated) {
      await _hydrateTimetable(activeTeacherId);
      return;
    }

    await Future.wait([
      _hydrateStudents(),
      _hydrateHomework(),
      _hydrateTests(),
      _hydrateResources(),
      _hydrateNotifications(),
      _hydrateTimetable(activeTeacherId),
      _hydrateGallery(),
      _hydrateAchievements(),
      _hydrateLeaveRequests(),
    ]);
    _baseHydrated = true;
  }

  Future<Map<String, dynamic>> getSchoolInfo() {
    return loadJson('assets/data/school.json');
  }

  Future<List<Map<String, dynamic>>> getLiveClassesByTeacher(
    String teacherId,
  ) async {
    final data = await loadJson('assets/data/live_classes.json');
    return _asMapList(
      data['classes'],
    ).where((item) => item['teacherId'] == teacherId).toList();
  }

  Future<void> _hydrateStudents() async {
    final data = await loadJson('assets/data/students.json');
    final attendance = await loadJson('assets/data/attendance.json');
    final latestRecord = _asMapList(attendance['records']).isEmpty
        ? <String, dynamic>{}
        : _asMapList(attendance['records']).first;
    final latestStatuses = {
      for (final item in _asMapList(latestRecord['data']))
        item['studentId'].toString(): item['status'].toString(),
    };

    DummyData.class7AStudents = _asMapList(data['students']).map((student) {
      final summary =
          student['attendanceSummary'] as Map<String, dynamic>? ?? {};
      final father = student['father'] as Map<String, dynamic>? ?? {};
      return {
        ...student,
        'class': '${student['class']}${student['section']}',
        'attendance': summary['percentage'] ?? 0,
        'parentContact': father['contact'] ?? '',
        'status': latestStatuses[student['id']] ?? 'Present',
      };
    }).toList();
  }

  Future<void> _hydrateHomework() async {
    final data = await loadJson('assets/data/homework.json');
    DummyData.homeworkList = _asMapList(data['homework']).map((item) {
      return {...item, 'class': '${item['class']}${item['section']}'};
    }).toList();
  }

  Future<void> _hydrateTests() async {
    final data = await loadJson('assets/data/tests.json');
    DummyData.tests = _asMapList(data['tests']).map((item) {
      return {
        ...item,
        'class': '${item['class']}${item['section']}',
        'duration': '${item['duration']} mins',
      };
    }).toList();
  }

  Future<void> _hydrateResources() async {
    final data = await loadJson('assets/data/resources.json');
    DummyData.resources = _asMapList(data['resources']).map((item) {
      return {
        ...item,
        'class': item['class'].toString().isEmpty
            ? ''
            : '${item['class']}${item['section']}',
        'target': item['visibility'] == 'personal'
            ? 'My Resources'
            : 'Student Resources',
      };
    }).toList();
  }

  Future<void> _hydrateNotifications() async {
    final data = await loadJson('assets/data/notifications.json');
    DummyData.sentNotifications = _asMapList(data['notifications']);
  }

  Future<void> _hydrateTimetable(String teacherId) async {
    final data = await loadJson('assets/data/timetable.json');
    final schedules =
        data['schedules'] as Map<String, dynamic>? ?? <String, dynamic>{};
    final primary = schedules[teacherId] as Map<String, dynamic>? ?? {};
    DummyData.teacherTimetable = primary.map((day, periods) {
      return MapEntry(
        day,
        _asMapList(periods)
            .map(
              (period) => {
                'period': period['period']?.toString() ?? '',
                'time': period['time']?.toString() ?? '',
                'class': period['class']?.toString() ?? '',
                'subject': period['subject']?.toString() ?? '',
              },
            )
            .toList(),
      );
    });
  }

  Future<void> _hydrateGallery() async {
    final data = await loadJson('assets/data/gallery.json');
    DummyData.galleryItems = _asMapList(data['items']);
  }

  Future<void> _hydrateAchievements() async {
    final data = await loadJson('assets/data/achievements.json');
    DummyData.achievements = _asMapList(data['achievements']);
  }

  Future<void> _hydrateLeaveRequests() async {
    final data = await loadJson('assets/data/leave_requests.json');
    DummyData.leaveRequests = _asMapList(data['leaveRequests']);
  }

  List<Map<String, dynamic>> _asMapList(Object? value) {
    if (value is! List) return [];
    return value
        .whereType<Map>()
        .map((item) => Map<String, dynamic>.from(item))
        .toList();
  }
}
