import 'package:flutter/material.dart';

import '../../core/constants/colors.dart';
import '../../core/constants/dummy_data.dart';
import '../auth/role_select_screen.dart';
import 'screens/teacher_achievements.dart';
import 'screens/teacher_attendance.dart';
import 'screens/teacher_dashboard.dart';
import 'screens/teacher_gallery.dart';
import 'screens/teacher_homework.dart';
import 'screens/teacher_leave.dart';
import 'screens/teacher_live_classes.dart';
import 'screens/teacher_notifications.dart';
import 'screens/teacher_profile.dart';
import 'screens/teacher_resources.dart';
import 'screens/teacher_students.dart';
import 'screens/teacher_tests.dart';
import 'screens/teacher_timetable.dart';

class TeacherShell extends StatefulWidget {
  final Teacher teacher;

  const TeacherShell({super.key, required this.teacher});

  @override
  State<TeacherShell> createState() => _TeacherShellState();
}

class _TeacherShellState extends State<TeacherShell> {
  int _selectedIndex = 0;

  late final List<_TeacherNavItem> _items = _buildItems();

  bool get _isClassTeacher => widget.teacher.role == TeacherRole.classTeacher;
  bool get _isPrincipal => widget.teacher.role == TeacherRole.principal;
  bool get _hasStudentAccess =>
      widget.teacher.role == TeacherRole.subjectTeacher ||
      _isClassTeacher ||
      _isPrincipal ||
      widget.teacher.role == TeacherRole.yearInCharge;

  List<_TeacherNavItem> _buildItems() {
    return [
      _TeacherNavItem(
        label: 'Home',
        icon: Icons.dashboard_outlined,
        screen: TeacherDashboardScreen(
          teacher: widget.teacher,
          onOpenPage: _selectPageByLabel,
        ),
      ),
      if (_hasStudentAccess)
        _TeacherNavItem(
          label: 'Students',
          icon: Icons.groups_outlined,
          screen: TeacherStudentsScreen(teacher: widget.teacher),
        ),
      _TeacherNavItem(
        label: 'Attendance',
        icon: Icons.how_to_reg_outlined,
        screen: TeacherAttendanceScreen(teacher: widget.teacher),
      ),
      _TeacherNavItem(
        label: 'Tests',
        icon: Icons.quiz_outlined,
        screen: TeacherTestsScreen(teacher: widget.teacher),
      ),
      _TeacherNavItem(
        label: 'Homework',
        icon: Icons.assignment_outlined,
        screen: TeacherHomeworkScreen(teacher: widget.teacher),
      ),
      _TeacherNavItem(
        label: 'Resources',
        icon: Icons.folder_copy_outlined,
        screen: TeacherResourcesScreen(teacher: widget.teacher),
      ),
      _TeacherNavItem(
        label: 'Live Classes',
        icon: Icons.video_call_outlined,
        screen: TeacherLiveClassesScreen(teacher: widget.teacher),
      ),
      _TeacherNavItem(
        label: 'Notifications',
        icon: Icons.notifications_none_outlined,
        screen: TeacherNotificationsScreen(teacher: widget.teacher),
      ),
      if (_hasStudentAccess)
        _TeacherNavItem(
          label: 'Leave',
          icon: Icons.event_available_outlined,
          screen: TeacherLeaveScreen(teacher: widget.teacher),
        ),
      _TeacherNavItem(
        label: 'Timetable',
        icon: Icons.calendar_month_outlined,
        screen: TeacherTimetableScreen(teacher: widget.teacher),
      ),
      _TeacherNavItem(
        label: 'Achievements',
        icon: Icons.emoji_events_outlined,
        screen: TeacherAchievementsScreen(teacher: widget.teacher),
      ),
      _TeacherNavItem(
        label: 'Gallery',
        icon: Icons.photo_library_outlined,
        screen: TeacherGalleryScreen(teacher: widget.teacher),
      ),
      _TeacherNavItem(
        label: 'Profile',
        icon: Icons.person_outline_rounded,
        screen: TeacherProfileScreen(teacher: widget.teacher),
      ),
    ];
  }

  void _selectPageByLabel(String label) {
    final index = _items.indexWhere((item) => item.label == label);
    if (index == -1) return;
    setState(() => _selectedIndex = index);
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
    final selectedItem = _items[_selectedIndex];
    final isDesktop = MediaQuery.of(context).size.width >= 768;

    if (isDesktop) {
      return Scaffold(
        body: Row(
          children: [
            _TeacherSidebar(
              teacher: widget.teacher,
              items: _items,
              selectedIndex: _selectedIndex,
              onSelected: (index) => setState(() => _selectedIndex = index),
              onLogout: _logout,
            ),
            Expanded(
              child: Column(
                children: [
                  _TeacherDesktopHeader(
                    title: selectedItem.label,
                    teacher: widget.teacher,
                    onLogout: _logout,
                  ),
                  Expanded(
                    child: IndexedStack(
                      index: _selectedIndex,
                      children: _items.map((item) => item.screen).toList(),
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      );
    }

    return Scaffold(
      appBar: AppBar(
        titleSpacing: 16,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              selectedItem.label,
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
            ),
            Text(
              '${widget.teacher.name} - ${teacherRoleLabel(widget.teacher.role)}',
              style: const TextStyle(
                fontSize: 12,
                color: AnsirkColors.textMuted,
                fontWeight: FontWeight.w500,
              ),
            ),
          ],
        ),
        actions: [
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: IconButton(
              tooltip: 'Logout',
              onPressed: _logout,
              icon: const Icon(Icons.logout_rounded),
            ),
          ),
        ],
      ),
      body: IndexedStack(
        index: _selectedIndex,
        children: _items.map((item) => item.screen).toList(),
      ),
      bottomNavigationBar: _TeacherNavigationBar(
        items: _items,
        selectedIndex: _selectedIndex,
        onSelected: (index) => setState(() => _selectedIndex = index),
      ),
    );
  }
}

class _TeacherNavItem {
  final String label;
  final IconData icon;
  final Widget screen;

  const _TeacherNavItem({
    required this.label,
    required this.icon,
    required this.screen,
  });
}

class _TeacherNavigationBar extends StatelessWidget {
  final List<_TeacherNavItem> items;
  final int selectedIndex;
  final ValueChanged<int> onSelected;

  const _TeacherNavigationBar({
    required this.items,
    required this.selectedIndex,
    required this.onSelected,
  });

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: Container(
        height: 76,
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 10),
        decoration: const BoxDecoration(
          color: AnsirkColors.surface,
          border: Border(top: BorderSide(color: AnsirkColors.border)),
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
                width: 96,
                padding: const EdgeInsets.symmetric(
                  horizontal: 10,
                  vertical: 7,
                ),
                decoration: BoxDecoration(
                  color: selected ? AnsirkColors.primaryBg : Colors.transparent,
                  borderRadius: BorderRadius.circular(14),
                  border: Border.all(
                    color: selected
                        ? AnsirkColors.primary.withValues(alpha: 0.45)
                        : Colors.transparent,
                  ),
                ),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      item.icon,
                      color: selected
                          ? AnsirkColors.primary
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
                            ? AnsirkColors.primary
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

class _TeacherSidebar extends StatelessWidget {
  final Teacher teacher;
  final List<_TeacherNavItem> items;
  final int selectedIndex;
  final ValueChanged<int> onSelected;
  final VoidCallback onLogout;

  const _TeacherSidebar({
    required this.teacher,
    required this.items,
    required this.selectedIndex,
    required this.onSelected,
    required this.onLogout,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: 268,
      color: AnsirkColors.surface,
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
                  Text(
                    '${teacher.name} - ${teacherRoleLabel(teacher.role)}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: AnsirkColors.textSecondary,
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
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
                            ? AnsirkColors.primaryBg
                            : Colors.transparent,
                        borderRadius: BorderRadius.circular(12),
                        border: Border.all(
                          color: selected
                              ? AnsirkColors.primary.withValues(alpha: 0.45)
                              : Colors.transparent,
                        ),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            item.icon,
                            color: selected
                                ? AnsirkColors.primary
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

class _TeacherDesktopHeader extends StatelessWidget {
  final String title;
  final Teacher teacher;
  final VoidCallback onLogout;

  const _TeacherDesktopHeader({
    required this.title,
    required this.teacher,
    required this.onLogout,
  });

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      bottom: false,
      child: Container(
        height: 78,
        padding: const EdgeInsets.symmetric(horizontal: 24),
        decoration: const BoxDecoration(
          color: AnsirkColors.background,
          border: Border(bottom: BorderSide(color: AnsirkColors.border)),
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
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: AnsirkColors.textPrimary,
                      fontSize: 22,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    '${teacher.name} - ${teacherRoleLabel(teacher.role)}',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: AnsirkColors.textMuted,
                      fontSize: 13,
                      fontWeight: FontWeight.w600,
                    ),
                  ),
                ],
              ),
            ),
            IconButton(
              tooltip: 'Logout',
              onPressed: onLogout,
              icon: const Icon(Icons.logout_rounded),
            ),
          ],
        ),
      ),
    );
  }
}
