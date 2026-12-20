import 'dart:async';
import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'models/chat_models.dart';
import 'screens/chat_screen.dart';
import 'screens/home_screen.dart';
import 'services/api_service.dart';

const String _tokenKey = 'findme_session_token';
const String _sessionCacheKey = 'findme_session_cache';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setSystemUIOverlayStyle(
    const SystemUiOverlayStyle(
      systemNavigationBarColor: Colors.white,
      systemNavigationBarDividerColor: Color(0xFFE2E8F0),
      systemNavigationBarIconBrightness: Brightness.dark,
      systemNavigationBarContrastEnforced: true,
    ),
  );

  String? initialToken;
  ChatSession? initialSession;
  try {
    final prefs = await SharedPreferences.getInstance();
    initialToken = prefs.getString(_tokenKey);
    final rawCache = prefs.getString(_sessionCacheKey);
    if (initialToken != null &&
        initialToken.isNotEmpty &&
        rawCache != null &&
        rawCache.isNotEmpty) {
      final decoded = jsonDecode(rawCache);
      if (decoded is Map<String, dynamic>) {
        final cached = ChatSession.fromJson(decoded, fallbackToken: initialToken);
        if (cached.group.id.isNotEmpty && cached.member.id.isNotEmpty) {
          initialSession = cached;
        }
      }
    }
  } catch (_) {
    // Ignore storage read errors cleanly
  }

  runApp(
    FindMeApp(
      initialSession: initialSession,
      initialToken: initialToken,
    ),
  );
}

class FindMeApp extends StatefulWidget {
  const FindMeApp({
    super.key,
    this.apiService,
    this.initialSession,
    this.initialToken,
    this.skipBootRestore = false,
    this.enableRealtime = true,
  });

  final FindMeApiService? apiService;
  final ChatSession? initialSession;
  final String? initialToken;
  final bool skipBootRestore;
  final bool enableRealtime;

  @override
  State<FindMeApp> createState() => _FindMeAppState();
}

class _FindMeAppState extends State<FindMeApp> {
  late final FindMeApiService _api;
  ChatSession? _session;
  String? _bannerNotice;

  @override
  void initState() {
    super.initState();
    _api = widget.apiService ?? FindMeApiService();
    _session = widget.initialSession;

    if (!widget.skipBootRestore) {
      final token = widget.initialSession?.token ?? widget.initialToken;
      if (token != null && token.isNotEmpty) {
        unawaited(_verifySessionInBackground(token));
      } else {
        unawaited(_checkPrefsAndRestore());
      }
    }
  }

  Future<void> _saveSessionCache(ChatSession session) async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_tokenKey, session.token);
      await prefs.setString(_sessionCacheKey, jsonEncode(session.toJson()));
    } catch (_) {}
  }

  Future<void> _clearSessionCache() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.remove(_tokenKey);
      await prefs.remove(_sessionCacheKey);
    } catch (_) {}
  }

  Future<void> _checkPrefsAndRestore() async {
    try {
      final prefs = await SharedPreferences.getInstance();
      final token = prefs.getString(_tokenKey);
      if (token == null || token.isEmpty) return;

      final rawCache = prefs.getString(_sessionCacheKey);
      if (rawCache != null && rawCache.isNotEmpty && mounted && _session == null) {
        try {
          final decoded = jsonDecode(rawCache);
          if (decoded is Map<String, dynamic>) {
            final cached = ChatSession.fromJson(decoded, fallbackToken: token);
            if (cached.group.id.isNotEmpty && cached.member.id.isNotEmpty) {
              setState(() => _session = cached);
            }
          }
        } catch (_) {}
      }

      await _verifySessionInBackground(token);
    } catch (_) {}
  }

  Future<void> _verifySessionInBackground(String token) async {
    try {
      final fresh = await _api.restoreSession(token).timeout(const Duration(seconds: 6));
      if (!mounted) return;
      unawaited(_saveSessionCache(fresh));
      if (_session == null || _session!.group.id != fresh.group.id) {
        setState(() => _session = fresh);
      }
    } on ApiException catch (e) {
      if (e.statusCode == 401 || e.statusCode == 404) {
        await _clearSessionCache();
        if (!mounted) return;
        setState(() {
          _session = null;
          _bannerNotice = e.message;
        });
      }
    } catch (_) {
      // Keep cached session active seamlessly when network is slow or offline
    }
  }

  Future<void> _onSessionReady(ChatSession session) async {
    unawaited(_saveSessionCache(session));
    if (!mounted) return;
    setState(() {
      _session = session;
      _bannerNotice = null;
    });
  }

  Future<void> _onExitChat({String? notice}) async {
    unawaited(_clearSessionCache());
    if (!mounted) return;
    setState(() {
      _session = null;
      _bannerNotice = notice;
    });
  }

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Pin2Meet',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFF0D9488)),
        scaffoldBackgroundColor: Colors.white,
        inputDecorationTheme: InputDecorationTheme(
          isDense: false,
          filled: true,
          fillColor: const Color(0xFFFAFAFA),
          floatingLabelBehavior: FloatingLabelBehavior.auto,
          floatingLabelAlignment: FloatingLabelAlignment.start,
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
        ),
      ),
      home: _session != null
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
            ),
    );
  }
}
