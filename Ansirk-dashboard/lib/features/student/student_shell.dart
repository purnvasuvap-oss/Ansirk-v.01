import 'package:flutter/material.dart';

import '../../core/constants/colors.dart';
import '../../core/constants/dummy_data.dart';
import '../../core/services/data_service.dart';
import '../auth/role_select_screen.dart';
import 'screens/student_dashboard_screens.dart';
import 'screens/student_extra_screens.dart';
import 'student_practice_models.dart';

class StudentShell extends StatefulWidget {
  final Map<String, dynamic> user;

  const StudentShell({super.key, required this.user});

  @override
  State<StudentShell> createState() => _StudentShellState();
}

class _StudentShellState extends State<StudentShell> {
  int _selectedIndex = 0;
  bool _loading = true;
  bool _darkMode = false;
  Map<String, dynamic>? _student;
  final List<StudentPracticeAttempt> _practiceAttempts = [];

  @override
  void initState() {
    super.initState();
    _prepareStudent();
  }

  Future<void> _prepareStudent() async {
    try {
      await DataService().hydrateDemoData();
    } catch (_) {
      // Keep rendering with any data already available in memory.
    }
    if (!mounted) return;
    setState(() {
      _student = _resolveStudent();
      _loading = false;
    });
  }

  Map<String, dynamic> _resolveStudent() {
    for (final student in DummyData.class7AStudents) {
      if (student['id']?.toString() == widget.user['id']?.toString()) {
        return student;
      }
      if (student['rollNumber']?.toString() ==
          widget.user['loginId']?.toString()) {
        return student;
      }
    }
    return widget.user;
  }

  void _selectPage(String label) {
    final student = _student;
    if (student == null) return;
    final items = _buildItems(student);
    final index = items.indexWhere((item) => item.label == label);
    if (index == -1) return;
    setState(() => _selectedIndex = index);
  }

  List<_StudentNavItem> _buildItems(Map<String, dynamic> student) {
    return [
      _StudentNavItem(
        label: 'Home',
        icon: Icons.dashboard_outlined,
        screen: StudentHomeScreen(
          student: student,
          onOpenPage: _selectPage,
          attempts: _practiceAttempts,
        ),
      ),
      _StudentNavItem(
        label: 'Practice',
        icon: Icons.sports_esports_outlined,
        screen: StudentPracticeZoneScreen(
          student: student,
          attempts: _practiceAttempts,
          onAttemptSaved: (attempt) {
            setState(() => _practiceAttempts.add(attempt));
          },
        ),
      ),
      _StudentNavItem(
        label: 'Homework',
        icon: Icons.assignment_outlined,
        screen: StudentHomeworkScreen(student: student),
      ),
      _StudentNavItem(
        label: 'Tests',
        icon: Icons.quiz_outlined,
        screen: StudentTestsScreen(student: student),
      ),
      _StudentNavItem(
        label: 'Results',
        icon: Icons.trending_up_outlined,
        screen: StudentProgressScreen(student: student),
      ),
      _StudentNavItem(
        label: 'Support',
        icon: Icons.center_focus_strong_outlined,
        screen: StudentPersonalizedSupportScreen(
          student: student,
          attempts: _practiceAttempts,
        ),
      ),
      _StudentNavItem(
        label: 'Timetable',
        icon: Icons.calendar_month_outlined,
        screen: StudentTimetableScreen(student: student),
      ),
      _StudentNavItem(
        label: 'Attendance',
        icon: Icons.fact_check_outlined,
        screen: StudentAttendanceScreen(student: student),
      ),
      _StudentNavItem(
        label: 'Resources',
        icon: Icons.folder_copy_outlined,
        screen: StudentResourcesScreen(student: student),
      ),
      _StudentNavItem(
        label: 'AI Doubt',
        icon: Icons.auto_awesome_outlined,
        screen: StudentAiDoubtCenterScreen(student: student),
      ),
      _StudentNavItem(
        label: 'Live',
        icon: Icons.video_call_outlined,
        screen: StudentLiveClassesScreen(student: student),
      ),
      _StudentNavItem(
        label: 'Notifications',
        icon: Icons.notifications_none_outlined,
        screen: StudentNotificationsScreen(student: student),
      ),
      _StudentNavItem(
        label: 'Bus',
        icon: Icons.directions_bus_outlined,
        screen: StudentBusScreen(student: student),
      ),
      _StudentNavItem(
        label: 'Achievements',
        icon: Icons.emoji_events_outlined,
        screen: StudentAchievementsScreen(student: student),
      ),
      _StudentNavItem(
        label: 'Gallery',
        icon: Icons.photo_library_outlined,
        screen: StudentGalleryScreen(student: student),
      ),
      _StudentNavItem(
        label: 'Profile',
        icon: Icons.person_outline_rounded,
        screen: StudentProfileScreen(student: student),
      ),
    ];
  }

  void _logout() {
    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute(builder: (_) => const RoleSelectScreen()),
      (route) => false,
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loading) {
      return const Scaffold(
        backgroundColor: AnsirkColors.background,
        body: Center(child: CircularProgressIndicator()),
      );
    }

    final student = _student ?? widget.user;
    final items = _buildItems(student);
    final selectedItem = items[_selectedIndex.clamp(0, items.length - 1)];
    final isDesktop = MediaQuery.of(context).size.width >= 768;

    if (isDesktop) {
      return Theme(
        data: _studentTheme(_darkMode),
        child: Scaffold(
          backgroundColor: _darkMode
              ? const Color(0xFF0F172A)
              : AnsirkColors.background,
          body: Row(
            children: [
              _StudentSidebar(
                student: student,
                items: items,
                selectedIndex: _selectedIndex,
                darkMode: _darkMode,
                onSelected: (index) => setState(() => _selectedIndex = index),
                onToggleTheme: () => setState(() => _darkMode = !_darkMode),
                onLogout: _logout,
              ),
              Expanded(
                child: Column(
                  children: [
                    _StudentDesktopHeader(
                      title: selectedItem.label,
                      student: student,
                      darkMode: _darkMode,
                      onToggleTheme: () =>
                          setState(() => _darkMode = !_darkMode),
                      onLogout: _logout,
                    ),
                    Expanded(
                      child: IndexedStack(
                        index: _selectedIndex,
                        children: items.map((item) => item.screen).toList(),
                      ),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
    }

    return Theme(
      data: _studentTheme(_darkMode),
      child: Scaffold(
        backgroundColor: _darkMode
            ? const Color(0xFF0F172A)
            : AnsirkColors.background,
        appBar: AppBar(
          titleSpacing: 16,
          title: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                selectedItem.label,
                style: const TextStyle(
                  fontSize: 18,
                  fontWeight: FontWeight.w800,
                ),
              ),
              Text(
                '${student['name']} - Class ${StudentDashboardHelpers.classKey(student)}',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: TextStyle(
                  color: _darkMode
                      ? const Color(0xFFCBD5E1)
                      : AnsirkColors.textMuted,
                  fontSize: 12,
                  fontWeight: FontWeight.w600,
                ),
              ),
            ],
          ),
          actions: [
            IconButton(
              tooltip: _darkMode ? 'Light mode' : 'Dark mode',
              onPressed: () => setState(() => _darkMode = !_darkMode),
              icon: Icon(
                _darkMode
                    ? Icons.light_mode_outlined
                    : Icons.dark_mode_outlined,
              ),
            ),
            IconButton(
              tooltip: 'Logout',
              onPressed: _logout,
              icon: const Icon(Icons.logout_rounded),
            ),
            const SizedBox(width: 4),
          ],
        ),
        body: IndexedStack(
          index: _selectedIndex,
          children: items.map((item) => item.screen).toList(),
        ),
        bottomNavigationBar: _StudentNavigationBar(
          items: items,
          selectedIndex: _selectedIndex,
          darkMode: _darkMode,
          onSelected: (index) => setState(() => _selectedIndex = index),
        ),
      ),
    );
  }
}

ThemeData _studentTheme(bool darkMode) {
  final base = darkMode ? ThemeData.dark() : ThemeData.light();
  return base.copyWith(
    colorScheme: ColorScheme.fromSeed(
      seedColor: AnsirkColors.success,
      brightness: darkMode ? Brightness.dark : Brightness.light,
    ),
    scaffoldBackgroundColor: darkMode
        ? const Color(0xFF0F172A)
        : AnsirkColors.background,
    appBarTheme: AppBarTheme(
      backgroundColor: darkMode
          ? const Color(0xFF111827)
          : AnsirkColors.background,
      foregroundColor: darkMode ? Colors.white : AnsirkColors.textPrimary,
      elevation: 0,
    ),
  );
}

class _StudentNavItem {
  final String label;
  final IconData icon;
  final Widget screen;

  const _StudentNavItem({
    required this.label,
    required this.icon,
    required this.screen,
  });
}

class _StudentSidebar extends StatelessWidget {
  final Map<String, dynamic> student;
  final List<_StudentNavItem> items;
  final int selectedIndex;
  final bool darkMode;
  final ValueChanged<int> onSelected;
  final VoidCallback onToggleTheme;
  final VoidCallback onLogout;

  const _StudentSidebar({
    required this.student,
    required this.items,
    required this.selectedIndex,
    required this.darkMode,
    required this.onSelected,
    required this.onToggleTheme,
    required this.onLogout,
  });

  @override
  Widget build(BuildContext context) {
    final photoUrl = StudentDashboardHelpers.photoUrl(student);

    return Container(
      width: 276,
      color: darkMode ? const Color(0xFF111827) : AnsirkColors.surface,
      child: SafeArea(
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Padding(
              padding: const EdgeInsets.fromLTRB(18, 20, 18, 18),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  const Text(
                    'Ansirk',
                    style: TextStyle(
                      color: AnsirkColors.textPrimary,
                      fontSize: 24,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Student Dashboard',
                    style: TextStyle(
                      color: AnsirkColors.textSecondary,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AnsirkColors.successBg,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: AnsirkColors.success.withValues(alpha: 0.22),
                      ),
                    ),
                    child: Row(
                      children: [
                        CircleAvatar(
                          radius: 20,
                          backgroundColor: AnsirkColors.success,
                          backgroundImage: photoUrl.isNotEmpty
                              ? NetworkImage(photoUrl)
                              : null,
                          child: photoUrl.isEmpty
                              ? Text(
                                  StudentDashboardHelpers.initial(student),
                                  style: const TextStyle(
                                    color: Colors.white,
                                    fontWeight: FontWeight.w900,
                                  ),
                                )
                              : null,
                        ),
                        const SizedBox(width: 10),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                student['name']?.toString() ?? 'Student',
                                maxLines: 1,
                                overflow: TextOverflow.ellipsis,
                                style: const TextStyle(
                                  color: AnsirkColors.textPrimary,
                                  fontWeight: FontWeight.w900,
                                ),
                              ),
                              const SizedBox(height: 3),
                              Text(
                                'Class ${StudentDashboardHelpers.classKey(student)} - Roll ${student['rollNumber'] ?? '-'}',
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
                      ],
                    ),
                  ),
                  const SizedBox(height: 10),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: onToggleTheme,
                      icon: Icon(
                        darkMode
                            ? Icons.light_mode_outlined
                            : Icons.dark_mode_outlined,
                        size: 18,
                      ),
                      label: Text(darkMode ? 'Light Mode' : 'Dark Mode'),
                    ),
                  ),
                ],
              ),
            ),
            Expanded(
              child: ListView.separated(
                padding: const EdgeInsets.symmetric(horizontal: 12),
                itemCount: items.length,
                separatorBuilder: (context, index) => const SizedBox(height: 4),
                itemBuilder: (context, index) {
                  final item = items[index];
                  final selected = index == selectedIndex;
                  return InkWell(
                    onTap: () => onSelected(index),
                    borderRadius: BorderRadius.circular(12),
                    child: AnimatedContainer(
                      duration: const Duration(milliseconds: 180),
                      height: 48,
                      padding: const EdgeInsets.symmetric(horizontal: 12),
                      decoration: BoxDecoration(
                        color: selected
                            ? AnsirkColors.successBg
                            : Colors.transparent,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: selected
                              ? AnsirkColors.success.withValues(alpha: 0.45)
                              : Colors.transparent,
                        ),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            item.icon,
                            color: selected
                                ? AnsirkColors.success
                                : AnsirkColors.textMuted,
                            size: 21,
                          ),
                          const SizedBox(width: 12),
                          Expanded(
                            child: Text(
                              item.label,
                              maxLines: 1,
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                color: selected
                                    ? AnsirkColors.textPrimary
                                    : AnsirkColors.textSecondary,
                                fontWeight: selected
                                    ? FontWeight.w800
                                    : FontWeight.w600,
                                fontSize: 14,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(12, 12, 12, 18),
              child: SizedBox(
                width: double.infinity,
                child: OutlinedButton.icon(
                  onPressed: onLogout,
                  icon: const Icon(Icons.logout_rounded, size: 18),
                  label: const Text('Logout'),
                ),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _StudentDesktopHeader extends StatelessWidget {
  final String title;
  final Map<String, dynamic> student;
  final bool darkMode;
  final VoidCallback onToggleTheme;
  final VoidCallback onLogout;

  const _StudentDesktopHeader({
    required this.title,
    required this.student,
    required this.darkMode,
    required this.onToggleTheme,
    required this.onLogout,
  });

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      bottom: false,
      child: Container(
        height: 78,
        padding: const EdgeInsets.symmetric(horizontal: 24),
        decoration: BoxDecoration(
          color: darkMode ? const Color(0xFF0F172A) : AnsirkColors.background,
          border: Border(
            bottom: BorderSide(
              color: darkMode ? const Color(0xFF334155) : AnsirkColors.border,
            ),
          ),
        ),
        child: Row(
          children: [
            Expanded(
              child: Column(
                mainAxisAlignment: MainAxisAlignment.center,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    title,
                    style: const TextStyle(
                      color: AnsirkColors.textPrimary,
                      fontSize: 22,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  Text(
                    '${student['name']} - Class ${StudentDashboardHelpers.classKey(student)}',
                    style: const TextStyle(
                      color: AnsirkColors.textMuted,
                      fontSize: 12,
                    ),
                  ),
                ],
              ),
            ),
            IconButton(
              tooltip: darkMode ? 'Light mode' : 'Dark mode',
              onPressed: onToggleTheme,
              icon: Icon(
                darkMode ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
              ),
            ),
            const SizedBox(width: 8),
            OutlinedButton.icon(
              onPressed: onLogout,
              icon: const Icon(Icons.logout_rounded, size: 18),
              label: const Text('Logout'),
            ),
          ],
        ),
      ),
    );
  }
}

class _StudentNavigationBar extends StatelessWidget {
  final List<_StudentNavItem> items;
  final int selectedIndex;
  final bool darkMode;
  final ValueChanged<int> onSelected;

  const _StudentNavigationBar({
    required this.items,
    required this.selectedIndex,
    required this.darkMode,
    required this.onSelected,
  });

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Container(
        height: 76,
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        decoration: BoxDecoration(
          color: darkMode ? const Color(0xFF111827) : AnsirkColors.surface,
          border: Border(
            top: BorderSide(
              color: darkMode ? const Color(0xFF334155) : AnsirkColors.border,
            ),
          ),
        ),
        child: ListView.separated(
          scrollDirection: Axis.horizontal,
          itemBuilder: (context, index) {
            final item = items[index];
            final selected = index == selectedIndex;
            return InkWell(
              onTap: () => onSelected(index),
              borderRadius: BorderRadius.circular(14),
              child: AnimatedContainer(
                duration: const Duration(milliseconds: 180),
                width: 104,
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 7,
                ),
                decoration: BoxDecoration(
                  color: selected ? AnsirkColors.successBg : Colors.transparent,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: selected
                        ? AnsirkColors.success.withValues(alpha: 0.45)
                        : Colors.transparent,
                  ),
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      item.icon,
                      color: selected
                          ? AnsirkColors.success
                          : AnsirkColors.textMuted,
                      size: 21,
                    ),
                    const SizedBox(height: 4),
                    Text(
                      item.label,
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                      style: TextStyle(
                        color: selected
                            ? AnsirkColors.success
                            : AnsirkColors.textMuted,
                        fontSize: 11,
                        fontWeight: selected
                            ? FontWeight.w800
                            : FontWeight.w600,
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
          separatorBuilder: (context, index) => const SizedBox(width: 4),
          itemCount: items.length,
        ),
      ),
    );
  }
}
