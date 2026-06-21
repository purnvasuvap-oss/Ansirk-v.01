import 'package:flutter/material.dart';

import '../constants/colors.dart';

class BottomNavBar extends StatelessWidget {
  final int selectedIndex;
  final List<BottomNavigationBarItem> items;
  final ValueChanged<int> onTap;

  const BottomNavBar({
    super.key,
    required this.selectedIndex,
    required this.items,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return BottomNavigationBar(
      currentIndex: selectedIndex,
      onTap: onTap,
      items: items,
      type: BottomNavigationBarType.fixed,
      backgroundColor: AnsirkColors.surface,
      selectedItemColor: AnsirkColors.primary,
      unselectedItemColor: AnsirkColors.textMuted,
      showUnselectedLabels: true,
    );
  }
}
