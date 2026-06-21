import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/custom_button.dart';
import '../../../core/widgets/section_header.dart';

class TeacherHomeworkScreen extends StatefulWidget {
  final Teacher teacher;

  const TeacherHomeworkScreen({super.key, required this.teacher});

  @override
  State<TeacherHomeworkScreen> createState() => _TeacherHomeworkScreenState();
}

class _TeacherHomeworkScreenState extends State<TeacherHomeworkScreen> {
  List<Map<String, dynamic>> get _visibleHomework {
    if (widget.teacher.role == TeacherRole.principal ||
        widget.teacher.role == TeacherRole.yearInCharge) {
      return DummyData.homeworkList;
    }
    return DummyData.homeworkList
        .where(
          (item) =>
              widget.teacher.assignedClasses.contains(item['class']) &&
              widget.teacher.subjects.contains(item['subject']),
        )
        .toList();
  }

  void _showAddHomeworkSheet() {
    final titleController = TextEditingController();
    final descriptionController = TextEditingController();
    final dueDateController = TextEditingController(text: '2026-06-19');
    final classOptions = widget.teacher.assignedClasses
        .where((item) => item != 'All Classes')
        .toList();
    if (classOptions.isEmpty) {
      classOptions.addAll(DummyData.classTimetable.keys);
    }
    final subjectOptions = widget.teacher.subjects
        .where((item) => item != 'All Subjects')
        .toList();
    if (subjectOptions.isEmpty) {
      subjectOptions.addAll([
        'Mathematics',
        'English',
        'Science',
        'Telugu',
        'Hindi',
        'Social',
      ]);
    }
    String selectedClass = classOptions.first;
    String selectedSubject = subjectOptions.first;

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
                      'Assign Homework',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: titleController,
                      decoration: const InputDecoration(
                        labelText: 'Homework title',
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: descriptionController,
                      minLines: 3,
                      maxLines: 5,
                      decoration: const InputDecoration(
                        labelText: 'Instructions',
                      ),
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue: selectedClass,
                      dropdownColor: AnsirkColors.surface,
                      decoration: const InputDecoration(labelText: 'Class'),
                      items: classOptions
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
                    DropdownButtonFormField<String>(
                      initialValue: selectedSubject,
                      dropdownColor: AnsirkColors.surface,
                      decoration: const InputDecoration(labelText: 'Subject'),
                      items: subjectOptions
                          .map(
                            (item) => DropdownMenuItem(
                              value: item,
                              child: Text(item),
                            ),
                          )
                          .toList(),
                      onChanged: (value) => setSheetState(
                        () => selectedSubject = value ?? selectedSubject,
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: dueDateController,
                      decoration: const InputDecoration(labelText: 'Due date'),
                    ),
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      child: CustomButton(
                        label: 'Publish Homework',
                        icon: Icons.publish_outlined,
                        onPressed: () {
                          if (titleController.text.trim().isEmpty) return;
                          final now = DateTime.now();
                          final today =
                              '${now.year}-${now.month.toString().padLeft(2, '0')}-${now.day.toString().padLeft(2, '0')}';
                          final homework = {
                            'id':
                                'HW${(DummyData.homeworkList.length + 1).toString().padLeft(3, '0')}',
                            'teacherId': widget.teacher.id,
                            'subject': selectedSubject,
                            'class': selectedClass,
                            'title': titleController.text.trim(),
                            'description': descriptionController.text.trim(),
                            'givenDate': today,
                            'dueDate': dueDateController.text.trim(),
                            'status': 'Active',
                            'submissions': <Map<String, dynamic>>[],
                          };
                          setState(() {
                            DummyData.homeworkList.insert(0, homework);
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
    final visibleHomework = _visibleHomework;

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
                    title: 'Homework',
                    subtitle: 'Assign and track class work',
                  ),
                ),
                CustomButton(
                  label: 'Assign',
                  icon: Icons.add_rounded,
                  onPressed: _showAddHomeworkSheet,
                ),
              ],
            ),
            const SizedBox(height: 14),
            ...visibleHomework.map((item) => _HomeworkCard(homework: item)),
            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }
}

class _HomeworkCard extends StatelessWidget {
  final Map<String, dynamic> homework;

  const _HomeworkCard({required this.homework});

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
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  homework['title'].toString(),
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                  ),
                ),
              ),
              BadgeChip(label: homework['status'].toString()),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            homework['description'].toString(),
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
                label: homework['subject'].toString(),
                color: AnsirkColors.violet,
              ),
              BadgeChip(
                label: 'Class ${homework['class']}',
                color: AnsirkColors.info,
              ),
              BadgeChip(
                label: 'Due ${homework['dueDate']}',
                color: AnsirkColors.warning,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
