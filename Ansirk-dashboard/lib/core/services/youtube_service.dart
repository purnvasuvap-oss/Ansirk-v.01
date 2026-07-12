import 'dart:convert';
import 'dart:typed_data';

import 'package:cloud_firestore/cloud_firestore.dart';
import 'package:http/http.dart' as http;

class YouTubeVideoDetails {
  final String videoId;
  final String title;
  final String duration;
  final String thumbnail;

  const YouTubeVideoDetails({
    required this.videoId,
    required this.title,
    required this.duration,
    required this.thumbnail,
  });
}

class YouTubeService {
  static const String apiKey = String.fromEnvironment(
    'YOUTUBE_API_KEY',
    defaultValue: 'AIzaSyDi_TSK-87IrbMsi_g8E7opHCb_JRjhYb8',
  );
  static const String channelId = 'UC-cNrRuekBte1gOIMfYG6cw';
  static const String privacyStatus = 'unlisted';

  YouTubeService({http.Client? client}) : _client = client ?? http.Client();

  final http.Client _client;

  static String watchUrl(String videoId) {
    return 'https://www.youtube.com/watch?v=$videoId';
  }

  static String embedUrl(String videoId) {
    return 'https://www.youtube.com/embed/$videoId';
  }

  static String thumbnailUrl(String videoId) {
    return 'https://img.youtube.com/vi/$videoId/hqdefault.jpg';
  }

  static String? videoIdFromUrl(String value) {
    final trimmed = value.trim();
    if (trimmed.isEmpty) return null;

    final uri = Uri.tryParse(trimmed);
    if (uri == null || !uri.hasScheme) {
      return trimmed;
    }

    if (uri.host.contains('youtu.be')) {
      return uri.pathSegments.isEmpty ? null : uri.pathSegments.first;
    }

    if (uri.host.contains('youtube.com')) {
      if (uri.queryParameters['v']?.isNotEmpty ?? false) {
        return uri.queryParameters['v'];
      }
      final embedIndex = uri.pathSegments.indexOf('embed');
      if (embedIndex >= 0 && uri.pathSegments.length > embedIndex + 1) {
        return uri.pathSegments[embedIndex + 1];
      }
      final shortsIndex = uri.pathSegments.indexOf('shorts');
      if (shortsIndex >= 0 && uri.pathSegments.length > shortsIndex + 1) {
        return uri.pathSegments[shortsIndex + 1];
      }
    }

    return null;
  }

  Future<String> uploadVideoAsUnlisted({
    required Uint8List videoBytes,
    required String fileName,
    required String title,
    required String oauthAccessToken,
    String description = '',
    String mimeType = 'video/mp4',
    List<String> tags = const [],
  }) async {
    if (oauthAccessToken.trim().isEmpty) {
      throw const YouTubeServiceException(
        'YouTube upload requires an OAuth access token for the Ansirk channel. API keys cannot upload videos.',
      );
    }

    final metadata = {
      'snippet': {
        'title': title,
        'description': description,
        'channelId': channelId,
        'tags': tags,
      },
      'status': {
        'privacyStatus': privacyStatus,
        'selfDeclaredMadeForKids': false,
      },
    };

    final initResponse = await _client.post(
      Uri.parse(
        'https://www.googleapis.com/upload/youtube/v3/videos'
        '?uploadType=resumable&part=snippet,status',
      ),
      headers: {
        'Authorization': 'Bearer $oauthAccessToken',
        'Content-Type': 'application/json; charset=UTF-8',
        'X-Upload-Content-Type': mimeType,
        'X-Upload-Content-Length': videoBytes.length.toString(),
      },
      body: jsonEncode(metadata),
    );

    if (initResponse.statusCode < 200 || initResponse.statusCode >= 300) {
      throw YouTubeServiceException(
        'YouTube upload session failed: ${initResponse.body}',
      );
    }

    final uploadLocation = initResponse.headers['location'];
    if (uploadLocation == null || uploadLocation.isEmpty) {
      throw const YouTubeServiceException(
        'YouTube upload session did not return an upload URL.',
      );
    }

    final uploadResponse = await _client.put(
      Uri.parse(uploadLocation),
      headers: {
        'Authorization': 'Bearer $oauthAccessToken',
        'Content-Type': mimeType,
        'Content-Length': videoBytes.length.toString(),
      },
      body: videoBytes,
    );

    if (uploadResponse.statusCode < 200 || uploadResponse.statusCode >= 300) {
      throw YouTubeServiceException(
        'YouTube video upload failed for $fileName: ${uploadResponse.body}',
      );
    }

    final body = jsonDecode(uploadResponse.body) as Map<String, dynamic>;
    final videoId = body['id']?.toString();
    if (videoId == null || videoId.isEmpty) {
      throw const YouTubeServiceException(
        'YouTube upload completed without a video ID.',
      );
    }

    return videoId;
  }

  Future<YouTubeVideoDetails?> getVideoDetails(String videoId) async {
    final response = await _client.get(
      Uri.https('www.googleapis.com', '/youtube/v3/videos', {
        'part': 'snippet,contentDetails',
        'id': videoId,
        'key': apiKey,
      }),
    );

    if (response.statusCode < 200 || response.statusCode >= 300) {
      throw YouTubeServiceException(
        'YouTube video details failed: ${response.body}',
      );
    }

    final body = jsonDecode(response.body) as Map<String, dynamic>;
    final items = body['items'] as List<dynamic>? ?? const [];
    if (items.isEmpty) return null;

    final item = items.first as Map<String, dynamic>;
    final snippet = item['snippet'] as Map<String, dynamic>? ?? const {};
    final contentDetails =
        item['contentDetails'] as Map<String, dynamic>? ?? const {};
    final thumbnails =
        snippet['thumbnails'] as Map<String, dynamic>? ?? const {};
    final highThumbnail = thumbnails['high'] as Map<String, dynamic>?;

    return YouTubeVideoDetails(
      videoId: videoId,
      title: snippet['title']?.toString() ?? 'YouTube Video',
      duration: _formatIsoDuration(contentDetails['duration']?.toString()),
      thumbnail: highThumbnail?['url']?.toString() ?? thumbnailUrl(videoId),
    );
  }

  Future<void> deleteVideo({
    required String videoId,
    required String oauthAccessToken,
  }) async {
    if (oauthAccessToken.trim().isEmpty) {
      throw const YouTubeServiceException(
        'YouTube delete requires an OAuth access token for the Ansirk channel.',
      );
    }

    final response = await _client.delete(
      Uri.https('www.googleapis.com', '/youtube/v3/videos', {'id': videoId}),
      headers: {'Authorization': 'Bearer $oauthAccessToken'},
    );

    if (![200, 204].contains(response.statusCode)) {
      throw YouTubeServiceException('YouTube delete failed: ${response.body}');
    }
  }

  Map<String, dynamic> buildVideoDocument({
    required String videoId,
    required String title,
    required String duration,
    required String uploadedBy,
    required String schoolId,
    String? className,
    String? section,
    Timestamp? uploadedAt,
  }) {
    return {
      'videoId': videoId,
      'videoUrl': watchUrl(videoId),
      'embedUrl': embedUrl(videoId),
      'thumbnail': thumbnailUrl(videoId),
      'title': title,
      'duration': duration,
      'uploadedBy': uploadedBy,
      'uploadedAt': uploadedAt ?? FieldValue.serverTimestamp(),
      'privacy': privacyStatus,
      'schoolId': schoolId,
      'class': className,
      'section': section,
    };
  }

  Future<DocumentReference<Map<String, dynamic>>> storeSchoolVideo({
    required String schoolId,
    required String collectionName,
    required String videoId,
    required String title,
    required String duration,
    required String uploadedBy,
    String? className,
    String? section,
  }) {
    final data = buildVideoDocument(
      videoId: videoId,
      title: title,
      duration: duration,
      uploadedBy: uploadedBy,
      schoolId: schoolId,
      className: className,
      section: section,
    );

    return FirebaseFirestore.instance
        .collection('schools')
        .doc(schoolId)
        .collection(collectionName)
        .add(data);
  }

  Future<DocumentReference<Map<String, dynamic>>> storeEnrichmentVideo({
    required String videoId,
    required String title,
    required String duration,
    required String uploadedBy,
    String schoolId = 'all',
    String? className,
    String? section,
  }) {
    final data = buildVideoDocument(
      videoId: videoId,
      title: title,
      duration: duration,
      uploadedBy: uploadedBy,
      schoolId: schoolId,
      className: className,
      section: section,
    );

    return FirebaseFirestore.instance.collection('enrichmentContent').add(data);
  }

  static String _formatIsoDuration(String? value) {
    if (value == null || value.isEmpty) return '00:00';

    final match = RegExp(
      r'^PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?$',
    ).firstMatch(value);
    if (match == null) return value;

    final hours = int.tryParse(match.group(1) ?? '0') ?? 0;
    final minutes = int.tryParse(match.group(2) ?? '0') ?? 0;
    final seconds = int.tryParse(match.group(3) ?? '0') ?? 0;

    if (hours > 0) {
      return '$hours:${minutes.toString().padLeft(2, '0')}:${seconds.toString().padLeft(2, '0')}';
    }

    return '$minutes:${seconds.toString().padLeft(2, '0')}';
  }
}

class YouTubeServiceException implements Exception {
  final String message;

  const YouTubeServiceException(this.message);

  @override
  String toString() => message;
}
