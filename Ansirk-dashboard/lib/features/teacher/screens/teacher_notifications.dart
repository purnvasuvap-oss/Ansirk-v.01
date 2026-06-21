import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/custom_button.dart';
import '../../../core/widgets/section_header.dart';

class TeacherNotificationsScreen extends StatefulWidget {
  final Teacher teacher;

  const TeacherNotificationsScreen({super.key, required this.teacher});

  @override
  State<TeacherNotificationsScreen> createState() =>
      _TeacherNotificationsScreenState();
}

class _TeacherNotificationsScreenState
    extends State<TeacherNotificationsScreen> {
  late final List<Map<String, dynamic>> _notifications = DummyData
      .sentNotifications
      .map((item) => Map<String, dynamic>.from(item))
      .toList();

  void _showComposeSheet() {
    final titleController = TextEditingController();
    final messageController = TextEditingController();
    String selectedAudience = widget.teacher.classTeacherOf == null
        ? 'Assigned Classes'
        : 'Class ${widget.teacher.classTeacherOf} Parents';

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
                      'Send Notification',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: titleController,
                      decoration: const InputDecoration(labelText: 'Title'),
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue: selectedAudience,
                      dropdownColor: AnsirkColors.surface,
                      decoration: const InputDecoration(labelText: 'Audience'),
                      items:
                          [
                                'Assigned Classes',
                                if (widget.teacher.classTeacherOf != null)
                                  'Class ${widget.teacher.classTeacherOf} Parents',
                                if (widget.teacher.classTeacherOf != null)
                                  'Class ${widget.teacher.classTeacherOf} Students',
                                'School Management',
                              ]
                              .map(
                                (item) => DropdownMenuItem(
                                  value: item,
                                  child: Text(item),
                                ),
                              )
                              .toList(),
                      onChanged: (value) => setSheetState(
                        () => selectedAudience = value ?? selectedAudience,
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: messageController,
                      minLines: 4,
                      maxLines: 6,
                      decoration: const InputDecoration(labelText: 'Message'),
                    ),
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      child: CustomButton(
                        label: 'Send',
                        icon: Icons.send_outlined,
                        onPressed: () {
                          if (titleController.text.trim().isEmpty ||
                              messageController.text.trim().isEmpty) {
                            return;
                          }
                          setState(() {
                            _notifications.insert(0, {
                              'id':
                                  'NT${(_notifications.length + 1).toString().padLeft(3, '0')}',
                              'title': titleController.text.trim(),
                              'message': messageController.text.trim(),
                              'sentTo': selectedAudience,
                              'sentOn': '2026-06-12',
                              'sentAt': 'Now',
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
                    title: 'Notifications',
                    subtitle:
                        'Send messages to students, parents, and management',
                  ),
                ),
                CustomButton(
                  label: 'Compose',
                  icon: Icons.add_rounded,
                  onPressed: _showComposeSheet,
                ),
              ],
            ),
            const SizedBox(height: 14),
            ..._notifications.map(
              (notification) => _NotificationCard(notification: notification),
            ),
            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }
}

class _NotificationCard extends StatelessWidget {
  final Map<String, dynamic> notification;

  const _NotificationCard({required this.notification});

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
          Text(
            notification['title'].toString(),
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
              fontSize: 16,
            ),
          ),
          const SizedBox(height: 6),
          Text(
            notification['message'].toString(),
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
                label: notification['sentTo'].toString(),
                color: AnsirkColors.info,
                icon: Icons.groups_outlined,
              ),
              BadgeChip(
                label: '${notification['sentOn']} ${notification['sentAt']}',
                color: AnsirkColors.violet,
                icon: Icons.schedule_outlined,
              ),
            ],
          ),
        ],
      ),
    );
  }
}
