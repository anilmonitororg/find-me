import 'dart:async';
import 'package:flutter/material.dart';
import 'package:socket_io_client/socket_io_client.dart' as io;
import 'package:url_launcher/url_launcher.dart';
import '../models/chat_models.dart';
import '../services/api_service.dart';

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
  static const List<String> _quickPhrases = [
    '📍 Where are you?',
    '✅ I am safe here',
    '🚪 Near main gate',
    '📞 Please call me',
  ];

  late List<MemberInfo> _members;
  late List<ChatMessage> _messages;
  final _msgController = TextEditingController();
  final _scrollController = ScrollController();

  io.Socket? _socket;
  Timer? _pollTimer;
  bool _connected = false;
  bool _serverlessMode = false;
  bool _isSyncing = false;
  bool _deleting = false;
  bool _showJumpToBottom = false;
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
    _pollTimer?.cancel();
    _socket?.dispose();
    _msgController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _onScrollChanged() {
    if (!_scrollController.hasClients) return;
    final distFromBottom =
        _scrollController.position.maxScrollExtent - _scrollController.position.pixels;
    final shouldShow = distFromBottom > 180;
    if (shouldShow != _showJumpToBottom && mounted) {
      setState(() => _showJumpToBottom = shouldShow);
    }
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
        setState(() {
          _connected = true;
          _members = result.members;
        });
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
              m.content == msg.content,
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

  Future<void> _sendMessage([String? overrideText]) async {
    final text = (overrideText ?? _msgController.text).trim();
    if (text.isEmpty) return;

    if (overrideText == null) {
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
        {'content': text},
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
            setState(() => _messages.removeWhere((m) => m.id == localId));
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Could not send message.')),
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

  Future<void> _callPhone(String phone) async {
    final cleaned = phone.replaceAll(RegExp(r'[^\d+]'), '');
    await launchUrl(Uri(scheme: 'tel', path: cleaned));
  }

  void _showContactsSheet() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      backgroundColor: Colors.white,
      builder: (ctx) {
        return SafeArea(
          child: ConstrainedBox(
            constraints: BoxConstraints(
              maxHeight: MediaQuery.of(ctx).size.height * 0.72,
            ),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 4, 16, 16),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                Text(
                  'Group People (${_members.length})',
                  style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                ),
                const SizedBox(height: 10),
                Flexible(
                  child: ListView.separated(
                    shrinkWrap: true,
                    physics: const BouncingScrollPhysics(),
                    itemCount: _members.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 8),
                    itemBuilder: (_, index) {
                      final m = _members[index];
                      return ListTile(
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(14),
                          side: BorderSide(
                            color: m.online
                                ? const Color(0xFF6EE7B7)
                                : const Color(0xFFE2E8F0),
                          ),
                        ),
                        tileColor: m.online ? const Color(0xFFF0FDF4) : Colors.white,
                        leading: CircleAvatar(
                          backgroundColor: m.online
                              ? const Color(0xFF0D9488)
                              : const Color(0xFFE2E8F0),
                          foregroundColor:
                              m.online ? Colors.white : const Color(0xFF334155),
                          child: Text(
                            m.name.isNotEmpty ? m.name[0].toUpperCase() : '?',
                            style: const TextStyle(fontWeight: FontWeight.w800),
                          ),
                        ),
                        title: Text(
                          m.isCreator ? '${m.name} (Creator)' : m.name,
                          style: const TextStyle(fontWeight: FontWeight.w700, fontSize: 14),
                        ),
                        subtitle: Text('${m.phone} • ${m.online ? "Active" : "Offline"}'),
                        trailing: FilledButton.icon(
                          onPressed: () => _callPhone(m.phone),
                          icon: const Icon(Icons.call, size: 16),
                          label: const Text('Call'),
                        ),
                      );
                    },
                  ),
                ),
              ],
            ),
          ),
          ),
        );
      },
    );
  }

  void _showMyProfileSheet() {
    final me = widget.session.member;
    final grp = widget.session.group;
    final onlineCount = _members.where((m) => m.online).length;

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
                    CircleAvatar(
                      radius: 24,
                      backgroundColor: const Color(0xFF0D9488),
                      foregroundColor: Colors.white,
                      child: Text(
                        me.name.isNotEmpty ? me.name[0].toUpperCase() : '?',
                        style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w800),
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            me.name,
                            style: const TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                          ),
                          Text(
                            '${me.phone} • ${me.isCreator ? "Group Creator" : "Team Member"}',
                            style: const TextStyle(fontSize: 12, color: Color(0xFF64748B)),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Container(
                  padding: const EdgeInsets.all(14),
                  decoration: BoxDecoration(
                    color: const Color(0xFFF8FAFC),
                    borderRadius: BorderRadius.circular(14),
                    border: Border.all(color: const Color(0xFFE2E8F0)),
                  ),
                  child: Column(
                    children: [
                      _profileRow('Group', grp.title),
                      const Divider(height: 16),
                      _profileRow('Group Code', grp.code),
                      const Divider(height: 16),
                      _profileRow('Active Now', '$onlineCount / ${_members.length} online'),
                      const Divider(height: 16),
                      _profileRow('PIN Length', '${grp.pinLength} digits'),
                    ],
                  ),
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton.icon(
                        onPressed: () {
                          Navigator.of(ctx).pop();
                          _socket?.emit('chat:leave');
                          widget.onExit();
                        },
                        icon: const Icon(Icons.logout_rounded, size: 18),
                        label: const Text('Exit Chat'),
                      ),
                    ),
                    if (me.isCreator) ...[
                      const SizedBox(width: 10),
                      Expanded(
                        child: FilledButton.icon(
                          style: FilledButton.styleFrom(
                            backgroundColor: const Color(0xFFE11D48),
                          ),
                          onPressed: () {
                            Navigator.of(ctx).pop();
                            _confirmDelete();
                          },
                          icon: const Icon(Icons.delete_outline, size: 18),
                          label: const Text('Delete Chat'),
                        ),
                      ),
                    ],
                  ],
                ),
              ],
            ),
          ),
        );
      },
    );
  }

  Widget _profileRow(String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: const TextStyle(fontSize: 12, color: Color(0xFF64748B))),
        Text(
          value,
          style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w700),
        ),
      ],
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

  @override
  Widget build(BuildContext context) {
    final onlineCount = _members.where((m) => m.online).length;

    return Scaffold(
      backgroundColor: const Color(0xFFEEF2F6),
      appBar: AppBar(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.white,
        elevation: 0.5,
        leading: IconButton(
          tooltip: 'Exit',
          onPressed: () {
            _socket?.emit('chat:leave');
            widget.onExit();
          },
          icon: const Icon(Icons.arrow_back),
        ),
        title: Row(
          children: [
            ClipRRect(
              borderRadius: BorderRadius.circular(8),
              child: Image.asset(
                'assets/images/logo.png',
                width: 30,
                height: 30,
                fit: BoxFit.contain,
              ),
            ),
            const SizedBox(width: 10),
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
                          '$onlineCount / ${_members.length} Active • ${_serverlessMode ? "Live Sync" : (_connected ? "Live" : "Syncing...")}',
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
        actions: [
          TextButton.icon(
            onPressed: _showContactsSheet,
            icon: const Icon(Icons.people_outline, size: 18),
            label: Text('${_members.length}'),
          ),
          IconButton(
            key: const Key('chat_profile_btn'),
            tooltip: 'My Profile & Group',
            onPressed: _showMyProfileSheet,
            icon: const Icon(
              Icons.account_circle_outlined,
              size: 25,
              color: Color(0xFF0F766E),
            ),
          ),
          if (widget.session.member.isCreator)
            IconButton(
              tooltip: 'Delete Chat',
              onPressed: _deleting ? null : _confirmDelete,
              icon: const Icon(Icons.delete_outline, color: Color(0xFFE11D48)),
            ),
        ],
      ),
      body: Stack(
        children: [
          Column(
            children: [
              Expanded(
                child: ListView.builder(
                  controller: _scrollController,
                  physics: const BouncingScrollPhysics(),
                  keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
                  padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
                  itemCount: _messages.length,
                  itemBuilder: (_, index) {
                    final msg = _messages[index];
                    return KeyedSubtree(
                      key: ValueKey(msg.id),
                      child: _buildMessageTile(msg),
                    );
                  },
                ),
              ),
              Container(
                color: Colors.white,
                padding: const EdgeInsets.only(top: 6),
                child: SizedBox(
                  height: 34,
                  child: ListView.separated(
                    scrollDirection: Axis.horizontal,
                    physics: const BouncingScrollPhysics(),
                    padding: const EdgeInsets.symmetric(horizontal: 12),
                    itemCount: _quickPhrases.length,
                    separatorBuilder: (_, _) => const SizedBox(width: 6),
                    itemBuilder: (_, idx) {
                      final phrase = _quickPhrases[idx];
                      return ActionChip(
                        label: Text(phrase, style: const TextStyle(fontSize: 12)),
                        backgroundColor: const Color(0xFFF8FAFC),
                        side: const BorderSide(color: Color(0xFFE2E8F0)),
                        padding: const EdgeInsets.symmetric(horizontal: 6),
                        onPressed: () => _sendMessage(phrase),
                      );
                    },
                  ),
                ),
              ),
              SafeArea(
                top: false,
                child: Container(
                  color: Colors.white,
                  padding: const EdgeInsets.fromLTRB(12, 8, 12, 10),
                  child: Row(
                    children: [
                      Expanded(
                        child: TextField(
                          key: const Key('chat_message_field'),
                          controller: _msgController,
                          textInputAction: TextInputAction.send,
                          onSubmitted: (_) => _sendMessage(),
                          decoration: InputDecoration(
                            hintText: 'Message ${widget.session.group.title}...',
                            filled: true,
                            fillColor: const Color(0xFFF8FAFC),
                            contentPadding:
                                const EdgeInsets.symmetric(horizontal: 16, vertical: 11),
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
                      const SizedBox(width: 8),
                      IconButton.filled(
                        key: const Key('chat_send_btn'),
                        style: IconButton.styleFrom(
                          padding: const EdgeInsets.all(12),
                        ),
                        onPressed: () => _sendMessage(),
                        icon: const Icon(Icons.send_rounded),
                      ),
                    ],
                  ),
                ),
              ),
            ],
          ),
          if (_showJumpToBottom)
            Positioned(
              right: 16,
              bottom: 116,
              child: FloatingActionButton.small(
                onPressed: () => _scrollToBottom(),
                backgroundColor: Colors.white,
                foregroundColor: const Color(0xFF0D9488),
                child: const Icon(Icons.keyboard_arrow_down_rounded),
              ),
            ),
        ],
      ),
    );
  }

  Widget _buildMessageTile(ChatMessage msg) {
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
          maxWidth: MediaQuery.of(context).size.width * 0.78,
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
          boxShadow: const [
            BoxShadow(
              color: Color(0x0A0F172A),
              blurRadius: 6,
              offset: Offset(0, 2),
            ),
          ],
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
