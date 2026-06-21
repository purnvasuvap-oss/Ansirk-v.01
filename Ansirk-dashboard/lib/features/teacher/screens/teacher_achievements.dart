import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/custom_button.dart';
import '../../../core/widgets/section_header.dart';

class TeacherAchievementsScreen extends StatefulWidget {
  final Teacher teacher;

  const TeacherAchievementsScreen({super.key, required this.teacher});

  @override
  State<TeacherAchievementsScreen> createState() =>
      _TeacherAchievementsScreenState();
}

class _TeacherAchievementsScreenState extends State<TeacherAchievementsScreen> {
  late final List<Map<String, dynamic>> _achievements = DummyData.achievements
      .map((item) => Map<String, dynamic>.from(item))
      .toList();

  void _showAddAchievementSheet() {
    final studentController = TextEditingController();
    final titleController = TextEditingController();
    final noteController = TextEditingController();
    final dateController = TextEditingController(text: '2026-06-12');
    String selectedClass =
        widget.teacher.classTeacherOf ?? widget.teacher.assignedClasses.first;
    String selectedCategory = 'Academics';

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: AnsirkColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setSheetState) {
            return Padding(
              padding: EdgeInsets.only(
                left: 16,
                right: 16,
                top: 18,
                bottom: MediaQuery.of(context).viewInsets.bottom + 18,
              ),
              child: SingleChildScrollView(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Add Achievement',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: studentController,
                      decoration: const InputDecoration(
                        labelText: 'Student name',
                      ),
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue: selectedClass,
                      dropdownColor: AnsirkColors.surface,
                      decoration: const InputDecoration(labelText: 'Class'),
                      items: widget.teacher.assignedClasses
                          .map(
                            (item) => DropdownMenuItem(
                              value: item,
                              child: Text(item),
                            ),
                          )
                          .toList(),
                      onChanged: (value) => setSheetState(
                        () => selectedClass = value ?? selectedClass,
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: titleController,
                      decoration: const InputDecoration(
                        labelText: 'Achievement title',
                      ),
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue: selectedCategory,
                      dropdownColor: AnsirkColors.surface,
                      decoration: const InputDecoration(labelText: 'Category'),
                      items:
                          const [
                                'Academics',
                                'Sports',
                                'Co-curricular',
                                'Behavior',
                                'Leadership',
                              ]
                              .map(
                                (item) => DropdownMenuItem(
                                  value: item,
                                  child: Text(item),
                                ),
                              )
                              .toList(),
                      onChanged: (value) => setSheetState(
                        () => selectedCategory = value ?? selectedCategory,
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: dateController,
                      decoration: const InputDecoration(labelText: 'Date'),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: noteController,
                      minLines: 3,
                      maxLines: 5,
                      decoration: const InputDecoration(labelText: 'Note'),
                    ),
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      child: CustomButton(
                        label: 'Add Record',
                        icon: Icons.add_rounded,
                        onPressed: () {
                          if (studentController.text.trim().isEmpty ||
                              titleController.text.trim().isEmpty) {
                            return;
                          }
                          setState(() {
                            _achievements.insert(0, {
                              'studentName': studentController.text.trim(),
                              'class': selectedClass,
                              'title': titleController.text.trim(),
                              'category': selectedCategory,
                              'date': dateController.text.trim(),
                              'description': noteController.text.trim(),
                              'locked': true,
                            });
                          });
                          Navigator.pop(context);
                        },
                      ),
                    ),
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                const Expanded(
                  child: SectionHeader(
                    title: 'Achievements',
                    subtitle: 'Add student awards and recognition records',
                  ),
                ),
                CustomButton(
                  label: 'Add',
                  icon: Icons.add_rounded,
                  onPressed: _showAddAchievementSheet,
                ),
              ],
            ),
            const SizedBox(height: 14),
            ..._achievements.map(
              (achievement) => _AchievementCard(achievement: achievement),
            ),
            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }
}

class _AchievementCard extends StatelessWidget {
  final Map<String, dynamic> achievement;

  const _AchievementCard({required this.achievement});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Container(
            width: 48,
            height: 48,
            decoration: BoxDecoration(
              color: AnsirkColors.warningBg,
              borderRadius: BorderRadius.circular(14),
            ),
            child: const Icon(
              Icons.emoji_events_outlined,
              color: AnsirkColors.warning,
            ),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  achievement['title'] ?? '-',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  '${achievement['studentName']} - Class ${achievement['class']}${achievement['section'] ?? ''}',
                  style: const TextStyle(
                    color: AnsirkColors.textMuted,
                    fontSize: 12,
                  ),
                ),
                const SizedBox(height: 8),
                Text(
                  achievement['description'] ?? achievement['note'] ?? '-',
                  style: const TextStyle(
                    color: AnsirkColors.textSecondary,
                    fontSize: 13,
                  ),
                ),
                const SizedBox(height: 12),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    BadgeChip(
                      label: achievement['category'] ?? 'Academics',
                      color: AnsirkColors.violet,
                    ),
                    BadgeChip(
                      label: achievement['date'] ?? '-',
                      color: AnsirkColors.info,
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
