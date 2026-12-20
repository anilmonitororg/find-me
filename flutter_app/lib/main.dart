import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'models/chat_models.dart';
import 'screens/chat_screen.dart';
import 'screens/home_screen.dart';
import 'services/api_service.dart';

void main() {
  runApp(const FindMeApp());
}

class FindMeApp extends StatefulWidget {
  const FindMeApp({
    super.key,
    this.apiService,
    this.skipBootRestore = false,
    this.enableRealtime = true,
  });

  final FindMeApiService? apiService;
  final bool skipBootRestore;
  final bool enableRealtime;

  @override
  State<FindMeApp> createState() => _FindMeAppState();
}

class _FindMeAppState extends State<FindMeApp> {
  static const _tokenKey = 'findme_session_token';
  static const _serverUrlKey = 'findme_server_url';

  late final FindMeApiService _api;
  ChatSession? _session;
  bool _restoring = true;
  String? _bannerNotice;

  @override
  void initState() {
    super.initState();
    _api = widget.apiService ?? FindMeApiService();
    if (widget.skipBootRestore) {
      _restoring = false;
    } else {
      _bootstrap();
    }
  }

  Future<void> _bootstrap() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final savedUrl = prefs.getString(_serverUrlKey);
      if (savedUrl != null && savedUrl.trim().isNotEmpty) {
        _api.updateBaseUrl(savedUrl);
      }

      final token = prefs.getString(_tokenKey);
      if (token != null && token.isNotEmpty) {
        final session = await _api.restoreSession(token);
        if (mounted) {
          setState(() => _session = session);
        }
      }
    } catch (_) {
      try {
        final prefs = await SharedPreferences.getInstance();
        await prefs.remove(_tokenKey);
      } catch (_) {}
    } finally {
      if (mounted) {
        setState(() => _restoring = false);
      }
    }
  }

  Future<void> _onSessionReady(ChatSession session) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_tokenKey, session.token);
    } catch (_) {}
    if (!mounted) return;
    setState(() {
      _session = session;
      _bannerNotice = null;
    });
  }

  Future<void> _onExitChat({String? notice}) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_tokenKey);
    } catch (_) {}
    if (!mounted) return;
    setState(() {
      _session = null;
      _bannerNotice = notice;
    });
  }

  Future<void> _onServerUrlChanged(String newUrl) async {
    _api.updateBaseUrl(newUrl);
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_serverUrlKey, _api.baseUrl);
    } catch (_) {}
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Pin2Meet',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF0D9488)),
      ),
      home: _restoring
          ? Scaffold(
              body: Center(
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Image.asset('assets/images/logo.png', width: 72, height: 72),
                    const SizedBox(height: 16),
                    const CircularProgressIndicator(),
                  ],
                ),
              ),
            )
          : _session != null
              ? ChatScreen(
                  api: _api,
                  session: _session!,
                  enableRealtime: widget.enableRealtime,
                  onExit: ({notice}) => _onExitChat(notice: notice),
                )
              : HomeScreen(
                  api: _api,
                  bannerNotice: _bannerNotice,
                  onSessionReady: _onSessionReady,
                  onServerUrlChanged: _onServerUrlChanged,
                ),
    );
  }
}
