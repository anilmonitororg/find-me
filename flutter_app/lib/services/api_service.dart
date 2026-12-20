import 'dart:convert';
import 'package:http/http.dart' as http;
import '../models/chat_models.dart';

class FindMeApiService {
  FindMeApiService({
    String? baseUrl,
    http.Client? client,
  })  : _baseUrl = _normalizeBaseUrl(baseUrl ?? defaultBaseUrl()),
        _client = client ?? http.Client();

  static const String _envBaseUrl = String.fromEnvironment('API_BASE_URL');
  static const String _envSocketUrl = String.fromEnvironment('SOCKET_URL');
  static const String productionBaseUrl = 'https://pin2meet.xpertbite.in';
  static const Duration _timeout = Duration(seconds: 12);

  final String _baseUrl;
  final http.Client _client;

  String get baseUrl => _baseUrl;

  /// Returns true when backend runs on Vercel Serverless (no persistent Socket.IO server)
  /// so ChatScreen starts REST Live Sync immediately with zero handshake delay.
  bool get prefersServerlessSync {
    if (_envSocketUrl.trim().isNotEmpty) return false;
    final lower = _baseUrl.toLowerCase();
    return lower.contains('pin2meet.xpertbite.in') || lower.contains('.vercel.app');
  }

  String get socketUrl {
    if (_envSocketUrl.trim().isNotEmpty) {
      return _normalizeBaseUrl(_envSocketUrl);
    }
    return _baseUrl;
  }

  static String defaultBaseUrl() {
    if (_envBaseUrl.trim().isNotEmpty) {
      return _normalizeBaseUrl(_envBaseUrl);
    }
    return productionBaseUrl;
  }

  static String _normalizeBaseUrl(String raw) {
    var trimmed = raw.trim();
    if (trimmed.isEmpty) return productionBaseUrl;
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      trimmed = 'https://$trimmed';
    }
    while (trimmed.endsWith('/')) {
      trimmed = trimmed.substring(0, trimmed.length - 1);
    }
    return trimmed;
  }

  Uri _uri(String path, [Map<String, String>? query]) {
    final parsed = Uri.parse('$_baseUrl$path');
    return query == null ? parsed : parsed.replace(queryParameters: query);
  }

  Map<String, dynamic> _decodeJson(http.Response res) {
    if (res.body.isEmpty) return const {};
    final decoded = jsonDecode(res.body);
    if (decoded is Map<String, dynamic>) return decoded;
    return const {};
  }

  Never _throwApiError(http.Response res, Map<String, dynamic> data) {
    final rawRecord = data['deletedRecord'];
    throw ApiException(
      message: data['message']?.toString() ?? 'Request failed (${res.statusCode}).',
      code: data['code']?.toString() ?? '',
      suggestCreate: data['suggestCreate'] == true,
      canRestore: data['canRestore'] == true,
      restoreToken: data['restoreToken']?.toString(),
      restorableRecord: rawRecord is Map<String, dynamic>
          ? RestorableRecord.fromJson(rawRecord)
          : null,
      statusCode: res.statusCode,
    );
  }

  Future<ChatSession> createGroup({
    required String creatorName,
    required String creatorPhone,
    required String pin,
    required List<MemberDraftInput> members,
    String title = '',
    bool individualPins = false,
    String? creatorPin,
  }) async {
    final res = await _client
        .post(
          _uri('/api/groups'),
          headers: const {'Content-Type': 'application/json'},
          body: jsonEncode({
            'title': title.trim(),
            'creatorName': creatorName.trim(),
            'creatorPhone': creatorPhone.trim(),
            'individualPins': individualPins,
            if (creatorPin != null && creatorPin.trim().isNotEmpty)
              'creatorPin': creatorPin.trim(),
            'pin': pin.trim(),
            'members': members.map((m) => m.toJson()).toList(),
          }),
        )
        .timeout(_timeout);

    final data = _decodeJson(res);
    if (res.statusCode >= 400 || data['ok'] != true) {
      _throwApiError(res, data);
    }
    return ChatSession.fromJson(data);
  }

  Future<ChatSession> loginWithPhonePin({
    required String phone,
    required String pin,
  }) async {
    final res = await _client
        .post(
          _uri('/api/groups/login'),
          headers: const {'Content-Type': 'application/json'},
          body: jsonEncode({
            'phone': phone.trim(),
            'pin': pin.trim(),
          }),
        )
        .timeout(_timeout);

    final data = _decodeJson(res);
    if (res.statusCode >= 400 || data['ok'] != true) {
      _throwApiError(res, data);
    }
    return ChatSession.fromJson(data);
  }

  Future<ChatSession> restoreDeletedChat(String restoreToken) async {
    final res = await _client
        .post(
          _uri('/api/groups/restore'),
          headers: const {'Content-Type': 'application/json'},
          body: jsonEncode({'restoreToken': restoreToken}),
        )
        .timeout(_timeout);

    final data = _decodeJson(res);
    if (res.statusCode >= 400 || data['ok'] != true) {
      _throwApiError(res, data);
    }
    return ChatSession.fromJson(data);
  }

  Future<ChatSession> restoreSession(String token) async {
    final res = await _client
        .get(
          _uri('/api/groups/session'),
          headers: {'Authorization': 'Bearer $token'},
        )
        .timeout(_timeout);

    final data = _decodeJson(res);
    if (res.statusCode >= 400 || data['ok'] != true) {
      _throwApiError(res, data);
    }
    return ChatSession.fromJson(data, fallbackToken: token);
  }

  Future<({List<MemberInfo> members, List<ChatMessage> messages})> fetchMessagesAfter({
    required String token,
    required int afterTs,
  }) async {
    final res = await _client
        .get(
          _uri('/api/groups/messages', {'after': '$afterTs'}),
          headers: {'Authorization': 'Bearer $token'},
        )
        .timeout(_timeout);

    final data = _decodeJson(res);
    if (res.statusCode >= 400 || data['ok'] != true) {
      _throwApiError(res, data);
    }

    final members = (data['members'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(MemberInfo.fromJson)
        .toList();
    final messages = (data['messages'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(ChatMessage.fromJson)
        .toList();

    return (members: members, messages: messages);
  }

  Future<ChatMessage> sendMessageRest({
    required String token,
    String content = '',
    String? imageUrl,
  }) async {
    final res = await _client
        .post(
          _uri('/api/groups/messages'),
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer $token',
          },
          body: jsonEncode({
            'content': content.trim(),
            if (imageUrl != null && imageUrl.trim().isNotEmpty)
              'imageUrl': imageUrl.trim(),
          }),
        )
        .timeout(_timeout);

    final data = _decodeJson(res);
    if (res.statusCode >= 400 || data['ok'] != true) {
      _throwApiError(res, data);
    }
    return ChatMessage.fromJson(data['message'] as Map<String, dynamic>);
  }

  Future<String> uploadPhoto({
    required String token,
    required List<int> bytes,
    required String filename,
  }) async {
    final request = http.MultipartRequest('POST', _uri('/api/groups/upload'))
      ..headers['Authorization'] = 'Bearer $token'
      ..files.add(http.MultipartFile.fromBytes('file', bytes, filename: filename));

    final streamed = await _client.send(request).timeout(const Duration(seconds: 30));
    final res = await http.Response.fromStream(streamed);
    final data = _decodeJson(res);
    if (res.statusCode >= 400 || data['ok'] != true || data['imageUrl'] == null) {
      _throwApiError(res, data);
    }
    return data['imageUrl'].toString();
  }

  Future<Uri> requestExportDownloadUrl(String token) async {
    final res = await _client
        .post(
          _uri('/api/groups/export'),
          headers: {'Authorization': 'Bearer $token'},
        )
        .timeout(_timeout);

    final data = _decodeJson(res);
    if (res.statusCode >= 400 || data['ok'] != true || data['downloadPath'] == null) {
      _throwApiError(res, data);
    }
    return Uri.parse('$_baseUrl${data['downloadPath']}');
  }

  Future<String> fetchExportChatText(String token) async {
    final res = await _client
        .get(
          _uri('/api/groups/export'),
          headers: {'Authorization': 'Bearer $token'},
        )
        .timeout(_timeout);

    if (res.statusCode >= 400) {
      final data = _decodeJson(res);
      _throwApiError(res, data);
    }
    return res.body;
  }

  Future<void> deleteCurrentChat(String token) async {
    final res = await _client
        .delete(
          _uri('/api/groups/current'),
          headers: {
            'Content-Type': 'application/json',
            'Authorization': 'Bearer $token',
          },
          body: jsonEncode({'reason': 'Deleted by group creator (Pin2Meet app)'}),
        )
        .timeout(_timeout);

    final data = _decodeJson(res);
    if (res.statusCode >= 400 || data['ok'] != true) {
      _throwApiError(res, data);
    }
  }
}
