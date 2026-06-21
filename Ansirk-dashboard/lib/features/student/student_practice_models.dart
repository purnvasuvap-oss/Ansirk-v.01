class StudentPracticeAnswer {
  final String question;
  final String studentAnswer;
  final String correctAnswer;
  final bool correct;
  final List<String> matchedKeywords;

  const StudentPracticeAnswer({
    required this.question,
    required this.studentAnswer,
    required this.correctAnswer,
    required this.correct,
    this.matchedKeywords = const [],
  });
}

class StudentPracticeAttempt {
  final String subject;
  final String chapter;
  final String type;
  final int score;
  final int total;
  final DateTime dateTime;
  final int levelReached;
  final List<StudentPracticeAnswer> answers;
  final List<String> weakTopics;

  const StudentPracticeAttempt({
    required this.subject,
    required this.chapter,
    required this.type,
    required this.score,
    required this.total,
    required this.dateTime,
    required this.levelReached,
    required this.answers,
    required this.weakTopics,
  });

  int get percentage {
    if (total == 0) return 0;
    return ((score / total) * 100).round();
  }
}
