import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/services/youtube_service.dart';
import '../../../core/services/data_service.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/custom_button.dart';
import '../../../core/widgets/section_header.dart';
import '../../../core/widgets/youtube_player.dart';

class TeacherLiveClassesScreen extends StatefulWidget {
  final Teacher teacher;

  const TeacherLiveClassesScreen({super.key, required this.teacher});

  @override
  State<TeacherLiveClassesScreen> createState() =>
      _TeacherLiveClassesScreenState();
}

class _TeacherLiveClassesScreenState extends State<TeacherLiveClassesScreen> {
  late Future<List<Map<String, dynamic>>> _futureClasses;

  @override
  void initState() {
    super.initState();
    _futureClasses = DataService().getLiveClassesByTeacher(widget.teacher.id);
  }

  Future<void> _open(String? link) async {
    if (link == null || link.isEmpty) return;
    final uri = Uri.tryParse(link);
    if (uri == null) return;
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: FutureBuilder<List<Map<String, dynamic>>>(
        future: _futureClasses,
        builder: (context, snapshot) {
          final classes = snapshot.data ?? const <Map<String, dynamic>>[];
          final recorded = classes
              .where((item) => item['type'] == 'recorded')
              .toList();
          final upcoming = classes
              .where((item) => item['type'] == 'live')
              .toList();

          return SingleChildScrollView(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const SectionHeader(
                  title: 'Live Classes',
                  subtitle: 'Recorded lessons and upcoming online sessions',
                ),
                const SizedBox(height: 14),
                _LiveSection(
                  title: 'Recorded Classes',
                  items: recorded,
                  empty: 'No recorded classes uploaded yet.',
                  onOpen: (item) {
                    final videoId =
                        item['videoId']?.toString() ??
                        YouTubeService.videoIdFromUrl(
                          item['youtubeLink']?.toString() ?? '',
                        );
                    _open(
                      videoId == null
                          ? item['youtubeLink']?.toString()
                          : YouTubeService.watchUrl(videoId),
                    );
                  },
                ),
                const SizedBox(height: 18),
                _LiveSection(
                  title: 'Upcoming Live',
                  items: upcoming,
                  empty: 'No upcoming live classes scheduled.',
                  onOpen: (item) => _open(item['meetLink']?.toString()),
                ),
                const SizedBox(height: 80),
              ],
            ),
          );
        },
      ),
    );
  }
}

class _LiveSection extends StatelessWidget {
  final String title;
  final List<Map<String, dynamic>> items;
  final String empty;
  final ValueChanged<Map<String, dynamic>> onOpen;

  const _LiveSection({
    required this.title,
    required this.items,
    required this.empty,
    required this.onOpen,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text(
          title,
          style: const TextStyle(
            color: AnsirkColors.textPrimary,
            fontWeight: FontWeight.w900,
            fontSize: 16,
          ),
        ),
        const SizedBox(height: 10),
        if (items.isEmpty)
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(16),
            decoration: BoxDecoration(
              color: AnsirkColors.surface,
              borderRadius: BorderRadius.circular(16),
              border: Border.all(color: AnsirkColors.border),
            ),
            child: Text(
              empty,
              style: const TextStyle(color: AnsirkColors.textSecondary),
            ),
          )
        else
          ...items.map((item) => _LiveClassCard(item: item, onOpen: onOpen)),
      ],
    );
  }
}

class _LiveClassCard extends StatelessWidget {
  final Map<String, dynamic> item;
  final ValueChanged<Map<String, dynamic>> onOpen;

  const _LiveClassCard({required this.item, required this.onOpen});

  @override
  Widget build(BuildContext context) {
    final isLive = item['type'] == 'live';
    final videoId =
        item['videoId']?.toString() ??
        YouTubeService.videoIdFromUrl(item['youtubeLink']?.toString() ?? '');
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
                  item['title'].toString(),
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                  ),
                ),
              ),
              BadgeChip(label: isLive ? 'Upcoming' : 'Recorded'),
            ],
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              BadgeChip(
                label: item['subject'].toString(),
                color: AnsirkColors.violet,
              ),
              BadgeChip(
                label: 'Class ${item['class']}${item['section']}',
                color: AnsirkColors.info,
              ),
              BadgeChip(
                label: isLive
                    ? '${item['scheduledDate']} ${item['scheduledTime']}'
                    : '${item['date']} - ${item['duration']}',
                color: AnsirkColors.warning,
              ),
            ],
          ),
          const SizedBox(height: 12),
          if (!isLive && videoId != null) ...[
            YouTubePlayerWidget(
              videoId: videoId,
              title: item['title']?.toString(),
            ),
            const SizedBox(height: 12),
          ],
          CustomButton(
            label: isLive ? 'Start Class' : 'Play Recording',
            icon: isLive ? Icons.video_call_outlined : Icons.play_arrow_rounded,
            onPressed: () => onOpen(item),
          ),
        ],
      ),
    );
  }
}
