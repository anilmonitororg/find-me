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
  late List<MemberInfo> _members;
  late List<ChatMessage> _messages;
  final _msgController = TextEditingController();
  final _scrollController = ScrollController();

  io.Socket? _socket;
  Timer? _pollTimer;
  bool _connected = false;
  bool _serverlessMode = false;
  bool _sending = false;
  bool _deleting = false;
  int _latestMsgTs = 0;

  @override
  void initState() {
    super.initState();
    _members = List<MemberInfo>.from(widget.session.members);
    _messages = List<ChatMessage>.from(widget.session.messages);
    if (_messages.isNotEmpty) {
      _latestMsgTs = _messages.last.createdAt;
    }

    if (widget.enableRealtime) {
      _connectSocket();
    }
    WidgetsBinding.instance.addPostFrameCallback((_) => _scrollToBottom());
  }

  @override
  void dispose() {
    _pollTimer?.cancel();
    _socket?.dispose();
    _msgController.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _connectSocket() {
    var everConnected = false;
    var connectErrors = 0;

    final socket = io.io(
      widget.api.baseUrl,
      io.OptionBuilder()
          .setTransports(['polling', 'websocket'])
          .setReconnectionDelay(500)
          .setTimeout(3000)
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
      setState(() => _connected = false);
      if (!everConnected && connectErrors >= 2) {
        socket.dispose();
        _socket = null;
        _startServerlessSync();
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
      _appendMessage(msg);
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
      try {
        final result = await widget.api.fetchMessagesAfter(
          token: widget.session.token,
          afterTs: _latestMsgTs,
        );
        if (!mounted) return;
        setState(() {
          _members = result.members;
        });
        for (final msg in result.messages) {
          _appendMessage(msg);
        }
      } on ApiException catch (e) {
        if (!mounted) return;
        if (e.statusCode == 404) {
          widget.onExit(notice: e.message);
        }
      } catch (_) {
        // Retry on next poll
      }
    }

    syncNow();
    _pollTimer = Timer.periodic(const Duration(milliseconds: 1800), (_) => syncNow());
  }

  void _appendMessage(ChatMessage msg) {
    if (msg.id.isEmpty) return;
    if (_messages.any((m) => m.id == msg.id)) return;
    setState(() {
      _messages.add(msg);
      if (msg.createdAt > _latestMsgTs) {
        _latestMsgTs = msg.createdAt;
      }
    });
    _scrollToBottom();
  }

  void _scrollToBottom() {
    if (!_scrollController.hasClients) return;
    _scrollController.animateTo(
      _scrollController.position.maxScrollExtent + 80,
      duration: const Duration(milliseconds: 220),
      curve: Curves.easeOut,
    );
  }

  Future<void> _sendMessage() async {
    final text = _msgController.text.trim();
    if (text.isEmpty || _sending) return;

    final socket = _socket;
    if (socket != null && socket.connected) {
      setState(() => _sending = true);
      socket.emitWithAck(
        'message:send',
        {'content': text},
        ack: (ack) {
          if (!mounted) return;
          setState(() => _sending = false);
          if (ack is Map && ack['ok'] == true) {
            _msgController.clear();
            final rawMsg = ack['message'];
            if (rawMsg is Map) {
              _appendMessage(ChatMessage.fromJson(Map<String, dynamic>.from(rawMsg)));
            }
          } else {
            ScaffoldMessenger.of(context).showSnackBar(
              const SnackBar(content: Text('Could not send message.')),
            );
          }
        },
      );
      return;
    }

    // Serverless REST send
    setState(() => _sending = true);
    try {
      final msg = await widget.api.sendMessageRest(
        token: widget.session.token,
        content: text,
      );
      if (!mounted) return;
      _msgController.clear();
      _appendMessage(msg);
    } on ApiException catch (e) {
      if (!mounted) return;
      if (e.statusCode == 404) {
        widget.onExit(notice: e.message);
      } else {
        ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(e.message)));
      }
    } catch (_) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Network error sending message.')),
      );
    } finally {
      if (mounted) setState(() => _sending = false);
    }
  }

  Future<void> _callPhone(String phone) async {
    final cleaned = phone.replaceAll(RegExp(r'[^\d+]'), '');
    final uri = Uri(scheme: 'tel', path: cleaned);
    await launchUrl(uri);
  }

  void _showContactsSheet() {
    showModalBottomSheet<void>(
      context: context,
      showDragHandle: true,
      builder: (ctx) {
        return SafeArea(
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
                    itemCount: _members.length,
                    separatorBuilder: (_, _) => const SizedBox(height: 8),
                    itemBuilder: (_, index) {
                      final m = _members[index];
                      return ListTile(
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(12),
                          side: const BorderSide(color: Color(0xFFE2E8F0)),
                        ),
                        leading: CircleAvatar(
                          backgroundColor: m.online
                              ? const Color(0xFFD1FAE5)
                              : const Color(0xFFE2E8F0),
                          child: Text(
                            m.name.isNotEmpty ? m.name[0].toUpperCase() : '?',
                            style: const TextStyle(fontWeight: FontWeight.w700),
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
        );
      },
    );
  }

  Future<void> _confirmDelete() async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete This Chat?'),
        content: const Text(
          'Everyone will be disconnected and these numbers will no longer open this chat.',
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
      widget.onExit(notice: 'Chat deleted.');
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
      backgroundColor: const Color(0xFFF1F5F9),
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
                  Text(
                    '$onlineCount / ${_members.length} Active • ${_serverlessMode ? "Live Sync" : (_connected ? "Live" : "Connecting...")}',
                    style: TextStyle(
                      fontSize: 12,
                      fontWeight: FontWeight.w600,
                      color: _connected ? const Color(0xFF059669) : const Color(0xFFD97706),
                    ),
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
          if (widget.session.member.isCreator)
            IconButton(
              tooltip: 'Delete Chat',
              onPressed: _deleting ? null : _confirmDelete,
              icon: const Icon(Icons.delete_outline, color: Color(0xFFE11D48)),
            ),
        ],
      ),
      body: Column(
        children: [
          Expanded(
            child: ListView.builder(
              controller: _scrollController,
              padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 14),
              itemCount: _messages.length,
              itemBuilder: (_, index) {
                final msg = _messages[index];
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
                return Align(
                  alignment: isMine ? Alignment.centerRight : Alignment.centerLeft,
                  child: Container(
                    constraints: BoxConstraints(
                      maxWidth: MediaQuery.of(context).size.width * 0.78,
                    ),
                    margin: const EdgeInsets.symmetric(vertical: 4),
                    padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                    decoration: BoxDecoration(
                      color: isMine ? const Color(0xFF0D9488) : Colors.white,
                      borderRadius: BorderRadius.circular(16),
                      border: isMine ? null : Border.all(color: const Color(0xFFE2E8F0)),
                    ),
                    child: Column(
                      crossAxisAlignment:
                          isMine ? CrossAxisAlignment.end : CrossAxisAlignment.start,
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
                            fontSize: 14,
                            color: isMine ? Colors.white : const Color(0xFF0F172A),
                          ),
                        ),
                        const SizedBox(height: 3),
                        Text(
                          _formatTime(msg.createdAt),
                          style: TextStyle(
                            fontSize: 10,
                            color: isMine ? const Color(0xFFCCFBF1) : const Color(0xFF94A3B8),
                          ),
                        ),
                      ],
                    ),
                  ),
                );
              },
            ),
          ),
          SafeArea(
            top: false,
            child: Container(
              color: Colors.white,
              padding: const EdgeInsets.fromLTRB(12, 8, 12, 8),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      key: const Key('chat_message_field'),
                      controller: _msgController,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _sendMessage(),
                      decoration: InputDecoration(
                        hintText: 'Type message...',
                        filled: true,
                        fillColor: const Color(0xFFF8FAFC),
                        contentPadding:
                            const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
                        border: OutlineInputBorder(
                          borderRadius: BorderRadius.circular(24),
                          borderSide: const BorderSide(color: Color(0xFFCBD5E1)),
                        ),
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  IconButton.filled(
                    key: const Key('chat_send_btn'),
                    onPressed: _sending ? null : _sendMessage,
                    icon: const Icon(Icons.send_rounded),
                  ),
                ],
              ),
            ),
          ),
        ],
      ),
    );
  }
}
