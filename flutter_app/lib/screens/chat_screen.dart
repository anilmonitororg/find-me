import 'dart:async';
import 'dart:math' as math;
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:image_picker/image_picker.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;
import 'package:url_launcher/url_launcher.dart';
import '../models/chat_models.dart';
import '../services/api_service.dart';
import 'contacts_screen.dart';
import 'profile_screen.dart';

class ChatScreen extends StatefulWidget {
  const ChatScreen({
    super.key,
    required this.api,
    required this.session,
    required this.onExit,
    this.enableRealtime = true,
  });

  final FindMeApiService api;
  final ChatSession session;
  final void Function({String? notice}) onExit;
  final bool enableRealtime;

  @override
  State<ChatScreen> createState() => _ChatScreenState();
}

class _ChatScreenState extends State<ChatScreen> {
  static const int maxMessageWords = 500;
  static const int maxPhotoBytes = 5 * 1024 * 1024;
  static const List<String> _quickPhrases = [
    'Where are you? 📍',
    'I am safe here ✅',
    'Near main gate 🚪',
    'Please call me 📞',
  ];

  late List<MemberInfo> _members;
  late List<ChatMessage> _messages;
  final _msgController = TextEditingController();
  final _msgFocusNode = FocusNode();
  final _scrollController = ScrollController();
  final _imagePicker = ImagePicker();
  final ValueNotifier<int> _wordCountNotifier = ValueNotifier<int>(0);
  final ValueNotifier<bool> _showJumpToBottomNotifier = ValueNotifier<bool>(false);

  io.Socket? _socket;
  Timer? _pollTimer;
  bool _connected = false;
  bool _serverlessMode = false;
  bool _isSyncing = false;
  bool _deleting = false;
  bool _uploadingPhoto = false;
  bool _downloadingChat = false;
  int _latestMsgTs = 0;
  int _localCounter = 0;

  @override
  void initState() {
    super.initState();
    _members = List<MemberInfo>.from(widget.session.members);
    _messages = List<ChatMessage>.from(widget.session.messages);
    if (_messages.isNotEmpty) {
      _latestMsgTs = _messages.last.createdAt;
    }

    _scrollController.addListener(_onScrollChanged);
    _msgController.addListener(_onMessageDraftChanged);

    if (widget.enableRealtime) {
      if (widget.api.prefersServerlessSync) {
        _startServerlessSync();
      } else {
        _connectSocket();
      }
    }
    WidgetsBinding.instance.addPostFrameCallback((_) => _scrollToBottom(jump: true));
  }

  @override
  void dispose() {
    _scrollController.removeListener(_onScrollChanged);
    _msgController.removeListener(_onMessageDraftChanged);
    _pollTimer?.cancel();
    _socket?.dispose();
    _msgController.dispose();
    _msgFocusNode.dispose();
    _scrollController.dispose();
    _wordCountNotifier.dispose();
    _showJumpToBottomNotifier.dispose();
    super.dispose();
  }

  void _onMessageDraftChanged() {
    final nextCount = _countWords(_msgController.text);
    if (nextCount != _wordCountNotifier.value) {
      _wordCountNotifier.value = nextCount;
    }
  }

  static int _countWords(String text) {
    final trimmed = text.trim();
    if (trimmed.isEmpty) return 0;
    return trimmed.split(RegExp(r'\s+')).length;
  }

  void _onScrollChanged() {
    if (!_scrollController.hasClients) return;
    final distFromBottom =
        _scrollController.position.maxScrollExtent - _scrollController.position.pixels;
    final shouldShow = distFromBottom > 180;
    if (shouldShow != _showJumpToBottomNotifier.value) {
      _showJumpToBottomNotifier.value = shouldShow;
    }
  }

  static bool _membersChanged(List<MemberInfo> prev, List<MemberInfo> next) {
    if (prev.length != next.length) return true;
    for (var i = 0; i < prev.length; i++) {
      final a = prev[i];
      final b = next[i];
      if (a.id != b.id ||
          a.name != b.name ||
          a.phone != b.phone ||
          a.online != b.online ||
          a.isCreator != b.isCreator) {
        return true;
      }
    }
    return false;
  }

  bool _isNearBottom() {
    if (!_scrollController.hasClients) return true;
    final distFromBottom =
        _scrollController.position.maxScrollExtent - _scrollController.position.pixels;
    return distFromBottom < 140;
  }

  void _connectSocket() {
    var everConnected = false;
    var connectErrors = 0;

    final socket = io.io(
      widget.api.socketUrl,
      io.OptionBuilder()
          .setTransports(['polling', 'websocket'])
          .setReconnectionDelay(400)
          .setTimeout(2500)
          .setAuth({'token': widget.session.token})
          .enableForceNew()
          .build(),
    );
    _socket = socket;

    socket.onConnect((_) {
      if (!mounted) return;
      everConnected = true;
      connectErrors = 0;
      _pollTimer?.cancel();
      _pollTimer = null;
      setState(() {
        _connected = true;
        _serverlessMode = false;
      });
    });

    socket.onDisconnect((_) {
      if (!mounted) return;
      setState(() => _connected = false);
    });

    socket.onConnectError((_) {
      if (!mounted) return;
      connectErrors += 1;
      if (!everConnected && connectErrors >= 1) {
        socket.dispose();
        _socket = null;
        _startServerlessSync();
      } else {
        setState(() => _connected = false);
      }
    });

    socket.on('presence:update', (data) {
      if (!mounted || data is! Map) return;
      final onlineIds = (data['onlineMemberIds'] as List<dynamic>? ?? const [])
          .map((e) => e.toString())
          .toSet();
      setState(() {
        _members = _members.map((m) => m.copyWith(online: onlineIds.contains(m.id))).toList();
      });
    });

    socket.on('members:updated', (data) {
      if (!mounted || data is! Map) return;
      final raw = data['members'] as List<dynamic>? ?? const [];
      setState(() {
        _members = raw
            .whereType<Map<String, dynamic>>()
            .map(MemberInfo.fromJson)
            .toList();
      });
    });

    socket.on('message:new', (data) {
      if (!mounted || data is! Map) return;
      final msg = ChatMessage.fromJson(Map<String, dynamic>.from(data));
      _appendOrConfirmMessage(msg);
    });

    socket.on('chat:deleted', (data) {
      if (!mounted) return;
      final notice = (data is Map ? data['message']?.toString() : null) ??
          'This chat was deleted by the creator.';
      widget.onExit(notice: notice);
    });

    socket.on('auth:error', (_) {
      if (!mounted) return;
      widget.onExit(notice: 'Chat session expired. Please enter phone and PIN again.');
    });
  }

  void _startServerlessSync() {
    if (_pollTimer != null) return;
    setState(() {
      _serverlessMode = true;
      _connected = true;
    });

    Future<void> syncNow() async {
      if (_isSyncing || !mounted) return;
      _isSyncing = true;
      try {
        final result = await widget.api.fetchMessagesAfter(
          token: widget.session.token,
          afterTs: _latestMsgTs,
        );
        if (!mounted) return;
        if (!_connected || _membersChanged(_members, result.members)) {
          setState(() {
            _connected = true;
            _members = result.members;
          });
        }
        for (final msg in result.messages) {
          _appendOrConfirmMessage(msg);
        }
      } on ApiException catch (e) {
        if (!mounted) return;
        if (e.statusCode == 404) {
          widget.onExit(notice: e.message);
        }
      } catch (_) {
        // Keep UI responsive without blocking on transient mobile drops
      } finally {
        _isSyncing = false;
      }
    }

    syncNow();
    _pollTimer = Timer.periodic(const Duration(milliseconds: 1600), (_) => syncNow());
  }

  void _appendOrConfirmMessage(ChatMessage msg, {String? replaceLocalId}) {
    if (msg.id.isEmpty) return;
    final nearBottom = _isNearBottom();

    setState(() {
      if (replaceLocalId != null) {
        final idx = _messages.indexWhere((m) => m.id == replaceLocalId);
        if (idx != -1) {
          _messages.removeAt(idx);
        }
      }
      if (!_messages.any((m) => m.id == msg.id)) {
        // Also reconcile any matching local optimistic bubble from same sender
        _messages.removeWhere(
          (m) =>
              m.id.startsWith('local-') &&
              m.memberId == msg.memberId &&
              m.content == msg.content &&
              m.imageUrl == msg.imageUrl,
        );
        _messages.add(msg);
      }
      if (msg.createdAt > _latestMsgTs) {
        _latestMsgTs = msg.createdAt;
      }
    });

    if (nearBottom || msg.memberId == widget.session.member.id) {
      WidgetsBinding.instance.addPostFrameCallback((_) => _scrollToBottom());
    }
  }

  void _scrollToBottom({bool jump = false}) {
    if (!_scrollController.hasClients) return;
    final target = _scrollController.position.maxScrollExtent;
    if (jump) {
      _scrollController.jumpTo(target);
    } else {
      _scrollController.animateTo(
        target,
        duration: const Duration(milliseconds: 180),
        curve: Curves.easeOutCubic,
      );
    }
  }

  Future<void> _sendMessage([String? overrideText, String? imageUrl]) async {
    final text = (overrideText ?? _msgController.text).trim();
    final hasImage = imageUrl != null && imageUrl.isNotEmpty;
    if (text.isEmpty && !hasImage) return;

    if (_countWords(text) > maxMessageWords) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Message cannot exceed 500 words.')),
      );
      return;
    }

    if (overrideText == null || hasImage) {
      _msgController.clear();
    }

    // Optimistic insert for zero UI lag
    _localCounter += 1;
    final localId = 'local-$_localCounter-${DateTime.now().millisecondsSinceEpoch}';
    final optimistic = ChatMessage(
      id: localId,
      groupId: widget.session.group.id,
      memberId: widget.session.member.id,
      senderName: widget.session.member.name,
      senderPhone: widget.session.member.phone,
      isSystem: false,
      content: text,
      imageUrl: hasImage ? imageUrl : null,
      createdAt: DateTime.now().millisecondsSinceEpoch,
    );

    setState(() {
      _messages.add(optimistic);
    });
    WidgetsBinding.instance.addPostFrameCallback((_) => _scrollToBottom());

    final socket = _socket;
    if (socket != null && socket.connected) {
      socket.emitWithAck(
        'message:send',
        {
          'content': text,
          if (hasImage) 'imageUrl': imageUrl,
        },
        ack: (ack) {
          if (!mounted) return;
          if (ack is Map && ack['ok'] == true) {
            final rawMsg = ack['message'];
            if (rawMsg is Map) {
              _appendOrConfirmMessage(
                ChatMessage.fromJson(Map<String, dynamic>.from(rawMsg)),
                replaceLocalId: localId,
              );
            }
          } else {
            final errText = (ack is Map ? ack['error']?.toString() : null) ??
                'Could not send message.';
            setState(() => _messages.removeWhere((m) => m.id == localId));
            ScaffoldMessenger.of(context).showSnackBar(
              SnackBar(content: Text(errText)),
            );
          }
        },
      );
      return;
    }

    // Serverless REST send
    try {
      final msg = await widget.api.sendMessageRest(
        token: widget.session.token,
        content: text,
        imageUrl: hasImage ? imageUrl : null,
      );
      if (!mounted) return;
      _appendOrConfirmMessage(msg, replaceLocalId: localId);
    } on ApiException catch (e) {
      if (!mounted) return;
      setState(() => _messages.removeWhere((m) => m.id == localId));
      if (e.statusCode == 404) {
        widget.onExit(notice: e.message);
      } else {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    } catch (_) {
      if (!mounted) return;
      setState(() => _messages.removeWhere((m) => m.id == localId));
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Network error sending message.')),
      );
    }
  }

  Future<void> _refreshChatNow() async {
    try {
      final result = await widget.api.fetchMessagesAfter(
        token: widget.session.token,
        afterTs: _latestMsgTs,
      );
      if (!mounted) return;
      if (!_connected || _membersChanged(_members, result.members)) {
        setState(() {
          _connected = true;
          _members = result.members;
        });
      }
      for (final msg in result.messages) {
        _appendOrConfirmMessage(msg);
      }
      ScaffoldMessenger.of(context)
        ..hideCurrentSnackBar()
        ..showSnackBar(
          const SnackBar(
            content: Text('Chat refreshed'),
            duration: Duration(milliseconds: 900),
          ),
        );
    } on ApiException catch (e) {
      if (!mounted) return;
      if (e.statusCode == 404 || e.statusCode == 401) {
        widget.onExit(notice: e.message);
      }
    } catch (_) {}
  }

  Future<void> _pickAndUploadPhoto() async {
    if (_uploadingPhoto) return;
    final source = await showModalBottomSheet<ImageSource>(
      context: context,
      showDragHandle: true,
      backgroundColor: Colors.white,
      builder: (ctx) => SafeArea(
        child: Padding(
          padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              const Text(
                'Send Photo Only',
                style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 4),
              const Text(
                'Only JPG, PNG, WEBP, or GIF photos (max 5 MB) are allowed.',
                style: TextStyle(fontSize: 12.5, color: Color(0xFF64748B)),
              ),
              const SizedBox(height: 12),
              ListTile(
                leading: const Icon(Icons.photo_library_outlined, color: Color(0xFF0F766E)),
                title: const Text('Choose Photo from Gallery'),
                onTap: () => Navigator.of(ctx).pop(ImageSource.gallery),
              ),
              ListTile(
                leading: const Icon(Icons.photo_camera_outlined, color: Color(0xFF0F766E)),
                title: const Text('Take a Photo'),
                onTap: () => Navigator.of(ctx).pop(ImageSource.camera),
              ),
            ],
          ),
        ),
      ),
    );

    if (source == null || !mounted) return;

    try {
      final picked = await _imagePicker.pickImage(
        source: source,
        maxWidth: 1600,
        imageQuality: 85,
      );
      if (picked == null || !mounted) return;

      final bytes = await picked.readAsBytes();
      if (bytes.length > maxPhotoBytes) {
        if (!mounted) return;
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Photo must be 5 MB or smaller.')),
        );
        return;
      }

      setState(() => _uploadingPhoto = true);
      final uploadedUrl = await widget.api.uploadPhoto(
        token: widget.session.token,
        bytes: bytes,
        filename: picked.name.isEmpty ? 'photo.jpg' : picked.name,
      );
      if (!mounted) return;
      await _sendMessage(_msgController.text.trim(), uploadedUrl);
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Could not pick or upload photo.')),
      );
    } finally {
      if (mounted) setState(() => _uploadingPhoto = false);
    }
  }

  void _openImageViewer(String url) {
    showDialog<void>(
      context: context,
      builder: (ctx) => Dialog(
        backgroundColor: Colors.black,
        insetPadding: const EdgeInsets.all(12),
        child: Stack(
          children: [
            InteractiveViewer(
              child: Image.network(
                url,
                fit: BoxFit.contain,
                errorBuilder: (_, _, _) => const Padding(
                  padding: EdgeInsets.all(24),
                  child: Text(
                    'Failed to load photo.',
                    style: TextStyle(color: Colors.white),
                  ),
                ),
              ),
            ),
            Positioned(
              top: 6,
              right: 6,
              child: IconButton(
                style: IconButton.styleFrom(backgroundColor: Colors.black54),
                onPressed: () => Navigator.of(ctx).pop(),
                icon: const Icon(Icons.close, color: Colors.white),
              ),
            ),
          ],
        ),
      ),
    );
  }

  void _openContactsPage() {
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ContactsScreen(
          group: widget.session.group,
          currentMember: widget.session.member,
          members: _members,
        ),
      ),
    );
  }

  Future<void> _downloadFullChat() async {
    if (!widget.session.member.isCreator || _downloadingChat) return;
    setState(() => _downloadingChat = true);
    try {
      final uri = await widget.api.requestExportDownloadUrl(widget.session.token);
      var launched = false;
      try {
        launched = await launchUrl(uri, mode: LaunchMode.externalApplication);
      } catch (_) {
        launched = false;
      }
      if (!mounted) return;
      if (launched) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Downloading full chat transcript...')),
        );
        return;
      }

      // Fallback when browser launcher is unavailable (or inside widget tests)
      final text = await widget.api.fetchExportChatText(widget.session.token);
      if (!mounted) return;
      await showDialog<void>(
        context: context,
        builder: (ctx) => AlertDialog(
          key: const Key('chat_export_preview_dialog'),
          title: const Text('Full Chat Transcript'),
          content: SizedBox(
            width: double.maxFinite,
            height: 280,
            child: SingleChildScrollView(
              child: SelectableText(
                text,
                style: const TextStyle(fontFamily: 'monospace', fontSize: 12),
              ),
            ),
          ),
          actions: [
            TextButton(
              onPressed: () async {
                await Clipboard.setData(ClipboardData(text: text));
                if (ctx.mounted) {
                  Navigator.of(ctx).pop();
                }
              },
              child: const Text('Copy All'),
            ),
            FilledButton(
              onPressed: () => Navigator.of(ctx).pop(),
              child: const Text('Close'),
            ),
          ],
        ),
      );
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } finally {
      if (mounted) setState(() => _downloadingChat = false);
    }
  }

  void _openMyProfilePage() {
    final onlineCount = _members.where((m) => m.online).length;
    Navigator.of(context).push(
      MaterialPageRoute<void>(
        builder: (_) => ProfileScreen(
          session: widget.session,
          onlineCount: onlineCount,
          memberCount: _members.length,
          onExitChat: () {
            _socket?.emit('chat:leave');
            widget.onExit();
          },
          onDeleteChat: _confirmDelete,
          onDownloadChat: widget.session.member.isCreator ? _downloadFullChat : null,
        ),
      ),
    );
  }

  Future<void> _confirmDelete() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete This Chat?'),
        content: const Text(
          'Everyone will be disconnected. Team members will see your name and number, and you can restore it within 30 days.',
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFFE11D48)),
            onPressed: () => Navigator.of(ctx).pop(true),
            child: const Text('Delete'),
          ),
        ],
      ),
    );

    if (confirmed != true || _deleting) return;
    setState(() => _deleting = true);
    try {
      await widget.api.deleteCurrentChat(widget.session.token);
      if (!mounted) return;
      widget.onExit(notice: 'Chat deleted. You can restore it within 30 days with your PIN.');
    } on ApiException catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
    } finally {
      if (mounted) setState(() => _deleting = false);
    }
  }

  String _formatTime(int ts) {
    final dt = DateTime.fromMillisecondsSinceEpoch(ts);
    final h = dt.hour.toString().padLeft(2, '0');
    final m = dt.minute.toString().padLeft(2, '0');
    return '$h:$m';
  }

  String _dateKey(int ts) {
    final dt = DateTime.fromMillisecondsSinceEpoch(ts);
    return '${dt.year}-${dt.month}-${dt.day}';
  }

  String _formatDateHeader(int ts) {
    final now = DateTime.now();
    final today = DateTime(now.year, now.month, now.day);
    final target = DateTime.fromMillisecondsSinceEpoch(ts);
    final targetDay = DateTime(target.year, target.month, target.day);
    final diffDays = today.difference(targetDay).inDays;

    if (diffDays <= 0) return 'Today';
    if (diffDays == 1) return 'Yesterday';
    if (diffDays < 7) {
      const weekdays = [
        'Monday',
        'Tuesday',
        'Wednesday',
        'Thursday',
        'Friday',
        'Saturday',
        'Sunday',
      ];
      return weekdays[target.weekday - 1];
    }
    if (diffDays < 14) return 'A week ago';
    const months = [
      'Jan',
      'Feb',
      'Mar',
      'Apr',
      'May',
      'Jun',
      'Jul',
      'Aug',
      'Sep',
      'Oct',
      'Nov',
      'Dec',
    ];
    return '${target.day.toString().padLeft(2, '0')} ${months[target.month - 1]} ${target.year}';
  }

  @override
  Widget build(BuildContext context) {
    final onlineCount = _members.where((m) => m.online).length;
    final bubbleMaxWidth = MediaQuery.sizeOf(context).width * 0.78;

    return Scaffold(
      backgroundColor: const Color(0xFFEEF2F6),
      appBar: AppBar(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.white,
        elevation: 0.5,
        titleSpacing: 0,
        leading: IconButton(
          tooltip: 'Exit',
          onPressed: () {
            _socket?.emit('chat:leave');
            widget.onExit();
          },
          icon: const Icon(Icons.arrow_back),
        ),
        title: InkWell(
          key: const Key('chat_brand_refresh_btn'),
          borderRadius: BorderRadius.circular(10),
          onTap: _refreshChatNow,
          child: Padding(
            padding: const EdgeInsets.symmetric(vertical: 4, horizontal: 2),
            child: Row(
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(8),
                  child: Image.asset(
                    'assets/images/logo.png',
                    width: 28,
                    height: 28,
                    fit: BoxFit.contain,
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        widget.session.group.title,
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w800),
                      ),
                      Row(
                        children: [
                          Container(
                            width: 7,
                            height: 7,
                            decoration: BoxDecoration(
                              color: _connected
                                  ? const Color(0xFF10B981)
                                  : const Color(0xFFF59E0B),
                              shape: BoxShape.circle,
                            ),
                          ),
                          const SizedBox(width: 5),
                          Flexible(
                            child: Text(
                              '$onlineCount / ${_members.length} • ${_serverlessMode ? "Live Sync" : (_connected ? "Live" : "Syncing...")}',
                              overflow: TextOverflow.ellipsis,
                              style: TextStyle(
                                fontSize: 11.5,
                                fontWeight: FontWeight.w600,
                                color: _connected
                                    ? const Color(0xFF059669)
                                    : const Color(0xFFD97706),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
        actions: [
          TextButton.icon(
            key: const Key('chat_people_btn'),
            style: TextButton.styleFrom(
              padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 6),
              minimumSize: const Size(0, 36),
            ),
            onPressed: _openContactsPage,
            icon: const Icon(Icons.people_outline, size: 18),
            label: Text('${_members.length}'),
          ),
          IconButton(
            key: const Key('chat_profile_btn'),
            tooltip: 'My Profile & Group',
            onPressed: _openMyProfilePage,
            icon: const Icon(
              Icons.account_circle_outlined,
              size: 24,
              color: Color(0xFF0F766E),
            ),
          ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: Stack(
              children: [
                RepaintBoundary(
                  child: ListView.builder(
                    controller: _scrollController,
                    physics: const ClampingScrollPhysics(),
                    keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
                    itemCount: _messages.length,
                    itemBuilder: (_, index) {
                      final msg = _messages[index];
                      final showDateHeader =
                          index == 0 ||
                          _dateKey(_messages[index - 1].createdAt) !=
                              _dateKey(msg.createdAt);
                      return KeyedSubtree(
                        key: ValueKey(msg.id),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.stretch,
                          children: [
                            if (showDateHeader)
                              Center(
                                child: Container(
                                  margin: const EdgeInsets.only(top: 6, bottom: 8),
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 12,
                                    vertical: 4,
                                  ),
                                  decoration: BoxDecoration(
                                    color: const Color(0xFFE2E8F0),
                                    borderRadius: BorderRadius.circular(14),
                                  ),
                                  child: Text(
                                    _formatDateHeader(msg.createdAt),
                                    style: const TextStyle(
                                      fontSize: 11.5,
                                      fontWeight: FontWeight.w700,
                                      color: Color(0xFF334155),
                                    ),
                                  ),
                                ),
                              ),
                            _buildMessageTile(msg, bubbleMaxWidth),
                          ],
                        ),
                      );
                    },
                  ),
                ),
                ValueListenableBuilder<bool>(
                  valueListenable: _showJumpToBottomNotifier,
                  builder: (_, showJump, _) {
                    if (!showJump) return const SizedBox.shrink();
                    return Positioned(
                      right: 16,
                      bottom: 12,
                      child: FloatingActionButton.small(
                        onPressed: () => _scrollToBottom(),
                        backgroundColor: Colors.white,
                        foregroundColor: const Color(0xFF0D9488),
                        child: const Icon(Icons.keyboard_arrow_down_rounded),
                      ),
                    );
                  },
                ),
              ],
            ),
          ),
          RepaintBoundary(
            child: Container(
              color: Colors.white,
              padding: const EdgeInsets.only(top: 6),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                physics: const ClampingScrollPhysics(),
                padding: const EdgeInsets.symmetric(horizontal: 12),
                child: Row(
                  children: [
                    for (var i = 0; i < _quickPhrases.length; i++) ...[
                      if (i > 0) const SizedBox(width: 6),
                      ActionChip(
                        label: Text(
                          _quickPhrases[i],
                          style: const TextStyle(fontSize: 12),
                        ),
                        backgroundColor: const Color(0xFFF8FAFC),
                        side: const BorderSide(color: Color(0xFFE2E8F0)),
                        padding: const EdgeInsets.symmetric(horizontal: 6),
                        onPressed: () => _sendMessage(_quickPhrases[i]),
                      ),
                    ],
                  ],
                ),
              ),
            ),
          ),
          Builder(
            builder: (composerContext) {
              final dpr = MediaQuery.devicePixelRatioOf(composerContext);
              final rawView = View.of(composerContext);
              final rawViewInsetsBottom = rawView.viewInsets.bottom / dpr;
              final rawViewPaddingBottom = rawView.viewPadding.bottom / dpr;
              final mediaPaddingBottom = MediaQuery.paddingOf(composerContext).bottom;
              final bottomNavPadding = rawViewInsetsBottom > 0
                  ? mediaPaddingBottom
                  : math.max(mediaPaddingBottom, rawViewPaddingBottom);

              return Container(
                key: const Key('chat_composer_bar'),
                decoration: const BoxDecoration(
                  color: Colors.white,
                  border: Border(top: BorderSide(color: Color(0xFFE2E8F0))),
                ),
                padding: EdgeInsets.fromLTRB(6, 6, 10, 8 + bottomNavPadding),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  crossAxisAlignment: CrossAxisAlignment.end,
                  children: [
                    ValueListenableBuilder<int>(
                      valueListenable: _wordCountNotifier,
                      builder: (_, count, _) {
                        if (count <= maxMessageWords) {
                          return const SizedBox.shrink();
                        }
                        return Padding(
                          padding: const EdgeInsets.only(right: 6, bottom: 4),
                          child: Text(
                            '$count / $maxMessageWords words',
                            style: const TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: Color(0xFFE11D48),
                            ),
                          ),
                        );
                      },
                    ),
                    Row(
                      crossAxisAlignment: CrossAxisAlignment.center,
                      children: [
                        IconButton(
                          key: const Key('chat_attach_photo_btn'),
                          tooltip: 'Attach Photo',
                          visualDensity: VisualDensity.compact,
                          onPressed: _uploadingPhoto ? null : _pickAndUploadPhoto,
                          icon: _uploadingPhoto
                              ? const SizedBox(
                                  width: 18,
                                  height: 18,
                                  child: CircularProgressIndicator(strokeWidth: 2),
                                )
                              : const Icon(
                                  Icons.attach_file_rounded,
                                  size: 21,
                                  color: Color(0xFF475569),
                                ),
                        ),
                        Expanded(
                          child: TextField(
                            key: const Key('chat_message_field'),
                            controller: _msgController,
                            focusNode: _msgFocusNode,
                            maxLines: 1,
                            textCapitalization: TextCapitalization.sentences,
                            textInputAction: TextInputAction.send,
                            onSubmitted: (_) => _sendMessage(),
                            decoration: InputDecoration(
                              hintText: 'Message ${widget.session.group.title}...',
                              isDense: true,
                              filled: true,
                              fillColor: const Color(0xFFF8FAFC),
                              contentPadding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 10,
                              ),
                              border: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(24),
                                borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
                              ),
                              enabledBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(24),
                                borderSide: const BorderSide(color: Color(0xFFE2E8F0)),
                              ),
                              focusedBorder: OutlineInputBorder(
                                borderRadius: BorderRadius.circular(24),
                                borderSide: const BorderSide(
                                  color: Color(0xFF0D9488),
                                  width: 1.5,
                                ),
                              ),
                            ),
                          ),
                        ),
                        const SizedBox(width: 6),
                        ValueListenableBuilder<int>(
                          valueListenable: _wordCountNotifier,
                          builder: (_, count, _) => IconButton.filled(
                            key: const Key('chat_send_btn'),
                            style: IconButton.styleFrom(
                              padding: const EdgeInsets.all(10),
                            ),
                            onPressed: count > maxMessageWords
                                ? null
                                : () => _sendMessage(),
                            icon: const Icon(Icons.send_rounded, size: 20),
                          ),
                        ),
                      ],
                    ),
                  ],
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _buildMessageTile(ChatMessage msg, double bubbleMaxWidth) {
    if (msg.isSystem) {
      return Center(
        child: Container(
          margin: const EdgeInsets.symmetric(vertical: 6),
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
          decoration: BoxDecoration(
            color: const Color(0xFFE2E8F0),
            borderRadius: BorderRadius.circular(20),
          ),
          child: Text(
            msg.content,
            textAlign: TextAlign.center,
            style: const TextStyle(fontSize: 12, color: Color(0xFF475569)),
          ),
        ),
      );
    }

    final isMine = msg.memberId == widget.session.member.id;
    final isPending = msg.id.startsWith('local-');

    return Align(
      alignment: isMine ? Alignment.centerRight : Alignment.centerLeft,
      child: Container(
        constraints: BoxConstraints(
          maxWidth: bubbleMaxWidth,
        ),
        margin: const EdgeInsets.symmetric(vertical: 4),
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          gradient: isMine
              ? const LinearGradient(
                  colors: [Color(0xFF0D9488), Color(0xFF0F766E)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                )
              : null,
          color: isMine ? null : Colors.white,
          borderRadius: BorderRadius.only(
            topLeft: const Radius.circular(18),
            topRight: const Radius.circular(18),
            bottomLeft: Radius.circular(isMine ? 18 : 4),
            bottomRight: Radius.circular(isMine ? 4 : 18),
          ),
          border: isMine ? null : Border.all(color: const Color(0xFFE2E8F0)),
        ),
        child: Column(
          crossAxisAlignment: isMine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
          children: [
            if (!isMine) ...[
              Text(
                msg.senderName,
                style: const TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w800,
                  color: Color(0xFF0F766E),
                ),
              ),
              const SizedBox(height: 2),
            ],
            if (msg.imageUrl != null && msg.imageUrl!.isNotEmpty) ...[
              ClipRRect(
                borderRadius: BorderRadius.circular(12),
                child: GestureDetector(
                  onTap: () => _openImageViewer(msg.imageUrl!),
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(maxHeight: 220, maxWidth: 240),
                    child: Image.network(
                      msg.imageUrl!,
                      fit: BoxFit.cover,
                      loadingBuilder: (_, child, progress) {
                        if (progress == null) return child;
                        return const SizedBox(
                          width: 180,
                          height: 120,
                          child: Center(
                            child: CircularProgressIndicator(strokeWidth: 2),
                          ),
                        );
                      },
                      errorBuilder: (_, _, _) => Container(
                        width: 180,
                        height: 80,
                        color: const Color(0x14000000),
                        alignment: Alignment.center,
                        child: const Text(
                          'Photo unavailable',
                          style: TextStyle(fontSize: 12),
                        ),
                      ),
                    ),
                  ),
                ),
              ),
              if (msg.content.isNotEmpty) const SizedBox(height: 6),
            ],
            if (msg.content.isNotEmpty)
              Text(
                msg.content,
                style: TextStyle(
                  fontSize: 14.5,
                  height: 1.35,
                  color: isMine ? Colors.white : const Color(0xFF0F172A),
                ),
              ),
            const SizedBox(height: 4),
            Row(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text(
                  _formatTime(msg.createdAt),
                  style: TextStyle(
                    fontSize: 10,
                    color: isMine ? const Color(0xFFCCFBF1) : const Color(0xFF94A3B8),
                  ),
                ),
                if (isMine) ...[
                  const SizedBox(width: 4),
                  Icon(
                    isPending ? Icons.schedule_rounded : Icons.done_all_rounded,
                    size: 13,
                    color: const Color(0xFFCCFBF1),
                  ),
                ],
              ],
            ),
          ],
        ),
      ),
    );
  }
}
