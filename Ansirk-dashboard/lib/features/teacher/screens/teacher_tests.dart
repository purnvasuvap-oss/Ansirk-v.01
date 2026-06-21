import 'dart:convert';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/custom_button.dart';
import '../../../core/widgets/section_header.dart';
import '../../../core/widgets/stat_card.dart';

class TeacherTestsScreen extends StatefulWidget {
  final Teacher teacher;

  const TeacherTestsScreen({super.key, required this.teacher});

  @override
  State<TeacherTestsScreen> createState() => _TeacherTestsScreenState();
}

class _TeacherTestsScreenState extends State<TeacherTestsScreen> {
  late final List<Map<String, dynamic>> _tests = DummyData.tests
      .map(_copyTest)
      .toList();

  Map<String, dynamic> _copyTest(Map<String, dynamic> item) {
    final copy = Map<String, dynamic>.from(item);
    final rawQuestions = item['questions'];
    copy['questions'] = rawQuestions is List
        ? rawQuestions.whereType<Map>().map((question) {
            final copiedQuestion = Map<String, dynamic>.from(question);
            final options = copiedQuestion['options'];
            final keywords = copiedQuestion['keywords'];
            if (options is List) {
              copiedQuestion['options'] = options
                  .map((option) => option.toString())
                  .toList(growable: false);
            }
            if (keywords is List) {
              copiedQuestion['keywords'] = keywords
                  .map((keyword) => keyword.toString())
                  .toList(growable: false);
            }
            copiedQuestion['type'] = _canonicalQuestionType(
              copiedQuestion['type']?.toString() ?? item['type']?.toString(),
            );
            return copiedQuestion;
          }).toList()
        : <Map<String, dynamic>>[];
    copy['type'] = _testTypeLabel(copy);
    copy['finalized'] =
        copy['finalized'] == true || copy['status']?.toString() == 'Completed';
    copy['attempts'] = _attemptsFor(copy);
    return copy;
  }

  List<String> get _availableClasses {
    if (widget.teacher.role == TeacherRole.principal ||
        widget.teacher.assignedClasses.contains('All Classes')) {
      return DummyData.classTimetable.keys.toList(growable: false);
    }
    return widget.teacher.assignedClasses
        .where((item) => item != 'All Classes')
        .toList(growable: false);
  }

  List<String> get _availableSubjects {
    if (widget.teacher.subjects.contains('All Subjects')) {
      final subjects = <String>{};
      for (final days in DummyData.classTimetable.values) {
        for (final periods in days.values) {
          for (final period in periods) {
            final subject = period['subject'] ?? '';
            if (subject.isEmpty || subject == 'Break' || subject == 'Lunch') {
              continue;
            }
            subjects.add(subject);
          }
        }
      }
      return subjects.toList()..sort();
    }
    return widget.teacher.subjects
        .where((item) => item != 'All Subjects')
        .toList(growable: false);
  }

  List<Map<String, dynamic>> get _visibleTests {
    if (widget.teacher.role == TeacherRole.principal) return _tests;
    return _tests.where((item) {
      final className = item['class'].toString();
      final subject = item['subject'].toString();
      return widget.teacher.assignedClasses.contains(className) &&
          (widget.teacher.subjects.contains(subject) ||
              widget.teacher.subjects.contains('All Subjects'));
    }).toList();
  }

  void _showCreateTestSheet() {
    final titleController = TextEditingController();
    final dateController = TextEditingController(text: '2026-06-18');
    final durationController = TextEditingController(text: '20');
    final closeAtController = TextEditingController(text: _defaultCloseAt());
    final extractedController = TextEditingController(
      text: _sampleExtractedText('Handwritten test paper'),
    );
    final classes = _availableClasses;
    final subjects = _availableSubjects;
    String selectedClass = classes.isNotEmpty ? classes.first : '7A';
    String selectedSubject = subjects.isNotEmpty
        ? subjects.first
        : 'Mathematics';
    String uploadedFileName = 'Handwritten test paper sample';
    String uploadKind = 'Image OCR';

    Future<void> pickUpload(StateSetter setSheetState) async {
      final result = await FilePicker.pickFiles(
        type: FileType.custom,
        allowedExtensions: const [
          'pdf',
          'doc',
          'docx',
          'txt',
          'png',
          'jpg',
          'jpeg',
        ],
        withData: true,
      );
      if (result == null || result.files.isEmpty) return;
      final file = result.files.single;
      setSheetState(() {
        uploadedFileName = file.name;
        uploadKind = _uploadKindFor(file.extension);
        extractedController.text = _extractedTextForFile(file);
      });
    }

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
                      'Create Test',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 14),
                    TextField(
                      controller: titleController,
                      decoration: const InputDecoration(
                        labelText: 'Test title',
                      ),
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      initialValue: selectedClass,
                      dropdownColor: AnsirkColors.surface,
                      decoration: const InputDecoration(labelText: 'Class'),
                      items: classes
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
                      items: subjects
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
                      controller: dateController,
                      decoration: const InputDecoration(
                        labelText: 'Scheduled date',
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: durationController,
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(
                        labelText: 'Test duration in minutes',
                        helperText:
                            'Timer starts when the student opens the test.',
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: closeAtController,
                      decoration: const InputDecoration(
                        labelText: 'Test closes at',
                        helperText:
                            'Format: YYYY-MM-DD HH:mm. After this, students cannot start.',
                      ),
                    ),
                    const SizedBox(height: 16),
                    Container(
                      width: double.infinity,
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: AnsirkColors.infoBg,
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(
                          color: AnsirkColors.info.withValues(alpha: 0.22),
                        ),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              const Icon(
                                Icons.upload_file_rounded,
                                color: AnsirkColors.info,
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      uploadedFileName,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        color: AnsirkColors.textPrimary,
                                        fontWeight: FontWeight.w900,
                                      ),
                                    ),
                                    const SizedBox(height: 2),
                                    Text(
                                      '$uploadKind text extraction',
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
                              OutlinedButton.icon(
                                onPressed: () => pickUpload(setSheetState),
                                icon: const Icon(Icons.picture_as_pdf_rounded),
                                label: const Text('Upload PDF'),
                              ),
                              OutlinedButton.icon(
                                onPressed: () => pickUpload(setSheetState),
                                icon: const Icon(Icons.image_outlined),
                                label: const Text('Upload Image'),
                              ),
                              OutlinedButton.icon(
                                onPressed: () => pickUpload(setSheetState),
                                icon: const Icon(Icons.description_outlined),
                                label: const Text('Upload Document'),
                              ),
                            ],
                          ),
                          const SizedBox(height: 12),
                          TextField(
                            controller: extractedController,
                            minLines: 8,
                            maxLines: 14,
                            decoration: const InputDecoration(
                              labelText: 'Extracted text',
                              alignLabelWithHint: true,
                            ),
                          ),
                        ],
                      ),
                    ),
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      child: CustomButton(
                        label: 'Create Draft & Review',
                        icon: Icons.auto_fix_high_rounded,
                        onPressed: () {
                          if (titleController.text.trim().isEmpty) return;
                          final generatedQuestions =
                              _questionsFromExtractedText(
                                extractedController.text,
                              );
                          late Map<String, dynamic> createdTest;
                          setState(() {
                            final durationMinutes = _durationMinutesFrom(
                              durationController.text,
                            );
                            createdTest = {
                              'id':
                                  'TST${(_tests.length + 1).toString().padLeft(3, '0')}',
                              'title': titleController.text.trim(),
                              'subject': selectedSubject,
                              'class': selectedClass,
                              'type': _typeLabelForQuestions(
                                generatedQuestions,
                              ),
                              'totalQuestions': generatedQuestions.length,
                              'duration': '$durationMinutes mins',
                              'durationMinutes': durationMinutes,
                              'scheduledDate': dateController.text.trim(),
                              'closeAt': closeAtController.text.trim(),
                              'status': 'Draft',
                              'finalized': false,
                              'uploadSource': uploadedFileName,
                              'uploadKind': uploadKind,
                              'extractedText': extractedController.text.trim(),
                              'questions': generatedQuestions,
                              'attempts': <Map<String, dynamic>>[],
                            };
                            _tests.insert(0, createdTest);
                          });
                          Navigator.pop(context);
                          WidgetsBinding.instance.addPostFrameCallback((_) {
                            if (mounted) _showQuestionEditor(createdTest);
                          });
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

  void _showQuestionEditor(Map<String, dynamic> test) {
    String selectedQuestionType = 'MCQ';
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
            final questions = _questionsFor(test);
            final locked = _isTestLocked(test);
            final extractedText = test['extractedText']?.toString() ?? '';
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
                    Text(
                      test['title'].toString(),
                      style: const TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 5),
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        BadgeChip(
                          label: _typeLabelForQuestions(questions),
                          icon: Icons.category_outlined,
                        ),
                        BadgeChip(
                          label: '${questions.length} questions',
                          color: AnsirkColors.info,
                          icon: Icons.help_outline_rounded,
                        ),
                        BadgeChip(
                          label: locked ? 'Final submitted' : 'Editable draft',
                          color: locked
                              ? AnsirkColors.success
                              : AnsirkColors.warning,
                          icon: locked
                              ? Icons.lock_outline_rounded
                              : Icons.edit_note_outlined,
                        ),
                      ],
                    ),
                    if (extractedText.isNotEmpty) ...[
                      const SizedBox(height: 12),
                      ExpansionTile(
                        tilePadding: EdgeInsets.zero,
                        childrenPadding: EdgeInsets.zero,
                        leading: const Icon(
                          Icons.text_snippet_outlined,
                          color: AnsirkColors.info,
                        ),
                        title: Text(
                          test['uploadSource']?.toString() ??
                              'Extracted source',
                          style: const TextStyle(
                            color: AnsirkColors.textPrimary,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        subtitle: Text(
                          test['uploadKind']?.toString() ?? 'Extracted text',
                          style: const TextStyle(
                            color: AnsirkColors.textMuted,
                            fontSize: 12,
                          ),
                        ),
                        children: [
                          Container(
                            width: double.infinity,
                            padding: const EdgeInsets.all(12),
                            decoration: BoxDecoration(
                              color: AnsirkColors.surfaceVariant.withValues(
                                alpha: 0.45,
                              ),
                              borderRadius: BorderRadius.circular(12),
                              border: Border.all(color: AnsirkColors.border),
                            ),
                            child: Text(
                              extractedText,
                              style: const TextStyle(
                                color: AnsirkColors.textSecondary,
                                fontSize: 12,
                                height: 1.35,
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                    const SizedBox(height: 14),
                    if (questions.isEmpty)
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(14),
                        decoration: BoxDecoration(
                          color: AnsirkColors.surfaceVariant.withValues(
                            alpha: 0.45,
                          ),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: AnsirkColors.border),
                        ),
                        child: const Text(
                          'No questions yet. Add the first question below.',
                          style: TextStyle(color: AnsirkColors.textSecondary),
                        ),
                      )
                    else
                      ...questions.asMap().entries.map(
                        (entry) => _QuestionTile(
                          key: ValueKey(entry.value['id'] ?? entry.key),
                          index: entry.key,
                          fallbackType: _canonicalQuestionType(
                            test['type']?.toString(),
                          ),
                          question: entry.value,
                          canEdit: !locked,
                          onChanged: (updated) {
                            setState(() {
                              questions[entry.key] = updated;
                              test['totalQuestions'] = questions.length;
                              test['type'] = _typeLabelForQuestions(questions);
                            });
                            setSheetState(() {});
                          },
                          onDelete: () {
                            setState(() {
                              questions.removeAt(entry.key);
                              _renumberQuestions(questions);
                              test['totalQuestions'] = questions.length;
                              test['type'] = _typeLabelForQuestions(questions);
                            });
                            setSheetState(() {});
                          },
                        ),
                      ),
                    if (!locked) ...[
                      const SizedBox(height: 12),
                      Container(
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AnsirkColors.primaryBg,
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: AnsirkColors.primary.withValues(alpha: 0.2),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            DropdownButtonFormField<String>(
                              initialValue: selectedQuestionType,
                              dropdownColor: AnsirkColors.surface,
                              decoration: const InputDecoration(
                                labelText: 'New question type',
                              ),
                              items: _questionTypes
                                  .map(
                                    (item) => DropdownMenuItem(
                                      value: item,
                                      child: Text(item),
                                    ),
                                  )
                                  .toList(),
                              onChanged: (value) => setSheetState(
                                () => selectedQuestionType =
                                    value ?? selectedQuestionType,
                              ),
                            ),
                            const SizedBox(height: 10),
                            Row(
                              children: [
                                Expanded(
                                  child: CustomButton(
                                    label: 'Add Question',
                                    icon: Icons.add_rounded,
                                    outlined: true,
                                    onPressed: () {
                                      setState(() {
                                        questions.add(
                                          _defaultQuestionFor(
                                            selectedQuestionType,
                                            questions.length + 1,
                                          ),
                                        );
                                        test['totalQuestions'] =
                                            questions.length;
                                        test['type'] = _typeLabelForQuestions(
                                          questions,
                                        );
                                      });
                                      setSheetState(() {});
                                    },
                                  ),
                                ),
                                const SizedBox(width: 10),
                                Expanded(
                                  child: CustomButton(
                                    label: 'Final Submit',
                                    icon: Icons.lock_outline_rounded,
                                    color: AnsirkColors.success,
                                    onPressed: () {
                                      if (questions.isEmpty) {
                                        ScaffoldMessenger.of(
                                          context,
                                        ).showSnackBar(
                                          const SnackBar(
                                            content: Text(
                                              'Add at least one question before final submit.',
                                            ),
                                          ),
                                        );
                                        return;
                                      }
                                      setState(() {
                                        test['finalized'] = true;
                                        test['status'] = 'Published';
                                        test['totalQuestions'] =
                                            questions.length;
                                        test['type'] = _typeLabelForQuestions(
                                          questions,
                                        );
                                        test['recipients'] = _studentsForClass(
                                          test['class'].toString(),
                                        );
                                      });
                                      setSheetState(() {});
                                    },
                                  ),
                                ),
                              ],
                            ),
                          ],
                        ),
                      ),
                    ],
                  ],
                ),
              ),
            );
          },
        );
      },
    );
  }

  List<Map<String, dynamic>> _questionsFor(Map<String, dynamic> test) {
    final rawQuestions = test['questions'];
    if (rawQuestions is List<Map<String, dynamic>>) {
      for (final question in rawQuestions) {
        question['type'] = _canonicalQuestionType(
          question['type']?.toString() ?? test['type']?.toString(),
        );
      }
      return rawQuestions;
    }

    final questions = rawQuestions is List
        ? rawQuestions.whereType<Map>().map((question) {
            final mapped = Map<String, dynamic>.from(question);
            mapped['type'] = _canonicalQuestionType(
              mapped['type']?.toString() ?? test['type']?.toString(),
            );
            return mapped;
          }).toList()
        : <Map<String, dynamic>>[];
    test['questions'] = questions;
    return questions;
  }

  Map<String, dynamic> _defaultQuestionFor(String type, int number) {
    final questionType = _canonicalQuestionType(type);
    if (questionType == 'MCQ') {
      return {
        'id': 'Q$number',
        'type': questionType,
        'question': 'Enter MCQ question',
        'options': ['Option A', 'Option B', 'Option C', 'Option D'],
        'correctOption': 0,
      };
    }

    if (questionType == 'Fill in the Blanks') {
      return {
        'id': 'Q$number',
        'type': questionType,
        'question': 'Enter fill in the blank question with ___',
        'answer': 'Correct answer',
      };
    }

    if (questionType == 'Math Solution') {
      return {
        'id': 'Q$number',
        'type': questionType,
        'question': 'Solve: 2x + 5 = 15 and show steps.',
        'answer': 'x = 5. Subtract 5, then divide by 2.',
      };
    }

    return {
      'id': 'Q$number',
      'type': questionType,
      'question': 'Enter question text',
      'answer': 'Expected answer',
      'keywords': ['concept', 'revision', 'teacher review'],
      'maxMarks': 4,
    };
  }

  static const List<String> _questionTypes = [
    'MCQ',
    'Fill in the Blanks',
    'Q&A',
    'Math Solution',
  ];

  String _canonicalQuestionType(String? type) {
    final value = (type ?? '').trim().toLowerCase();
    if (value.contains('mcq') || value.contains('multiple')) return 'MCQ';
    if (value.contains('fill') || value.contains('blank')) {
      return 'Fill in the Blanks';
    }
    if (value.contains('math') || value.contains('solution')) {
      return 'Math Solution';
    }
    if (value == 'mixed' || value.isEmpty) return 'Q&A';
    return 'Q&A';
  }

  bool _isTestLocked(Map<String, dynamic> test) {
    return test['finalized'] == true ||
        test['status']?.toString() == 'Completed';
  }

  String _testTypeLabel(Map<String, dynamic> test) {
    return _typeLabelForQuestions(_questionsFor(test), fallback: test['type']);
  }

  String _typeLabelForQuestions(
    List<Map<String, dynamic>> questions, {
    Object? fallback,
  }) {
    if (questions.isEmpty) {
      final label = fallback?.toString();
      if (label == null || label.isEmpty) return 'Mixed';
      return label;
    }
    final types = questions
        .map((question) => _canonicalQuestionType(question['type']?.toString()))
        .toSet();
    return types.length == 1 ? types.first : 'Mixed';
  }

  Map<String, int> _questionTypeCounts(Map<String, dynamic> test) {
    final counts = {for (final type in _questionTypes) type: 0};
    for (final question in _questionsFor(test)) {
      final type = _canonicalQuestionType(question['type']?.toString());
      counts[type] = (counts[type] ?? 0) + 1;
    }
    return counts;
  }

  void _renumberQuestions(List<Map<String, dynamic>> questions) {
    for (var index = 0; index < questions.length; index += 1) {
      questions[index]['id'] = 'Q${index + 1}';
    }
  }

  String _uploadKindFor(String? extension) {
    final value = (extension ?? '').toLowerCase();
    if (value == 'pdf') return 'PDF';
    if (value == 'doc' || value == 'docx') return 'Document';
    if (value == 'txt') return 'Text file';
    return 'Image OCR';
  }

  String _extractedTextForFile(PlatformFile file) {
    final extension = (file.extension ?? '').toLowerCase();
    if (extension == 'txt' && file.bytes != null && file.bytes!.isNotEmpty) {
      return utf8.decode(file.bytes!, allowMalformed: true);
    }
    return _sampleExtractedText(file.name);
  }

  String _sampleExtractedText(String sourceName) {
    return '''
Source: $sourceName

MCQ
1. Which fraction is equal to one half?
A) 1/3
B) 2/4
C) 3/5
D) 4/6
Answer: B

2. Which word is a noun?
A) Quickly
B) River
C) Blue
D) Running
Answer: B

Fill in the Blanks
1. The upper number in a fraction is called the ___.
Answer: numerator

2. Plants prepare food by the process of ___.
Answer: photosynthesis

Question Answers
1. Explain why equivalent fractions have the same value.
Answer: Equivalent fractions show the same part of a whole even when numerator and denominator change.
Keywords: same value, numerator, denominator, whole

Math Solution
1. Solve 2x + 5 = 15.
Answer: Subtract 5 from both sides to get 2x = 10, then divide by 2, so x = 5.
''';
  }

  String _defaultCloseAt() {
    final close = DateTime.now().add(const Duration(days: 7));
    return _formatDateTime(close);
  }

  String _formatDateTime(DateTime value) {
    return '${value.year}-${value.month.toString().padLeft(2, '0')}-${value.day.toString().padLeft(2, '0')} ${value.hour.toString().padLeft(2, '0')}:${value.minute.toString().padLeft(2, '0')}';
  }

  int _durationMinutesFrom(String value) {
    final parsed = int.tryParse(value.replaceAll(RegExp(r'[^0-9]'), ''));
    if (parsed == null || parsed <= 0) return 20;
    return parsed.clamp(5, 180);
  }

  List<Map<String, dynamic>> _questionsFromExtractedText(String text) {
    final lines = text
        .split('\n')
        .map((line) => line.trim())
        .where((line) => line.isNotEmpty)
        .toList(growable: false);
    final questions = <Map<String, dynamic>>[];
    var section = 'Q&A';

    for (var index = 0; index < lines.length; index += 1) {
      final line = lines[index];
      final headerType = _sectionTypeFor(line);
      if (headerType != null) {
        section = headerType;
        continue;
      }

      if (!_isQuestionLine(line)) continue;
      final questionText = _stripQuestionNumber(line);
      final number = questions.length + 1;

      if (section == 'MCQ') {
        final options = <String>[];
        var correctOption = 0;
        var lookAhead = index + 1;
        for (; lookAhead < lines.length; lookAhead += 1) {
          final next = lines[lookAhead];
          if (_sectionTypeFor(next) != null || _isQuestionLine(next)) break;
          final option = _optionTextFor(next);
          if (option != null) {
            options.add(option.$2);
            continue;
          }
          if (_isAnswerLine(next)) {
            final answer = _answerTextFor(next);
            final optionIndex = _optionIndexFor(answer);
            if (optionIndex != null) correctOption = optionIndex;
          }
        }
        while (options.length < 4) {
          options.add('Option ${String.fromCharCode(65 + options.length)}');
        }
        questions.add({
          'id': 'Q$number',
          'type': 'MCQ',
          'question': questionText,
          'options': options.take(4).toList(growable: false),
          'correctOption': correctOption.clamp(0, 3),
        });
        index = lookAhead - 1;
        continue;
      }

      var answer = '';
      var keywords = <String>[];
      var lookAhead = index + 1;
      for (; lookAhead < lines.length; lookAhead += 1) {
        final next = lines[lookAhead];
        if (_sectionTypeFor(next) != null || _isQuestionLine(next)) break;
        if (_isAnswerLine(next)) {
          answer = _answerTextFor(next);
        } else if (next.toLowerCase().startsWith('keywords:')) {
          keywords = next
              .substring(next.indexOf(':') + 1)
              .split(',')
              .map((item) => item.trim())
              .where((item) => item.isNotEmpty)
              .toList(growable: false);
        } else if (answer.isEmpty) {
          answer = next;
        }
      }

      questions.add({
        'id': 'Q$number',
        'type': section,
        'question': questionText,
        'answer': answer.isEmpty ? 'Teacher verified answer' : answer,
        if (section == 'Q&A')
          'keywords': keywords.isEmpty ? _keywordsFromAnswer(answer) : keywords,
        if (section == 'Q&A') 'maxMarks': 4,
      });
      index = lookAhead - 1;
    }

    if (questions.isEmpty) {
      return [
        _defaultQuestionFor('MCQ', 1),
        _defaultQuestionFor('Fill in the Blanks', 2),
        _defaultQuestionFor('Q&A', 3),
      ];
    }
    return questions;
  }

  String? _sectionTypeFor(String line) {
    final value = line.toLowerCase();
    if (value == 'mcq' || value.contains('multiple choice')) return 'MCQ';
    if (value.contains('fill') && value.contains('blank')) {
      return 'Fill in the Blanks';
    }
    if (value.contains('math solution') || value.contains('worked solution')) {
      return 'Math Solution';
    }
    if (value.contains('question answers') ||
        value.contains('question answer') ||
        value.contains('q&a') ||
        value.contains('short answer')) {
      return 'Q&A';
    }
    return null;
  }

  bool _isQuestionLine(String line) {
    if (RegExp(r'^[A-Da-d][\).:-]').hasMatch(line)) return false;
    return RegExp(r'^(?:Q\s*)?\d+[\).:-]\s+').hasMatch(line);
  }

  String _stripQuestionNumber(String line) {
    return line.replaceFirst(RegExp(r'^(?:Q\s*)?\d+[\).:-]\s+'), '').trim();
  }

  bool _isAnswerLine(String line) {
    return line.toLowerCase().startsWith('answer:');
  }

  String _answerTextFor(String line) {
    final separator = line.indexOf(':');
    if (separator < 0) return line.trim();
    return line.substring(separator + 1).trim();
  }

  (String, String)? _optionTextFor(String line) {
    final match = RegExp(r'^([A-Da-d])[\).:-]\s*(.+)$').firstMatch(line);
    if (match == null) return null;
    return (match.group(1)!.toUpperCase(), match.group(2)!.trim());
  }

  int? _optionIndexFor(String answer) {
    final value = answer.trim().toUpperCase();
    if (value.isEmpty) return null;
    final first = value.substring(0, 1);
    final index = 'ABCD'.indexOf(first);
    return index >= 0 ? index : null;
  }

  List<String> _keywordsFromAnswer(String answer) {
    final words = answer
        .split(RegExp(r'[^A-Za-z0-9]+'))
        .map((item) => item.trim())
        .where((item) => item.length > 4)
        .take(4)
        .toList(growable: false);
    return words.isEmpty ? ['teacher', 'review'] : words;
  }

  List<Map<String, dynamic>> _studentsForClass(String classKey) {
    if (classKey == '7A') {
      return DummyData.class7AStudents.map((student) {
        final rollNumber = student['rollNumber'].toString();
        return {
          'studentId': 'STU$rollNumber',
          'studentName': student['name'].toString(),
          'rollNumber': rollNumber,
        };
      }).toList();
    }

    final classNumber = classKey.replaceAll(RegExp(r'[A-Za-z]'), '');
    final section = classKey.replaceAll(RegExp(r'[0-9]'), '');
    final students = <String, Map<String, dynamic>>{};
    for (final exam in DummyData.examResults) {
      if (exam['class']?.toString() != classNumber ||
          exam['section']?.toString() != section) {
        continue;
      }
      final results = exam['studentResults'];
      if (results is! List) continue;
      for (final result in results.whereType<Map>()) {
        final rollNumber = result['rollNumber']?.toString() ?? '';
        if (rollNumber.isEmpty) continue;
        students[rollNumber] = {
          'studentId': result['studentId']?.toString() ?? 'STU$rollNumber',
          'studentName': result['studentName']?.toString() ?? 'Student',
          'rollNumber': rollNumber,
        };
      }
    }
    if (students.isEmpty) {
      return [
        {
          'studentId': 'STU001',
          'studentName': 'Demo Student',
          'rollNumber': '001',
        },
      ];
    }
    final values = students.values.toList();
    values.sort(
      (a, b) =>
          a['rollNumber'].toString().compareTo(b['rollNumber'].toString()),
    );
    return values;
  }

  List<Map<String, dynamic>> _attemptsFor(Map<String, dynamic> test) {
    final existing = test['attempts'];
    if (existing is List) {
      return existing
          .whereType<Map>()
          .map((item) => Map<String, dynamic>.from(item))
          .toList();
    }

    if (test['status']?.toString() != 'Completed') {
      return <Map<String, dynamic>>[];
    }

    final students = _studentsForClass(test['class'].toString());
    final questions = _questionsFor(test);
    final total = questions.isEmpty
        ? int.tryParse(test['totalQuestions']?.toString() ?? '') ?? 5
        : questions.length;

    return students.take(3).map((student) {
      final roll = int.tryParse(student['rollNumber'].toString()) ?? 1;
      final score = (total - (roll % 3)).clamp(1, total);
      return {
        'studentId': student['studentId'],
        'studentName': student['studentName'],
        'rollNumber': student['rollNumber'],
        'score': score,
        'total': total,
        'submittedAt':
            '2026-06-18 10:${(20 + roll).toString().padLeft(2, '0')}',
        'wrongAnswers': [
          if (score < total)
            {
              'questionNumber': (roll % total) + 1,
              'question': questions.isEmpty
                  ? 'Generated question ${(roll % total) + 1}'
                  : questions[(roll % questions.length)]['question'],
              'studentAnswer': 'Student selected/typed a different answer',
              'correctAnswer': questions.isEmpty
                  ? 'Teacher answer'
                  : _correctAnswerFor(questions[roll % questions.length]),
            },
        ],
      };
    }).toList();
  }

  String _correctAnswerFor(Map<String, dynamic> question) {
    final type = _canonicalQuestionType(question['type']?.toString());
    if (type == 'MCQ') {
      final options = question['options'];
      final index =
          int.tryParse(question['correctOption']?.toString() ?? '0') ?? 0;
      if (options is List && options.isNotEmpty) {
        return options[index.clamp(0, options.length - 1)].toString();
      }
      return 'Correct option';
    }
    return question['answer']?.toString() ?? 'Teacher verified answer';
  }

  _AttemptSummary _attemptSummary(Map<String, dynamic> test) {
    final students = _studentsForClass(test['class'].toString());
    final attempts = _attemptsFor(test);
    final attemptedIds = attempts
        .map((attempt) => attempt['studentId']?.toString() ?? '')
        .where((id) => id.isNotEmpty)
        .toSet();
    final totalRecipients = students.length;
    final attempted = attemptedIds.length;
    final notAttempted = totalRecipients - attempted;
    var totalPercent = 0;
    for (final attempt in attempts) {
      final score = int.tryParse(attempt['score']?.toString() ?? '') ?? 0;
      final total = int.tryParse(attempt['total']?.toString() ?? '') ?? 0;
      if (total > 0) totalPercent += ((score / total) * 100).round();
    }
    return _AttemptSummary(
      totalRecipients: totalRecipients,
      attempted: attempted,
      notAttempted: notAttempted < 0 ? 0 : notAttempted,
      averagePercent: attempts.isEmpty
          ? 0
          : (totalPercent / attempts.length).round(),
    );
  }

  void _showAttemptAnalytics(Map<String, dynamic> test) {
    final students = _studentsForClass(test['class'].toString());
    final attempts = _attemptsFor(test);
    final attemptedIds = attempts
        .map((attempt) => attempt['studentId']?.toString() ?? '')
        .where((id) => id.isNotEmpty)
        .toSet();
    final notAttempted = students
        .where(
          (student) =>
              !attemptedIds.contains(student['studentId']?.toString() ?? ''),
        )
        .toList(growable: false);
    final summary = _attemptSummary(test);

    showModalBottomSheet(
      context: context,
      isScrollControlled: true,
      backgroundColor: AnsirkColors.surface,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(22)),
      ),
      builder: (context) {
        return DraggableScrollableSheet(
          expand: false,
          initialChildSize: 0.82,
          minChildSize: 0.45,
          maxChildSize: 0.95,
          builder: (context, scrollController) {
            return ListView(
              controller: scrollController,
              padding: const EdgeInsets.all(16),
              children: [
                Text(
                  '${test['title']} Results',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 20,
                  ),
                ),
                const SizedBox(height: 5),
                Text(
                  'Class ${test['class']} - ${test['subject']}',
                  style: const TextStyle(
                    color: AnsirkColors.textMuted,
                    fontSize: 13,
                  ),
                ),
                const SizedBox(height: 14),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    BadgeChip(
                      label:
                          'Attempted ${summary.attempted}/${summary.totalRecipients}',
                      color: AnsirkColors.primary,
                      icon: Icons.groups_outlined,
                    ),
                    BadgeChip(
                      label: 'Not attempted ${summary.notAttempted}',
                      color: summary.notAttempted == 0
                          ? AnsirkColors.success
                          : AnsirkColors.warning,
                      icon: Icons.pending_actions_outlined,
                    ),
                    BadgeChip(
                      label: 'Average ${summary.averagePercent}%',
                      color: AnsirkColors.info,
                      icon: Icons.insights_outlined,
                    ),
                  ],
                ),
                const SizedBox(height: 18),
                const Text(
                  'Attempted Students',
                  style: TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 15,
                  ),
                ),
                const SizedBox(height: 10),
                if (attempts.isEmpty)
                  const _NoticeBox(
                    icon: Icons.hourglass_empty_rounded,
                    message: 'No student has attempted this test yet.',
                  )
                else
                  ...attempts.map((attempt) {
                    final score =
                        int.tryParse(attempt['score']?.toString() ?? '') ?? 0;
                    final total =
                        int.tryParse(attempt['total']?.toString() ?? '') ?? 0;
                    final percent = total == 0
                        ? 0
                        : ((score / total) * 100).round();
                    final wrongAnswers = attempt['wrongAnswers'];
                    final wrongList = wrongAnswers is List
                        ? wrongAnswers.whereType<Map>().toList()
                        : <Map>[];
                    return Container(
                      margin: const EdgeInsets.only(bottom: 12),
                      padding: const EdgeInsets.all(14),
                      decoration: BoxDecoration(
                        color: AnsirkColors.surfaceVariant.withValues(
                          alpha: 0.35,
                        ),
                        borderRadius: BorderRadius.circular(16),
                        border: Border.all(color: AnsirkColors.border),
                      ),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            children: [
                              CircleAvatar(
                                radius: 18,
                                backgroundColor: AnsirkColors.primaryBg,
                                child: Text(
                                  attempt['rollNumber']?.toString() ?? '-',
                                  style: const TextStyle(
                                    color: AnsirkColors.primary,
                                    fontWeight: FontWeight.w900,
                                    fontSize: 11,
                                  ),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      attempt['studentName']?.toString() ??
                                          'Student',
                                      style: const TextStyle(
                                        color: AnsirkColors.textPrimary,
                                        fontWeight: FontWeight.w900,
                                      ),
                                    ),
                                    Text(
                                      attempt['submittedAt']?.toString() ??
                                          'Submitted',
                                      style: const TextStyle(
                                        color: AnsirkColors.textMuted,
                                        fontSize: 12,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                              BadgeChip(
                                label: '$score/$total',
                                color: percent >= 60
                                    ? AnsirkColors.success
                                    : AnsirkColors.warning,
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          if (wrongList.isEmpty)
                            const BadgeChip(
                              label: 'No wrong answers',
                              color: AnsirkColors.success,
                              icon: Icons.check_circle_outline,
                            )
                          else
                            ...wrongList.map((wrong) {
                              return Container(
                                width: double.infinity,
                                margin: const EdgeInsets.only(bottom: 8),
                                padding: const EdgeInsets.all(10),
                                decoration: BoxDecoration(
                                  color: AnsirkColors.dangerBg,
                                  borderRadius: BorderRadius.circular(12),
                                  border: Border.all(
                                    color: AnsirkColors.danger.withValues(
                                      alpha: 0.18,
                                    ),
                                  ),
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      'Q${wrong['questionNumber']}: ${wrong['question']}',
                                      style: const TextStyle(
                                        color: AnsirkColors.textPrimary,
                                        fontWeight: FontWeight.w800,
                                        fontSize: 12,
                                      ),
                                    ),
                                    const SizedBox(height: 5),
                                    Text(
                                      'Student answer: ${wrong['studentAnswer']}',
                                      style: const TextStyle(
                                        color: AnsirkColors.danger,
                                        fontSize: 12,
                                      ),
                                    ),
                                    Text(
                                      'Correct answer: ${wrong['correctAnswer']}',
                                      style: const TextStyle(
                                        color: AnsirkColors.success,
                                        fontSize: 12,
                                      ),
                                    ),
                                  ],
                                ),
                              );
                            }),
                        ],
                      ),
                    );
                  }),
                const SizedBox(height: 16),
                const Text(
                  'Not Attempted Students',
                  style: TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 15,
                  ),
                ),
                const SizedBox(height: 10),
                if (notAttempted.isEmpty)
                  const _NoticeBox(
                    icon: Icons.done_all_rounded,
                    message: 'All assigned students have attempted this test.',
                  )
                else
                  ...notAttempted.map((student) {
                    return ListTile(
                      contentPadding: const EdgeInsets.symmetric(
                        horizontal: 12,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(14),
                        side: const BorderSide(color: AnsirkColors.border),
                      ),
                      leading: CircleAvatar(
                        backgroundColor: AnsirkColors.warningBg,
                        child: Text(
                          student['rollNumber']?.toString() ?? '-',
                          style: const TextStyle(
                            color: AnsirkColors.warning,
                            fontWeight: FontWeight.w900,
                            fontSize: 11,
                          ),
                        ),
                      ),
                      title: Text(
                        student['studentName']?.toString() ?? 'Student',
                        style: const TextStyle(fontWeight: FontWeight.w800),
                      ),
                      trailing: const BadgeChip(
                        label: 'Not attempted',
                        color: AnsirkColors.warning,
                      ),
                    );
                  }),
                const SizedBox(height: 24),
              ],
            );
          },
        );
      },
    );
  }

  @override
  Widget build(BuildContext context) {
    final visibleTests = _visibleTests;
    final upcoming = visibleTests.where((item) {
      final status = item['status']?.toString() ?? '';
      return status == 'Upcoming' || status == 'Published';
    }).length;
    final completed = visibleTests
        .where((item) => item['status'] == 'Completed')
        .length;
    final drafts = visibleTests
        .where((item) => item['status'] == 'Draft')
        .length;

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
                    title: 'Tests',
                    subtitle:
                        'Create mixed tests from documents, images, and typed questions',
                  ),
                ),
                CustomButton(
                  label: 'New',
                  icon: Icons.add_rounded,
                  onPressed: _showCreateTestSheet,
                ),
              ],
            ),
            const SizedBox(height: 14),
            LayoutBuilder(
              builder: (context, constraints) {
                final crossAxisCount = constraints.maxWidth > 700 ? 3 : 2;
                return GridView.count(
                  crossAxisCount: crossAxisCount,
                  childAspectRatio: 1.55,
                  crossAxisSpacing: 10,
                  mainAxisSpacing: 10,
                  shrinkWrap: true,
                  physics: const NeverScrollableScrollPhysics(),
                  children: [
                    StatCard(
                      title: 'Visible Tests',
                      value: '${visibleTests.length}',
                      icon: Icons.quiz_outlined,
                    ),
                    StatCard(
                      title: 'Upcoming',
                      value: '$upcoming',
                      icon: Icons.schedule_outlined,
                      color: AnsirkColors.warning,
                    ),
                    StatCard(
                      title: 'Drafts',
                      value: '$drafts',
                      icon: Icons.edit_note_outlined,
                      color: AnsirkColors.info,
                    ),
                    StatCard(
                      title: 'Completed',
                      value: '$completed',
                      icon: Icons.check_circle_outline,
                      color: AnsirkColors.success,
                    ),
                  ],
                );
              },
            ),
            const SizedBox(height: 16),
            ...visibleTests.map(
              (test) => _TestCard(
                test: test,
                typeCounts: _questionTypeCounts(test),
                attemptSummary: _attemptSummary(test),
                locked: _isTestLocked(test),
                onEditQuestions: () => _showQuestionEditor(test),
                onViewAttempts: () => _showAttemptAnalytics(test),
              ),
            ),
            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }
}

class _AttemptSummary {
  final int totalRecipients;
  final int attempted;
  final int notAttempted;
  final int averagePercent;

  const _AttemptSummary({
    required this.totalRecipients,
    required this.attempted,
    required this.notAttempted,
    required this.averagePercent,
  });
}

class _NoticeBox extends StatelessWidget {
  final IconData icon;
  final String message;

  const _NoticeBox({required this.icon, required this.message});

  @override
  Widget build(BuildContext context) {
    return Container(
      width: double.infinity,
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AnsirkColors.surfaceVariant.withValues(alpha: 0.45),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Row(
        children: [
          Icon(icon, color: AnsirkColors.textMuted, size: 18),
          const SizedBox(width: 10),
          Expanded(
            child: Text(
              message,
              style: const TextStyle(
                color: AnsirkColors.textSecondary,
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

class _TestCard extends StatelessWidget {
  final Map<String, dynamic> test;
  final Map<String, int> typeCounts;
  final _AttemptSummary attemptSummary;
  final bool locked;
  final VoidCallback onEditQuestions;
  final VoidCallback onViewAttempts;

  const _TestCard({
    required this.test,
    required this.typeCounts,
    required this.attemptSummary,
    required this.locked,
    required this.onEditQuestions,
    required this.onViewAttempts,
  });

  @override
  Widget build(BuildContext context) {
    final source = test['uploadSource']?.toString() ?? '';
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
              Expanded(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(
                      test['title'].toString(),
                      style: const TextStyle(
                        color: AnsirkColors.textPrimary,
                        fontWeight: FontWeight.w900,
                        fontSize: 16,
                      ),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      '${test['subject']} - Class ${test['class']} - ${test['scheduledDate']}',
                      style: const TextStyle(
                        color: AnsirkColors.textMuted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                ),
              ),
              BadgeChip(label: test['status'].toString()),
            ],
          ),
          if (source.isNotEmpty) ...[
            const SizedBox(height: 8),
            Row(
              children: [
                const Icon(
                  Icons.attach_file_rounded,
                  size: 16,
                  color: AnsirkColors.textMuted,
                ),
                const SizedBox(width: 5),
                Expanded(
                  child: Text(
                    source,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      color: AnsirkColors.textMuted,
                      fontSize: 12,
                      fontWeight: FontWeight.w700,
                    ),
                  ),
                ),
              ],
            ),
          ],
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              BadgeChip(
                label: test['type'].toString(),
                icon: Icons.category_outlined,
              ),
              ...typeCounts.entries
                  .where((entry) => entry.value > 0)
                  .map(
                    (entry) => BadgeChip(
                      label: '${_shortTypeLabel(entry.key)} ${entry.value}',
                      color: _typeColor(entry.key),
                    ),
                  ),
              BadgeChip(
                label: '${test['totalQuestions']} questions',
                color: AnsirkColors.info,
                icon: Icons.help_outline_rounded,
              ),
              BadgeChip(
                label: test['duration'].toString(),
                color: AnsirkColors.violet,
                icon: Icons.timer_outlined,
              ),
              if ((test['closeAt']?.toString() ?? '').isNotEmpty)
                BadgeChip(
                  label: 'Closes ${test['closeAt']}',
                  color: AnsirkColors.danger,
                  icon: Icons.lock_clock_outlined,
                ),
              BadgeChip(
                label: locked ? 'Locked' : 'Editable',
                color: locked ? AnsirkColors.success : AnsirkColors.warning,
                icon: locked ? Icons.lock_outline : Icons.edit_outlined,
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            width: double.infinity,
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: AnsirkColors.surfaceVariant.withValues(alpha: 0.4),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: AnsirkColors.border),
            ),
            child: Wrap(
              spacing: 8,
              runSpacing: 8,
              children: [
                BadgeChip(
                  label:
                      'Attempted ${attemptSummary.attempted}/${attemptSummary.totalRecipients}',
                  color: AnsirkColors.primary,
                  icon: Icons.groups_outlined,
                ),
                BadgeChip(
                  label: 'Not attempted ${attemptSummary.notAttempted}',
                  color: attemptSummary.notAttempted == 0
                      ? AnsirkColors.success
                      : AnsirkColors.warning,
                  icon: Icons.pending_actions_outlined,
                ),
                BadgeChip(
                  label: 'Avg ${attemptSummary.averagePercent}%',
                  color: AnsirkColors.info,
                  icon: Icons.insights_outlined,
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: CustomButton(
                  label: locked ? 'View Questions' : 'Review Questions',
                  icon: locked
                      ? Icons.visibility_outlined
                      : Icons.edit_note_outlined,
                  onPressed: onEditQuestions,
                  outlined: true,
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: CustomButton(
                  label: 'Results',
                  icon: Icons.analytics_outlined,
                  onPressed: onViewAttempts,
                  outlined: true,
                  color: AnsirkColors.info,
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }

  static String _shortTypeLabel(String type) {
    if (type == 'Fill in the Blanks') return 'FIB';
    if (type == 'Math Solution') return 'Math';
    return type;
  }

  static Color _typeColor(String type) {
    if (type == 'MCQ') return AnsirkColors.primary;
    if (type == 'Fill in the Blanks') return AnsirkColors.warning;
    if (type == 'Math Solution') return AnsirkColors.violet;
    return AnsirkColors.success;
  }
}

class _QuestionTile extends StatefulWidget {
  final int index;
  final String fallbackType;
  final Map<String, dynamic> question;
  final bool canEdit;
  final ValueChanged<Map<String, dynamic>> onChanged;
  final VoidCallback onDelete;

  const _QuestionTile({
    super.key,
    required this.index,
    required this.fallbackType,
    required this.question,
    required this.canEdit,
    required this.onChanged,
    required this.onDelete,
  });

  @override
  State<_QuestionTile> createState() => _QuestionTileState();
}

class _QuestionTileState extends State<_QuestionTile> {
  late final TextEditingController _questionController = TextEditingController(
    text: widget.question['question']?.toString() ?? '',
  );
  late final TextEditingController _answerController = TextEditingController(
    text: widget.question['answer']?.toString() ?? '',
  );
  late final TextEditingController _keywordsController = TextEditingController(
    text: _keywordsText(widget.question['keywords']),
  );
  late final List<TextEditingController> _optionControllers = _initialOptions()
      .map((option) {
        return TextEditingController(text: option);
      })
      .toList();
  late int _correctOption = _initialCorrectOption();
  late String _type = _initialType();

  @override
  void dispose() {
    _questionController.dispose();
    _answerController.dispose();
    _keywordsController.dispose();
    for (final controller in _optionControllers) {
      controller.dispose();
    }
    super.dispose();
  }

  void _save() {
    final updated = <String, dynamic>{
      'id': widget.question['id'] ?? 'Q${widget.index + 1}',
      'type': _type,
      'question': _questionController.text.trim(),
    };

    if (_type == 'MCQ') {
      updated['options'] = _optionControllers
          .map((controller) => controller.text.trim())
          .toList(growable: false);
      updated['correctOption'] = _correctOption;
    } else if (_type == 'Q&A') {
      updated['answer'] = _answerController.text.trim();
      updated['keywords'] = _keywordsController.text
          .split(',')
          .map((keyword) => keyword.trim())
          .where((keyword) => keyword.isNotEmpty)
          .toList(growable: false);
      updated['maxMarks'] = widget.question['maxMarks'] ?? 4;
    } else {
      updated['answer'] = _answerController.text.trim();
    }

    widget.onChanged(updated);
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('Question updated locally.')));
  }

  List<String> _initialOptions() {
    final options = widget.question['options'];
    final values = options is List
        ? options.map((option) => option.toString()).toList()
        : <String>[];

    while (values.length < 4) {
      values.add('Option ${String.fromCharCode(65 + values.length)}');
    }
    return values.take(4).toList(growable: false);
  }

  int _initialCorrectOption() {
    final raw = widget.question['correctOption'];
    if (raw is int && raw >= 0 && raw < 4) return raw;
    if (raw is num && raw >= 0 && raw < 4) return raw.toInt();
    return 0;
  }

  String _initialType() {
    final raw = widget.question['type']?.toString() ?? widget.fallbackType;
    final lower = raw.toLowerCase();
    if (lower.contains('mcq')) return 'MCQ';
    if (lower.contains('fill') || lower.contains('blank')) {
      return 'Fill in the Blanks';
    }
    if (lower.contains('math') || lower.contains('solution')) {
      return 'Math Solution';
    }
    return 'Q&A';
  }

  static String _keywordsText(Object? value) {
    if (value is List) {
      return value.map((keyword) => keyword.toString()).join(', ');
    }
    return value?.toString() ?? '';
  }

  @override
  Widget build(BuildContext context) {
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(14),
      decoration: BoxDecoration(
        color: AnsirkColors.surfaceVariant.withValues(alpha: 0.35),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Text(
            'Question ${widget.index + 1}',
            style: const TextStyle(
              color: AnsirkColors.textSecondary,
              fontWeight: FontWeight.w800,
            ),
          ),
          const SizedBox(height: 10),
          DropdownButtonFormField<String>(
            initialValue: _type,
            dropdownColor: AnsirkColors.surface,
            decoration: const InputDecoration(labelText: 'Question type'),
            items: _TeacherTestsScreenState._questionTypes
                .map((item) => DropdownMenuItem(value: item, child: Text(item)))
                .toList(),
            onChanged: widget.canEdit
                ? (value) {
                    if (value == null) return;
                    setState(() => _type = value);
                  }
                : null,
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _questionController,
            readOnly: !widget.canEdit,
            minLines: 1,
            maxLines: 3,
            decoration: const InputDecoration(labelText: 'Question'),
          ),
          const SizedBox(height: 10),
          if (_type == 'MCQ')
            _buildMcqFields()
          else if (_type == 'Fill in the Blanks')
            _buildAnswerField('Correct answer')
          else if (_type == 'Q&A') ...[
            _buildAnswerField('Expected answer'),
            const SizedBox(height: 10),
            TextField(
              controller: _keywordsController,
              readOnly: !widget.canEdit,
              decoration: const InputDecoration(
                labelText: 'Answer checking keywords',
                hintText: 'comma separated keywords used only for Q&A checking',
              ),
            ),
          ] else
            _buildAnswerField('Worked solution / method'),
          const SizedBox(height: 10),
          if (widget.canEdit)
            Row(
              mainAxisAlignment: MainAxisAlignment.end,
              children: [
                TextButton.icon(
                  onPressed: widget.onDelete,
                  icon: const Icon(Icons.delete_outline_rounded, size: 18),
                  label: const Text('Delete'),
                  style: TextButton.styleFrom(
                    foregroundColor: AnsirkColors.danger,
                  ),
                ),
                const SizedBox(width: 8),
                CustomButton(
                  label: 'Save',
                  icon: Icons.check_rounded,
                  onPressed: _save,
                ),
              ],
            ),
        ],
      ),
    );
  }

  Widget _buildMcqFields() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ..._optionControllers.asMap().entries.map((entry) {
          return Padding(
            padding: const EdgeInsets.only(bottom: 10),
            child: TextField(
              controller: entry.value,
              readOnly: !widget.canEdit,
              decoration: InputDecoration(labelText: 'Option ${entry.key + 1}'),
            ),
          );
        }),
        DropdownButtonFormField<int>(
          initialValue: _correctOption,
          dropdownColor: AnsirkColors.surface,
          decoration: const InputDecoration(labelText: 'Correct option'),
          items: List.generate(4, (index) {
            return DropdownMenuItem(
              value: index,
              child: Text('Option ${index + 1}'),
            );
          }),
          onChanged: widget.canEdit
              ? (value) {
                  if (value == null) return;
                  setState(() => _correctOption = value);
                }
              : null,
        ),
        const SizedBox(height: 8),
        BadgeChip(
          label: 'Correct: Option ${_correctOption + 1}',
          color: AnsirkColors.success,
          icon: Icons.check_circle_outline,
        ),
      ],
    );
  }

  Widget _buildAnswerField(String label) {
    return TextField(
      controller: _answerController,
      readOnly: !widget.canEdit,
      minLines: 1,
      maxLines: 3,
      decoration: InputDecoration(labelText: label),
    );
  }
}
