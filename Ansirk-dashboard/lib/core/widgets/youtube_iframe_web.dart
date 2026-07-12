// ignore_for_file: avoid_web_libraries_in_flutter, deprecated_member_use

import 'dart:html' as html;
import 'dart:ui_web' as ui_web;

import 'package:flutter/widgets.dart';

Widget buildYouTubeIframe({
  required String videoId,
  required String embedUrl,
  BorderRadius? borderRadius,
}) {
  final viewType =
      'ansirk-youtube-$videoId-${DateTime.now().microsecondsSinceEpoch}';

  ui_web.platformViewRegistry.registerViewFactory(viewType, (int viewId) {
    return html.IFrameElement()
      ..src = embedUrl
      ..style.border = '0'
      ..style.width = '100%'
      ..style.height = '100%'
      ..allow =
          'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share'
      ..allowFullscreen = true;
  });

  return ClipRRect(
    borderRadius: borderRadius ?? BorderRadius.circular(16),
    child: HtmlElementView(viewType: viewType),
  );
}
