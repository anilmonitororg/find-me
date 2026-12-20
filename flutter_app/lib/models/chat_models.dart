class GroupInfo {
  const GroupInfo({
    required this.id,
    required this.code,
    required this.title,
    required this.meetingNote,
    required this.pinLength,
    this.usesIndividualPins = false,
    this.sharedPin,
    required this.creatorName,
    required this.creatorPhone,
    required this.status,
  });

  final String id;
  final String code;
  final String title;
  final String meetingNote;
  final int pinLength;
  final bool usesIndividualPins;
  final String? sharedPin;
  final String creatorName;
  final String creatorPhone;
  final String status;

  factory GroupInfo.fromJson(Map<String, dynamic> json) {
    return GroupInfo(
      id: json['id']?.toString() ?? '',
      code: json['code']?.toString() ?? '',
      title: json['title']?.toString() ?? 'Private Group',
      meetingNote: json['meetingNote']?.toString() ?? '',
      pinLength: (json['pinLength'] as num?)?.toInt() ?? 4,
      usesIndividualPins: json['usesIndividualPins'] == true,
      sharedPin: json['sharedPin']?.toString(),
      creatorName: json['creatorName']?.toString() ?? '',
      creatorPhone: json['creatorPhone']?.toString() ?? '',
      status: json['status']?.toString() ?? 'active',
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'code': code,
        'title': title,
        'meetingNote': meetingNote,
        'pinLength': pinLength,
        'usesIndividualPins': usesIndividualPins,
        if (sharedPin != null) 'sharedPin': sharedPin,
        'creatorName': creatorName,
        'creatorPhone': creatorPhone,
        'status': status,
      };
}

class MemberInfo {
  const MemberInfo({
    required this.id,
    required this.groupId,
    required this.name,
    required this.phone,
    this.memberPin,
    required this.isCreator,
    required this.online,
  });

  final String id;
  final String groupId;
  final String name;
  final String phone;
  final String? memberPin;
  final bool isCreator;
  final bool online;

  MemberInfo copyWith({bool? online}) {
    return MemberInfo(
      id: id,
      groupId: groupId,
      name: name,
      phone: phone,
      memberPin: memberPin,
      isCreator: isCreator,
      online: online ?? this.online,
    );
  }

  factory MemberInfo.fromJson(Map<String, dynamic> json) {
    return MemberInfo(
      id: json['id']?.toString() ?? '',
      groupId: json['groupId']?.toString() ?? '',
      name: json['name']?.toString() ?? '',
      phone: json['phone']?.toString() ?? '',
      memberPin: json['memberPin']?.toString(),
      isCreator: json['isCreator'] == true,
      online: json['online'] == true,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'groupId': groupId,
        'name': name,
        'phone': phone,
        if (memberPin != null) 'memberPin': memberPin,
        'isCreator': isCreator,
        'online': online,
      };
}

class ChatMessage {
  const ChatMessage({
    required this.id,
    required this.groupId,
    required this.memberId,
    required this.senderName,
    required this.senderPhone,
    required this.isSystem,
    required this.content,
    this.imageUrl,
    required this.createdAt,
  });

  final String id;
  final String groupId;
  final String? memberId;
  final String senderName;
  final String senderPhone;
  final bool isSystem;
  final String content;
  final String? imageUrl;
  final int createdAt;

  factory ChatMessage.fromJson(Map<String, dynamic> json) {
    return ChatMessage(
      id: json['id']?.toString() ?? '',
      groupId: json['groupId']?.toString() ?? '',
      memberId: json['memberId']?.toString(),
      senderName: json['senderName']?.toString() ?? '',
      senderPhone: json['senderPhone']?.toString() ?? '',
      isSystem: json['isSystem'] == true,
      content: json['content']?.toString() ?? '',
      imageUrl: json['imageUrl']?.toString(),
      createdAt: (json['createdAt'] as num?)?.toInt() ?? 0,
    );
  }

  Map<String, dynamic> toJson() => {
        'id': id,
        'groupId': groupId,
        'memberId': memberId,
        'senderName': senderName,
        'senderPhone': senderPhone,
        'isSystem': isSystem,
        'content': content,
        if (imageUrl != null) 'imageUrl': imageUrl,
        'createdAt': createdAt,
      };
}

class ChatSession {
  const ChatSession({
    required this.token,
    required this.group,
    required this.member,
    required this.members,
    required this.messages,
  });

  final String token;
  final GroupInfo group;
  final MemberInfo member;
  final List<MemberInfo> members;
  final List<ChatMessage> messages;

  factory ChatSession.fromJson(Map<String, dynamic> json, {String? fallbackToken}) {
    final rawMembers = (json['members'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(MemberInfo.fromJson)
        .toList();
    final rawMessages = (json['messages'] as List<dynamic>? ?? const [])
        .whereType<Map<String, dynamic>>()
        .map(ChatMessage.fromJson)
        .toList();

    return ChatSession(
      token: json['token']?.toString() ?? fallbackToken ?? '',
      group: GroupInfo.fromJson(json['group'] as Map<String, dynamic>? ?? const {}),
      member: MemberInfo.fromJson(json['member'] as Map<String, dynamic>? ?? const {}),
      members: rawMembers,
      messages: rawMessages,
    );
  }

  Map<String, dynamic> toJson({int maxMessages = 40}) {
    final recentMessages = messages.length > maxMessages
        ? messages.sublist(messages.length - maxMessages)
        : messages;
    return {
      'token': token,
      'group': group.toJson(),
      'member': member.toJson(),
      'members': members.map((m) => m.toJson()).toList(),
      'messages': recentMessages.map((msg) => msg.toJson()).toList(),
    };
  }
}

class MemberDraftInput {
  MemberDraftInput({this.name = '', this.phone = '', this.pin = ''});

  String name;
  String phone;
  String pin;

  Map<String, String> toJson() => {
        'name': name.trim(),
        'phone': phone.trim(),
        if (pin.trim().isNotEmpty) 'pin': pin.trim(),
      };
}

class RestorableRecord {
  const RestorableRecord({
    required this.id,
    required this.code,
    required this.title,
    required this.creatorName,
    required this.creatorPhone,
    required this.memberCount,
    required this.deletedAt,
    required this.daysLeft,
  });

  final String id;
  final String code;
  final String title;
  final String creatorName;
  final String creatorPhone;
  final int memberCount;
  final int deletedAt;
  final int daysLeft;

  factory RestorableRecord.fromJson(Map<String, dynamic> json) {
    return RestorableRecord(
      id: json['id']?.toString() ?? '',
      code: json['code']?.toString() ?? '',
      title: json['title']?.toString() ?? 'Private Group',
      creatorName: json['creatorName']?.toString() ?? '',
      creatorPhone: json['creatorPhone']?.toString() ?? '',
      memberCount: (json['memberCount'] as num?)?.toInt() ?? 1,
      deletedAt: (json['deletedAt'] as num?)?.toInt() ?? 0,
      daysLeft: (json['daysLeft'] as num?)?.toInt() ?? 30,
    );
  }
}

class ApiException implements Exception {
  const ApiException({
    required this.message,
    this.code = '',
    this.suggestCreate = false,
    this.canRestore = false,
    this.restoreToken,
    this.restorableRecord,
    this.statusCode = 400,
  });

  final String message;
  final String code;
  final bool suggestCreate;
  final bool canRestore;
  final String? restoreToken;
  final RestorableRecord? restorableRecord;
  final int statusCode;

  @override
  String toString() => message;
}
