import 'package:firebase_core/firebase_core.dart' show FirebaseOptions;
import 'package:flutter/foundation.dart'
    show TargetPlatform, defaultTargetPlatform, kIsWeb;

class DefaultFirebaseOptions {
  static FirebaseOptions get currentPlatform {
    if (kIsWeb) return web;

    switch (defaultTargetPlatform) {
      case TargetPlatform.android:
        return android;
      case TargetPlatform.iOS:
        return ios;
      case TargetPlatform.macOS:
        return macos;
      case TargetPlatform.windows:
      case TargetPlatform.linux:
        return web;
      default:
        return web;
    }
  }

  static const FirebaseOptions web = FirebaseOptions(
    apiKey: 'AIzaSyBh7_O_FhywUbvq1WNtrAcuVIp8la4eUyk',
    authDomain: 'ansirk-f3754.firebaseapp.com',
    projectId: 'ansirk-f3754',
    storageBucket: 'ansirk-f3754.firebasestorage.app',
    messagingSenderId: '324867499056',
    appId: '1:324867499056:web:666834aeed91831703f9f5',
    measurementId: 'G-6XMW7V10ZM',
  );

  static const FirebaseOptions android = FirebaseOptions(
    apiKey: 'AIzaSyCDDiYiW_TIwxkEXgzvacqq3Gnku1pj-mg',
    projectId: 'ansirk-f3754',
    storageBucket: 'ansirk-f3754.firebasestorage.app',
    messagingSenderId: '324867499056',
    appId: '1:324867499056:android:7be1140fbdff88df03f9f5',
  );

  static const FirebaseOptions ios = FirebaseOptions(
    apiKey: 'AIzaSyC6ecmdpMbGHHGV62fN7lGX2dYlPWKhiEI',
    projectId: 'ansirk-f3754',
    storageBucket: 'ansirk-f3754.firebasestorage.app',
    messagingSenderId: '324867499056',
    appId: '1:324867499056:ios:8917bd19310f421303f9f5',
    iosBundleId: 'com.ansirk.app',
  );

  static const FirebaseOptions macos = FirebaseOptions(
    apiKey: 'AIzaSyC6ecmdpMbGHHGV62fN7lGX2dYlPWKhiEI',
    projectId: 'ansirk-f3754',
    storageBucket: 'ansirk-f3754.firebasestorage.app',
    messagingSenderId: '324867499056',
    appId: '1:324867499056:ios:8917bd19310f421303f9f5',
    iosBundleId: 'com.ansirk.app',
  );
}
