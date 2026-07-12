import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/services/youtube_service.dart';
import '../../../core/utils/media_handler.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/custom_button.dart';
import '../../../core/widgets/section_header.dart';
import '../../../core/widgets/youtube_player.dart';

class TeacherResourcesScreen extends StatefulWidget {
  final Teacher teacher;

  const TeacherResourcesScreen({super.key, required this.teacher});

  @override
  State<TeacherResourcesScreen> createState() => _TeacherResourcesScreenState();
}

class _TeacherResourcesScreenState extends State<TeacherResourcesScreen> {
  late final List<Map<String, dynamic>> _resources = DummyData.resources
      .map((item) => Map<String, dynamic>.from(item))
      .toList();

  List<Map<String, dynamic>> get _visibleResources {
    if (widget.teacher.role == TeacherRole.principal) return _resources;
    return _resources
        .where(
          (item) =>
              widget.teacher.assignedClasses.contains(item['class']) &&
              widget.teacher.subjects.contains(item['subject']),
        )
        .toList();
  }

  Future<void> _pickDocument() async {
    final result = await MediaHandler.pickDocument();
    if (!mounted) return;
    final fileName = result?.name;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(
          fileName == null
              ? 'No file selected.'
              : 'Selected $fileName. Add details to publish it.',
        ),
      ),
    );
  }

  void _showAddResourceSheet() {
    final titleController = TextEditingController();
    final youtubeController = TextEditingController();
    final driveController = TextEditingController();
    String selectedClass = widget.teacher.assignedClasses.first;
    String selectedSubject = widget.teacher.subjects.first;
    String selectedType = 'PDF';
    String selectedTarget = 'Student Resources';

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
                      'Add Resource',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: titleController,
                      decoration: const InputDecoration(
                        labelText: 'Resource title',
                      ),
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue: selectedType,
                      dropdownColor: AnsirkColors.surface,
                      decoration: const InputDecoration(labelText: 'Type'),
                      items: const ['PDF', 'Video', 'Audio', 'PPT']
                          .map(
                            (item) => DropdownMenuItem(
                              value: item,
                              child: Text(item),
                            ),
                          )
                          .toList(),
                      onChanged: (value) => setSheetState(
                        () => selectedType = value ?? selectedType,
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
                    DropdownButtonFormField<String>(
                      initialValue: selectedSubject,
                      dropdownColor: AnsirkColors.surface,
                      decoration: const InputDecoration(labelText: 'Subject'),
                      items: widget.teacher.subjects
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
                    DropdownButtonFormField<String>(
                      initialValue: selectedTarget,
                      dropdownColor: AnsirkColors.surface,
                      decoration: const InputDecoration(
                        labelText: 'Visible in',
                      ),
                      items:
                          const [
                                'Student Resources',
                                'Parent Resources',
                                'My Resources',
                              ]
                              .map(
                                (item) => DropdownMenuItem(
                                  value: item,
                                  child: Text(item),
                                ),
                              )
                              .toList(),
                      onChanged: (value) => setSheetState(
                        () => selectedTarget = value ?? selectedTarget,
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: youtubeController,
                      decoration: const InputDecoration(
                        labelText: 'YouTube link',
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: driveController,
                      decoration: const InputDecoration(
                        labelText: 'Drive or file link',
                      ),
                    ),
                    const SizedBox(height: 12),
                    SizedBox(
                      width: double.infinity,
                      child: CustomButton(
                        label: 'Pick File',
                        icon: Icons.attach_file_rounded,
                        onPressed: _pickDocument,
                        outlined: true,
                      ),
                    ),
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      child: CustomButton(
                        label: 'Publish Resource',
                        icon: Icons.publish_outlined,
                        onPressed: () {
                          if (titleController.text.trim().isEmpty) return;
                          final videoId = YouTubeService.videoIdFromUrl(
                            youtubeController.text.trim(),
                          );
                          setState(() {
                            _resources.insert(0, {
                              'id':
                                  'RS${(_resources.length + 1).toString().padLeft(3, '0')}',
                              'title': titleController.text.trim(),
                              'subject': selectedSubject,
                              'class': selectedClass,
                              'type': selectedType,
                              'uploadedOn': '2026-06-12',
                              'videoId': videoId,
                              'videoUrl': videoId == null
                                  ? youtubeController.text.trim()
                                  : YouTubeService.watchUrl(videoId),
                              'embedUrl': videoId == null
                                  ? ''
                                  : YouTubeService.embedUrl(videoId),
                              'thumbnail': videoId == null
                                  ? ''
                                  : YouTubeService.thumbnailUrl(videoId),
                              'privacy': videoId == null
                                  ? null
                                  : YouTubeService.privacyStatus,
                              'youtubeLink': videoId == null
                                  ? youtubeController.text.trim()
                                  : YouTubeService.watchUrl(videoId),
                              'driveLink': driveController.text.trim(),
                              'target': selectedTarget,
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

  Future<void> _openLink(String link) async {
    if (link.isEmpty) return;
    final uri = Uri.tryParse(link);
    if (uri == null) return;
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final resources = _visibleResources;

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
                    title: 'Resources',
                    subtitle:
                        'Upload PDFs, notes, links, and learning material',
                  ),
                ),
                CustomButton(
                  label: 'Add',
                  icon: Icons.add_rounded,
                  onPressed: _showAddResourceSheet,
                ),
              ],
            ),
            const SizedBox(height: 14),
            ...resources.map(
              (resource) =>
                  _ResourceCard(resource: resource, onOpenLink: _openLink),
            ),
            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }
}

class _ResourceCard extends StatelessWidget {
  final Map<String, dynamic> resource;
  final ValueChanged<String> onOpenLink;

  const _ResourceCard({required this.resource, required this.onOpenLink});

  @override
  Widget build(BuildContext context) {
    final youtube = resource['youtubeLink'].toString();
    final drive = resource['driveLink'].toString();
    final videoId =
        resource['videoId']?.toString() ??
        YouTubeService.videoIdFromUrl(youtube);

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
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Container(
                width: 44,
                height: 44,
                decoration: BoxDecoration(
                  color: AnsirkColors.violetBg,
                  borderRadius: BorderRadius.circular(12),
                ),
                child: const Icon(
                  Icons.folder_copy_outlined,
                  color: AnsirkColors.violet,
                ),
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      resource['title'].toString(),
                      style: const TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontWeight: FontWeight.w900,
                        fontSize: 16,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${resource['subject']} - Class ${resource['class']} - ${resource['uploadedOn']}',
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
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              BadgeChip(label: resource['type'].toString()),
              BadgeChip(
                label: resource['target'].toString(),
                color: AnsirkColors.info,
              ),
            ],
          ),
          const SizedBox(height: 14),
          if (resource['type'] == 'Video' && videoId != null) ...[
            YouTubePlayerWidget(
              videoId: videoId,
              title: resource['title']?.toString(),
            ),
            const SizedBox(height: 14),
          ],
          Row(
            children: [
              Expanded(
                child: CustomButton(
                  label: 'Open Video',
                  icon: Icons.play_circle_outline,
                  onPressed: youtube.isEmpty ? null : () => onOpenLink(youtube),
                  outlined: true,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: CustomButton(
                  label: 'Open File',
                  icon: Icons.open_in_new_rounded,
                  onPressed: drive.isEmpty ? null : () => onOpenLink(drive),
                  outlined: true,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
