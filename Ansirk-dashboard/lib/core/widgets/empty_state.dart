import 'package:flutter/material.dart';

import '../constants/colors.dart';

class EmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String subtitle;

  const EmptyState({
    super.key,
    required this.icon,
    required this.title,
    required this.subtitle,
  });

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(24),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        children: [
          Icon(icon, size: 38, color: AnsirkColors.textMuted),
          const SizedBox(height: 10),
          Text(
            title,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w700,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            subtitle,
            textAlign: TextAlign.center,
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
        ],
      ),
    );
  }
}
