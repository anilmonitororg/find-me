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
    required this.onServerUrlChanged,
    this.bannerNotice,
  });

  final FindMeApiService api;
  final void Function(ChatSession session) onSessionReady;
  final Future<void> Function(String newUrl) onServerUrlChanged;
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
        _openError = 'Could not reach server (${widget.api.baseUrl}). Check internet or server URL.';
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
        () => _createError = 'Could not reach server (${widget.api.baseUrl}). Check internet or server URL.',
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

  Future<void> _showServerDialog() async {
    final controller = TextEditingController(text: widget.api.baseUrl);
    final saved = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Server URL'),
        content: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Enter your deployed Vercel URL or local server address.',
              style: TextStyle(fontSize: 13),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: controller,
              keyboardType: TextInputType.url,
              decoration: const InputDecoration(
                labelText: 'Backend URL',
                hintText: 'https://finddmenew.vercel.app',
                border: OutlineInputBorder(),
              ),
            ),
          ],
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(controller.text.trim()),
            child: const Text('Save'),
          ),
        ],
      ),
    );
    controller.dispose();
    if (saved != null && saved.isNotEmpty) {
      await widget.onServerUrlChanged(saved);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Server updated to ${widget.api.baseUrl}')),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: const Color(0xFFF4F7F8),
      appBar: AppBar(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.white,
        elevation: 0.5,
        title: Row(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(9),
              child: Image.asset(
                'assets/images/logo.png',
                width: 34,
                height: 34,
                fit: BoxFit.contain,
              ),
            ),
            const SizedBox(width: 10),
            const Text(
              'Pin2Meet',
              style: TextStyle(fontWeight: FontWeight.w800, letterSpacing: -0.3),
            ),
          ],
        ),
        actions: [
          IconButton(
            tooltip: 'Server URL',
            onPressed: _showServerDialog,
            icon: const Icon(Icons.dns_outlined),
          ),
        ],
      ),
      body: SafeArea(
        child: Center(
          child: SingleChildScrollView(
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
                        borderRadius: BorderRadius.circular(12),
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
                  Card(
                    color: Colors.white,
                    elevation: 1,
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(20),
                      side: const BorderSide(color: Color(0xFFE2E8F0)),
                    ),
                    child: Padding(
                      padding: const EdgeInsets.all(18),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          SegmentedButton<int>(
                            segments: const [
                              ButtonSegment<int>(
                                value: 0,
                                icon: Icon(Icons.lock_open_rounded, size: 18),
                                label: Text('Open Chat'),
                              ),
                              ButtonSegment<int>(
                                value: 1,
                                icon: Icon(Icons.group_add_rounded, size: 18),
                                label: Text('Create'),
                              ),
                            ],
                            selected: {_tabIndex},
                            onSelectionChanged: (sel) {
                              setState(() {
                                _tabIndex = sel.first;
                                _openError = null;
                                _createError = null;
                              });
                            },
                          ),
                          const SizedBox(height: 18),
                          if (_tabIndex == 0) _buildOpenTab() else _buildCreateTab(),
                        ],
                      ),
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

  Widget _buildOpenTab() {
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'Open Your Private Chat',
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 4),
        const Text(
          'Enter any saved phone number and your 4–6 digit PIN.',
          style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
        ),
        const SizedBox(height: 16),
        TextField(
          key: const Key('open_phone_field'),
          controller: _openPhoneController,
          keyboardType: TextInputType.phone,
          decoration: InputDecoration(
            labelText: 'Phone Number',
            hintText: 'e.g. 9876543210',
            prefixIcon: const Icon(Icons.phone_outlined),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
        const SizedBox(height: 12),
        TextField(
          key: const Key('open_pin_field'),
          controller: _openPinController,
          keyboardType: TextInputType.number,
          obscureText: !_openPinVisible,
          maxLength: 6,
          inputFormatters: [FilteringTextInputFormatter.digitsOnly],
          decoration: InputDecoration(
            labelText: 'PIN (4–6 Digits)',
            counterText: '',
            prefixIcon: const Icon(Icons.pin_outlined),
            suffixIcon: IconButton(
              onPressed: () => setState(() => _openPinVisible = !_openPinVisible),
              icon: Icon(_openPinVisible ? Icons.visibility_off : Icons.visibility),
            ),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
        if (_restorableRecord != null) ...[
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFFFFBEB),
              borderRadius: BorderRadius.circular(12),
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
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFFFFBEB),
              borderRadius: BorderRadius.circular(12),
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
                    borderRadius: BorderRadius.circular(8),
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
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF1F2),
              borderRadius: BorderRadius.circular(12),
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
            padding: const EdgeInsets.symmetric(vertical: 14),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
          child: Text(
            _opening ? 'Opening...' : 'Open Chat',
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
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
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
        ),
        const SizedBox(height: 4),
        const Text(
          'Add your details, the people in your group, and a 4–6 digit PIN.',
          style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
        ),
        const SizedBox(height: 14),
        TextField(
          key: const Key('create_title_field'),
          controller: _titleController,
          decoration: InputDecoration(
            labelText: 'Group Name (optional)',
            hintText: 'e.g. Mela Group',
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
        const SizedBox(height: 12),
        Container(
          padding: const EdgeInsets.all(12),
          decoration: BoxDecoration(
            color: const Color(0xFFFFFBEB),
            borderRadius: BorderRadius.circular(12),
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
                borderRadius: BorderRadius.circular(12),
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
          decoration: InputDecoration(
            labelText: 'Set PIN (4–6 Digits) *',
            counterText: '',
            prefixIcon: const Icon(Icons.lock_outline),
            suffixIcon: IconButton(
              onPressed: () => setState(() => _createPinVisible = !_createPinVisible),
              icon: Icon(_createPinVisible ? Icons.visibility_off : Icons.visibility),
            ),
            border: OutlineInputBorder(borderRadius: BorderRadius.circular(12)),
          ),
        ),
        if (_createError != null) ...[
          const SizedBox(height: 10),
          Container(
            padding: const EdgeInsets.all(12),
            decoration: BoxDecoration(
              color: const Color(0xFFFFF1F2),
              borderRadius: BorderRadius.circular(12),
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
            padding: const EdgeInsets.symmetric(vertical: 14),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(12)),
          ),
          child: Text(
            _creating ? 'Creating...' : 'Create & Open Chat',
            style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w700),
          ),
        ),
      ],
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
