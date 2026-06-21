import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';

class ParentPlaceholder extends StatelessWidget {
  final Map<String, dynamic> user;

  const ParentPlaceholder({super.key, required this.user});

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AnsirkColors.background,
      body: Center(
        child: Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            const Icon(
              Icons.family_restroom_rounded,
              size: 64,
              color: AnsirkColors.textMuted,
            ),
            const SizedBox(height: 16),
            const Text(
              'Parent Dashboard',
              style: TextStyle(
                fontSize: 22,
                fontWeight: FontWeight.w700,
                color: AnsirkColors.textPrimary,
              ),
            ),
            const SizedBox(height: 8),
            Text(
              user['name']?.toString() ?? 'Parent login active',
              style: const TextStyle(color: AnsirkColors.textMuted),
            ),
          ],
        ),
      ),
    );
  }
}
