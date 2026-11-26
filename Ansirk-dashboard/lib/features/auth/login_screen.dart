import 'package:flutter/material.dart';

import '../../core/constants/colors.dart';
import '../../core/constants/dummy_data.dart';
import '../../core/services/data_service.dart';
import '../../core/services/teacher_auth_service.dart';
import '../parent/parent_shell.dart';
import '../student/student_shell.dart';
import '../teacher/teacher_shell.dart';

enum LoginRole { teacher, student, parent }

extension LoginRoleDetails on LoginRole {
  String get type {
    switch (this) {
      case LoginRole.teacher:
        return 'teacher';
      case LoginRole.student:
        return 'student';
      case LoginRole.parent:
        return 'parent';
    }
  }

  String get label {
    switch (this) {
      case LoginRole.teacher:
        return 'Teacher';
      case LoginRole.student:
        return 'Student';
      case LoginRole.parent:
        return 'Parent';
    }
  }

  IconData get icon {
    switch (this) {
      case LoginRole.teacher:
        return Icons.badge_outlined;
      case LoginRole.student:
        return Icons.school_outlined;
      case LoginRole.parent:
        return Icons.family_restroom_outlined;
    }
  }
}

class LoginScreen extends StatefulWidget {
  final LoginRole role;

  const LoginScreen({super.key, required this.role});

  @override
  State<LoginScreen> createState() => _LoginScreenState();
}

class _LoginScreenState extends State<LoginScreen> {
  static const List<Map<String, dynamic>> _fallbackParentUsers = [
    {
      'id': 'PAR001',
      'loginId': 'P001',
      'password': 'P001',
      'name': 'Suresh Reddy',
      'role': 'parent',
      'studentId': 'STU001',
      'studentIds': ['STU001', 'STU006'],
      'type': 'parent',
    },
    {
      'id': 'PAR002',
      'loginId': 'P002',
      'password': 'P002',
      'name': 'Rajesh Sharma',
      'role': 'parent',
      'studentId': 'STU002',
      'studentIds': ['STU002'],
      'type': 'parent',
    },
    {
      'id': 'PAR003',
      'loginId': 'P003',
      'password': 'P003',
      'name': 'Deepak Nair',
      'role': 'parent',
      'studentId': 'STU004',
      'studentIds': ['STU004', 'STU007'],
      'type': 'parent',
    },
  ];

  final _loginIdController = TextEditingController();
  final _passwordController = TextEditingController();
  final _dataService = DataService();
  final _teacherAuthService = TeacherAuthService();

  List<Map<String, dynamic>> _users = [];
  bool _passwordVisible = false;
  bool _loading = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _loadUsers();
  }

  Future<void> _loadUsers() async {
    try {
      await _dataService.hydrateDemoData();
      final users = await _dataService.getUsers();
      if (!mounted) return;
      setState(() => _users = users);
    } catch (_) {
      if (!mounted) return;
      setState(() => _error = 'Unable to load local school data.');
    }
  }

  @override
  void dispose() {
    _loginIdController.dispose();
    _passwordController.dispose();
    super.dispose();
  }

  Future<void> _handleLogin() async {
    final loginId = _loginIdController.text.trim();
    final password = _passwordController.text.trim();
    if (loginId.isEmpty || password.isEmpty) {
      setState(() => _error = 'Enter login ID and password.');
      return;
    }

    setState(() {
      _loading = true;
      _error = null;
    });

    if (widget.role == LoginRole.teacher) {
      Teacher? realTeacher;
      try {
        realTeacher = await _teacherAuthService.findTeacher(
          loginId,
          password,
        );
      } catch (_) {
        realTeacher = null;
      }
      if (realTeacher != null) {
        if (!mounted) return;
        setState(() => _loading = false);
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(
            builder: (_) => TeacherShell(teacher: realTeacher!),
          ),
        );
        return;
      }
    }

    final user =
        await _dataService.findUser(loginId, password) ??
        _fallbackUser(loginId, password);

    if (!mounted) return;
    if (user == null || user['type'] != widget.role.type) {
      setState(() {
        _loading = false;
        _error =
            'Invalid ${widget.role.label.toLowerCase()} login ID or password.';
      });
      return;
    }

    if (user['type'] == 'teacher') {
      await _dataService.hydrateDemoData(
        activeTeacherId: user['id'].toString(),
      );
    }

    if (!mounted) return;
    setState(() => _loading = false);
    _openUser(user);
  }

  Future<void> _handleDemoLogin(Map<String, dynamic> user) async {
    _loginIdController.text = user['loginId'].toString();
    _passwordController.text = user['password'].toString();
    await _handleLogin();
  }

  void _openUser(Map<String, dynamic> user) {
    switch (user['type']) {
      case 'teacher':
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(
            builder: (_) => TeacherShell(teacher: Teacher.fromJson(user)),
          ),
        );
        break;
      case 'parent':
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(builder: (_) => ParentShell(user: user)),
        );
        break;
      case 'student':
        Navigator.pushReplacement(
          context,
          MaterialPageRoute(builder: (_) => StudentShell(user: user)),
        );
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: AnsirkColors.background,
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
            padding: const EdgeInsets.all(24),
            child: ConstrainedBox(
              constraints: const BoxConstraints(maxWidth: 460),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Container(
                        width: 54,
                        height: 54,
                        decoration: BoxDecoration(
                          color: AnsirkColors.primary,
                          borderRadius: BorderRadius.circular(18),
                        ),
                        child: const Icon(
                          Icons.school_rounded,
                          color: Colors.white,
                          size: 30,
                        ),
                      ),
                      const SizedBox(width: 14),
                      const Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Ansirk',
                            style: TextStyle(
                              fontSize: 28,
                              fontWeight: FontWeight.w900,
                              color: AnsirkColors.textPrimary,
                            ),
                          ),
                          Text(
                            'School Management Platform',
                            style: TextStyle(
                              fontSize: 13,
                              color: AnsirkColors.textSecondary,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                  const SizedBox(height: 18),
                  TextButton.icon(
                    onPressed: () => Navigator.pop(context),
                    icon: const Icon(Icons.arrow_back_rounded),
                    label: const Text('Change role'),
                  ),
                  const SizedBox(height: 10),
                  Container(
                    padding: const EdgeInsets.all(22),
                    decoration: BoxDecoration(
                      color: AnsirkColors.surface,
                      borderRadius: BorderRadius.circular(22),
                      border: Border.all(color: AnsirkColors.border),
                      boxShadow: [
                        BoxShadow(
                          color: Colors.black.withValues(alpha: 0.06),
                          blurRadius: 24,
                          offset: const Offset(0, 12),
                        ),
                      ],
                    ),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${widget.role.label} Login',
                          style: const TextStyle(
                            fontSize: 28,
                            fontWeight: FontWeight.w900,
                            color: AnsirkColors.textPrimary,
                          ),
                        ),
                        const SizedBox(height: 6),
                        Text(
                          'Sign in to your ${widget.role.label.toLowerCase()} dashboard.',
                          style: const TextStyle(
                            fontSize: 14,
                            color: AnsirkColors.textSecondary,
                          ),
                        ),
                        const SizedBox(height: 24),
                        _buildLabel('Login ID'),
                        const SizedBox(height: 8),
                        TextField(
                          controller: _loginIdController,
                          style: const TextStyle(
                            color: AnsirkColors.textPrimary,
                          ),
                          decoration: _inputDecoration(
                            _loginHint(),
                            widget.role.icon,
                          ),
                        ),
                        const SizedBox(height: 16),
                        _buildLabel('Password'),
                        const SizedBox(height: 8),
                        TextField(
                          controller: _passwordController,
                          obscureText: !_passwordVisible,
                          style: const TextStyle(
                            color: AnsirkColors.textPrimary,
                          ),
                          decoration:
                              _inputDecoration(
                                'Default password is login ID',
                                Icons.lock_outline_rounded,
                              ).copyWith(
                                suffixIcon: IconButton(
                                  tooltip: _passwordVisible
                                      ? 'Hide password'
                                      : 'Show password',
                                  icon: Icon(
                                    _passwordVisible
                                        ? Icons.visibility_off_outlined
                                        : Icons.visibility_outlined,
                                    color: AnsirkColors.textMuted,
                                  ),
                                  onPressed: () => setState(
                                    () => _passwordVisible = !_passwordVisible,
                                  ),
                                ),
                              ),
                        ),
                        if (_error != null) ...[
                          const SizedBox(height: 12),
                          Text(
                            _error!,
                            style: const TextStyle(
                              color: AnsirkColors.danger,
                              fontSize: 13,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                        const SizedBox(height: 18),
                        SizedBox(
                          width: double.infinity,
                          child: FilledButton.icon(
                            onPressed: _loading ? null : _handleLogin,
                            icon: _loading
                                ? const SizedBox(
                                    width: 18,
                                    height: 18,
                                    child: CircularProgressIndicator(
                                      strokeWidth: 2,
                                    ),
                                  )
                                : const Icon(Icons.login_rounded),
                            label: Text(_loading ? 'Signing in' : 'Sign In'),
                          ),
                        ),
                      ],
                    ),
                  ),
                  const SizedBox(height: 18),
                  _DemoLoginList(
                    users: _demoUsers,
                    loading: _loading,
                    onSelected: _handleDemoLogin,
                  ),
                  const SizedBox(height: 16),
                  Container(
                    padding: const EdgeInsets.all(12),
                    decoration: BoxDecoration(
                      color: AnsirkColors.primaryBg,
                      borderRadius: BorderRadius.circular(12),
                      border: Border.all(
                        color: AnsirkColors.primary.withValues(alpha: 0.3),
                      ),
                    ),
                    child: const Row(
                      children: [
                        Icon(
                          Icons.info_outline_rounded,
                          color: AnsirkColors.primary,
                          size: 18,
                        ),
                        SizedBox(width: 10),
                        Expanded(
                          child: Text(
                            'Forgot password? Contact school management. Demo password matches the login ID.',
                            style: TextStyle(
                              fontSize: 12,
                              color: AnsirkColors.primary,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
    );
  }

  String _loginHint() {
    switch (widget.role) {
      case LoginRole.teacher:
        return 'Enter teacher ID, e.g. EMP001';
      case LoginRole.student:
        return 'Enter student roll/login ID, e.g. 001';
      case LoginRole.parent:
        return 'Enter parent login ID, e.g. P001';
    }
  }

  List<Map<String, dynamic>> get _demoUsers {
    final demoUsers = _users
        .where((user) => user['type'] == widget.role.type)
        .map((user) => Map<String, dynamic>.from(user))
        .toList();

    if (widget.role == LoginRole.parent) {
      for (final parent in _fallbackParentUsers) {
        final exists = demoUsers.any(
          (user) => user['loginId'] == parent['loginId'],
        );
        if (!exists) {
          demoUsers.add(Map<String, dynamic>.from(parent));
        }
      }
    }

    return demoUsers;
  }

  Map<String, dynamic>? _fallbackUser(String loginId, String password) {
    if (widget.role != LoginRole.parent) return null;

    for (final parent in _fallbackParentUsers) {
      if (parent['loginId'] == loginId && parent['password'] == password) {
        return Map<String, dynamic>.from(parent);
      }
    }

    return null;
  }

  InputDecoration _inputDecoration(String hint, IconData icon) {
    return InputDecoration(
      hintText: hint,
      prefixIcon: Icon(icon, color: AnsirkColors.textMuted, size: 20),
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 16),
    );
  }

  Widget _buildLabel(String text) {
    return Text(
      text,
      style: const TextStyle(
        fontSize: 13,
        fontWeight: FontWeight.w800,
        color: AnsirkColors.textSecondary,
      ),
    );
  }
}

class _DemoLoginList extends StatelessWidget {
  final List<Map<String, dynamic>> users;
  final bool loading;
  final ValueChanged<Map<String, dynamic>> onSelected;

  const _DemoLoginList({
    required this.users,
    required this.loading,
    required this.onSelected,
  });

  @override
  Widget build(BuildContext context) {
    if (users.isEmpty) {
      return const SizedBox.shrink();
    }

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: AnsirkColors.surface,
        borderRadius: BorderRadius.circular(16),
        border: Border.all(color: AnsirkColors.border),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Demo Logins',
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w800,
              color: AnsirkColors.textSecondary,
            ),
          ),
          const SizedBox(height: 12),
          ...users.map(
            (user) => Padding(
              padding: const EdgeInsets.only(bottom: 8),
              child: InkWell(
                onTap: loading ? null : () => onSelected(user),
                borderRadius: BorderRadius.circular(12),
                child: Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 14,
                    vertical: 12,
                  ),
                  decoration: BoxDecoration(
                    color: AnsirkColors.surfaceVariant,
                    borderRadius: BorderRadius.circular(12),
                    border: Border.all(color: AnsirkColors.border),
                  ),
                  child: Row(
                    children: [
                      CircleAvatar(
                        radius: 18,
                        backgroundColor: AnsirkColors.primaryBg,
                        child: Text(
                          user['name'].toString()[0],
                          style: const TextStyle(
                            color: AnsirkColors.primary,
                            fontWeight: FontWeight.w900,
                          ),
                        ),
                      ),
                      const SizedBox(width: 12),
                      Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              user['name'].toString(),
                              style: const TextStyle(
                                fontWeight: FontWeight.w800,
                                color: AnsirkColors.textPrimary,
                                fontSize: 14,
                              ),
                            ),
                            Text(
                              '${_roleLabel(user)} - ${user['loginId']}',
                              style: const TextStyle(
                                color: AnsirkColors.textMuted,
                                fontSize: 12,
                              ),
                            ),
                          ],
                        ),
                      ),
                      const Icon(
                        Icons.arrow_forward_ios_rounded,
                        size: 14,
                        color: AnsirkColors.textMuted,
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ),
        ],
      ),
    );
  }

  String _roleLabel(Map<String, dynamic> user) {
    final type = user['type'];
    if (type == 'teacher') {
      return teacherRoleLabel(teacherRoleFromJson(user['role']?.toString()));
    }
    if (type == 'parent') return 'Parent';
    return 'Student';
  }
}
