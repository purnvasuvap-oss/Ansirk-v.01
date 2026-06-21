import 'package:ansirk_dashboard/app.dart';
import 'package:flutter_test/flutter_test.dart';

void main() {
  testWidgets('shows Ansirk role selection screen', (
    WidgetTester tester,
  ) async {
    await tester.pumpWidget(const AnsirkApp());

    await tester.pump();

    expect(find.text('Ansirk'), findsOneWidget);
    expect(find.text('Teacher'), findsOneWidget);
    expect(find.text('Student'), findsOneWidget);
    expect(find.text('Parent'), findsOneWidget);
  });
}
