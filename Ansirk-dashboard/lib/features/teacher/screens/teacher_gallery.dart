import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/utils/media_handler.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/custom_button.dart';
import '../../../core/widgets/section_header.dart';

class TeacherGalleryScreen extends StatefulWidget {
  final Teacher teacher;

  const TeacherGalleryScreen({super.key, required this.teacher});

  @override
  State<TeacherGalleryScreen> createState() => _TeacherGalleryScreenState();
}

class _TeacherGalleryScreenState extends State<TeacherGalleryScreen> {
  late final List<Map<String, dynamic>> _items = DummyData.galleryItems
      .map((item) => Map<String, dynamic>.from(item))
      .toList();

  Future<void> _addImages() async {
    final files = await MediaHandler.pickMultipleImages();
    if (!mounted) return;
    if (files.isEmpty) {
      ScaffoldMessenger.of(
        context,
      ).showSnackBar(const SnackBar(content: Text('No images selected.')));
      return;
    }
    setState(() {
      for (var index = 0; index < files.length; index++) {
        final file = files[index];
        _items.insert(0, {
          'id': 'G${(_items.length + 1).toString().padLeft(3, '0')}',
          'title': file.name ?? 'Uploaded Gallery Image ${index + 1}',
          'type': 'image',
          'class': widget.teacher.classTeacherOf ?? 'common',
          'date': '2026-06-12',
          'bytes': file.bytes,
        });
      }
    });
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text('${files.length} image(s) added locally.')),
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
                    title: 'Gallery',
                    subtitle: 'Upload school and class images',
                  ),
                ),
                CustomButton(
                  label: 'Upload',
                  icon: Icons.upload_outlined,
                  onPressed: _addImages,
                ),
              ],
            ),
            const SizedBox(height: 14),
            GridView.builder(
              shrinkWrap: true,
              physics: const NeverScrollableScrollPhysics(),
              itemCount: _items.length,
              gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                crossAxisCount: MediaQuery.of(context).size.width > 720 ? 3 : 2,
                crossAxisSpacing: 10,
                mainAxisSpacing: 10,
                childAspectRatio: 0.92,
              ),
              itemBuilder: (context, index) =>
                  _GalleryTile(item: _items[index]),
            ),
            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }
}

class _GalleryTile extends StatelessWidget {
  final Map<String, dynamic> item;

  const _GalleryTile({required this.item});

  @override
  Widget build(BuildContext context) {
    return Container(
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: ClipRRect(
              borderRadius: const BorderRadius.vertical(
                top: Radius.circular(16),
              ),
              child: SizedBox(
                width: double.infinity,
                child: MediaHandler.displayImage(
                  bytes: item['bytes'],
                  width: double.infinity,
                  height: double.infinity,
                  fit: BoxFit.cover,
                ),
              ),
            ),
          ),
          Padding(
            padding: const EdgeInsets.all(12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  item['title'] ?? '-',
                  maxLines: 2,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 13,
                  ),
                ),
                const SizedBox(height: 8),
                Wrap(
                  spacing: 6,
                  runSpacing: 6,
                  children: [
                    BadgeChip(
                      label: item['class'] ?? 'common',
                      color: AnsirkColors.info,
                    ),
                    BadgeChip(
                      label: item['date'] ?? '-',
                      color: AnsirkColors.violet,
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
