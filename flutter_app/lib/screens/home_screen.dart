import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import '../models/chat_models.dart';
import '../services/api_service.dart';

class HomeScreen extends StatefulWidget {
  const HomeScreen({
    super.key,
    required this.api,
    required this.onSessionReady,
    this.bannerNotice,
  });

  final FindMeApiService api;
  final void Function(ChatSession session) onSessionReady;
  final String? bannerNotice;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  int _tabIndex = 0; // 0 = Open Chat, 1 = Create

  // Open Chat state
  final _openPhoneController = TextEditingController();
  final _openPinController = TextEditingController();
  bool _openPinVisible = false;
  bool _opening = false;
  bool _restoringDeleted = false;
  String? _openError;
  bool _suggestCreate = false;
  String? _restoreToken;
  RestorableRecord? _restorableRecord;
  RestorableRecord? _deletedMemberNotice;

  // Create state
  final _titleController = TextEditingController();
  final _creatorNameController = TextEditingController();
  final _creatorPhoneController = TextEditingController();
  final _createPinController = TextEditingController();
  bool _createPinVisible = false;
  bool _creating = false;
  String? _createError;

  final List<_MemberRowControllers> _memberRows = [
    _MemberRowControllers(),
    _MemberRowControllers(),
  ];

  @override
  void dispose() {
    _openPhoneController.dispose();
    _openPinController.dispose();
    _titleController.dispose();
    _creatorNameController.dispose();
    _creatorPhoneController.dispose();
    _createPinController.dispose();
    for (final row in _memberRows) {
      row.dispose();
    }
    super.dispose();
  }

  Future<void> _handleOpenChat() async {
    if (_opening) return;
    FocusScope.of(context).unfocus();

    final phone = _openPhoneController.text.trim();
    final pin = _openPinController.text.trim();

    if (phone.isEmpty) {
      setState(() {
        _openError = 'Please enter your phone number.';
        _suggestCreate = false;
        _restoreToken = null;
        _restorableRecord = null;
        _deletedMemberNotice = null;
      });
      return;
    }
    if (!RegExp(r'^\d{4,6}$').hasMatch(pin)) {
      setState(() {
        _openError = 'PIN must be 4 to 6 numeric digits.';
        _suggestCreate = false;
        _restoreToken = null;
        _restorableRecord = null;
        _deletedMemberNotice = null;
      });
      return;
    }

    setState(() {
      _opening = true;
      _openError = null;
      _suggestCreate = false;
      _restoreToken = null;
      _restorableRecord = null;
      _deletedMemberNotice = null;
    });

    try {
      final session = await widget.api.loginWithPhonePin(phone: phone, pin: pin);
      if (!mounted) return;
      _openPinController.clear();
      widget.onSessionReady(session);
    } on ApiException catch (e) {
      if (!mounted) return;
      if (e.canRestore && e.restoreToken != null && e.restorableRecord != null) {
        setState(() {
          _restoreToken = e.restoreToken;
          _restorableRecord = e.restorableRecord;
          _deletedMemberNotice = null;
          _openError = null;
          _suggestCreate = true;
        });
      } else if (e.code == 'DELETED_MEMBER_NOTICE' && e.restorableRecord != null) {
        setState(() {
          _deletedMemberNotice = e.restorableRecord;
          _restoreToken = null;
          _restorableRecord = null;
          _openError = null;
          _suggestCreate = true;
        });
      } else {
        setState(() {
          _openError = e.message;
          _suggestCreate = e.suggestCreate;
          _restoreToken = null;
          _restorableRecord = null;
          _deletedMemberNotice = null;
        });
      }
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _openError = 'Connection issue. Please check your internet and try again.';
        _suggestCreate = false;
        _restoreToken = null;
        _restorableRecord = null;
        _deletedMemberNotice = null;
      });
    } finally {
      if (mounted) setState(() => _opening = false);
    }
  }

  Future<void> _handleRestoreDeletedChat() async {
    final token = _restoreToken;
    if (token == null || _restoringDeleted) return;

    setState(() => _restoringDeleted = true);
    try {
      final session = await widget.api.restoreDeletedChat(token);
      if (!mounted) return;
      _openPinController.clear();
      setState(() {
        _restoreToken = null;
        _restorableRecord = null;
      });
      widget.onSessionReady(session);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() {
        _restoreToken = null;
        _restorableRecord = null;
        _openError = e.message;
        _suggestCreate = e.suggestCreate;
      });
    } catch (_) {
      if (!mounted) return;
      setState(() {
        _openError = 'Could not restore chat. Please try again.';
      });
    } finally {
      if (mounted) setState(() => _restoringDeleted = false);
    }
  }

  Future<void> _handleCreateChat() async {
    if (_creating) return;
    FocusScope.of(context).unfocus();

    final creatorName = _creatorNameController.text.trim();
    final creatorPhone = _creatorPhoneController.text.trim();
    final pin = _createPinController.text.trim();

    if (creatorName.isEmpty || creatorPhone.isEmpty) {
      setState(() => _createError = 'Please enter your name and phone number.');
      return;
    }
    if (!RegExp(r'^\d{4,6}$').hasMatch(pin)) {
      setState(() => _createError = 'Set a numeric PIN between 4 and 6 digits.');
      return;
    }

    setState(() {
      _creating = true;
      _createError = null;
    });

    try {
      final drafts = _memberRows
          .map((r) => MemberDraftInput(
                name: r.name.text,
                phone: r.phone.text,
              ))
          .toList();

      final session = await widget.api.createGroup(
        title: _titleController.text.trim(),
        creatorName: creatorName,
        creatorPhone: creatorPhone,
        pin: pin,
        members: drafts,
      );
      if (!mounted) return;
      _createPinController.clear();
      widget.onSessionReady(session);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _createError = e.message);
    } catch (_) {
      if (!mounted) return;
      setState(
        () => _createError = 'Connection issue. Please check your internet and try again.',
      );
    } finally {
      if (mounted) setState(() => _creating = false);
    }
  }

  void _switchToCreateFromSuggestion() {
    setState(() {
      _tabIndex = 1;
      if (_openPhoneController.text.trim().isNotEmpty &&
          _creatorPhoneController.text.trim().isEmpty) {
        _creatorPhoneController.text = _openPhoneController.text.trim();
      }
      _openError = null;
      _suggestCreate = false;
      _restoreToken = null;
      _restorableRecord = null;
      _deletedMemberNotice = null;
    });
  }

  Future<void> _callCreatorPhone(String phone) async {
    final cleaned = phone.replaceAll(RegExp(r'[^\d+]'), '');
    await launchUrl(Uri(scheme: 'tel', path: cleaned));
  }

  void _showProfileSheet() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: Colors.white,
      builder: (ctx) {
        return SafeArea(
          child: SingleChildScrollView(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Row(
                  children: [
                    ClipRRect(
                      borderRadius: BorderRadius.circular(12),
                      child: Image.asset(
                        'assets/images/logo.png',
                        width: 44,
                        height: 44,
                        fit: BoxFit.contain,
                      ),
                    ),
                    const SizedBox(width: 12),
                    const Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Pin2Meet Profile',
                            style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                          ),
                          Text(
                            'No login required — enter phone + PIN anytime',
                            style: TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                _infoTile(
                  icon: Icons.group_add_outlined,
                  title: 'Make a Squad in Seconds',
                  subtitle: 'Save trip, mela, or event contacts with a 4–6 digit PIN.',
                ),
                const SizedBox(height: 10),
                _infoTile(
                  icon: Icons.phone_forwarded_outlined,
                  title: 'Join From Any Phone',
                  subtitle: 'Enter any saved phone number + PIN to call or chat live.',
                ),
                const SizedBox(height: 10),
                _infoTile(
                  icon: Icons.restore_from_trash_outlined,
                  title: '30-Day Creator Restore',
                  subtitle: 'Creators can restore deleted chats for 30 days using their PIN.',
                ),
                const SizedBox(height: 10),
                Wrap(
                  spacing: 8,
                  runSpacing: 8,
                  children: [
                    ActionChip(
                      avatar: const Icon(
                        Icons.privacy_tip_outlined,
                        size: 16,
                        color: Color(0xFF0F766E),
                      ),
                      label: const Text(
                        'Privacy Policy',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                      ),
                      visualDensity: VisualDensity.compact,
                      backgroundColor: const Color(0xFFF0FDFA),
                      side: const BorderSide(color: Color(0xFF99F6E4)),
                      onPressed: () => launchUrl(
                        Uri.parse('${FindMeApiService.productionBaseUrl}/privacy-policy'),
                        mode: LaunchMode.externalApplication,
                      ),
                    ),
                    ActionChip(
                      avatar: const Icon(
                        Icons.mail_outline_rounded,
                        size: 16,
                        color: Color(0xFF0F766E),
                      ),
                      label: const Text(
                        'anilarangi6@gmail.com',
                        style: TextStyle(fontSize: 12, fontWeight: FontWeight.w600),
                      ),
                      visualDensity: VisualDensity.compact,
                      backgroundColor: const Color(0xFFF8FAFC),
                      side: const BorderSide(color: Color(0xFFE2E8F0)),
                      onPressed: () => launchUrl(
                        Uri(
                          scheme: 'mailto',
                          path: 'anilarangi6@gmail.com',
                          queryParameters: {'subject': 'Pin2Meet App Support'},
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                FilledButton(
                  onPressed: () => Navigator.of(ctx).pop(),
                  child: const Text('Got It'),
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _infoTile({
    required IconData icon,
    required String title,
    required String subtitle,
  }) {
    return Container(
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Row(
        children: [
          Container(
            height: 36,
            width: 36,
            decoration: BoxDecoration(
              color: const Color(0xFFCCFBF1),
              borderRadius: BorderRadius.circular(10),
            ),
            child: Icon(icon, color: const Color(0xFF0F766E), size: 20),
          ),
          const SizedBox(width: 12),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  title,
                  style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
                ),
                const SizedBox(height: 2),
                Text(
                  subtitle,
                  style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  InputDecoration _fieldDecoration({
    required String label,
    String? hint,
    IconData? icon,
    Widget? suffix,
  }) {
    return InputDecoration(
      labelText: label,
      hintText: hint,
      counterText: '',
      filled: true,
      fillColor: const Color(0xFFF8FAFC),
      prefixIcon: icon != null ? Icon(icon, size: 20) : null,
      suffixIcon: suffix,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 14),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: const BorderSide(color: Color(0xFF0D9488), width: 1.6),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return GestureDetector(
      onTap: () => FocusScope.of(context).unfocus(),
      child: Scaffold(
        backgroundColor: const Color(0xFFF1F5F9),
        appBar: AppBar(
          backgroundColor: Colors.white,
          surfaceTintColor: Colors.white,
          elevation: 0.5,
          title: Row(
            children: [
              ClipRRect(
                borderRadius: BorderRadius.circular(10),
                child: Image.asset(
                  'assets/images/logo.png',
                  width: 34,
                  height: 34,
                  fit: BoxFit.contain,
                ),
              ),
              const SizedBox(width: 10),
              const Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Pin2Meet',
                    style: TextStyle(
                      fontSize: 18,
                      fontWeight: FontWeight.w800,
                      letterSpacing: -0.3,
                    ),
                  ),
                  Text(
                    'Trips • Melas • Functions',
                    style: TextStyle(fontSize: 11, color: Color(0xFF64748B)),
                  ),
                ],
              ),
            ],
          ),
          actions: [
            IconButton(
              key: const Key('home_profile_btn'),
              tooltip: 'Profile & Guide',
              onPressed: _showProfileSheet,
              icon: const Icon(
                Icons.account_circle_outlined,
                size: 27,
                color: Color(0xFF0F766E),
              ),
            ),
            const SizedBox(width: 4),
          ],
        ),
        body: SafeArea(
          child: Center(
            child: SingleChildScrollView(
              physics: const BouncingScrollPhysics(),
              keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
              padding: const EdgeInsets.all(16),
              child: ConstrainedBox(
                constraints: const BoxConstraints(maxWidth: 480),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    if (widget.bannerNotice != null) ...[
                      Container(
                        padding: const EdgeInsets.all(12),
                        margin: const EdgeInsets.only(bottom: 12),
                        decoration: BoxDecoration(
                          color: const Color(0xFFFEF3C7),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(color: const Color(0xFFFCD34D)),
                        ),
                        child: Text(
                          widget.bannerNotice!,
                          style: const TextStyle(
                            fontSize: 13,
                            fontWeight: FontWeight.w600,
                            color: Color(0xFF92400E),
                          ),
                        ),
                      ),
                    ],
                    Container(
                      decoration: BoxDecoration(
                        color: Colors.white,
                        borderRadius: BorderRadius.circular(24),
                        border: Border.all(color: const Color(0xFFE2E8F0)),
                        boxShadow: const [
                          BoxShadow(
                            color: Color(0x0D0F172A),
                            blurRadius: 20,
                            offset: Offset(0, 8),
                          ),
                        ],
                      ),
                      padding: const EdgeInsets.all(18),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Container(
                            padding: const EdgeInsets.all(4),
                            decoration: BoxDecoration(
                              color: const Color(0xFFF1F5F9),
                              borderRadius: BorderRadius.circular(16),
                            ),
                            child: Row(
                              children: [
                                Expanded(
                                  child: _SegmentButton(
                                    label: 'Open Chat',
                                    icon: Icons.lock_open_rounded,
                                    selected: _tabIndex == 0,
                                    onTap: () => setState(() {
                                      _tabIndex = 0;
                                      _createError = null;
                                    }),
                                  ),
                                ),
                                const SizedBox(width: 4),
                                Expanded(
                                  child: _SegmentButton(
                                    label: 'Create',
                                    icon: Icons.group_add_rounded,
                                    selected: _tabIndex == 1,
                                    onTap: () => setState(() {
                                      _tabIndex = 1;
                                      _openError = null;
                                    }),
                                  ),
                                ),
                              ],
                            ),
                          ),
                          const SizedBox(height: 18),
                          AnimatedSwitcher(
                            duration: const Duration(milliseconds: 200),
                            switchInCurve: Curves.easeOut,
                            switchOutCurve: Curves.easeIn,
                            child: _tabIndex == 0
                                ? KeyedSubtree(
                                    key: const ValueKey('open_tab'),
                                    child: _buildOpenTab(),
                                  )
                                : KeyedSubtree(
                                    key: const ValueKey('create_tab'),
                                    child: _buildCreateTab(),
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
      ),
    );
  }

  Widget _buildOpenTab() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'Open Your Private Chat',
          style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 4),
        const Text(
          'Enter any registered phone number and your 4–6 digit PIN.',
          style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
        ),
        const SizedBox(height: 16),
        TextField(
          key: const Key('open_phone_field'),
          controller: _openPhoneController,
          keyboardType: TextInputType.phone,
          textInputAction: TextInputAction.next,
          decoration: _fieldDecoration(
            label: 'Phone Number',
            hint: 'e.g. 9876543210',
            icon: Icons.phone_outlined,
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          key: const Key('open_pin_field'),
          controller: _openPinController,
          keyboardType: TextInputType.number,
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _handleOpenChat(),
          obscureText: !_openPinVisible,
          maxLength: 6,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
          decoration: _fieldDecoration(
            label: 'PIN (4–6 Digits)',
            icon: Icons.pin_outlined,
            suffix: IconButton(
              onPressed: () => setState(() => _openPinVisible = !_openPinVisible),
              icon: Icon(_openPinVisible ? Icons.visibility_off : Icons.visibility),
            ),
          ),
        ),
        if (_restorableRecord != null) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFFFFFBEB),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: const Color(0xFFFCD34D)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Found Deleted Record: "${_restorableRecord!.title}" (${_restorableRecord!.code})',
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF92400E),
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  '${_restorableRecord!.daysLeft} ${_restorableRecord!.daysLeft == 1 ? "day" : "days"} left in your 30-day restore window (${_restorableRecord!.memberCount} people).',
                  style: const TextStyle(fontSize: 12, color: Color(0xFFB45309)),
                ),
                const SizedBox(height: 10),
                FilledButton.icon(
                  key: const Key('restore_submit_btn'),
                  onPressed: _restoringDeleted ? null : _handleRestoreDeletedChat,
                  icon: const Icon(Icons.restore_from_trash_rounded, size: 18),
                  label: Text(
                    _restoringDeleted ? 'Restoring...' : 'Restore & Open Chat',
                  ),
                ),
              ],
            ),
          ),
        ],
        if (_deletedMemberNotice != null) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFFFFFBEB),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: const Color(0xFFFCD34D)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  'Chat Deleted: "${_deletedMemberNotice!.title}" (${_deletedMemberNotice!.code})',
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w800,
                    color: Color(0xFF92400E),
                  ),
                ),
                const SizedBox(height: 4),
                Text(
                  'Only the creator can restore this chat (${_deletedMemberNotice!.daysLeft} ${_deletedMemberNotice!.daysLeft == 1 ? "day" : "days"} left).',
                  style: const TextStyle(fontSize: 12, color: Color(0xFFB45309)),
                ),
                const SizedBox(height: 8),
                Container(
                  padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
                  decoration: BoxDecoration(
                    color: Colors.white,
                    borderRadius: BorderRadius.circular(10),
                    border: Border.all(color: const Color(0xFFFDE68A)),
                  ),
                  child: Text(
                    'Creator: ${_deletedMemberNotice!.creatorName} (${_deletedMemberNotice!.creatorPhone})',
                    style: const TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF0F172A),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                FilledButton.icon(
                  key: const Key('call_creator_btn'),
                  onPressed: () => _callCreatorPhone(_deletedMemberNotice!.creatorPhone),
                  icon: const Icon(Icons.call, size: 18),
                  label: Text('Call Creator (${_deletedMemberNotice!.creatorName})'),
                ),
                const SizedBox(height: 6),
                OutlinedButton.icon(
                  onPressed: _switchToCreateFromSuggestion,
                  icon: const Icon(Icons.add_circle_outline, size: 18),
                  label: const Text('Create New Record'),
                ),
              ],
            ),
          ),
        ],
        if (_openError != null) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF1F2),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: const Color(0xFFFECDD3)),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Text(
                  _openError!,
                  style: const TextStyle(
                    fontSize: 13,
                    fontWeight: FontWeight.w600,
                    color: Color(0xFFBE123C),
                  ),
                ),
                if (_suggestCreate) ...[
                  const SizedBox(height: 10),
                  FilledButton.icon(
                    onPressed: _switchToCreateFromSuggestion,
                    icon: const Icon(Icons.add_circle_outline, size: 18),
                    label: const Text('Create New Record'),
                  ),
                ],
              ],
            ),
          ),
        ],
        const SizedBox(height: 16),
        FilledButton(
          key: const Key('open_submit_btn'),
          onPressed: _opening ? null : _handleOpenChat,
          style: FilledButton.styleFrom(
            padding: const EdgeInsets.symmetric(vertical: 15),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
          child: _opening
              ? const SizedBox(
                  height: 20,
                  width: 20,
                  child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white),
                )
              : const Text(
                  'Open Chat',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                ),
        ),
      ],
    );
  }

  Widget _buildCreateTab() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'Create Group & Private Chat',
          style: TextStyle(fontSize: 19, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 4),
        const Text(
          'Make a team for trips, melas, or functions with a 4–6 digit PIN.',
          style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
        ),
        const SizedBox(height: 14),
        TextField(
          key: const Key('create_title_field'),
          controller: _titleController,
          decoration: _fieldDecoration(
            label: 'Group / Trip / Event Name (optional)',
            hint: 'e.g. Goa Trip or Mela Squad',
            icon: Icons.groups_outlined,
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: const Color(0xFFFFFBEB),
            borderRadius: BorderRadius.circular(14),
            border: Border.all(color: const Color(0xFFFDE68A)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Creator (You)',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF92400E),
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                key: const Key('creator_name_field'),
                controller: _creatorNameController,
                decoration: const InputDecoration(
                  labelText: 'Creator Name *',
                  filled: true,
                  fillColor: Colors.white,
                  border: OutlineInputBorder(),
                ),
              ),
              const SizedBox(height: 8),
              TextField(
                key: const Key('creator_phone_field'),
                controller: _creatorPhoneController,
                keyboardType: TextInputType.phone,
                decoration: const InputDecoration(
                  labelText: 'Creator Phone *',
                  filled: true,
                  fillColor: Colors.white,
                  border: OutlineInputBorder(),
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            const Text(
              'People List',
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800),
            ),
            TextButton.icon(
              onPressed: () {
                setState(() => _memberRows.add(_MemberRowControllers()));
              },
              icon: const Icon(Icons.add, size: 18),
              label: const Text('Add Person'),
            ),
          ],
        ),
        const SizedBox(height: 4),
        ...List.generate(_memberRows.length, (index) {
          final row = _memberRows[index];
          return Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: Container(
              padding: const EdgeInsets.all(10),
              decoration: BoxDecoration(
                color: const Color(0xFFF8FAFC),
                borderRadius: BorderRadius.circular(14),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: Column(
                      children: [
                        TextField(
                          controller: row.name,
                          decoration: InputDecoration(
                            labelText: 'Person #${index + 2} Name',
                            isDense: true,
                            filled: true,
                            fillColor: Colors.white,
                            border: const OutlineInputBorder(),
                          ),
                        ),
                        const SizedBox(height: 6),
                        TextField(
                          controller: row.phone,
                          keyboardType: TextInputType.phone,
                          decoration: InputDecoration(
                            labelText: 'Person #${index + 2} Phone',
                            isDense: true,
                            filled: true,
                            fillColor: Colors.white,
                            border: const OutlineInputBorder(),
                          ),
                        ),
                      ],
                    ),
                  ),
                  IconButton(
                    tooltip: 'Remove',
                    onPressed: () {
                      setState(() {
                        if (_memberRows.length <= 1) {
                          row.name.clear();
                          row.phone.clear();
                        } else {
                          final removed = _memberRows.removeAt(index);
                          removed.dispose();
                        }
                      });
                    },
                    icon: const Icon(Icons.delete_outline, color: Color(0xFF94A3B8)),
                  ),
                ],
              ),
            ),
          );
        }),
        const SizedBox(height: 8),
        TextField(
          key: const Key('create_pin_field'),
          controller: _createPinController,
          keyboardType: TextInputType.number,
          obscureText: !_createPinVisible,
          maxLength: 6,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
          decoration: _fieldDecoration(
            label: 'Set PIN (4–6 Digits) *',
            icon: Icons.lock_outline,
            suffix: IconButton(
              onPressed: () => setState(() => _createPinVisible = !_createPinVisible),
              icon: Icon(_createPinVisible ? Icons.visibility_off : Icons.visibility),
            ),
          ),
        ),
        if (_createError != null) ...[
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF1F2),
              borderRadius: BorderRadius.circular(14),
              border: Border.all(color: const Color(0xFFFECDD3)),
            ),
            child: Text(
              _createError!,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w600,
                color: Color(0xFFBE123C),
              ),
            ),
          ),
        ],
        const SizedBox(height: 14),
        FilledButton(
          key: const Key('create_submit_btn'),
          onPressed: _creating ? null : _handleCreateChat,
          style: FilledButton.styleFrom(
            padding: const EdgeInsets.symmetric(vertical: 15),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
          ),
          child: _creating
              ? const SizedBox(
                  height: 20,
                  width: 20,
                  child: CircularProgressIndicator(strokeWidth: 2.4, color: Colors.white),
                )
              : const Text(
                  'Create & Open Chat',
                  style: TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
                ),
        ),
      ],
    );
  }
}

class _SegmentButton extends StatelessWidget {
  const _SegmentButton({
    required this.label,
    required this.icon,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final IconData icon;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return Material(
      color: selected ? Colors.white : Colors.transparent,
      borderRadius: BorderRadius.circular(12),
      elevation: selected ? 1 : 0,
      shadowColor: const Color(0x140F172A),
      child: InkWell(
        borderRadius: BorderRadius.circular(12),
        onTap: onTap,
        child: Padding(
          padding: const EdgeInsets.symmetric(vertical: 11, horizontal: 10),
          child: Row(
            mainAxisAlignment: MainAxisAlignment.center,
            children: [
              Icon(
                icon,
                size: 18,
                color: selected ? const Color(0xFF0F766E) : const Color(0xFF64748B),
              ),
              const SizedBox(width: 6),
              Text(
                label,
                style: TextStyle(
                  fontSize: 13.5,
                  fontWeight: FontWeight.w700,
                  color: selected ? const Color(0xFF0F766E) : const Color(0xFF475569),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _MemberRowControllers {
  final TextEditingController name = TextEditingController();
  final TextEditingController phone = TextEditingController();

  void dispose() {
    name.dispose();
    phone.dispose();
  }
}
