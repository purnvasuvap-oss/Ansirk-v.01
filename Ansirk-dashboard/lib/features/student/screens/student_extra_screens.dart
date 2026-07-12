import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/services/youtube_service.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/section_header.dart';
import '../../../core/widgets/youtube_player.dart';
import '../student_practice_models.dart';
import 'student_dashboard_screens.dart';

const _practiceSubjects = [
  'Mathematics',
  'Science',
  'English',
  'Telugu',
  'Hindi',
  'Malayalam',
  'Kannada',
  'Sanskrit',
  'Social Studies',
  'Computer Science',
];

class _PracticeChapter {
  final String title;
  final String type;
  final List<_PracticeSummaryBlock> blocks;
  final List<_GlossaryEntry> glossary;
  final List<_PracticeTopic> topics;

  const _PracticeChapter({
    required this.title,
    required this.type,
    required this.blocks,
    required this.glossary,
    required this.topics,
  });
}

class _PracticeSummaryBlock {
  final String heading;
  final String text;
  final String? meaning;

  const _PracticeSummaryBlock({
    required this.heading,
    required this.text,
    this.meaning,
  });
}

class _GlossaryEntry {
  final String word;
  final String english;
  final Map<String, String> meanings;

  const _GlossaryEntry({
    required this.word,
    required this.english,
    this.meanings = const {},
  });
}

class _PracticeTopic {
  final String title;
  final List<_McqPracticeQuestion> mcq;
  final List<_TextPracticeQuestion> blanks;
  final List<_TextPracticeQuestion> qa;

  const _PracticeTopic({
    required this.title,
    required this.mcq,
    required this.blanks,
    required this.qa,
  });
}

class _McqPracticeQuestion {
  final String question;
  final List<String> options;
  final int correctIndex;

  const _McqPracticeQuestion({
    required this.question,
    required this.options,
    required this.correctIndex,
  });
}

class _TextPracticeQuestion {
  final String question;
  final String answer;
  final List<String> keywords;

  const _TextPracticeQuestion({
    required this.question,
    required this.answer,
    this.keywords = const [],
  });
}

class StudentPracticeZoneScreen extends StatefulWidget {
  final Map<String, dynamic> student;
  final List<StudentPracticeAttempt> attempts;
  final ValueChanged<StudentPracticeAttempt> onAttemptSaved;

  const StudentPracticeZoneScreen({
    super.key,
    required this.student,
    required this.attempts,
    required this.onAttemptSaved,
  });

  @override
  State<StudentPracticeZoneScreen> createState() =>
      _StudentPracticeZoneScreenState();
}

class _StudentPracticeZoneScreenState extends State<StudentPracticeZoneScreen> {
  final Set<String> _completedSummaries = {};
  final Map<String, int> _topicBestPercent = {};
  final Map<String, int> _topicAttemptCounts = {};
  String? _subject;
  int _tab = 0;

  @override
  Widget build(BuildContext context) {
    final subject = _subject;
    if (subject == null) {
      return _ExtraPage(
        children: [
          SectionHeader(
            title: 'Practice Zone',
            subtitle:
                'Choose a subject first. Chapters and topics unlock step by step as you complete practice.',
            trailing: BadgeChip(
              label: 'Streak ${_streakDays()} days',
              color: AnsirkColors.warning,
              icon: Icons.local_fire_department_outlined,
            ),
          ),
          const SizedBox(height: 12),
          _PracticeSubjectGrid(
            onSelected: (value) => setState(() {
              _subject = value;
              _tab = 0;
            }),
            attempts: widget.attempts,
          ),
          const SizedBox(height: 80),
        ],
      );
    }

    return _ExtraPage(
      children: [
        Row(
          children: [
            IconButton(
              onPressed: () => setState(() => _subject = null),
              icon: const Icon(Icons.arrow_back_rounded),
              tooltip: 'Subjects',
            ),
            Expanded(
              child: SectionHeader(
                title: subject,
                subtitle:
                    'Summary unlocks chapters. Practice topics need 60% to unlock the next topic.',
              ),
            ),
          ],
        ),
        const SizedBox(height: 12),
        _SegmentedTabs(
          selectedIndex: _tab,
          labels: const ['Summary', 'MCQ', 'FIB', 'Q&A', 'Records'],
          onSelected: (index) => setState(() => _tab = index),
        ),
        const SizedBox(height: 12),
        if (_tab == 0)
          _LessonSummaryPanel(
            subject: subject,
            chapters: _chaptersFor(subject),
            isUnlocked: _isSummaryChapterUnlocked,
            isCompleted: _isSummaryChapterCompleted,
            onComplete: _completeSummary,
          ),
        if (_tab == 1)
          _McqGamePanel(
            subject: subject,
            chapters: _chaptersFor(subject),
            bestPercentFor: (chapterIndex, topicIndex) =>
                _bestPercent(subject, 'MCQ', chapterIndex, topicIndex),
            isTopicUnlocked: (chapterIndex, topicIndex) =>
                _isTopicUnlocked(subject, 'MCQ', chapterIndex, topicIndex),
            onStart: (chapterIndex, topicIndex) => _startPracticeAttempt(
              mode: 'MCQ',
              chapterIndex: chapterIndex,
              topicIndex: topicIndex,
            ),
          ),
        if (_tab == 2)
          _FillBlankPanel(
            subject: subject,
            chapters: _chaptersFor(subject),
            bestPercentFor: (chapterIndex, topicIndex) =>
                _bestPercent(subject, 'FIB', chapterIndex, topicIndex),
            isTopicUnlocked: (chapterIndex, topicIndex) =>
                _isTopicUnlocked(subject, 'FIB', chapterIndex, topicIndex),
            onStart: (chapterIndex, topicIndex) => _startPracticeAttempt(
              mode: 'FIB',
              chapterIndex: chapterIndex,
              topicIndex: topicIndex,
            ),
          ),
        if (_tab == 3)
          _QaPracticePanel(
            subject: subject,
            chapters: _chaptersFor(subject),
            bestPercentFor: (chapterIndex, topicIndex) =>
                _bestPercent(subject, 'QA', chapterIndex, topicIndex),
            isTopicUnlocked: (chapterIndex, topicIndex) =>
                _isTopicUnlocked(subject, 'QA', chapterIndex, topicIndex),
            onStart: (chapterIndex, topicIndex) => _startPracticeAttempt(
              mode: 'QA',
              chapterIndex: chapterIndex,
              topicIndex: topicIndex,
            ),
          ),
        if (_tab == 4) StudentPracticeRecordsPanel(attempts: widget.attempts),
        const SizedBox(height: 80),
      ],
    );
  }

  bool _isSummaryChapterUnlocked(int chapterIndex) {
    final subject = _subject;
    if (subject == null) return false;
    if (chapterIndex == 0) return true;
    return _isSummaryChapterCompleted(chapterIndex - 1);
  }

  bool _isSummaryChapterCompleted(int chapterIndex) {
    final subject = _subject;
    if (subject == null) return false;
    return _completedSummaries.contains(_summaryKey(subject, chapterIndex));
  }

  void _completeSummary(int chapterIndex, String method) {
    final subject = _subject;
    if (subject == null) return;
    setState(() => _completedSummaries.add(_summaryKey(subject, chapterIndex)));
    _showMessage(
      method == 'audio'
          ? 'Summary listened fully. Next chapter unlocked.'
          : '15-minute reading completion marked. Next chapter unlocked.',
    );
  }

  bool _isTopicUnlocked(
    String subject,
    String mode,
    int chapterIndex,
    int topicIndex,
  ) {
    if (!_completedSummaries.contains(_summaryKey(subject, chapterIndex))) {
      return false;
    }
    if (chapterIndex > 0 &&
        !_chapterPracticePassed(subject, mode, chapterIndex - 1)) {
      return false;
    }
    if (topicIndex == 0) return true;
    return _bestPercent(subject, mode, chapterIndex, topicIndex - 1) >= 60;
  }

  bool _chapterPracticePassed(String subject, String mode, int chapterIndex) {
    final chapters = _chaptersFor(subject);
    if (chapterIndex >= chapters.length) return false;
    final topics = chapters[chapterIndex].topics;
    if (topics.isEmpty) return false;
    for (var index = 0; index < topics.length; index += 1) {
      if (_bestPercent(subject, mode, chapterIndex, index) < 60) return false;
    }
    return true;
  }

  int _bestPercent(
    String subject,
    String mode,
    int chapterIndex,
    int topicIndex,
  ) {
    return _topicBestPercent[_topicKey(
          subject,
          mode,
          chapterIndex,
          topicIndex,
        )] ??
        0;
  }

  String _summaryKey(String subject, int chapterIndex) {
    return '$subject|summary|$chapterIndex';
  }

  String _topicKey(
    String subject,
    String mode,
    int chapterIndex,
    int topicIndex,
  ) {
    return '$subject|$mode|$chapterIndex|$topicIndex';
  }

  void _startPracticeAttempt({
    required String mode,
    required int chapterIndex,
    required int topicIndex,
  }) {
    final subject = _subject;
    if (subject == null) return;
    final chapter = _chaptersFor(subject)[chapterIndex];
    final topic = chapter.topics[topicIndex];
    final key = _topicKey(subject, mode, chapterIndex, topicIndex);
    final attemptNumber = (_topicAttemptCounts[key] ?? 0) + 1;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: AnsirkColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (context) {
        return _PracticeAttemptSheet(
          subject: subject,
          mode: mode,
          chapter: chapter,
          topic: topic,
          attemptNumber: attemptNumber,
          onSaved: (attempt) {
            widget.onAttemptSaved(attempt);
            setState(() {
              _topicAttemptCounts[key] = attemptNumber;
              _topicBestPercent[key] = math.max(
                _topicBestPercent[key] ?? 0,
                attempt.percentage,
              );
            });
          },
        );
      },
    );
  }

  int _streakDays() {
    final uniqueDays = widget.attempts
        .map(
          (item) =>
              '${item.dateTime.year}-${item.dateTime.month}-${item.dateTime.day}',
        )
        .toSet()
        .length;
    return uniqueDays == 0 ? 1 : uniqueDays;
  }

  void _showMessage(String message) {
    if (!mounted) return;
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(SnackBar(content: Text(message)));
  }
}

class StudentPracticeRecordsPanel extends StatelessWidget {
  final List<StudentPracticeAttempt> attempts;

  const StudentPracticeRecordsPanel({super.key, required this.attempts});

  @override
  Widget build(BuildContext context) {
    if (attempts.isEmpty) {
      return const _ExtraEmptyState(
        icon: Icons.history_outlined,
        title: 'No practice attempts yet',
        message:
            'Play MCQ, fill blanks, or Q&A practice to start recording progress.',
      );
    }

    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        SectionHeader(
          title: 'Practice Records',
          subtitle:
              '${attempts.length} session attempts stored in this login session',
        ),
        const SizedBox(height: 10),
        ...attempts.reversed.map((attempt) {
          return _PracticeAttemptCard(attempt: attempt);
        }),
      ],
    );
  }
}

class StudentAiDoubtCenterScreen extends StatefulWidget {
  final Map<String, dynamic> student;

  const StudentAiDoubtCenterScreen({super.key, required this.student});

  @override
  State<StudentAiDoubtCenterScreen> createState() =>
      _StudentAiDoubtCenterScreenState();
}

class _StudentAiDoubtCenterScreenState
    extends State<StudentAiDoubtCenterScreen> {
  final _questionController = TextEditingController();
  String _language = 'English';
  String _mode = 'Text';
  String _response =
      'Ask a doubt using text, voice, or image. A Gemini connection can replace this dummy answer later.';

  @override
  void dispose() {
    _questionController.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    return _ExtraPage(
      children: [
        const SectionHeader(
          title: 'AI Doubt Center',
          subtitle:
              'Text, voice, image, and multi-language doubt support placeholder',
        ),
        const SizedBox(height: 12),
        _SegmentedTabs(
          selectedIndex: ['Text', 'Voice', 'Image'].indexOf(_mode),
          labels: const ['Text', 'Voice', 'Image'],
          onSelected: (index) => setState(() {
            _mode = ['Text', 'Voice', 'Image'][index];
            if (_mode == 'Voice') {
              _questionController.text = 'Explain fraction addition simply.';
            }
            if (_mode == 'Image') {
              _questionController.text =
                  'Image uploaded: solve the marked math question.';
            }
          }),
        ),
        const SizedBox(height: 12),
        _ExtraCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              DropdownButtonFormField<String>(
                initialValue: _language,
                decoration: const InputDecoration(labelText: 'Language'),
                items:
                    const [
                          'English',
                          'Telugu',
                          'Hindi',
                          'Malayalam',
                          'Kannada',
                          'Sanskrit',
                        ]
                        .map(
                          (item) =>
                              DropdownMenuItem(value: item, child: Text(item)),
                        )
                        .toList(),
                onChanged: (value) =>
                    setState(() => _language = value ?? 'English'),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _questionController,
                minLines: 4,
                maxLines: 7,
                decoration: InputDecoration(
                  labelText: 'Your doubt',
                  hintText: _mode == 'Image'
                      ? 'Describe the uploaded question image'
                      : 'Type your doubt here',
                  prefixIcon: Icon(
                    _mode == 'Voice'
                        ? Icons.mic_none_outlined
                        : _mode == 'Image'
                        ? Icons.image_outlined
                        : Icons.chat_bubble_outline_rounded,
                  ),
                ),
              ),
              const SizedBox(height: 12),
              SizedBox(
                width: double.infinity,
                child: FilledButton.icon(
                  onPressed: _askDummyAi,
                  icon: const Icon(Icons.auto_awesome_outlined),
                  label: const Text('Ask AI'),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 12),
        _ExtraCard(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'AI Response',
                style: TextStyle(
                  color: AnsirkColors.textPrimary,
                  fontWeight: FontWeight.w900,
                  fontSize: 16,
                ),
              ),
              const SizedBox(height: 8),
              Text(
                _response,
                style: const TextStyle(
                  color: AnsirkColors.textSecondary,
                  height: 1.4,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 80),
      ],
    );
  }

  void _askDummyAi() {
    final text = _questionController.text.trim();
    setState(() {
      _response = text.isEmpty
          ? 'Please enter a doubt first.'
          : '$_language explanation: I understood your $_mode doubt. Break the problem into small steps, identify the known values, apply the concept, and check the final answer. This is dummy output ready for Gemini integration.';
    });
  }
}

class StudentLiveClassesScreen extends StatelessWidget {
  final Map<String, dynamic> student;

  const StudentLiveClassesScreen({super.key, required this.student});

  @override
  Widget build(BuildContext context) {
    final className = StudentDashboardHelpers.classKey(student);
    final classes = _liveClassItems(className);
    return _ExtraPage(
      children: [
        SectionHeader(
          title: 'Live Classes',
          subtitle:
              'Attend live sessions and view recorded classes for Class $className',
        ),
        const SizedBox(height: 12),
        ...classes.map((item) => _LiveClassCard(item: item)),
        const SizedBox(height: 80),
      ],
    );
  }
}

class StudentGalleryScreen extends StatelessWidget {
  final Map<String, dynamic> student;

  const StudentGalleryScreen({super.key, required this.student});

  @override
  Widget build(BuildContext context) {
    final className = StudentDashboardHelpers.classKey(student);
    final items = DummyData.galleryItems.where((item) {
      final target = item['class']?.toString() ?? '';
      return target == 'common' || target == className;
    }).toList();

    return _ExtraPage(
      children: [
        SectionHeader(
          title: 'Gallery',
          subtitle: 'School media filtered for Class $className',
        ),
        const SizedBox(height: 12),
        if (items.isEmpty)
          const _ExtraEmptyState(
            icon: Icons.photo_library_outlined,
            title: 'No gallery items',
            message: 'Class and school media will appear here.',
          )
        else
          LayoutBuilder(
            builder: (context, constraints) {
              final count = constraints.maxWidth > 780 ? 3 : 2;
              return GridView.count(
                crossAxisCount: count,
                crossAxisSpacing: 10,
                mainAxisSpacing: 10,
                shrinkWrap: true,
                physics: const NeverScrollableScrollPhysics(),
                childAspectRatio: 1.05,
                children: items
                    .map((item) => _GalleryTile(item: item))
                    .toList(),
              );
            },
          ),
        const SizedBox(height: 80),
      ],
    );
  }
}

class StudentPersonalizedSupportScreen extends StatelessWidget {
  final Map<String, dynamic> student;
  final List<StudentPracticeAttempt> attempts;

  const StudentPersonalizedSupportScreen({
    super.key,
    required this.student,
    required this.attempts,
  });

  @override
  Widget build(BuildContext context) {
    final topicInsights = StudentDashboardHelpers.topicInsightsFor(student);
    final weakFromAttempts = attempts
        .expand((attempt) => attempt.weakTopics)
        .where((topic) => topic.trim().isNotEmpty)
        .toSet()
        .toList();
    final attemptScores = <String, List<int>>{};
    for (final attempt in attempts) {
      attemptScores
          .putIfAbsent(attempt.subject, () => [])
          .add(attempt.percentage);
    }

    return _ExtraPage(
      children: [
        const SectionHeader(
          title: 'Personalized Support',
          subtitle:
              'Revision notes and next practice actions based on results and attempts',
        ),
        const SizedBox(height: 12),
        if (weakFromAttempts.isNotEmpty)
          _ExtraCard(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Text(
                  'Auto-flagged From Practice',
                  style: TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                  ),
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: weakFromAttempts
                      .map(
                        (topic) => BadgeChip(
                          label: topic,
                          color: AnsirkColors.warning,
                          icon: Icons.center_focus_strong_outlined,
                        ),
                      )
                      .toList(),
                ),
              ],
            ),
          ),
        if (weakFromAttempts.isNotEmpty) const SizedBox(height: 12),
        ...topicInsights.map((insight) {
          final scores = attemptScores[insight.subject] ?? const <int>[];
          final averagePractice = scores.isEmpty
              ? null
              : (scores.reduce((a, b) => a + b) / scores.length).round();
          return _ExtraCard(
            margin: const EdgeInsets.only(bottom: 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Expanded(
                      child: Text(
                        insight.subject,
                        style: const TextStyle(
                          color: AnsirkColors.textPrimary,
                          fontSize: 16,
                          fontWeight: FontWeight.w900,
                        ),
                      ),
                    ),
                    if (averagePractice != null)
                      BadgeChip(
                        label: 'Practice avg $averagePractice%',
                        color: averagePractice >= 60
                            ? AnsirkColors.success
                            : AnsirkColors.warning,
                      ),
                  ],
                ),
                const SizedBox(height: 8),
                if (insight.weakTopics.isEmpty)
                  const Text(
                    'No weak topic is currently flagged in this subject.',
                    style: TextStyle(
                      color: AnsirkColors.textMuted,
                      fontSize: 12,
                    ),
                  )
                else
                  ...insight.weakTopics.map((topic) {
                    return _SupportTopicCard(
                      subject: insight.subject,
                      topic: topic,
                      flaggedFromPractice: weakFromAttempts.contains(topic),
                    );
                  }),
              ],
            ),
          );
        }),
        const SizedBox(height: 80),
      ],
    );
  }
}

class _SupportTopicCard extends StatelessWidget {
  final String subject;
  final String topic;
  final bool flaggedFromPractice;

  const _SupportTopicCard({
    required this.subject,
    required this.topic,
    required this.flaggedFromPractice,
  });

  @override
  Widget build(BuildContext context) {
    final notes = _supportNotesFor(subject, topic);
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(top: 10),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AnsirkColors.warningBg,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AnsirkColors.warning.withValues(alpha: 0.22)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  topic,
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              BadgeChip(
                label: flaggedFromPractice
                    ? 'Practice flagged'
                    : 'Result flagged',
                color: flaggedFromPractice
                    ? AnsirkColors.warning
                    : AnsirkColors.info,
              ),
            ],
          ),
          const SizedBox(height: 8),
          Text(
            notes['revision']!,
            style: const TextStyle(
              color: AnsirkColors.textSecondary,
              fontSize: 12,
              height: 1.35,
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              BadgeChip(
                label: notes['shortcut']!,
                color: AnsirkColors.primary,
                icon: Icons.lightbulb_outline,
              ),
              BadgeChip(
                label: notes['next']!,
                color: AnsirkColors.success,
                icon: Icons.play_circle_outline,
              ),
            ],
          ),
        ],
      ),
    );
  }
}

class _PracticeSubjectGrid extends StatelessWidget {
  final ValueChanged<String> onSelected;
  final List<StudentPracticeAttempt> attempts;

  const _PracticeSubjectGrid({
    required this.onSelected,
    required this.attempts,
  });

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final count = constraints.maxWidth > 900
            ? 4
            : constraints.maxWidth > 620
            ? 3
            : 2;
        return GridView.count(
          crossAxisCount: count,
          crossAxisSpacing: 10,
          mainAxisSpacing: 10,
          childAspectRatio: constraints.maxWidth > 620 ? 1.35 : 1.12,
          shrinkWrap: true,
          physics: const NeverScrollableScrollPhysics(),
          children: _practiceSubjects.map((subject) {
            final subjectAttempts = attempts
                .where((attempt) => attempt.subject == subject)
                .length;
            return InkWell(
              onTap: () => onSelected(subject),
              borderRadius: BorderRadius.circular(16),
              child: _ExtraCard(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Icon(
                      _subjectIcon(subject),
                      color: AnsirkColors.primary,
                      size: 28,
                    ),
                    const Spacer(),
                    Text(
                      subject,
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                      style: const TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontWeight: FontWeight.w900,
                        fontSize: 15,
                      ),
                    ),
                    const SizedBox(height: 8),
                    BadgeChip(
                      label: '$subjectAttempts attempts',
                      color: subjectAttempts == 0
                          ? AnsirkColors.textMuted
                          : AnsirkColors.success,
                    ),
                  ],
                ),
              ),
            );
          }).toList(),
        );
      },
    );
  }
}

class _LessonSummaryPanel extends StatelessWidget {
  final String subject;
  final List<_PracticeChapter> chapters;
  final bool Function(int) isUnlocked;
  final bool Function(int) isCompleted;
  final void Function(int, String) onComplete;

  const _LessonSummaryPanel({
    required this.subject,
    required this.chapters,
    required this.isUnlocked,
    required this.isCompleted,
    required this.onComplete,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: chapters.asMap().entries.map((entry) {
        final index = entry.key;
        final chapter = entry.value;
        final unlocked = isUnlocked(index);
        final completed = isCompleted(index);
        return Opacity(
          opacity: unlocked ? 1 : 0.55,
          child: _ExtraCard(
            margin: const EdgeInsets.only(bottom: 12),
            child: ExpansionTile(
              tilePadding: EdgeInsets.zero,
              childrenPadding: EdgeInsets.zero,
              initiallyExpanded: unlocked && !completed,
              leading: Icon(
                completed
                    ? Icons.check_circle_outline
                    : unlocked
                    ? Icons.menu_book_outlined
                    : Icons.lock_outline,
                color: completed
                    ? AnsirkColors.success
                    : unlocked
                    ? AnsirkColors.primary
                    : AnsirkColors.textMuted,
              ),
              title: Text(
                'Chapter ${index + 1}: ${chapter.title}',
                style: const TextStyle(
                  color: AnsirkColors.textPrimary,
                  fontWeight: FontWeight.w900,
                ),
              ),
              subtitle: Text(
                unlocked
                    ? 'Listen fully or mark 15 minutes reading to unlock the next chapter'
                    : 'Locked until previous chapter summary is finished',
                style: const TextStyle(
                  color: AnsirkColors.textMuted,
                  fontSize: 12,
                ),
              ),
              trailing: BadgeChip(
                label: completed ? 'Finished' : chapter.type,
                color: completed
                    ? AnsirkColors.success
                    : chapter.type == 'Poem'
                    ? AnsirkColors.violet
                    : AnsirkColors.info,
              ),
              children: [
                if (!unlocked)
                  const _LockedNotice(
                    message: 'Complete the previous chapter summary first.',
                  )
                else ...[
                  const SizedBox(height: 12),
                  ...chapter.blocks.map((block) {
                    return _SummaryBlockCard(block: block, type: chapter.type);
                  }),
                  const SizedBox(height: 12),
                  const Text(
                    'Glossary from the lesson',
                    style: TextStyle(
                      color: AnsirkColors.textPrimary,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  const SizedBox(height: 8),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: chapter.glossary.map((entry) {
                      return ActionChip(
                        label: Text(entry.word),
                        avatar: const Icon(Icons.translate_rounded, size: 16),
                        onPressed: () => _showGlossaryDialog(context, entry),
                      );
                    }).toList(),
                  ),
                  const SizedBox(height: 12),
                  Row(
                    children: [
                      Expanded(
                        child: OutlinedButton.icon(
                          onPressed: () => onComplete(index, 'read'),
                          icon: const Icon(Icons.timer_outlined),
                          label: const Text('Mark 15 min read'),
                        ),
                      ),
                      const SizedBox(width: 8),
                      Expanded(
                        child: FilledButton.icon(
                          onPressed: () => onComplete(index, 'audio'),
                          icon: const Icon(Icons.volume_up_outlined),
                          label: const Text('Listen full summary'),
                        ),
                      ),
                    ],
                  ),
                ],
              ],
            ),
          ),
        );
      }).toList(),
    );
  }

  void _showGlossaryDialog(BuildContext context, _GlossaryEntry entry) {
    var language = 'English';
    showDialog<void>(
      context: context,
      builder: (context) {
        return StatefulBuilder(
          builder: (context, setDialogState) {
            final meaning = language == 'English'
                ? entry.english
                : entry.meanings[language] ?? entry.english;
            return AlertDialog(
              title: Text(entry.word),
              content: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  DropdownButtonFormField<String>(
                    initialValue: language,
                    decoration: const InputDecoration(labelText: 'Language'),
                    items:
                        const [
                              'English',
                              'Telugu',
                              'Hindi',
                              'Malayalam',
                              'Kannada',
                              'Sanskrit',
                              'Tamil',
                            ]
                            .map(
                              (item) => DropdownMenuItem(
                                value: item,
                                child: Text(item),
                              ),
                            )
                            .toList(),
                    onChanged: (value) =>
                        setDialogState(() => language = value ?? 'English'),
                  ),
                  const SizedBox(height: 12),
                  Text(
                    meaning,
                    style: const TextStyle(
                      color: AnsirkColors.textSecondary,
                      height: 1.35,
                    ),
                  ),
                ],
              ),
              actions: [
                TextButton(
                  onPressed: () => Navigator.pop(context),
                  child: const Text('Close'),
                ),
              ],
            );
          },
        );
      },
    );
  }
}

class _SummaryBlockCard extends StatelessWidget {
  final _PracticeSummaryBlock block;
  final String type;

  const _SummaryBlockCard({required this.block, required this.type});

  @override
  Widget build(BuildContext context) {
    final isPoem = type == 'Poem';
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(bottom: 10),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: isPoem ? AnsirkColors.violetBg : AnsirkColors.surfaceVariant,
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: (isPoem ? AnsirkColors.violet : AnsirkColors.border)
              .withValues(alpha: isPoem ? 0.25 : 1),
        ),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  block.heading,
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              IconButton(
                onPressed: () {
                  ScaffoldMessenger.of(context).showSnackBar(
                    SnackBar(content: Text('Reading aloud: ${block.heading}')),
                  );
                },
                icon: const Icon(Icons.volume_up_outlined),
                tooltip: 'Read aloud',
              ),
            ],
          ),
          Text(
            block.text,
            style: const TextStyle(
              color: AnsirkColors.textSecondary,
              height: 1.45,
            ),
          ),
          if (block.meaning != null) ...[
            const SizedBox(height: 10),
            const Text(
              'Meaning',
              style: TextStyle(
                color: AnsirkColors.violet,
                fontWeight: FontWeight.w900,
                fontSize: 12,
              ),
            ),
            const SizedBox(height: 4),
            Text(
              block.meaning!,
              style: const TextStyle(
                color: AnsirkColors.textPrimary,
                height: 1.4,
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _LockedNotice extends StatelessWidget {
  final String message;

  const _LockedNotice({required this.message});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      margin: const EdgeInsets.only(top: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AnsirkColors.surfaceVariant,
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Row(
        children: [
          const Icon(Icons.lock_outline, color: AnsirkColors.textMuted),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(
                color: AnsirkColors.textMuted,
                fontWeight: FontWeight.w700,
                fontSize: 12,
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _McqGamePanel extends StatelessWidget {
  final String subject;
  final List<_PracticeChapter> chapters;
  final int Function(int, int) bestPercentFor;
  final bool Function(int, int) isTopicUnlocked;
  final void Function(int, int) onStart;

  const _McqGamePanel({
    required this.subject,
    required this.chapters,
    required this.bestPercentFor,
    required this.isTopicUnlocked,
    required this.onStart,
  });

  @override
  Widget build(BuildContext context) {
    return _PracticeTopicPanel(
      mode: 'MCQ',
      description:
          'Each topic needs 60%. Ten questions are selected from the topic bank and rotate across attempts.',
      chapters: chapters,
      bestPercentFor: bestPercentFor,
      isTopicUnlocked: isTopicUnlocked,
      onStart: onStart,
    );
  }
}

class _PracticeTopicPanel extends StatelessWidget {
  final String mode;
  final String description;
  final List<_PracticeChapter> chapters;
  final int Function(int, int) bestPercentFor;
  final bool Function(int, int) isTopicUnlocked;
  final void Function(int, int) onStart;

  const _PracticeTopicPanel({
    required this.mode,
    required this.description,
    required this.chapters,
    required this.bestPercentFor,
    required this.isTopicUnlocked,
    required this.onStart,
  });

  @override
  Widget build(BuildContext context) {
    return Column(
      children: [
        _ExtraCard(
          margin: const EdgeInsets.only(bottom: 12),
          child: Text(
            description,
            style: const TextStyle(
              color: AnsirkColors.textMuted,
              fontWeight: FontWeight.w700,
              height: 1.35,
            ),
          ),
        ),
        ...chapters.asMap().entries.map((chapterEntry) {
          final chapterIndex = chapterEntry.key;
          final chapter = chapterEntry.value;
          return _ExtraCard(
            margin: const EdgeInsets.only(bottom: 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'Chapter ${chapterIndex + 1}: ${chapter.title}',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                  ),
                ),
                const SizedBox(height: 10),
                ...chapter.topics.asMap().entries.map((topicEntry) {
                  final topicIndex = topicEntry.key;
                  final topic = topicEntry.value;
                  final unlocked = isTopicUnlocked(chapterIndex, topicIndex);
                  final best = bestPercentFor(chapterIndex, topicIndex);
                  return Opacity(
                    opacity: unlocked ? 1 : 0.58,
                    child: Container(
                      margin: const EdgeInsets.only(bottom: 10),
                      padding: const EdgeInsets.all(12),
                      decoration: BoxDecoration(
                        color: unlocked
                            ? AnsirkColors.surface
                            : AnsirkColors.surfaceVariant,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: AnsirkColors.border),
                      ),
                      child: Row(
                        children: [
                          Icon(
                            unlocked
                                ? Icons.play_circle_outline_rounded
                                : Icons.lock_outline,
                            color: unlocked
                                ? AnsirkColors.primary
                                : AnsirkColors.textMuted,
                          ),
                          const SizedBox(width: 10),
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  topic.title,
                                  style: const TextStyle(
                                    color: AnsirkColors.textPrimary,
                                    fontWeight: FontWeight.w900,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  unlocked
                                      ? 'Best score $best%. Pass mark 60%.'
                                      : 'Locked until previous requirement is completed.',
                                  style: const TextStyle(
                                    color: AnsirkColors.textMuted,
                                    fontSize: 12,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(width: 8),
                          BadgeChip(
                            label: best >= 60 ? 'Passed' : '$best%',
                            color: best >= 60
                                ? AnsirkColors.success
                                : AnsirkColors.warning,
                          ),
                          const SizedBox(width: 8),
                          FilledButton(
                            onPressed: unlocked
                                ? () => onStart(chapterIndex, topicIndex)
                                : null,
                            child: const Text('Start'),
                          ),
                        ],
                      ),
                    ),
                  );
                }),
              ],
            ),
          );
        }),
      ],
    );
  }
}

class _FillBlankPanel extends StatelessWidget {
  final String subject;
  final List<_PracticeChapter> chapters;
  final int Function(int, int) bestPercentFor;
  final bool Function(int, int) isTopicUnlocked;
  final void Function(int, int) onStart;

  const _FillBlankPanel({
    required this.subject,
    required this.chapters,
    required this.bestPercentFor,
    required this.isTopicUnlocked,
    required this.onStart,
  });

  @override
  Widget build(BuildContext context) {
    return _PracticeTopicPanel(
      mode: 'FIB',
      description:
          'Fill blanks support typing, voice placeholder, and scribble pad for Indian language scripts.',
      chapters: chapters,
      bestPercentFor: bestPercentFor,
      isTopicUnlocked: isTopicUnlocked,
      onStart: onStart,
    );
  }
}

class _QaPracticePanel extends StatelessWidget {
  final String subject;
  final List<_PracticeChapter> chapters;
  final int Function(int, int) bestPercentFor;
  final bool Function(int, int) isTopicUnlocked;
  final void Function(int, int) onStart;

  const _QaPracticePanel({
    required this.subject,
    required this.chapters,
    required this.bestPercentFor,
    required this.isTopicUnlocked,
    required this.onStart,
  });

  @override
  Widget build(BuildContext context) {
    return _PracticeTopicPanel(
      mode: 'QA',
      description:
          'Q&A repeats all topic questions. Wording can vary later through AI while the expected keywords stay the same.',
      chapters: chapters,
      bestPercentFor: bestPercentFor,
      isTopicUnlocked: isTopicUnlocked,
      onStart: onStart,
    );
  }
}

class _PracticeAttemptSheet extends StatefulWidget {
  final String subject;
  final String mode;
  final _PracticeChapter chapter;
  final _PracticeTopic topic;
  final int attemptNumber;
  final ValueChanged<StudentPracticeAttempt> onSaved;

  const _PracticeAttemptSheet({
    required this.subject,
    required this.mode,
    required this.chapter,
    required this.topic,
    required this.attemptNumber,
    required this.onSaved,
  });

  @override
  State<_PracticeAttemptSheet> createState() => _PracticeAttemptSheetState();
}

class _PracticeAttemptSheetState extends State<_PracticeAttemptSheet> {
  late final List<_McqPracticeQuestion> _mcqQuestions = _mcqSet();
  late final List<_TextPracticeQuestion> _textQuestions = _textSet();
  final Map<int, int> _mcqAnswers = {};
  final List<TextEditingController> _controllers = [];
  String _inputMode = 'Typing';
  bool _submitted = false;
  StudentPracticeAttempt? _savedAttempt;

  @override
  void initState() {
    super.initState();
    for (final _ in _textQuestions) {
      _controllers.add(TextEditingController());
    }
  }

  @override
  void dispose() {
    for (final controller in _controllers) {
      controller.dispose();
    }
    super.dispose();
  }

  List<_McqPracticeQuestion> _mcqSet() {
    final questions = widget.topic.mcq;
    if (questions.length <= 10) return questions;
    final offset = ((widget.attemptNumber - 1) * 10) % questions.length;
    return List.generate(
      10,
      (index) => questions[(offset + index) % questions.length],
    );
  }

  List<_TextPracticeQuestion> _textSet() {
    if (widget.mode == 'FIB') return widget.topic.blanks;
    if (widget.mode == 'QA') return widget.topic.qa;
    return const [];
  }

  @override
  Widget build(BuildContext context) {
    final totalQuestions = widget.mode == 'MCQ'
        ? _mcqQuestions.length
        : _textQuestions.length;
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
            Row(
              children: [
                Expanded(
                  child: Text(
                    '${widget.mode} - ${widget.topic.title}',
                    style: const TextStyle(
                      color: AnsirkColors.textPrimary,
                      fontWeight: FontWeight.w900,
                      fontSize: 19,
                    ),
                  ),
                ),
                BadgeChip(
                  label: 'Attempt ${widget.attemptNumber}',
                  color: AnsirkColors.info,
                ),
              ],
            ),
            const SizedBox(height: 6),
            Text(
              '${widget.chapter.title} - $totalQuestions questions',
              style: const TextStyle(color: AnsirkColors.textMuted),
            ),
            const SizedBox(height: 14),
            if (widget.mode != 'MCQ' && !_submitted) ...[
              _InputModeRow(
                selected: _inputMode,
                onSelected: (mode) => setState(() => _inputMode = mode),
                onVoiceFill: _fillByVoice,
                onScribbleFill: _fillByScribble,
              ),
              const SizedBox(height: 12),
              if (_inputMode == 'Scribble') ...[
                const _ScribblePad(),
                const SizedBox(height: 12),
              ],
            ],
            if (widget.mode == 'MCQ')
              ..._mcqQuestions.asMap().entries.map(_buildMcqQuestion)
            else
              ..._textQuestions.asMap().entries.map(_buildTextQuestion),
            if (_submitted && _savedAttempt != null) ...[
              const SizedBox(height: 12),
              _PracticeReviewCard(attempt: _savedAttempt!),
            ],
            const SizedBox(height: 12),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: _submitted ? () => Navigator.pop(context) : _submit,
                icon: Icon(
                  _submitted
                      ? Icons.done_all_rounded
                      : Icons.check_circle_outline,
                ),
                label: Text(_submitted ? 'Done' : 'Submit Practice'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  Widget _buildMcqQuestion(MapEntry<int, _McqPracticeQuestion> entry) {
    final index = entry.key;
    final question = entry.value;
    return _ExtraCard(
      margin: const EdgeInsets.only(bottom: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Q${index + 1}. ${question.question}',
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 10),
          ...question.options.asMap().entries.map((option) {
            final selected = _mcqAnswers[index] == option.key;
            return InkWell(
              onTap: _submitted
                  ? null
                  : () => setState(() => _mcqAnswers[index] = option.key),
              borderRadius: BorderRadius.circular(12),
              child: Container(
                margin: const EdgeInsets.only(bottom: 8),
                padding: const EdgeInsets.all(10),
                decoration: BoxDecoration(
                  color: selected
                      ? AnsirkColors.primaryBg
                      : AnsirkColors.surfaceVariant,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: selected
                        ? AnsirkColors.primary
                        : AnsirkColors.border,
                  ),
                ),
                child: Row(
                  children: [
                    Icon(
                      selected ? Icons.check_circle : Icons.circle_outlined,
                      color: selected
                          ? AnsirkColors.primary
                          : AnsirkColors.textMuted,
                      size: 18,
                    ),
                    const SizedBox(width: 8),
                    Expanded(child: Text(option.value)),
                  ],
                ),
              ),
            );
          }),
        ],
      ),
    );
  }

  Widget _buildTextQuestion(MapEntry<int, _TextPracticeQuestion> entry) {
    final index = entry.key;
    final question = entry.value;
    return _ExtraCard(
      margin: const EdgeInsets.only(bottom: 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Q${index + 1}. ${_questionWording(question.question, index)}',
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
            ),
          ),
          if (widget.mode == 'QA' && question.keywords.isNotEmpty) ...[
            const SizedBox(height: 8),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: question.keywords
                  .map(
                    (keyword) => BadgeChip(
                      label: keyword,
                      color: AnsirkColors.info,
                      icon: Icons.key_outlined,
                    ),
                  )
                  .toList(),
            ),
          ],
          const SizedBox(height: 10),
          TextField(
            readOnly: _submitted,
            controller: _controllers[index],
            minLines: widget.mode == 'FIB' ? 1 : 3,
            maxLines: widget.mode == 'FIB' ? 1 : 6,
            decoration: InputDecoration(
              labelText: _inputMode == 'Voice'
                  ? 'Voice-to-text answer'
                  : _inputMode == 'Scribble'
                  ? 'Scribble converted answer'
                  : 'Type your answer',
              alignLabelWithHint: true,
            ),
          ),
        ],
      ),
    );
  }

  void _fillByVoice() {
    setState(() {
      _inputMode = 'Voice';
      for (var index = 0; index < _controllers.length; index += 1) {
        _controllers[index].text = _textQuestions[index].answer;
      }
    });
  }

  void _fillByScribble() {
    setState(() {
      _inputMode = 'Scribble';
      for (var index = 0; index < _controllers.length; index += 1) {
        _controllers[index].text = _textQuestions[index].answer;
      }
    });
  }

  void _submit() {
    var score = 0;
    final answers = <StudentPracticeAnswer>[];
    if (widget.mode == 'MCQ') {
      for (var index = 0; index < _mcqQuestions.length; index += 1) {
        final question = _mcqQuestions[index];
        final selected = _mcqAnswers[index];
        final correct = selected == question.correctIndex;
        if (correct) score += 1;
        answers.add(
          StudentPracticeAnswer(
            question: question.question,
            studentAnswer: selected == null
                ? 'Not answered'
                : question.options[selected],
            correctAnswer: question.options[question.correctIndex],
            correct: correct,
          ),
        );
      }
    } else {
      for (var index = 0; index < _textQuestions.length; index += 1) {
        final question = _textQuestions[index];
        final answer = _controllers[index].text.trim();
        final matched = question.keywords.isEmpty
            ? <String>[]
            : question.keywords
                  .where(
                    (keyword) => _normalizePractice(
                      answer,
                    ).contains(_normalizePractice(keyword)),
                  )
                  .toList();
        final correct = widget.mode == 'FIB'
            ? _normalizePractice(answer) == _normalizePractice(question.answer)
            : matched.length >=
                  math.max(1, (question.keywords.length / 2).ceil());
        if (correct) score += 1;
        answers.add(
          StudentPracticeAnswer(
            question: question.question,
            studentAnswer: answer.isEmpty ? 'Not answered' : answer,
            correctAnswer: widget.mode == 'QA'
                ? 'Keywords: ${question.keywords.join(', ')}'
                : question.answer,
            correct: correct,
            matchedKeywords: matched,
          ),
        );
      }
    }

    final total = widget.mode == 'MCQ'
        ? _mcqQuestions.length
        : _textQuestions.length;
    final attempt = StudentPracticeAttempt(
      subject: widget.subject,
      chapter: '${widget.chapter.title} - ${widget.topic.title}',
      type: widget.mode,
      score: score,
      total: total,
      dateTime: DateTime.now(),
      levelReached: widget.attemptNumber,
      answers: answers,
      weakTopics: total == 0 || score / total >= 0.6
          ? const []
          : [widget.topic.title],
    );
    widget.onSaved(attempt);
    setState(() {
      _submitted = true;
      _savedAttempt = attempt;
    });
  }

  String _questionWording(String question, int index) {
    if (widget.mode != 'QA') return question;
    final variants = [
      question,
      'Explain briefly: $question',
      'Write in your own words: $question',
    ];
    return variants[(widget.attemptNumber + index - 1) % variants.length];
  }

  String _normalizePractice(String value) {
    return value
        .toLowerCase()
        .replaceAll(RegExp(r'[^a-z0-9\u0900-\u0D7F]+'), ' ')
        .trim();
  }
}

class _PracticeReviewCard extends StatelessWidget {
  final StudentPracticeAttempt attempt;

  const _PracticeReviewCard({required this.attempt});

  @override
  Widget build(BuildContext context) {
    return _ExtraCard(
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  'Attempt saved: ${attempt.score}/${attempt.total}',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                  ),
                ),
              ),
              BadgeChip(
                label: '${attempt.percentage}%',
                color: attempt.percentage >= 60
                    ? AnsirkColors.success
                    : AnsirkColors.warning,
              ),
            ],
          ),
          const SizedBox(height: 10),
          ...attempt.answers.map((answer) {
            return Container(
              width: double.infinity,
              margin: const EdgeInsets.only(bottom: 8),
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: answer.correct
                    ? AnsirkColors.successBg
                    : AnsirkColors.dangerBg,
                borderRadius: BorderRadius.circular(12),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    answer.question,
                    style: const TextStyle(
                      color: AnsirkColors.textPrimary,
                      fontWeight: FontWeight.w800,
                      fontSize: 12,
                    ),
                  ),
                  const SizedBox(height: 4),
                  Text(
                    'Your answer: ${answer.studentAnswer}',
                    style: const TextStyle(
                      color: AnsirkColors.textSecondary,
                      fontSize: 12,
                    ),
                  ),
                  Text(
                    'Correct: ${answer.correctAnswer}',
                    style: TextStyle(
                      color: answer.correct
                          ? AnsirkColors.success
                          : AnsirkColors.danger,
                      fontSize: 12,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ],
              ),
            );
          }),
        ],
      ),
    );
  }
}

class _InputModeRow extends StatelessWidget {
  final String selected;
  final ValueChanged<String> onSelected;
  final VoidCallback onVoiceFill;
  final VoidCallback onScribbleFill;

  const _InputModeRow({
    required this.selected,
    required this.onSelected,
    required this.onVoiceFill,
    required this.onScribbleFill,
  });

  @override
  Widget build(BuildContext context) {
    return Row(
      children: [
        Expanded(
          child: OutlinedButton.icon(
            onPressed: () => onSelected('Typing'),
            icon: const Icon(Icons.keyboard_outlined),
            label: const Text('Typing'),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: OutlinedButton.icon(
            onPressed: onVoiceFill,
            icon: const Icon(Icons.mic_none_outlined),
            label: const Text('Voice'),
          ),
        ),
        const SizedBox(width: 8),
        Expanded(
          child: OutlinedButton.icon(
            onPressed: onScribbleFill,
            icon: const Icon(Icons.draw_outlined),
            label: const Text('Scribble'),
          ),
        ),
      ],
    );
  }
}

class _ScribblePad extends StatefulWidget {
  const _ScribblePad();

  @override
  State<_ScribblePad> createState() => _ScribblePadState();
}

class _ScribblePadState extends State<_ScribblePad> {
  final List<Offset?> _points = [];

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onPanUpdate: (details) {
        final renderBox = context.findRenderObject() as RenderBox?;
        if (renderBox == null) return;
        setState(
          () => _points.add(renderBox.globalToLocal(details.globalPosition)),
        );
      },
      onPanEnd: (_) => setState(() => _points.add(null)),
      child: Container(
        height: 150,
        decoration: BoxDecoration(
          color: AnsirkColors.surfaceVariant,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AnsirkColors.border),
        ),
        child: Stack(
          children: [
            Positioned.fill(
              child: CustomPaint(painter: _ScribblePainter(_points)),
            ),
            Positioned(
              right: 8,
              top: 8,
              child: TextButton.icon(
                onPressed: () => setState(_points.clear),
                icon: const Icon(Icons.clear_rounded),
                label: const Text('Clear'),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ScribblePainter extends CustomPainter {
  final List<Offset?> points;

  const _ScribblePainter(this.points);

  @override
  void paint(Canvas canvas, Size size) {
    final paint = Paint()
      ..color = AnsirkColors.primary
      ..strokeWidth = 3
      ..strokeCap = StrokeCap.round;
    for (var i = 0; i < points.length - 1; i++) {
      final current = points[i];
      final next = points[i + 1];
      if (current != null && next != null) {
        canvas.drawLine(current, next, paint);
      }
    }
  }

  @override
  bool shouldRepaint(covariant _ScribblePainter oldDelegate) => true;
}

class _SegmentedTabs extends StatelessWidget {
  final int selectedIndex;
  final List<String> labels;
  final ValueChanged<int> onSelected;

  const _SegmentedTabs({
    required this.selectedIndex,
    required this.labels,
    required this.onSelected,
  });

  @override
  Widget build(BuildContext context) {
    return SingleChildScrollView(
      scrollDirection: Axis.horizontal,
      child: Row(
        children: labels.asMap().entries.map((entry) {
          final selected = entry.key == selectedIndex;
          return Padding(
            padding: const EdgeInsets.only(right: 8),
            child: ChoiceChip(
              selected: selected,
              label: Text(entry.value),
              onSelected: (_) => onSelected(entry.key),
            ),
          );
        }).toList(),
      ),
    );
  }
}

class _PracticeAttemptCard extends StatelessWidget {
  final StudentPracticeAttempt attempt;

  const _PracticeAttemptCard({required this.attempt});

  @override
  Widget build(BuildContext context) {
    final dt = attempt.dateTime;
    return _ExtraCard(
      margin: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            children: [
              Expanded(
                child: Text(
                  '${attempt.subject} - ${attempt.chapter}',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                  ),
                ),
              ),
              BadgeChip(
                label: '${attempt.percentage}%',
                color: attempt.percentage >= 60
                    ? AnsirkColors.success
                    : AnsirkColors.warning,
              ),
            ],
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              BadgeChip(label: attempt.type, color: AnsirkColors.violet),
              BadgeChip(
                label: '${attempt.score}/${attempt.total}',
                color: AnsirkColors.primary,
              ),
              BadgeChip(
                label: 'Level ${attempt.levelReached}',
                color: AnsirkColors.info,
              ),
              BadgeChip(
                label:
                    '${dt.day.toString().padLeft(2, '0')}/${dt.month.toString().padLeft(2, '0')} ${dt.hour.toString().padLeft(2, '0')}:${dt.minute.toString().padLeft(2, '0')}',
                color: AnsirkColors.textMuted,
              ),
            ],
          ),
          if (attempt.weakTopics.isNotEmpty) ...[
            const SizedBox(height: 10),
            Wrap(
              spacing: 8,
              runSpacing: 8,
              children: attempt.weakTopics
                  .map(
                    (topic) => BadgeChip(
                      label: 'Weak: $topic',
                      color: AnsirkColors.warning,
                    ),
                  )
                  .toList(),
            ),
          ],
          const SizedBox(height: 8),
          ...attempt.answers.take(2).map((answer) {
            return Text(
              '${answer.correct ? 'Correct' : 'Wrong'}: ${answer.question} -> ${answer.studentAnswer}',
              maxLines: 2,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                color: AnsirkColors.textMuted,
                fontSize: 12,
              ),
            );
          }),
        ],
      ),
    );
  }
}

class _LiveClassCard extends StatelessWidget {
  final Map<String, dynamic> item;

  const _LiveClassCard({required this.item});

  @override
  Widget build(BuildContext context) {
    final isLive = item['type'] == 'live';
    final videoId =
        item['videoId']?.toString() ??
        YouTubeService.videoIdFromUrl(item['youtubeLink']?.toString() ?? '');
    return _ExtraCard(
      margin: const EdgeInsets.only(bottom: 12),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(
                isLive
                    ? Icons.video_call_outlined
                    : Icons.play_circle_outline_rounded,
                color: isLive ? AnsirkColors.danger : AnsirkColors.primary,
                size: 32,
              ),
              const SizedBox(width: 12),
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      item['title'].toString(),
                      style: const TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontWeight: FontWeight.w900,
                        fontSize: 16,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      isLive
                          ? '${item['subject']} - ${item['scheduledDate']} at ${item['scheduledTime']}'
                          : '${item['subject']} - ${item['date']} - ${item['duration']}',
                      style: const TextStyle(
                        color: AnsirkColors.textMuted,
                        fontSize: 12,
                      ),
                    ),
                    const SizedBox(height: 10),
                    FilledButton.icon(
                      onPressed: isLive || videoId == null
                          ? () {}
                          : () => _showVideoPlayer(context, videoId),
                      icon: Icon(
                        isLive ? Icons.login_rounded : Icons.play_arrow_rounded,
                      ),
                      label: Text(isLive ? 'Attend Live' : 'View Recording'),
                    ),
                  ],
                ),
              ),
              BadgeChip(
                label: isLive ? 'Live' : 'Recorded',
                color: isLive ? AnsirkColors.danger : AnsirkColors.success,
              ),
            ],
          ),
          if (!isLive && videoId != null) ...[
            const SizedBox(height: 12),
            YouTubePlayerWidget(
              videoId: videoId,
              title: item['title']?.toString(),
            ),
          ],
        ],
      ),
    );
  }

  void _showVideoPlayer(BuildContext context, String videoId) {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: AnsirkColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (context) {
        return Padding(
          padding: const EdgeInsets.all(16),
          child: YouTubePlayerWidget(
            videoId: videoId,
            title: item['title']?.toString(),
          ),
        );
      },
    );
  }
}

class _GalleryTile extends StatelessWidget {
  final Map<String, dynamic> item;

  const _GalleryTile({required this.item});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Expanded(
            child: Container(
              width: double.infinity,
              decoration: BoxDecoration(
                color: AnsirkColors.primaryBg,
                borderRadius: BorderRadius.circular(14),
              ),
              child: const Icon(
                Icons.image_outlined,
                color: AnsirkColors.primary,
                size: 36,
              ),
            ),
          ),
          const SizedBox(height: 10),
          Text(
            item['title']?.toString() ?? 'Gallery',
            maxLines: 1,
            overflow: TextOverflow.ellipsis,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            '${item['class']} - ${item['date']}',
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
        ],
      ),
    );
  }
}

class _ExtraPage extends StatelessWidget {
  final List<Widget> children;

  const _ExtraPage({required this.children});

  @override
  Widget build(BuildContext context) {
    return SafeArea(
      top: false,
      child: ListView(padding: const EdgeInsets.all(16), children: children),
    );
  }
}

class _ExtraCard extends StatelessWidget {
  final Widget child;
  final EdgeInsetsGeometry? margin;

  const _ExtraCard({required this.child, this.margin});

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: margin,
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: child,
    );
  }
}

class _ExtraEmptyState extends StatelessWidget {
  final IconData icon;
  final String title;
  final String message;

  const _ExtraEmptyState({
    required this.icon,
    required this.title,
    required this.message,
  });

  @override
  Widget build(BuildContext context) {
    return _ExtraCard(
      child: Column(
        children: [
          Icon(icon, color: AnsirkColors.textMuted, size: 34),
          const SizedBox(height: 10),
          Text(
            title,
            textAlign: TextAlign.center,
            style: const TextStyle(
              color: AnsirkColors.textPrimary,
              fontWeight: FontWeight.w900,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            message,
            textAlign: TextAlign.center,
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
        ],
      ),
    );
  }
}

List<Map<String, dynamic>> _liveClassItems(String className) {
  if (className == '4C') {
    return const [
      {
        'title': 'Multiplication Tables Support',
        'subject': 'Mathematics',
        'type': 'live',
        'scheduledDate': '2026-06-19',
        'scheduledTime': '5:00 PM',
      },
      {
        'title': 'Plants Around Us Recording',
        'subject': 'Environmental Studies',
        'type': 'recorded',
        'videoId': 'lc004plants',
        'youtubeLink': 'https://youtube.com/watch?v=lc004plants',
        'date': '2026-06-11',
        'duration': '32 mins',
      },
    ];
  }
  return const [
    {
      'title': 'Fraction Operations Live Session',
      'subject': 'Mathematics',
      'type': 'live',
      'scheduledDate': '2026-06-19',
      'scheduledTime': '4:00 PM',
    },
    {
      'title': 'Chapter 4 Introduction - Fractions',
      'subject': 'Mathematics',
      'type': 'recorded',
      'videoId': 'lc001',
      'youtubeLink': 'https://youtube.com/watch?v=lc001',
      'date': '2026-06-05',
      'duration': '45 mins',
    },
  ];
}

IconData _subjectIcon(String subject) {
  if (subject == 'Mathematics') return Icons.functions;
  if (subject == 'Science') return Icons.science_outlined;
  if (subject == 'Computer Science') return Icons.memory_outlined;
  if (subject == 'Social Studies') return Icons.public_outlined;
  if ([
    'Telugu',
    'Hindi',
    'Malayalam',
    'Kannada',
    'Sanskrit',
  ].contains(subject)) {
    return Icons.translate_rounded;
  }
  return Icons.menu_book_outlined;
}

Map<String, String> _supportNotesFor(String subject, String topic) {
  final normalized = '$subject $topic'.toLowerCase();
  if (normalized.contains('fraction')) {
    return const {
      'revision':
          'Revise numerator, denominator, like fractions, and one worked example before attempting practice again.',
      'shortcut': 'Keep denominator same',
      'next': 'Do MCQ + Q&A',
    };
  }
  if (normalized.contains('table') || normalized.contains('multiplication')) {
    return const {
      'revision':
          'Read tables 8 to 12 aloud, then solve five short word problems without looking at the table chart.',
      'shortcut': 'Break into 5x + 3x',
      'next': 'Do FIB drill',
    };
  }
  if (normalized.contains('writing') || normalized.contains('vocabulary')) {
    return const {
      'revision':
          'Write three short sentences using the hard words, then read them aloud for clarity and grammar.',
      'shortcut': 'One idea per sentence',
      'next': 'Do Q&A answer',
    };
  }
  if (normalized.contains('diagram') || normalized.contains('plant')) {
    return const {
      'revision':
          'Draw the diagram once, label it without help, then compare with the textbook labels.',
      'shortcut': 'Label from top to bottom',
      'next': 'Revise summary',
    };
  }
  return {
    'revision':
        'Revise the chapter summary for $topic, write key points once, then retry the topic practice.',
    'shortcut': 'Key points first',
    'next': 'Retry practice',
  };
}

List<_PracticeChapter> _chaptersFor(String subject) {
  if (subject == 'Mathematics') {
    return [
      _PracticeChapter(
        title: 'Fractions',
        type: 'Lesson',
        blocks: const [
          _PracticeSummaryBlock(
            heading: 'Topic 1: What a fraction means',
            text:
                'A fraction shows a part of a whole. The numerator tells how many parts we have, and the denominator tells how many equal parts make the whole.',
          ),
          _PracticeSummaryBlock(
            heading: 'Topic 2: Working with fractions',
            text:
                'Like fractions have the same denominator. To add them, keep the denominator same and add the numerators. Mixed numbers combine a whole number and a fraction.',
          ),
        ],
        glossary: const [
          _GlossaryEntry(
            word: 'Numerator',
            english: 'The upper number in a fraction.',
            meanings: {
              'Hindi': 'भिन्न का ऊपर वाला अंक',
              'Telugu': 'భిన్నంలో పై సంఖ్య',
            },
          ),
          _GlossaryEntry(
            word: 'Denominator',
            english: 'The lower number showing total equal parts.',
            meanings: {'Hindi': 'कुल बराबर भाग दिखाने वाला नीचे का अंक'},
          ),
          _GlossaryEntry(
            word: 'Mixed fraction',
            english: 'A whole number written together with a fraction.',
          ),
        ],
        topics: [
          _PracticeTopic(
            title: 'Numerator and Denominator',
            mcq: _mcqVariants(
              stem: 'In 5/8, what is the numerator?',
              options: const ['8', '5', '13', '3'],
              correctIndex: 1,
              count: 12,
            ),
            blanks: const [
              _TextPracticeQuestion(
                question: 'The upper number in a fraction is called the ___.',
                answer: 'numerator',
              ),
              _TextPracticeQuestion(
                question: 'The lower number in a fraction is called the ___.',
                answer: 'denominator',
              ),
            ],
            qa: const [
              _TextPracticeQuestion(
                question: 'What is a fraction?',
                answer: 'A fraction shows a part of a whole.',
                keywords: ['part', 'whole', 'numerator', 'denominator'],
              ),
              _TextPracticeQuestion(
                question: 'Explain numerator and denominator.',
                answer:
                    'The numerator is the top number and the denominator is the bottom number.',
                keywords: ['top', 'bottom', 'number'],
              ),
            ],
          ),
          _PracticeTopic(
            title: 'Adding Like Fractions',
            mcq: _mcqVariants(
              stem: 'What is 3/4 + 1/4?',
              options: const ['1', '1/2', '3/8', '4/8'],
              correctIndex: 0,
              count: 12,
            ),
            blanks: const [
              _TextPracticeQuestion(question: '3/4 + 1/4 = ___.', answer: '1'),
              _TextPracticeQuestion(
                question: 'In like fractions, the denominator remains ___.',
                answer: 'same',
              ),
            ],
            qa: const [
              _TextPracticeQuestion(
                question: 'How do we add like fractions?',
                answer: 'Keep the denominator same and add the numerators.',
                keywords: ['same denominator', 'add', 'numerators'],
              ),
            ],
          ),
          _PracticeTopic(
            title: 'Mixed Fractions',
            mcq: _mcqVariants(
              stem: 'Which is a mixed fraction?',
              options: const ['1 1/2', '3/4', '7/9', '0'],
              correctIndex: 0,
              count: 12,
            ),
            blanks: const [
              _TextPracticeQuestion(
                question: 'A mixed fraction has a whole number and a ___.',
                answer: 'fraction',
              ),
            ],
            qa: const [
              _TextPracticeQuestion(
                question: 'What is a mixed fraction?',
                answer:
                    'It is a whole number written together with a fraction.',
                keywords: ['whole number', 'fraction'],
              ),
            ],
          ),
        ],
      ),
      _PracticeChapter(
        title: 'Decimals',
        type: 'Lesson',
        blocks: const [
          _PracticeSummaryBlock(
            heading: 'Understanding decimals',
            text:
                'Decimals are another way to write parts of a whole. The decimal point separates whole numbers from tenths, hundredths, and smaller parts.',
          ),
        ],
        glossary: const [
          _GlossaryEntry(
            word: 'Decimal point',
            english: 'The dot that separates whole number and decimal parts.',
          ),
          _GlossaryEntry(word: 'Tenths', english: 'One of ten equal parts.'),
        ],
        topics: [
          _PracticeTopic(
            title: 'Tenths and Hundredths',
            mcq: _mcqVariants(
              stem: '0.5 is equal to which fraction?',
              options: const ['1/2', '1/5', '5/100', '5/10 only'],
              correctIndex: 0,
              count: 12,
            ),
            blanks: const [
              _TextPracticeQuestion(
                question:
                    'The dot in a decimal number is called the decimal ___.',
                answer: 'point',
              ),
            ],
            qa: const [
              _TextPracticeQuestion(
                question: 'What does a decimal point do?',
                answer:
                    'It separates the whole number part from the decimal part.',
                keywords: ['separates', 'whole', 'decimal'],
              ),
            ],
          ),
        ],
      ),
    ];
  }

  if (subject == 'English') {
    return [
      _PracticeChapter(
        title: 'The River Song',
        type: 'Poem',
        blocks: const [
          _PracticeSummaryBlock(
            heading: 'Stanza 1',
            text:
                'The river runs by day and night,\nThrough fields of green and morning light,',
            meaning:
                'The poet says the river keeps moving and gives freshness to fields.',
          ),
          _PracticeSummaryBlock(
            heading: 'Stanza 2',
            text:
                'It sings to stones and bends with grace,\nAnd leaves fresh life in every place.',
            meaning:
                'The river is shown as useful and gentle, helping life wherever it goes.',
          ),
        ],
        glossary: const [
          _GlossaryEntry(
            word: 'Grace',
            english: 'A gentle and beautiful movement.',
          ),
          _GlossaryEntry(word: 'Flow', english: 'To move smoothly like water.'),
        ],
        topics: [
          _PracticeTopic(
            title: 'Poem Meaning',
            mcq: _mcqVariants(
              stem: 'What does the river teach us?',
              options: const [
                'To stay useful',
                'To sleep',
                'To stop learning',
                'To avoid work',
              ],
              correctIndex: 0,
              count: 10,
            ),
            blanks: const [
              _TextPracticeQuestion(
                question: 'The river leaves fresh ___ in every place.',
                answer: 'life',
              ),
            ],
            qa: const [
              _TextPracticeQuestion(
                question: 'What is the central idea of the river poem?',
                answer:
                    'The river keeps moving and helps people, fields, and life around it.',
                keywords: ['river', 'moving', 'helps', 'life'],
              ),
            ],
          ),
        ],
      ),
    ];
  }

  if (subject == 'Science') {
    return [
      _PracticeChapter(
        title: 'Nutrition in Plants',
        type: 'Lesson',
        blocks: const [
          _PracticeSummaryBlock(
            heading: 'Photosynthesis',
            text:
                'Plants prepare food using sunlight, water, carbon dioxide, and chlorophyll. This process is called photosynthesis.',
          ),
          _PracticeSummaryBlock(
            heading: 'Why it matters',
            text:
                'The prepared food gives energy to the plant, and plants also support animals and humans through food and oxygen.',
          ),
        ],
        glossary: const [
          _GlossaryEntry(
            word: 'Photosynthesis',
            english: 'The process by which plants prepare food.',
          ),
          _GlossaryEntry(
            word: 'Chlorophyll',
            english: 'The green pigment in leaves.',
          ),
          _GlossaryEntry(
            word: 'Stomata',
            english: 'Tiny openings on leaves for gas exchange.',
          ),
        ],
        topics: [
          _PracticeTopic(
            title: 'Photosynthesis',
            mcq: _mcqVariants(
              stem: 'Which part gives green color to leaves?',
              options: const ['Root', 'Chlorophyll', 'Stem', 'Soil'],
              correctIndex: 1,
              count: 12,
            ),
            blanks: const [
              _TextPracticeQuestion(
                question:
                    'Plants prepare food using sunlight in a process called ___.',
                answer: 'photosynthesis',
              ),
            ],
            qa: const [
              _TextPracticeQuestion(
                question: 'Explain how plants prepare food.',
                answer:
                    'Plants use sunlight, water, carbon dioxide, and chlorophyll to prepare food.',
                keywords: [
                  'sunlight',
                  'water',
                  'carbon dioxide',
                  'chlorophyll',
                ],
              ),
            ],
          ),
        ],
      ),
    ];
  }

  if (subject == 'Telugu' || subject == 'Hindi' || subject == 'Sanskrit') {
    return [
      _PracticeChapter(
        title: subject == 'Hindi'
            ? 'कविता पाठ'
            : subject == 'Sanskrit'
            ? 'श्लोक पाठ'
            : 'పద్య పఠనం',
        type: 'Poem',
        blocks: [
          _PracticeSummaryBlock(
            heading: subject == 'Hindi'
                ? 'पंक्ति 1'
                : subject == 'Sanskrit'
                ? 'श्लोक 1'
                : 'పద్యము 1',
            text: subject == 'Hindi'
                ? 'मेहनत से जीवन सजता है'
                : subject == 'Sanskrit'
                ? 'विद्या ददाति विनयं'
                : 'చదువు వెలుగు చూపెను',
            meaning: subject == 'Hindi'
                ? 'Hard work makes life meaningful.'
                : subject == 'Sanskrit'
                ? 'Knowledge gives humility.'
                : 'Education shows the light of knowledge.',
          ),
          _PracticeSummaryBlock(
            heading: subject == 'Hindi'
                ? 'पंक्ति 2'
                : subject == 'Sanskrit'
                ? 'श्लोक 2'
                : 'పద్యము 2',
            text: subject == 'Hindi'
                ? 'ज्ञान से मन उजियारा होता है'
                : subject == 'Sanskrit'
                ? 'विनयाद् याति पात्रताम्'
                : 'మనసుకు మార్గం నేర్పెను',
            meaning: subject == 'Hindi'
                ? 'Knowledge brings brightness to the mind.'
                : subject == 'Sanskrit'
                ? 'Humility makes a person worthy.'
                : 'It teaches the right path to the mind.',
          ),
        ],
        glossary: const [
          _GlossaryEntry(word: 'भाव', english: 'Meaning or central feeling.'),
          _GlossaryEntry(word: 'पाठ', english: 'Reading or recitation.'),
          _GlossaryEntry(word: 'अर्थ', english: 'Meaning.'),
        ],
        topics: [
          _PracticeTopic(
            title: 'Poem Meaning',
            mcq: _mcqVariants(
              stem: 'What should we understand after reading the poem?',
              options: const ['Meaning', 'Bus route', 'Fees', 'Lunch menu'],
              correctIndex: 0,
              count: 10,
            ),
            blanks: const [
              _TextPracticeQuestion(
                question: 'A poem should be read with meaning and ___.',
                answer: 'feeling',
              ),
            ],
            qa: const [
              _TextPracticeQuestion(
                question: 'Why should a poem be read stanza by stanza?',
                answer: 'Each stanza can carry its own meaning and feeling.',
                keywords: ['stanza', 'meaning', 'feeling'],
              ),
            ],
          ),
        ],
      ),
    ];
  }

  final summary = _lessonSummaries[subject] ?? _lessonSummaries['English']!;
  final fib = _fibBank[subject] ?? _fibBank['English']!;
  final qa = _qaBank[subject] ?? _qaBank['English']!;
  final mcq = _mcqBank
      .where((item) => item['subject'] == subject)
      .map(
        (item) => _McqPracticeQuestion(
          question: item['question'].toString(),
          options: List<String>.from(item['options'] as List),
          correctIndex: item['correctOption'] as int,
        ),
      )
      .toList();
  return [
    _PracticeChapter(
      title: summary['chapter'] ?? '$subject Basics',
      type: summary['type'] ?? 'Lesson',
      blocks: [
        _PracticeSummaryBlock(
          heading: summary['type'] == 'Poem' ? 'Poem and meaning' : 'Summary',
          text: summary['poem'] ?? summary['summary'] ?? '',
          meaning: summary['type'] == 'Poem' ? summary['summary'] : null,
        ),
      ],
      glossary: (summary['glossary'] ?? '')
          .split('|')
          .where((item) => item.trim().isNotEmpty)
          .map(
            (item) => _GlossaryEntry(
              word: item,
              english:
                  'Meaning for $item will be filled from publication data.',
            ),
          )
          .toList(),
      topics: [
        _PracticeTopic(
          title: fib['topic'] ?? qa['topic']?.toString() ?? 'Core Practice',
          mcq: mcq.isEmpty
              ? _mcqVariants(
                  stem: 'Which option best matches $subject revision?',
                  options: const ['Read', 'Ignore', 'Skip', 'Forget'],
                  correctIndex: 0,
                  count: 10,
                )
              : mcq,
          blanks: [
            _TextPracticeQuestion(
              question: fib['question']!,
              answer: fib['answer']!,
            ),
          ],
          qa: [
            _TextPracticeQuestion(
              question: qa['question'].toString(),
              answer: 'Use the important keywords in your answer.',
              keywords: List<String>.from(qa['keywords'] as List),
            ),
          ],
        ),
      ],
    ),
  ];
}

List<_McqPracticeQuestion> _mcqVariants({
  required String stem,
  required List<String> options,
  required int correctIndex,
  required int count,
}) {
  return List.generate(count, (index) {
    final prefix = index == 0 ? '' : 'Practice ${index + 1}: ';
    return _McqPracticeQuestion(
      question: '$prefix$stem',
      options: options,
      correctIndex: correctIndex,
    );
  });
}

const _lessonSummaries = {
  'Mathematics': {
    'chapter': 'Fractions Made Simple',
    'type': 'Lesson',
    'summary':
        'A fraction tells us about a part of a whole. The number on top is the numerator and the number below is the denominator. To add like fractions, keep the denominator same and add only the numerators.',
    'glossary': 'Numerator|Denominator|Like fraction|Whole',
  },
  'Science': {
    'chapter': 'Nutrition in Plants',
    'type': 'Lesson',
    'summary':
        'Plants prepare their own food using sunlight, water, carbon dioxide, and chlorophyll. This process is called photosynthesis. The prepared food gives energy to the plant.',
    'glossary': 'Photosynthesis|Chlorophyll|Stomata|Carbon dioxide',
  },
  'English': {
    'chapter': 'The River Song',
    'type': 'Poem',
    'summary':
        'This poem is read as a poem first. Then we understand its feeling: the river keeps moving, helping people, animals, and fields, while teaching us to stay active and useful.',
    'poem':
        'The river runs by day and night,\nThrough fields of green and morning light,\nIt sings to stones and bends with grace,\nAnd leaves fresh life in every place.',
    'glossary': 'River|Grace|Fresh|Flow',
  },
  'Telugu': {
    'chapter': 'పద్య పఠనం',
    'type': 'Poem',
    'summary':
        'ముందుగా పద్యాన్ని పద్యంలానే చదవాలి. తర్వాత పదాల అర్థం, భావం, మరియు కవి చెప్పిన నీతిని సులభంగా అర్థం చేసుకోవాలి.',
    'poem': 'చదువు వెలుగు చూపెను\nమనసుకు మార్గం నేర్పెను',
    'glossary': 'పద్యము|భావము|నీతి|అర్థము',
  },
  'Hindi': {
    'chapter': 'कविता पाठ',
    'type': 'Poem',
    'summary':
        'कविता को पहले कविता की लय में पढ़ना है। फिर शब्दों का अर्थ और कविता का भाव सरल भाषा में समझना है।',
    'poem': 'मेहनत से जीवन सजता है\nज्ञान से मन उजियारा होता है',
    'glossary': 'कविता|भाव|ज्ञान|मेहनत',
  },
};

const _fibBank = {
  'Mathematics': {
    'chapter': 'Fractions',
    'topic': 'Fraction addition',
    'question': '3/4 + 1/4 = ___.',
    'answer': '1',
  },
  'Science': {
    'chapter': 'Plants',
    'topic': 'Photosynthesis',
    'question': 'Plants prepare food using sunlight in a process called ___.',
    'answer': 'photosynthesis',
  },
  'English': {
    'chapter': 'Grammar',
    'topic': 'Sentence basics',
    'question': 'A sentence begins with a capital ___.',
    'answer': 'letter',
  },
  'Telugu': {
    'chapter': 'పదాలు',
    'topic': 'అర్థం',
    'question': 'పద్యాన్ని అర్థంతో చదవడం ___.',
    'answer': 'పఠనం',
  },
};

const _qaBank = {
  'Mathematics': {
    'chapter': 'Fractions',
    'topic': 'Fraction definition',
    'question': 'What is a fraction? Explain with an example.',
    'keywords': ['numerator', 'denominator', 'part', 'whole'],
  },
  'Science': {
    'chapter': 'Plants',
    'topic': 'Photosynthesis',
    'question': 'Explain how plants prepare food.',
    'keywords': ['sunlight', 'water', 'carbon dioxide', 'chlorophyll'],
  },
  'English': {
    'chapter': 'Poem',
    'topic': 'Poem meaning',
    'question': 'What is the central idea of the river poem?',
    'keywords': ['river', 'flow', 'help', 'life'],
  },
};

const _mcqBank = [
  {
    'subject': 'Mathematics',
    'chapter': 'Fractions',
    'topic': 'Fraction addition',
    'question': 'What is 3/4 + 1/4?',
    'options': ['1', '1/2', '3/8', '4/8'],
    'correctOption': 0,
  },
  {
    'subject': 'Mathematics',
    'chapter': 'Fractions',
    'topic': 'Numerator',
    'question': 'In 5/8, what is the numerator?',
    'options': ['8', '5', '13', '3'],
    'correctOption': 1,
  },
  {
    'subject': 'Science',
    'chapter': 'Plants',
    'topic': 'Photosynthesis',
    'question': 'Which part gives green color to leaves?',
    'options': ['Root', 'Chlorophyll', 'Stem', 'Soil'],
    'correctOption': 1,
  },
  {
    'subject': 'English',
    'chapter': 'Poem',
    'topic': 'Poem meaning',
    'question': 'A poem is usually read with attention to ___.',
    'options': ['rhythm', 'fees', 'bus route', 'marksheet'],
    'correctOption': 0,
  },
  {
    'subject': 'Computer Science',
    'chapter': 'Basics',
    'topic': 'Input devices',
    'question': 'Which device is used to type letters?',
    'options': ['Monitor', 'Keyboard', 'Speaker', 'Printer'],
    'correctOption': 1,
  },
];
