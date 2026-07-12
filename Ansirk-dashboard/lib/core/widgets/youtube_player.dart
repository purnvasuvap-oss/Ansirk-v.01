import 'package:flutter/foundation.dart';
import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../constants/colors.dart';
import '../services/youtube_service.dart';
import 'youtube_iframe_stub.dart'
    if (dart.library.html) 'youtube_iframe_web.dart';

class YouTubePlayerWidget extends StatefulWidget {
  final String videoId;
  final String? title;
  final double aspectRatio;
  final BorderRadius borderRadius;

  const YouTubePlayerWidget({
    super.key,
    required this.videoId,
    this.title,
    this.aspectRatio = 16 / 9,
    this.borderRadius = const BorderRadius.all(Radius.circular(16)),
  });

  @override
  State<YouTubePlayerWidget> createState() => _YouTubePlayerWidgetState();
}

class _YouTubePlayerWidgetState extends State<YouTubePlayerWidget> {
  bool _showWebPlayer = false;

  Future<void> _play() async {
    if (kIsWeb) {
      setState(() => _showWebPlayer = true);
      return;
    }

    final uri = Uri.parse(YouTubeService.watchUrl(widget.videoId));
    await launchUrl(uri, mode: LaunchMode.externalApplication);
  }

  @override
  Widget build(BuildContext context) {
    final embedUrl = YouTubeService.embedUrl(widget.videoId);

    return AspectRatio(
      aspectRatio: widget.aspectRatio,
      child: kIsWeb && _showWebPlayer
          ? buildYouTubeIframe(
              videoId: widget.videoId,
              embedUrl: embedUrl,
              borderRadius: widget.borderRadius,
            )
          : _YouTubeThumbnailButton(
              videoId: widget.videoId,
              title: widget.title,
              borderRadius: widget.borderRadius,
              onTap: _play,
            ),
    );
  }
}

class _YouTubeThumbnailButton extends StatelessWidget {
  final String videoId;
  final String? title;
  final BorderRadius borderRadius;
  final VoidCallback onTap;

  const _YouTubeThumbnailButton({
    required this.videoId,
    required this.title,
    required this.borderRadius,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) {
    return Material(
      color: AnsirkColors.surface,
      borderRadius: borderRadius,
      clipBehavior: Clip.antiAlias,
      child: InkWell(
        onTap: onTap,
        child: Stack(
          fit: StackFit.expand,
          children: [
            Image.network(
              YouTubeService.thumbnailUrl(videoId),
              fit: BoxFit.cover,
              errorBuilder: (context, error, stackTrace) {
                return Container(
                  color: AnsirkColors.violetBg,
                  alignment: Alignment.center,
                  child: const Icon(
                    Icons.play_circle_outline_rounded,
                    color: AnsirkColors.violet,
                    size: 44,
                  ),
                );
              },
            ),
            Container(color: Colors.black.withValues(alpha: 0.28)),
            Center(
              child: Container(
                width: 60,
                height: 60,
                decoration: BoxDecoration(
                  color: Colors.white.withValues(alpha: 0.92),
                  borderRadius: BorderRadius.circular(30),
                  boxShadow: [
                    BoxShadow(
                      color: Colors.black.withValues(alpha: 0.25),
                      blurRadius: 18,
                      offset: const Offset(0, 8),
                    ),
                  ],
                ),
                child: const Icon(
                  Icons.play_arrow_rounded,
                  color: AnsirkColors.primary,
                  size: 38,
                ),
              ),
            ),
            if (title != null && title!.trim().isNotEmpty)
              Positioned(
                left: 12,
                right: 12,
                bottom: 10,
                child: Text(
                  title!,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: const TextStyle(
                    color: Colors.white,
                    fontWeight: FontWeight.w900,
                    shadows: [Shadow(color: Colors.black87, blurRadius: 8)],
                  ),
                ),
              ),
          ],
        ),
      ),
    );
  }
}
