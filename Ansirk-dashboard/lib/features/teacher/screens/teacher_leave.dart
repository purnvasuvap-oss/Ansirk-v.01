import 'package:flutter/material.dart';

import '../../../core/constants/colors.dart';
import '../../../core/constants/dummy_data.dart';
import '../../../core/widgets/badge_chip.dart';
import '../../../core/widgets/custom_button.dart';
import '../../../core/widgets/section_header.dart';

class TeacherLeaveScreen extends StatefulWidget {
  final Teacher teacher;

  const TeacherLeaveScreen({super.key, required this.teacher});

  @override
  State<TeacherLeaveScreen> createState() => _TeacherLeaveScreenState();
}

class _TeacherLeaveScreenState extends State<TeacherLeaveScreen> {
  late final List<Map<String, dynamic>> _requests = DummyData.leaveRequests
      .map((item) => Map<String, dynamic>.from(item))
      .toList();
  final List<Map<String, String>> _ownLeaves = [];

  bool get _canReview {
    return widget.teacher.role == TeacherRole.classTeacher ||
        widget.teacher.role == TeacherRole.principal ||
        widget.teacher.role == TeacherRole.yearInCharge;
  }

  String _nowStr() {
    final now = DateTime.now();
    String twoDigits(int value) => value.toString().padLeft(2, '0');
    final hour = now.hour % 12 == 0 ? 12 : now.hour % 12;
    final meridiem = now.hour >= 12 ? 'PM' : 'AM';
    return '${now.year}-${twoDigits(now.month)}-${twoDigits(now.day)} '
        '${twoDigits(hour)}:${twoDigits(now.minute)} $meridiem';
  }

  void _approveRequest(Map<String, dynamic> request) {
    setState(() {
      request['status'] = 'Approved';
      request['reviewedBy'] = widget.teacher.name;
      request['reviewedAt'] = _nowStr();
      request.remove('rejectionReason');
    });
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('Leave request approved.')));
  }

  void _acknowledgeDeclaration(Map<String, dynamic> request) {
    setState(() {
      request['status'] = 'Acknowledged';
      request['reviewedBy'] = widget.teacher.name;
      request['reviewedAt'] = _nowStr();
      request['reviewNote'] = 'Declaration read and recorded';
    });
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('Declaration acknowledged.')));
  }

  void _rejectRequest(Map<String, dynamic> request, String reason) {
    setState(() {
      request['status'] = 'Rejected';
      request['reviewedBy'] = widget.teacher.name;
      request['reviewedAt'] = _nowStr();
      request['rejectionReason'] = reason;
    });
    ScaffoldMessenger.of(
      context,
    ).showSnackBar(const SnackBar(content: Text('Leave request rejected.')));
  }

  Future<void> _showRejectDialog(Map<String, dynamic> request) async {
    final reasonController = TextEditingController();
    await showDialog<void>(
      context: context,
      builder: (dialogContext) {
        return AlertDialog(
          backgroundColor: AnsirkColors.surface,
          title: const Text('Reject Leave Request'),
          content: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                request['studentName'].toString(),
                style: const TextStyle(
                  color: AnsirkColors.textPrimary,
                  fontWeight: FontWeight.w900,
                ),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: reasonController,
                minLines: 3,
                maxLines: 5,
                decoration: const InputDecoration(
                  labelText: 'Rejection reason',
                  hintText: 'Type the reason to show in the record',
                ),
              ),
            ],
          ),
          actions: [
            TextButton(
              onPressed: () => Navigator.pop(dialogContext),
              child: const Text('Cancel'),
            ),
            ElevatedButton(
              onPressed: () {
                final reason = reasonController.text.trim();
                if (reason.isEmpty) return;
                Navigator.pop(dialogContext);
                _rejectRequest(request, reason);
              },
              style: ElevatedButton.styleFrom(
                backgroundColor: AnsirkColors.danger,
                foregroundColor: Colors.white,
              ),
              child: const Text('Reject'),
            ),
          ],
        );
      },
    );
    reasonController.dispose();
  }

  void _showApplyLeaveSheet() {
    final reasonController = TextEditingController();
    final fromController = TextEditingController(text: '2026-06-17');
    final toController = TextEditingController(text: '2026-06-17');
    String selectedType = 'Casual Leave';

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
                      'Apply Teacher Leave',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w900,
                      ),
                    ),
                    const SizedBox(height: 14),
                    DropdownButtonFormField<String>(
                      initialValue: selectedType,
                      dropdownColor: AnsirkColors.surface,
                      decoration: const InputDecoration(
                        labelText: 'Leave type',
                      ),
                      items:
                          const [
                                'Casual Leave',
                                'Medical Leave',
                                'Emergency Leave',
                                'Permission',
                              ]
                              .map(
                                (item) => DropdownMenuItem(
                                  value: item,
                                  child: Text(item),
                                ),
                              )
                              .toList(),
                      onChanged: (value) => setSheetState(
                        () => selectedType = value ?? selectedType,
                      ),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: fromController,
                      decoration: const InputDecoration(labelText: 'From date'),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: toController,
                      decoration: const InputDecoration(labelText: 'To date'),
                    ),
                    const SizedBox(height: 12),
                    TextField(
                      controller: reasonController,
                      minLines: 3,
                      maxLines: 5,
                      decoration: const InputDecoration(labelText: 'Reason'),
                    ),
                    const SizedBox(height: 16),
                    SizedBox(
                      width: double.infinity,
                      child: CustomButton(
                        label: 'Submit Leave',
                        icon: Icons.send_outlined,
                        onPressed: () {
                          if (reasonController.text.trim().isEmpty) return;
                          setState(() {
                            _ownLeaves.insert(0, {
                              'type': selectedType,
                              'from': fromController.text.trim(),
                              'to': toController.text.trim(),
                              'reason': reasonController.text.trim(),
                              'status': 'Pending',
                            });
                          });
                          Navigator.pop(context);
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

  @override
  Widget build(BuildContext context) {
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
                    title: 'Leave',
                    subtitle:
                        'Review student leave and apply for faculty leave',
                  ),
                ),
                CustomButton(
                  label: 'Apply',
                  icon: Icons.add_rounded,
                  onPressed: _showApplyLeaveSheet,
                ),
              ],
            ),
            const SizedBox(height: 14),
            const Text(
              'Student Leave Requests',
              style: TextStyle(
                color: AnsirkColors.textPrimary,
                fontWeight: FontWeight.w900,
                fontSize: 16,
              ),
            ),
            const SizedBox(height: 10),
            if (!_canReview)
              Container(
                width: double.infinity,
                margin: const EdgeInsets.only(bottom: 12),
                padding: const EdgeInsets.all(12),
                decoration: BoxDecoration(
                  color: AnsirkColors.infoBg,
                  borderRadius: BorderRadius.circular(12),
                  border: Border.all(
                    color: AnsirkColors.info.withValues(alpha: 0.25),
                  ),
                ),
                child: const Text(
                  'This login can view leave requests. Class teachers and school heads can approve or reject.',
                  style: TextStyle(
                    color: AnsirkColors.info,
                    fontSize: 12,
                    fontWeight: FontWeight.w700,
                  ),
                ),
              ),
            ..._requests.map(
              (request) => _StudentLeaveCard(
                request: request,
                canReview: _canReview,
                onApprove: () => _approveRequest(request),
                onReject: () => _showRejectDialog(request),
                onAcknowledge: () => _acknowledgeDeclaration(request),
              ),
            ),
            const SizedBox(height: 18),
            const Text(
              'My Leave Applications',
              style: TextStyle(
                color: AnsirkColors.textPrimary,
                fontWeight: FontWeight.w900,
                fontSize: 16,
              ),
            ),
            const SizedBox(height: 10),
            if (_ownLeaves.isEmpty)
              Container(
                width: double.infinity,
                padding: const EdgeInsets.all(16),
                decoration: BoxDecoration(
                  color: AnsirkColors.surface,
                  borderRadius: BorderRadius.circular(16),
                  border: Border.all(color: AnsirkColors.border),
                ),
                child: const Text(
                  'No teacher leave applications submitted yet.',
                  style: TextStyle(color: AnsirkColors.textSecondary),
                ),
              )
            else
              ..._ownLeaves.map((leave) => _OwnLeaveCard(leave: leave)),
            const SizedBox(height: 80),
          ],
        ),
      ),
    );
  }
}

class _StudentLeaveCard extends StatelessWidget {
  final Map<String, dynamic> request;
  final bool canReview;
  final VoidCallback onApprove;
  final VoidCallback onReject;
  final VoidCallback onAcknowledge;

  const _StudentLeaveCard({
    required this.request,
    required this.canReview,
    required this.onApprove,
    required this.onReject,
    required this.onAcknowledge,
  });

  @override
  Widget build(BuildContext context) {
    final status = request['status'].toString();
    final type = request['type'].toString();
    final isPending = status == 'Pending';
    final isDeclaration = type == 'Declaration';
    final reviewedBy = request['reviewedBy']?.toString() ?? '';
    final reviewedAt = request['reviewedAt']?.toString() ?? '';
    final rejectionReason = request['rejectionReason']?.toString() ?? '';
    final reviewNote = request['reviewNote']?.toString() ?? '';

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
            children: [
              Expanded(
                child: Text(
                  request['studentName'].toString(),
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                    fontSize: 16,
                  ),
                ),
              ),
              BadgeChip(label: status),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            'Class ${request['class']} - Roll ${request['rollNumber']} - ${request['fromDate']} to ${request['toDate']}',
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
          const SizedBox(height: 8),
          Text(
            request['reason'].toString(),
            style: const TextStyle(
              color: AnsirkColors.textSecondary,
              fontSize: 13,
            ),
          ),
          const SizedBox(height: 12),
          Wrap(
            spacing: 8,
            runSpacing: 8,
            children: [
              BadgeChip(
                label: type,
                color: type == 'Urgent'
                    ? AnsirkColors.warning
                    : type == 'Declaration'
                    ? AnsirkColors.success
                    : AnsirkColors.info,
              ),
              BadgeChip(
                label: 'Applied ${request['appliedOn']}',
                color: AnsirkColors.primary,
                icon: Icons.event_note_outlined,
              ),
              BadgeChip(
                label: request['parentContact'].toString(),
                color: AnsirkColors.violet,
                icon: Icons.phone_outlined,
              ),
            ],
          ),
          if (!isPending) ...[
            const SizedBox(height: 12),
            Container(
              width: double.infinity,
              padding: const EdgeInsets.all(12),
              decoration: BoxDecoration(
                color: AnsirkColors.surfaceVariant,
                borderRadius: BorderRadius.circular(12),
                border: Border.all(color: AnsirkColors.border),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    status == 'Rejected'
                        ? 'Rejected reason'
                        : status == 'Acknowledged'
                        ? 'Declaration record'
                        : 'Approval record',
                    style: const TextStyle(
                      color: AnsirkColors.textPrimary,
                      fontSize: 12,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  if (reviewedBy.isNotEmpty || reviewedAt.isNotEmpty) ...[
                    const SizedBox(height: 4),
                    Text(
                      [
                        if (reviewedBy.isNotEmpty) 'By $reviewedBy',
                        if (reviewedAt.isNotEmpty) reviewedAt,
                      ].join(' - '),
                      style: const TextStyle(
                        color: AnsirkColors.textMuted,
                        fontSize: 12,
                      ),
                    ),
                  ],
                  if (rejectionReason.isNotEmpty || reviewNote.isNotEmpty) ...[
                    const SizedBox(height: 8),
                    Text(
                      rejectionReason.isNotEmpty ? rejectionReason : reviewNote,
                      style: const TextStyle(
                        color: AnsirkColors.textSecondary,
                        fontSize: 13,
                      ),
                    ),
                  ],
                ],
              ),
            ),
          ],
          if (canReview && isPending) ...[
            const SizedBox(height: 14),
            if (isDeclaration)
              SizedBox(
                width: double.infinity,
                child: CustomButton(
                  label: 'Acknowledge Declaration',
                  icon: Icons.fact_check_outlined,
                  onPressed: onAcknowledge,
                  color: AnsirkColors.success,
                ),
              )
            else
              Row(
                children: [
                  Expanded(
                    child: CustomButton(
                      label: 'Approve',
                      icon: Icons.check_rounded,
                      onPressed: onApprove,
                      color: AnsirkColors.success,
                    ),
                  ),
                  const SizedBox(width: 10),
                  Expanded(
                    child: CustomButton(
                      label: 'Reject',
                      icon: Icons.close_rounded,
                      onPressed: onReject,
                      color: AnsirkColors.danger,
                      outlined: true,
                    ),
                  ),
                ],
              ),
          ],
        ],
      ),
    );
  }
}

class _OwnLeaveCard extends StatelessWidget {
  final Map<String, String> leave;

  const _OwnLeaveCard({required this.leave});

  @override
  Widget build(BuildContext context) {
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
            children: [
              Expanded(
                child: Text(
                  leave['type'] ?? '-',
                  style: const TextStyle(
                    color: AnsirkColors.textPrimary,
                    fontWeight: FontWeight.w900,
                  ),
                ),
              ),
              BadgeChip(label: leave['status'] ?? 'Pending'),
            ],
          ),
          const SizedBox(height: 6),
          Text(
            '${leave['from']} to ${leave['to']}',
            style: const TextStyle(color: AnsirkColors.textMuted, fontSize: 12),
          ),
          const SizedBox(height: 8),
          Text(
            leave['reason'] ?? '-',
            style: const TextStyle(
              color: AnsirkColors.textSecondary,
              fontSize: 13,
            ),
          ),
        ],
      ),
    );
  }
}
