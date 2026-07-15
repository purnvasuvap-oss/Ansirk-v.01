import 'package:flutter/material.dart';

import '../../core/constants/colors.dart';
import '../../core/constants/dummy_data.dart';
import '../../core/services/data_service.dart';
import '../auth/role_select_screen.dart';
import 'screens/parent_dashboard_screens.dart';

class ParentShell extends StatefulWidget {
  final Map<String, dynamic> user;

  const ParentShell({super.key, required this.user});

  @override
  State<ParentShell> createState() => _ParentShellState();
}

class _ParentShellState extends State<ParentShell> {
  int _selectedIndex = 0;
  bool _darkMode = false;
  Map<String, dynamic>? _selectedChild;
  bool _loadingChildren = true;

  List<String> get _linkedChildIds {
    final explicitIds = <String>[];
    final studentId = widget.user['studentId']?.toString();
    if (studentId != null && studentId.isNotEmpty) explicitIds.add(studentId);

    final studentIds = widget.user['studentIds'];
    if (studentIds is List) {
      explicitIds.addAll(studentIds.map((item) => item.toString()));
    }

    return explicitIds.toSet().toList();
  }

  List<Map<String, dynamic>> get _children {
    final explicitIds = _linkedChildIds;
    final matches = DummyData.class7AStudents.where((student) {
      final id = student['id']?.toString() ?? '';
      if (explicitIds.contains(id)) return true;
      final father = student['father'];
      final mother = student['mother'];
      final parentName = widget.user['name']?.toString() ?? '';
      return _personMatches(father, parentName) ||
          _personMatches(mother, parentName);
    }).toList();

    if (matches.isNotEmpty) return matches;
    return DummyData.class7AStudents.isEmpty
        ? <Map<String, dynamic>>[]
        : [DummyData.class7AStudents.first];
  }

  bool get _hasMultipleLinkedChildren {
    return _linkedChildIds.length > 1 || _children.length > 1;
  }

  bool _personMatches(Object? person, String parentName) {
    if (person is! Map || parentName.isEmpty) return false;
    return person['name']?.toString() == parentName;
  }

  @override
  void initState() {
    super.initState();
    _prepareChildren();
  }

  Future<void> _prepareChildren() async {
    try {
      await DataService().hydrateDemoData();
    } catch (_) {
      // The shell still renders the linked child state from any data already loaded.
    }
    if (!mounted) return;

    final children = _children;
    setState(() {
      if (!_hasMultipleLinkedChildren && children.length == 1) {
        _selectedChild = children.first;
      }
      _loadingChildren = false;
    });
  }

  Widget _loadingScreen() {
    return const Scaffold(
      backgroundColor: AnsirkColors.background,
      body: Center(child: CircularProgressIndicator()),
    );
  }

  void _selectChild(Map<String, dynamic> child) {
    setState(() {
      _selectedChild = child;
      _selectedIndex = 0;
    });
  }

  void _selectPage(String label) {
    final child = _selectedChild;
    if (child == null) return;
    final items = _buildItems(child);
    final index = items.indexWhere((item) => item.label == label);
    if (index == -1) return;
    setState(() => _selectedIndex = index);
  }

  List<_ParentNavItem> _buildItems(Map<String, dynamic> child) {
    final children = _children;
    return [
      _ParentNavItem(
        label: 'Home',
        icon: Icons.dashboard_outlined,
        screen: ParentHomeScreen(
          parent: widget.user,
          child: child,
          children: children,
          onOpenPage: _selectPage,
          onSelectChild: children.length > 1 ? _selectChild : null,
        ),
      ),
      _ParentNavItem(
        label: 'Attendance',
        icon: Icons.fact_check_outlined,
        screen: ParentAttendanceScreen(child: child),
      ),
      _ParentNavItem(
        label: 'Timetable',
        icon: Icons.calendar_month_outlined,
        screen: ParentTimetableScreen(child: child),
      ),
      _ParentNavItem(
        label: 'Leave',
        icon: Icons.event_available_outlined,
        screen: ParentLeaveScreen(parent: widget.user, child: child),
      ),
      _ParentNavItem(
        label: 'Progress',
        icon: Icons.trending_up_outlined,
        screen: ParentProgressScreen(child: child),
      ),
      _ParentNavItem(
        label: 'Homework',
        icon: Icons.assignment_outlined,
        screen: ParentHomeworkScreen(child: child),
      ),
      _ParentNavItem(
        label: 'Fees',
        icon: Icons.receipt_long_outlined,
        screen: ParentFeesScreen(parent: widget.user, child: child),
      ),
      _ParentNavItem(
        label: 'Bus',
        icon: Icons.directions_bus_outlined,
        screen: ParentBusTrackingScreen(child: child),
      ),
      _ParentNavItem(
        label: 'Gallery',
        icon: Icons.photo_library_outlined,
        screen: ParentGalleryScreen(child: child),
      ),
      _ParentNavItem(
        label: 'Notifications',
        icon: Icons.notifications_none_outlined,
        screen: ParentNotificationsScreen(parent: widget.user, child: child),
      ),
      _ParentNavItem(
        label: 'Contacts',
        icon: Icons.contact_phone_outlined,
        screen: ParentContactsScreen(parent: widget.user, child: child),
      ),
      _ParentNavItem(
        label: 'Achievements',
        icon: Icons.emoji_events_outlined,
        screen: ParentAchievementsScreen(child: child),
      ),
      _ParentNavItem(
        label: 'Diary',
        icon: Icons.menu_book_outlined,
        screen: ParentDigitalDiaryScreen(child: child),
      ),
      _ParentNavItem(
        label: 'Career',
        icon: Icons.psychology_alt_outlined,
        screen: ParentCareerGuidanceScreen(child: child),
      ),
      _ParentNavItem(
        label: 'Profile',
        icon: Icons.person_outline_rounded,
        screen: ParentProfileScreen(parent: widget.user, child: child),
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

  ThemeData _parentTheme(bool darkMode) {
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
      cardTheme: CardThemeData(
        color: darkMode ? const Color(0xFF1E293B) : AnsirkColors.surface,
        elevation: 0,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(
            color: darkMode ? const Color(0xFF334155) : AnsirkColors.border,
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_loadingChildren) return _loadingScreen();

    return Theme(
      data: _parentTheme(_darkMode),
      child: _ParentShellContent(
        parentState: this,
      ),
    );
  }
}

class _ParentShellContent extends StatelessWidget {
  final _ParentShellState parentState;

  const _ParentShellContent({required this.parentState});

  @override
  Widget build(BuildContext context) {
    final state = parentState;
    final child = state._selectedChild;
    final children = state._children;
    final hasMultipleChildren = state._hasMultipleLinkedChildren;
    final darkMode = state._darkMode;

    if (child == null) {
      return ParentChildSelectionScreen(
        parent: state.widget.user,
        children: children,
        onSelected: state._selectChild,
        onLogout: state._logout,
      );
    }

    final items = state._buildItems(child);
    final selectedItem = items[state._selectedIndex.clamp(0, items.length - 1)];
    final isDesktop = MediaQuery.of(context).size.width >= 768;

    if (isDesktop) {
      return Scaffold(
        body: Row(
          children: [
            _ParentSidebar(
              parent: state.widget.user,
              child: child,
              items: items,
              selectedIndex: state._selectedIndex,
              darkMode: darkMode,
              onSelected: (index) => state.setState(() => state._selectedIndex = index),
              children: children,
              onChildSelected: hasMultipleChildren ? state._selectChild : null,
              onToggleTheme: () => state.setState(() => state._darkMode = !state._darkMode),
              onLogout: state._logout,
            ),
            Expanded(
              child: Column(
                children: [
                  _ParentDesktopHeader(
                    title: selectedItem.label,
                    parent: state.widget.user,
                    child: child,
                    children: children,
                    darkMode: darkMode,
                    onChildSelected: hasMultipleChildren ? state._selectChild : null,
                    onToggleTheme: () => state.setState(() => state._darkMode = !state._darkMode),
                    onLogout: state._logout,
                  ),
                  Expanded(
                    child: IndexedStack(
                      index: state._selectedIndex,
                      children: items.map((item) => item.screen).toList(),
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
      backgroundColor: darkMode
          ? const Color(0xFF0F172A)
          : AnsirkColors.background,
      appBar: AppBar(
        titleSpacing: 16,
        title: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              selectedItem.label,
              style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
            ),
            _ChildDashboardDropdown(
              child: child,
              children: children,
              onSelected: hasMultipleChildren ? state._selectChild : null,
              compact: true,
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: darkMode ? 'Light mode' : 'Dark mode',
            onPressed: () => state.setState(() => state._darkMode = !state._darkMode),
            icon: Icon(
              darkMode ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
            ),
          ),
          IconButton(
            tooltip: 'Logout',
            onPressed: state._logout,
            icon: const Icon(Icons.logout_rounded),
          ),
          const SizedBox(width: 4),
        ],
      ),
      body: IndexedStack(
        index: state._selectedIndex,
        children: items.map((item) => item.screen).toList(),
      ),
      bottomNavigationBar: _ParentNavigationBar(
        items: items,
        selectedIndex: state._selectedIndex,
        onSelected: (index) => state.setState(() => state._selectedIndex = index),
      ),
    );
  }
}

class _ParentNavItem {
  final String label;
  final IconData icon;
  final Widget screen;

  const _ParentNavItem({
    required this.label,
    required this.icon,
    required this.screen,
  });
}

class _ParentNavigationBar extends StatelessWidget {
  final List<_ParentNavItem> items;
  final int selectedIndex;
  final ValueChanged<int> onSelected;

  const _ParentNavigationBar({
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

class _ParentSidebar extends StatelessWidget {
  final Map<String, dynamic> parent;
  final Map<String, dynamic> child;
  final List<_ParentNavItem> items;
  final int selectedIndex;
  final bool darkMode;
  final ValueChanged<int> onSelected;
  final List<Map<String, dynamic>> children;
  final ValueChanged<Map<String, dynamic>>? onChildSelected;
  final VoidCallback onToggleTheme;
  final VoidCallback onLogout;

  const _ParentSidebar({
    required this.parent,
    required this.child,
    required this.items,
    required this.selectedIndex,
    required this.darkMode,
    required this.onSelected,
    required this.children,
    required this.onChildSelected,
    required this.onToggleTheme,
    required this.onLogout,
  });

  @override
  Widget build(BuildContext context) {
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
                  Text(
                    'Ansirk',
                    style: TextStyle(
                      color: darkMode ? Colors.white : AnsirkColors.textPrimary,
                      fontSize: 24,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    parent['name']?.toString() ?? 'Parent',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(
                      color: darkMode ? const Color(0xFF94A3B8) : AnsirkColors.textSecondary,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                  const SizedBox(height: 12),
                  Container(
                    width: double.infinity,
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AnsirkColors.primaryBg,
                      borderRadius: BorderRadius.circular(14),
                      border: Border.all(
                        color: AnsirkColors.primary.withValues(alpha: 0.22),
                      ),
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        _ChildDashboardDropdown(
                          child: child,
                          children: children,
                          onSelected: onChildSelected,
                        ),
                      ],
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
                                : (darkMode ? const Color(0xFF94A3B8) : AnsirkColors.textMuted),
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
                                    ? (darkMode ? Colors.white : AnsirkColors.textPrimary)
                                    : (darkMode ? const Color(0xFFCBD5E1) : AnsirkColors.textSecondary),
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
              child: Column(
                children: [
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: onToggleTheme,
                      icon: Icon(
                        darkMode ? Icons.light_mode_outlined : Icons.dark_mode_outlined,
                        size: 18,
                      ),
                      label: Text(darkMode ? 'Light Mode' : 'Dark Mode'),
                    ),
                  ),
                  const SizedBox(height: 8),
                  SizedBox(
                    width: double.infinity,
                    child: OutlinedButton.icon(
                      onPressed: onLogout,
                      icon: const Icon(Icons.logout_rounded, size: 18),
                      label: const Text('Logout'),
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
}

class _ParentDesktopHeader extends StatelessWidget {
  final String title;
  final Map<String, dynamic> parent;
  final Map<String, dynamic> child;
  final List<Map<String, dynamic>> children;
  final bool darkMode;
  final ValueChanged<Map<String, dynamic>>? onChildSelected;
  final VoidCallback onToggleTheme;
  final VoidCallback onLogout;

  const _ParentDesktopHeader({
    required this.title,
    required this.parent,
    required this.child,
    required this.children,
    required this.darkMode,
    required this.onChildSelected,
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
                    style: TextStyle(
                      color: darkMode ? Colors.white : AnsirkColors.textPrimary,
                      fontSize: 22,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  Text(
                    '${child['name']} - ${parent['name']}',
                    style: TextStyle(
                      color: darkMode ? const Color(0xFF94A3B8) : AnsirkColors.textMuted,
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
            ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 280),
              child: _ChildDashboardDropdown(
                child: child,
                children: children,
                onSelected: onChildSelected,
              ),
            ),
            const SizedBox(width: 10),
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

class _ChildDashboardDropdown extends StatelessWidget {
  final Map<String, dynamic> child;
  final List<Map<String, dynamic>> children;
  final ValueChanged<Map<String, dynamic>>? onSelected;
  final bool compact;

  const _ChildDashboardDropdown({
    required this.child,
    required this.children,
    required this.onSelected,
    this.compact = false,
  });

  @override
  Widget build(BuildContext context) {
    final currentId = ParentStudentHelpers.studentId(child);
    final photoUrl = ParentStudentHelpers.photoUrl(child);
    final otherChildren = children.where((item) {
      return ParentStudentHelpers.studentId(item) != currentId;
    }).toList();
    final canSwitch = onSelected != null && otherChildren.isNotEmpty;

    final selector = Container(
      constraints: const BoxConstraints(minHeight: 40),
      padding: EdgeInsets.symmetric(
        horizontal: compact ? 0 : 10,
        vertical: compact ? 0 : 8,
      ),
      decoration: BoxDecoration(
        color: compact ? Colors.transparent : AnsirkColors.surfaceVariant,
        borderRadius: BorderRadius.circular(compact ? 0 : 12),
        border: compact ? null : Border.all(color: AnsirkColors.border),
      ),
      child: Row(
        mainAxisSize: compact ? MainAxisSize.min : MainAxisSize.max,
        children: [
          if (!compact) ...[
            CircleAvatar(
              radius: 18,
              backgroundColor: AnsirkColors.primaryBg,
              backgroundImage: photoUrl.isNotEmpty
                  ? NetworkImage(photoUrl)
                  : null,
              child: photoUrl.isEmpty
                  ? Text(
                      ParentStudentHelpers.initial(child),
                      style: const TextStyle(
                        color: AnsirkColors.primary,
                        fontWeight: FontWeight.w900,
                      ),
                    )
                  : null,
            ),
            const SizedBox(width: 10),
          ],
          if (compact)
            Text(
              child['name']?.toString() ?? 'Student',
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: AnsirkColors.textMuted,
                fontSize: 12,
                fontWeight: FontWeight.w900,
              ),
            )
          else
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                mainAxisSize: MainAxisSize.min,
                children: [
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
          if (canSwitch) ...[
            const SizedBox(width: 8),
            Icon(
              Icons.keyboard_arrow_down_rounded,
              color: compact ? AnsirkColors.textMuted : AnsirkColors.primary,
              size: compact ? 18 : 22,
            ),
          ],
        ],
      ),
    );

    if (!canSwitch) return selector;

    return PopupMenuButton<String>(
      tooltip: 'Select child',
      offset: const Offset(0, 8),
      onSelected: (childId) {
        Map<String, dynamic>? selectedChild;
        for (final item in otherChildren) {
          if (ParentStudentHelpers.studentId(item) == childId) {
            selectedChild = item;
            break;
          }
        }
        if (selectedChild != null) onSelected!(selectedChild);
      },
      itemBuilder: (context) {
        return otherChildren.map((item) {
          final childId = ParentStudentHelpers.studentId(item);
          final itemPhotoUrl = ParentStudentHelpers.photoUrl(item);
          return PopupMenuItem<String>(
            value: childId,
            child: SizedBox(
              width: 240,
              child: Row(
                children: [
                  CircleAvatar(
                    radius: 18,
                    backgroundColor: AnsirkColors.primaryBg,
                    backgroundImage: itemPhotoUrl.isNotEmpty
                        ? NetworkImage(itemPhotoUrl)
                        : null,
                    child: itemPhotoUrl.isEmpty
                        ? Text(
                            ParentStudentHelpers.initial(item),
                            style: const TextStyle(
                              color: AnsirkColors.primary,
                              fontWeight: FontWeight.w900,
                            ),
                          )
                        : null,
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(
                          item['name']?.toString() ?? 'Student',
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: AnsirkColors.textPrimary,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                        const SizedBox(height: 2),
                        Text(
                          'Class ${ParentStudentHelpers.classKey(item)} - Roll ${item['rollNumber'] ?? '-'}',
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
                  const Icon(
                    Icons.arrow_forward_ios_rounded,
                    color: AnsirkColors.textMuted,
                    size: 14,
                  ),
                ],
              ),
            ),
          );
        }).toList();
      },
      child: selector,
    );
  }
}
