import 'package:flutter/material.dart';

import 'core/constants/colors.dart';
import 'features/auth/role_select_screen.dart';

class AnsirkApp extends StatelessWidget {
  const AnsirkApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Ansirk',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        brightness: Brightness.light,
        useMaterial3: true,
        scaffoldBackgroundColor: AnsirkColors.background,
        colorScheme: const ColorScheme.light(
          primary: AnsirkColors.primary,
          surface: AnsirkColors.surface,
          error: AnsirkColors.danger,
        ),
        textTheme: ThemeData.light().textTheme.apply(
          bodyColor: AnsirkColors.textPrimary,
          displayColor: AnsirkColors.textPrimary,
        ),
        appBarTheme: const AppBarTheme(
          backgroundColor: AnsirkColors.surface,
          foregroundColor: AnsirkColors.textPrimary,
          elevation: 0,
          centerTitle: false,
          surfaceTintColor: Colors.transparent,
        ),
        cardTheme: CardThemeData(
          color: AnsirkColors.surface,
          elevation: 0,
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(16),
            side: const BorderSide(color: AnsirkColors.border),
          ),
        ),
        inputDecorationTheme: InputDecorationTheme(
          filled: true,
          fillColor: AnsirkColors.surface,
          hintStyle: const TextStyle(color: AnsirkColors.textMuted),
          labelStyle: const TextStyle(color: AnsirkColors.textSecondary),
          border: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: const BorderSide(color: AnsirkColors.border),
          ),
          enabledBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: const BorderSide(color: AnsirkColors.border),
          ),
          focusedBorder: OutlineInputBorder(
            borderRadius: BorderRadius.circular(14),
            borderSide: const BorderSide(color: AnsirkColors.primary, width: 2),
          ),
        ),
      ),
      home: const RoleSelectScreen(),
    );
  }
}
