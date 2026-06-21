import 'package:flutter/material.dart';

import '../constants/colors.dart';

class BadgeChip extends StatelessWidget {
  final String label;
  final Color? color;
  final IconData? icon;

  const BadgeChip({super.key, required this.label, this.color, this.icon});

  @override
  Widget build(BuildContext context) {
    final badgeColor = color ?? _colorFor(label);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 5),
      decoration: BoxDecoration(
        color: badgeColor.withValues(alpha: 0.14),
        borderRadius: BorderRadius.circular(999),
        border: Border.all(color: badgeColor.withValues(alpha: 0.28)),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[
            Icon(icon, size: 13, color: badgeColor),
            const SizedBox(width: 5),
          ],
          Text(
            label,
            style: TextStyle(
              color: badgeColor,
              fontSize: 11,
              fontWeight: FontWeight.w700,
            ),
          ),
        ],
      ),
    );
  }

  Color _colorFor(String value) {
    if ([
      'Present',
      'Active',
      'Approved',
      'Completed',
      'Published',
      'Acknowledged',
    ].contains(value)) {
      return AnsirkColors.success;
    }
    if (['Pending', 'Upcoming', 'Late', 'Urgent', 'Overdue'].contains(value)) {
      return AnsirkColors.warning;
    }
    if (['Absent', 'Rejected', 'Locked'].contains(value)) {
      return AnsirkColors.danger;
    }
    if (['MCQ', 'Q&A', 'PDF', 'Video', 'Audio', 'PPT'].contains(value)) {
      return AnsirkColors.violet;
    }
    return AnsirkColors.primary;
  }
}
