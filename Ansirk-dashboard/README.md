# Ansirk Teacher App

Flutter app for the Ansirk teacher dashboard, with parent and student dashboard placeholders kept in the same login flow. The project is configured for Android, iOS, web, macOS, Windows, and Linux.

## Flutter Setup

This machine already has Flutter available:

- Flutter: `3.41.7`
- Dart: `3.11.5`
- Java: Temurin JDK 17, configured through `flutter config --jdk-dir`
- Android SDK: `/Users/vap-purnvasu/Library/Android/sdk`
- CocoaPods: `1.16.2`

Basic setup flow for a fresh machine:

1. Install Flutter SDK from the official Flutter installation guide.
2. Add `flutter/bin` to your shell `PATH`.
3. Run `flutter doctor`.
4. Fix platform-specific requirements:
   - Android: install Android Studio and Android SDK.
   - iOS/macOS: install Xcode command line tools and CocoaPods.
   - Web: install Chrome.
   - Windows/Linux desktop: enable Flutter desktop and install the native build toolchain on that host OS.
5. From this folder, run `flutter pub get`.

Current local status:

- Web build passed.
- Android release APK build passed.
- macOS release build passed from a non-File-Provider path under `/private/tmp`.
- iOS simulator build passed from a non-File-Provider path under `/private/tmp`.
- iOS device builds require an Apple Development Team and provisioning profile in Xcode.
- Windows and Linux platform folders are generated, but those builds must be verified from Windows/Linux hosts.

## Run

```bash
flutter pub get
flutter run -d chrome
```

Build web output:

```bash
flutter build web
```

Build Android APK:

```bash
flutter build apk
```

Build iOS for simulator:

```bash
flutter build ios --simulator
```

Build iOS for a physical device after selecting a Development Team in Xcode:

```bash
flutter build ios
```

Build desktop on the matching host:

```bash
flutter build macos
flutter build windows
flutter build linux
```

Note for this local Desktop folder: macOS and iOS simulator code signing can fail when the project is inside a File Provider-backed Desktop path because generated `.app` files inherit extended metadata. Building the same project from `/private/tmp` verified successfully.

## Demo Logins

- Principal: `EMP004`
- English teacher: `EMP003`
- Math + class teacher: `EMP001`
- Parent placeholder: `P001`
- Student placeholder: `001`

Default password text is accepted as a placeholder; demo routing is based on the selected card or login ID.

## Teacher Dashboard Pages

- Login with role-aware teacher routing.
- Home dashboard with quick actions, stats, calendar, and timetable preview.
- Attendance with class teacher/principal edit access and subject teacher view access.
- Tests with manual creation, MCQ/fill/Q&A/math-solution types, and editable questions, answers, and AI keywords.
- Homework assignment by class and subject.
- Resources with file picker, YouTube links, Drive/file links, and visibility targets.
- Notifications to assigned classes, parents, students, and management.
- Leave review for student requests plus teacher leave application.
- Gallery upload flow for class/common images.
- Seven-day teacher timetable.
- Student achievements records.
- Teacher profile and role permissions.

All data is local dummy state for now and can later be connected to the backend.
