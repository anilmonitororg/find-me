import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:url_launcher/url_launcher.dart';
import '../models/chat_models.dart';
import '../services/api_service.dart';
import 'profile_screen.dart';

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

  static const int maxGroupPeople = 500;

  @override
  State<HomeScreen> createState() => _HomeScreenState();
}

class _HomeScreenState extends State<HomeScreen> {
  static final List<TextInputFormatter> _phoneFormatters = [
    FilteringTextInputFormatter.digitsOnly,
    LengthLimitingTextInputFormatter(10),
  ];
  static final List<TextInputFormatter> _pinFormatters = [
    FilteringTextInputFormatter.digitsOnly,
    LengthLimitingTextInputFormatter(4),
  ];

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
  final _creatorPinController = TextEditingController();
  final _createPinController = TextEditingController();
  bool _individualPins = false;
  bool _creatorPinVisible = false;
  bool _createPinVisible = false;
  bool _creating = false;
  String? _createError;

  final List<_MemberRowControllers> _memberRows = [
    _MemberRowControllers(),
  ];

  @override
  void dispose() {
    _openPhoneController.dispose();
    _openPinController.dispose();
    _titleController.dispose();
    _creatorNameController.dispose();
    _creatorPhoneController.dispose();
    _creatorPinController.dispose();
    _createPinController.dispose();
    for (final row in _memberRows) {
      row.dispose();
    }
    super.dispose();
  }

  void _refreshHome() {
    FocusScope.of(context).unfocus();
    setState(() {
      _openError = null;
      _suggestCreate = false;
      _restoreToken = null;
      _restorableRecord = null;
      _deletedMemberNotice = null;
      _createError = null;
    });
    ScaffoldMessenger.of(context)
      ..hideCurrentSnackBar()
      ..showSnackBar(
        const SnackBar(
          content: Text('Refreshed'),
          duration: Duration(milliseconds: 900),
        ),
      );
  }

  Future<void> _openExternalUrl(String url) async {
    await launchUrl(
      Uri.parse(url),
      mode: LaunchMode.externalApplication,
    );
  }

  Future<void> _handleOpenChat() async {
    if (_opening) return;
    FocusScope.of(context).unfocus();

    final phone = _openPhoneController.text.replaceAll(RegExp(r'\D'), '');
    final pin = _openPinController.text.replaceAll(RegExp(r'\D'), '');

    if (!RegExp(r'^\d{10}$').hasMatch(phone)) {
      setState(() {
        _openError = 'Please enter a valid 10-digit phone number.';
        _suggestCreate = false;
        _restoreToken = null;
        _restorableRecord = null;
        _deletedMemberNotice = null;
      });
      return;
    }
    if (!RegExp(r'^\d{4}$').hasMatch(pin)) {
      setState(() {
        _openError = 'Please enter a 4-digit numeric PIN.';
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
    final creatorPhone = _creatorPhoneController.text.replaceAll(RegExp(r'\D'), '');
    final pin = (_individualPins ? _creatorPinController.text : _createPinController.text)
        .replaceAll(RegExp(r'\D'), '');

    if (creatorName.isEmpty) {
      setState(() => _createError = 'Please enter the creator name.');
      return;
    }
    if (!RegExp(r'^\d{10}$').hasMatch(creatorPhone)) {
      setState(() => _createError = 'Please enter a valid 10-digit creator phone number.');
      return;
    }
    if (!RegExp(r'^\d{4}$').hasMatch(pin)) {
      setState(
        () => _createError = _individualPins
            ? 'Please enter a 4-digit PIN for the creator.'
            : 'Please set a 4-digit numeric PIN.',
      );
      return;
    }

    final drafts = <MemberDraftInput>[];
    for (var i = 0; i < _memberRows.length; i++) {
      final name = _memberRows[i].name.text.trim();
      final rawPhone = _memberRows[i].phone.text.trim();
      final phone = rawPhone.replaceAll(RegExp(r'\D'), '');
      final rowPin = _memberRows[i].pin.text.replaceAll(RegExp(r'\D'), '');
      if (name.isEmpty && rawPhone.isEmpty && (!_individualPins || rowPin.isEmpty)) {
        continue;
      }
      if (name.isEmpty) {
        setState(() => _createError = 'Please enter a name for Person #${i + 2}.');
        return;
      }
      if (!RegExp(r'^\d{10}$').hasMatch(phone)) {
        setState(() => _createError = 'Please enter a valid 10-digit phone number for $name.');
        return;
      }
      if (_individualPins && !RegExp(r'^\d{4}$').hasMatch(rowPin)) {
        setState(() => _createError = 'Please enter a 4-digit PIN for $name.');
        return;
      }
      drafts.add(MemberDraftInput(name: name, phone: phone, pin: _individualPins ? rowPin : ''));
    }

    if (1 + drafts.length > HomeScreen.maxGroupPeople) {
      setState(() => _createError = 'A group can include up to 500 people maximum.');
      return;
    }

    setState(() {
      _creating = true;
      _createError = null;
    });

    try {
      final session = await widget.api.createGroup(
        title: _titleController.text.trim(),
        creatorName: creatorName,
        creatorPhone: creatorPhone,
        pin: pin,
        individualPins: _individualPins,
        creatorPin: _individualPins ? pin : null,
        members: drafts,
      );
      if (!mounted) return;
      _createPinController.clear();
      _creatorPinController.clear();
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

  void _addPersonRow() {
    if (1 + _memberRows.length >= HomeScreen.maxGroupPeople) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Maximum 500 people can be added per group.')),
      );
      return;
    }
    setState(() {
      _memberRows.add(_MemberRowControllers());
    });
  }

  void _switchToCreateFromSuggestion() {
    setState(() {
      _tabIndex = 1;
      final openDigits = _openPhoneController.text.replaceAll(RegExp(r'\D'), '');
      if (openDigits.isNotEmpty && _creatorPhoneController.text.trim().isEmpty) {
        _creatorPhoneController.text =
            openDigits.length > 10 ? openDigits.substring(openDigits.length - 10) : openDigits;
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

  void _openProfilePage() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => const ProfileScreen(),
      ),
    );
  }

  InputDecoration _fieldDecoration({
    required String label,
    String? hint,
    IconData? icon,
    Widget? suffix,
    Color fillColor = const Color(0xFFFAFAFA),
  }) {
    return InputDecoration(
      labelText: label,
      hintText: hint,
      counterText: '',
      isDense: false,
      filled: true,
      fillColor: fillColor,
      floatingLabelBehavior: FloatingLabelBehavior.auto,
      floatingLabelAlignment: FloatingLabelAlignment.start,
      prefixIcon: icon != null ? Icon(icon, size: 19, color: const Color(0xFF64748B)) : null,
      prefixIconConstraints: const BoxConstraints(minWidth: 42, minHeight: 42),
      suffixIcon: suffix != null ? ExcludeFocus(child: suffix) : null,
      contentPadding: const EdgeInsets.symmetric(horizontal: 14, vertical: 15),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        gapPadding: 5,
        borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        gapPadding: 5,
        borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(10),
        gapPadding: 5,
        borderSide: const BorderSide(color: Color(0xFF0D9488), width: 1.5),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
          backgroundColor: Colors.white,
          surfaceTintColor: Colors.white,
          elevation: 0,
          title: InkWell(
            key: const Key('home_brand_refresh_btn'),
            borderRadius: BorderRadius.circular(10),
            onTap: _refreshHome,
            child: Padding(
              padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 2),
              child: Row(
                mainAxisSize: MainAxisSize.min,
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
            ),
          ),
          actions: [
            IconButton(
              key: const Key('home_profile_btn'),
              tooltip: 'Profile & Guide',
              onPressed: _openProfilePage,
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
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              // Pinned full-width top switcher: identical width, height, and top offset on both tabs
              Container(
                key: const Key('top_tab_switcher_bar'),
                width: double.infinity,
                padding: const EdgeInsets.fromLTRB(16, 6, 16, 10),
                decoration: const BoxDecoration(
                  color: Colors.white,
                  border: Border(
                    bottom: BorderSide(color: Color(0xFFE2E8F0)),
                  ),
                ),
                child: Container(
                  height: 44,
                  padding: const EdgeInsets.all(3),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF1F5F9),
                    borderRadius: BorderRadius.circular(10),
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
              ),
              Expanded(
                child: Align(
                  alignment: Alignment.topCenter,
                  child: SingleChildScrollView(
                    physics: const BouncingScrollPhysics(),
                    keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.manual,
                    padding: const EdgeInsets.fromLTRB(18, 18, 18, 28),
                    child: FocusTraversalGroup(
                      child: SizedBox(
                        width: double.infinity,
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (widget.bannerNotice != null) ...[
                              Container(
                                padding: const EdgeInsets.all(12),
                                margin: const EdgeInsets.only(bottom: 14),
                                decoration: BoxDecoration(
                                  color: const Color(0xFFFEFCE8),
                                  borderRadius: BorderRadius.circular(10),
                                  border: Border.all(color: const Color(0xFFFDE047)),
                                ),
                                child: Text(
                                  widget.bannerNotice!,
                                  style: const TextStyle(
                                    fontSize: 13,
                                    fontWeight: FontWeight.w600,
                                    color: Color(0xFF854D0E),
                                  ),
                                ),
                              ),
                            ],
                            _tabIndex == 0 ? _buildOpenTab() : _buildCreateTab(),
                            const SizedBox(height: 20),
                            const Divider(height: 1, color: Color(0xFFE2E8F0)),
                            const SizedBox(height: 10),
                            ExcludeFocus(child: _buildFooterLinksCard()),
                          ],
                        ),
                      ),
                    ),
                  ),
                ),
              ),
            ],
          ),
        ),
    );
  }

  Widget _buildFooterLinksCard() {
    return Padding(
      padding: const EdgeInsets.symmetric(vertical: 4),
      child: Wrap(
        alignment: WrapAlignment.center,
        crossAxisAlignment: WrapCrossAlignment.center,
        spacing: 12,
        runSpacing: 6,
        children: [
          InkWell(
            key: const Key('home_website_link'),
            borderRadius: BorderRadius.circular(8),
            onTap: () => _openExternalUrl(FindMeApiService.productionBaseUrl),
            child: const Padding(
              padding: EdgeInsets.symmetric(horizontal: 6, vertical: 4),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.language_rounded, size: 15, color: Color(0xFF0F766E)),
                  SizedBox(width: 5),
                  Text(
                    'pin2meet.xpertbite.in',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF0F766E),
                    ),
                  ),
                ],
              ),
            ),
          ),
          const Text('•', style: TextStyle(color: Color(0xFFCBD5E1))),
          InkWell(
            key: const Key('home_privacy_link'),
            borderRadius: BorderRadius.circular(8),
            onTap: () => _openExternalUrl('${FindMeApiService.productionBaseUrl}/privacy'),
            child: const Padding(
              padding: EdgeInsets.symmetric(horizontal: 6, vertical: 4),
              child: Row(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Icon(Icons.privacy_tip_outlined, size: 15, color: Color(0xFF475569)),
                  SizedBox(width: 5),
                  Text(
                    'Privacy Policy',
                    style: TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w600,
                      color: Color(0xFF334155),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ],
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
          'Enter your 10-digit phone number and 4-digit PIN.',
          style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
        ),
        const SizedBox(height: 18),
        TextField(
          key: const Key('open_phone_field'),
          controller: _openPhoneController,
          keyboardType: TextInputType.number,
          textInputAction: TextInputAction.next,
          maxLength: 10,
          inputFormatters: _phoneFormatters,
          scrollPadding: const EdgeInsets.only(bottom: 110),
          decoration: _fieldDecoration(
            label: 'Phone Number',
            hint: 'e.g. 9876543210',
            icon: Icons.phone_outlined,
          ),
        ),
        const SizedBox(height: 14),
        TextField(
          key: const Key('open_pin_field'),
          controller: _openPinController,
          keyboardType: TextInputType.number,
          textInputAction: TextInputAction.done,
          onSubmitted: (_) => _handleOpenChat(),
          obscureText: !_openPinVisible,
          maxLength: 4,
          inputFormatters: _pinFormatters,
          scrollPadding: const EdgeInsets.only(bottom: 110),
          decoration: _fieldDecoration(
            label: '4-Digit PIN',
            hint: 'e.g. 4829',
            icon: Icons.pin_outlined,
            suffix: IconButton(
              onPressed: () => setState(() => _openPinVisible = !_openPinVisible),
              icon: Icon(_openPinVisible ? Icons.visibility_off : Icons.visibility),
            ),
          ),
        ),
        if (_restorableRecord != null) ...[
          const SizedBox(height: 14),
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
          const SizedBox(height: 14),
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
          const SizedBox(height: 14),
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
        const SizedBox(height: 18),
        FilledButton(
          key: const Key('open_submit_btn'),
          onPressed: _opening ? null : _handleOpenChat,
          style: FilledButton.styleFrom(
            padding: const EdgeInsets.symmetric(vertical: 15),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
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

  Widget _buildMemberRowCard(int index) {
    final row = _memberRows[index];
    final isLastRow = index == _memberRows.length - 1;
    return Padding(
      key: ObjectKey(row),
      padding: EdgeInsets.only(bottom: isLastRow ? 4 : 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              Text(
                'Person #${index + 2}',
                style: const TextStyle(
                  fontSize: 12.5,
                  fontWeight: FontWeight.w700,
                  color: Color(0xFF475569),
                ),
              ),
              ExcludeFocus(
                child: IconButton(
                  tooltip: 'Remove',
                  visualDensity: VisualDensity.compact,
                  padding: EdgeInsets.zero,
                  constraints: const BoxConstraints(minWidth: 32, minHeight: 32),
                  onPressed: () {
                    setState(() {
                      if (_memberRows.length <= 1) {
                        row.name.clear();
                        row.phone.clear();
                        row.pin.clear();
                      } else {
                        final removed = _memberRows.removeAt(index);
                        removed.dispose();
                      }
                    });
                  },
                  icon: const Icon(Icons.delete_outline, size: 20, color: Color(0xFF94A3B8)),
                ),
              ),
            ],
          ),
          const SizedBox(height: 6),
          TextField(
            controller: row.name,
            textInputAction: TextInputAction.next,
            scrollPadding: const EdgeInsets.only(bottom: 110),
            decoration: _fieldDecoration(
              label: 'Person #${index + 2} Name',
              hint: 'Full name',
            ),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: row.phone,
            keyboardType: TextInputType.number,
            textInputAction: (isLastRow && !_individualPins)
                ? TextInputAction.done
                : TextInputAction.next,
            maxLength: 10,
            inputFormatters: _phoneFormatters,
            scrollPadding: const EdgeInsets.only(bottom: 110),
            decoration: _fieldDecoration(
              label: 'Person #${index + 2} Phone',
              hint: 'Mobile number',
            ),
          ),
          if (_individualPins) ...[
            const SizedBox(height: 10),
            TextField(
              key: Key('member_pin_$index'),
              controller: row.pin,
              keyboardType: TextInputType.number,
              textInputAction: isLastRow ? TextInputAction.done : TextInputAction.next,
              maxLength: 4,
              inputFormatters: _pinFormatters,
              scrollPadding: const EdgeInsets.only(bottom: 110),
              decoration: _fieldDecoration(
                label: 'Person #${index + 2} 4-Digit PIN *',
                hint: 'e.g. 1234',
              ),
            ),
          ],
          if (!isLastRow)
            const Padding(
              padding: EdgeInsets.symmetric(vertical: 14),
              child: Divider(height: 1, thickness: 1.2, color: Color(0xFFCBD5E1)),
            ),
        ],
      ),
    );
  }

  Widget _buildCreateTab() {
    final totalCapacityUsed = 1 + _memberRows.length;
    final canAddMore = totalCapacityUsed < HomeScreen.maxGroupPeople;

    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Text(
          'Create Group & Private Chat',
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
        ),
        const SizedBox(height: 4),
        const Text(
          'Add up to 500 people for trips, melas, or functions with a 4-digit PIN.',
          style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
        ),
        const SizedBox(height: 16),
        TextField(
          key: const Key('create_title_field'),
          controller: _titleController,
          textInputAction: TextInputAction.next,
          scrollPadding: const EdgeInsets.only(bottom: 110),
          decoration: _fieldDecoration(
            label: 'Group / Event Name',
            hint: 'Optional (e.g. Goa Trip or Mela)',
            icon: Icons.groups_outlined,
          ),
        ),
        const SizedBox(height: 12),
        ExcludeFocus(
          child: InkWell(
            borderRadius: BorderRadius.circular(10),
            onTap: () => setState(() {
              _individualPins = !_individualPins;
              _createError = null;
            }),
            child: Container(
              padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
              decoration: BoxDecoration(
                color: const Color(0xFFFAFAFA),
                borderRadius: BorderRadius.circular(10),
                border: Border.all(color: const Color(0xFFE2E8F0)),
              ),
              child: Row(
                children: [
                  Checkbox(
                    key: const Key('individual_pins_checkbox'),
                    value: _individualPins,
                    materialTapTargetSize: MaterialTapTargetSize.shrinkWrap,
                    visualDensity: VisualDensity.compact,
                    onChanged: (val) => setState(() {
                      _individualPins = val ?? false;
                      _createError = null;
                    }),
                  ),
                  const SizedBox(width: 6),
                  const Expanded(
                    child: Text(
                      'Set different 4-digit PIN for each person',
                      style: TextStyle(fontSize: 13, fontWeight: FontWeight.w600),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
        const SizedBox(height: 14),
        Container(
          padding: const EdgeInsets.fromLTRB(12, 12, 12, 14),
          decoration: BoxDecoration(
            color: const Color(0xFFFFFBEB),
            borderRadius: BorderRadius.circular(12),
            border: Border.all(color: const Color(0xFFFDE68A)),
          ),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Row(
                children: [
                  Icon(Icons.workspace_premium_outlined, size: 16, color: Color(0xFFB45309)),
                  SizedBox(width: 6),
                  Text(
                    'Creator (You)',
                    style: TextStyle(
                      fontSize: 13,
                      fontWeight: FontWeight.w700,
                      color: Color(0xFF92400E),
                    ),
                  ),
                ],
              ),
              const SizedBox(height: 12),
              TextField(
                key: const Key('creator_name_field'),
                controller: _creatorNameController,
                textInputAction: TextInputAction.next,
                scrollPadding: const EdgeInsets.only(bottom: 110),
                decoration: _fieldDecoration(
                  label: 'Creator Name *',
                  hint: 'Your full name',
                  fillColor: Colors.white,
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                key: const Key('creator_phone_field'),
                controller: _creatorPhoneController,
                keyboardType: TextInputType.number,
                textInputAction: TextInputAction.next,
                maxLength: 10,
                inputFormatters: _phoneFormatters,
                scrollPadding: const EdgeInsets.only(bottom: 110),
                decoration: _fieldDecoration(
                  label: 'Creator Phone *',
                  hint: 'Mobile number',
                  fillColor: Colors.white,
                ),
              ),
              const SizedBox(height: 10),
              if (!_individualPins)
                TextField(
                  key: const Key('create_pin_field'),
                  controller: _createPinController,
                  keyboardType: TextInputType.number,
                  textInputAction: TextInputAction.next,
                  obscureText: !_createPinVisible,
                  maxLength: 4,
                  inputFormatters: _pinFormatters,
                  scrollPadding: const EdgeInsets.only(bottom: 110),
                  decoration: _fieldDecoration(
                    label: 'Set 4-Digit PIN *',
                    hint: 'e.g. 4829',
                    icon: Icons.lock_outline,
                    fillColor: Colors.white,
                    suffix: IconButton(
                      onPressed: () => setState(() => _createPinVisible = !_createPinVisible),
                      icon: Icon(_createPinVisible ? Icons.visibility_off : Icons.visibility),
                    ),
                  ),
                )
              else
                TextField(
                  key: const Key('creator_pin_field'),
                  controller: _creatorPinController,
                  keyboardType: TextInputType.number,
                  textInputAction: TextInputAction.next,
                  obscureText: !_creatorPinVisible,
                  maxLength: 4,
                  inputFormatters: _pinFormatters,
                  scrollPadding: const EdgeInsets.only(bottom: 110),
                  decoration: _fieldDecoration(
                    label: 'Creator 4-Digit PIN *',
                    hint: 'e.g. 4829',
                    icon: Icons.lock_outline,
                    fillColor: Colors.white,
                    suffix: IconButton(
                      onPressed: () => setState(() => _creatorPinVisible = !_creatorPinVisible),
                      icon: Icon(_creatorPinVisible ? Icons.visibility_off : Icons.visibility),
                    ),
                  ),
                ),
            ],
          ),
        ),
        const SizedBox(height: 14),
        Row(
          mainAxisAlignment: MainAxisAlignment.spaceBetween,
          children: [
            Text(
              'People List ($totalCapacityUsed/${HomeScreen.maxGroupPeople})',
              style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w800),
            ),
            ExcludeFocus(
              child: TextButton.icon(
                key: const Key('add_person_btn'),
                onPressed: canAddMore ? _addPersonRow : null,
                icon: const Icon(Icons.add, size: 18),
                label: const Text('Add Person'),
              ),
            ),
          ],
        ),
        const SizedBox(height: 6),
        if (_memberRows.length <= 8)
          Column(
            children: List.generate(_memberRows.length, _buildMemberRowCard),
          )
        else
          SizedBox(
            height: 360,
            child: Scrollbar(
              thumbVisibility: true,
              child: ListView.builder(
                physics: const BouncingScrollPhysics(),
                keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.manual,
                itemCount: _memberRows.length,
                itemBuilder: (ctx, index) => _buildMemberRowCard(index),
              ),
            ),
          ),
        if (_createError != null) ...[
          const SizedBox(height: 12),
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
        const SizedBox(height: 16),
        FilledButton(
          key: const Key('create_submit_btn'),
          onPressed: _creating ? null : _handleCreateChat,
          style: FilledButton.styleFrom(
            padding: const EdgeInsets.symmetric(vertical: 15),
            shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(10)),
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
      borderRadius: BorderRadius.circular(8),
      child: InkWell(
        borderRadius: BorderRadius.circular(8),
        onTap: onTap,
        child: SizedBox(
          height: 36,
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
  final TextEditingController pin = TextEditingController();

  void dispose() {
    name.dispose();
    phone.dispose();
    pin.dispose();
  }
}
