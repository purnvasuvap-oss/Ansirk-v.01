import 'package:file_picker/file_picker.dart';
import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:image_picker/image_picker.dart';

typedef PickedMedia = ({Uint8List? bytes, String? path, String? name});

class MediaHandler {
  static final ImagePicker _imagePicker = ImagePicker();

  static Future<PickedMedia> pickImage() async {
    if (kIsWeb) {
      final result = await FilePicker.pickFiles(
        type: FileType.image,
        withData: true,
        allowMultiple: false,
      );
      if (result == null || result.files.isEmpty) {
        return (bytes: null, path: null, name: null);
      }
      final file = result.files.first;
      return (bytes: file.bytes, path: null, name: file.name);
    }

    final image = await _imagePicker.pickImage(
      source: ImageSource.gallery,
      maxWidth: 1920,
      maxHeight: 1080,
      imageQuality: 85,
    );
    if (image == null) return (bytes: null, path: null, name: null);
    final bytes = await image.readAsBytes();
    return (bytes: bytes, path: image.path, name: image.name);
  }

  static Future<List<PickedMedia>> pickMultipleImages() async {
    if (kIsWeb) {
      final result = await FilePicker.pickFiles(
        type: FileType.image,
        allowMultiple: true,
        withData: true,
      );
      if (result == null) return [];
      return result.files
          .map((file) => (bytes: file.bytes, path: null, name: file.name))
          .toList();
    }

    final images = await _imagePicker.pickMultiImage(imageQuality: 85);
    final results = <PickedMedia>[];
    for (final image in images) {
      final bytes = await image.readAsBytes();
      results.add((bytes: bytes, path: image.path, name: image.name));
    }
    return results;
  }

  static Future<PickedMedia?> pickDocument() async {
    final result = await FilePicker.pickFiles(
      type: FileType.custom,
      allowedExtensions: ['pdf', 'doc', 'docx', 'ppt', 'pptx'],
      withData: kIsWeb,
    );
    if (result == null || result.files.isEmpty) return null;
    final file = result.files.first;
    return (bytes: file.bytes, path: file.path, name: file.name);
  }

  static Widget displayImage({
    required Uint8List? bytes,
    double? width,
    double? height,
    BoxFit fit = BoxFit.cover,
  }) {
    if (bytes == null) {
      return Container(
        width: width,
        height: height,
        color: const Color(0xFF334155),
        child: const Icon(Icons.image_rounded, color: Color(0xFF64748B)),
      );
    }
    return Image.memory(bytes, width: width, height: height, fit: fit);
  }
}
