import 'dart:convert';
import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:find_me_app/main.dart';
import 'package:find_me_app/services/api_service.dart';

void main() {
  setUp(() {
    SharedPreferences.setMockInitialValues({});
  });

  test('defaultBaseUrl points to live Vercel site unless overridden', () {
    expect(FindMeApiService.defaultBaseUrl(), 'https://finddmenew.vercel.app');
  });

  testWidgets('Open Chat shows No record found suggestion and switches to Create', (
    WidgetTester tester,
  ) async {
    final mockClient = MockClient((request) async {
      if (request.url.path == '/api/groups/login') {
        return http.Response(
          jsonEncode({
            'ok': false,
            'code': 'NO_RECORD_FOUND',
            'suggestCreate': true,
            'message': 'No record found for this phone number.',
          }),
          404,
        );
      }
      return http.Response('{}', 404);
    });

    final api = FindMeApiService(baseUrl: 'http://localhost:3000', client: mockClient);

    await tester.pumpWidget(
      FindMeApp(apiService: api, skipBootRestore: true, enableRealtime: false),
    );
    await tester.pumpAndSettle();

    expect(find.text('Open Chat'), findsWidgets);
    expect(find.text('Create'), findsOneWidget);

    await tester.enterText(find.byKey(const Key('open_phone_field')), '9876543210');
    await tester.enterText(find.byKey(const Key('open_pin_field')), '4829');
    await tester.tap(find.byKey(const Key('open_submit_btn')));
    await tester.pumpAndSettle();

    expect(find.text('No record found for this phone number.'), findsOneWidget);
    expect(find.text('Create New Record'), findsOneWidget);

    await tester.tap(find.text('Create New Record'));
    await tester.pumpAndSettle();

    expect(find.text('Create Group & Private Chat'), findsOneWidget);
    final creatorPhoneField = tester.widget<TextField>(
      find.byKey(const Key('creator_phone_field')),
    );
    expect(creatorPhoneField.controller?.text, '9876543210');
  });

  testWidgets('Create group opens ChatScreen and sends a message', (
    WidgetTester tester,
  ) async {
    final mockClient = MockClient((request) async {
      if (request.url.path == '/api/groups' && request.method == 'POST') {
        return http.Response(
          jsonEncode({
            'ok': true,
            'token': 'mock-token-123',
            'group': {
              'id': 'grp1',
              'code': 'FM-12AB',
              'title': 'Mela Group',
              'meetingNote': '',
              'pinLength': 4,
              'creatorName': 'Rahul',
              'creatorPhone': '9876543210',
              'status': 'active',
            },
            'member': {
              'id': 'mem1',
              'groupId': 'grp1',
              'name': 'Rahul',
              'phone': '9876543210',
              'isCreator': true,
              'online': true,
            },
            'members': [
              {
                'id': 'mem1',
                'groupId': 'grp1',
                'name': 'Rahul',
                'phone': '9876543210',
                'isCreator': true,
                'online': true,
              },
              {
                'id': 'mem2',
                'groupId': 'grp1',
                'name': 'Priya',
                'phone': '9876500001',
                'isCreator': false,
                'online': false,
              },
            ],
            'messages': [
              {
                'id': 'msg0',
                'groupId': 'grp1',
                'memberId': null,
                'senderName': 'System',
                'senderPhone': '',
                'isSystem': true,
                'content': 'Private group "Mela Group" created.',
                'createdAt': 1700000000000,
              }
            ],
          }),
          201,
        );
      }

      if (request.url.path == '/api/groups/messages' && request.method == 'POST') {
        final body = jsonDecode(request.body) as Map<String, dynamic>;
        return http.Response(
          jsonEncode({
            'ok': true,
            'message': {
              'id': 'msg1',
              'groupId': 'grp1',
              'memberId': 'mem1',
              'senderName': 'Rahul',
              'senderPhone': '9876543210',
              'isSystem': false,
              'content': body['content'],
              'createdAt': 1700000005000,
            },
          }),
          201,
        );
      }

      return http.Response('{}', 404);
    });

    final api = FindMeApiService(baseUrl: 'http://localhost:3000', client: mockClient);

    await tester.pumpWidget(
      FindMeApp(apiService: api, skipBootRestore: true, enableRealtime: false),
    );
    await tester.pumpAndSettle();

    // Switch to Create tab
    await tester.tap(find.text('Create'));
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('create_title_field')), 'Mela Group');
    await tester.enterText(find.byKey(const Key('creator_name_field')), 'Rahul');
    await tester.enterText(find.byKey(const Key('creator_phone_field')), '9876543210');
    await tester.enterText(find.byKey(const Key('create_pin_field')), '4829');

    await tester.ensureVisible(find.byKey(const Key('create_submit_btn')));
    await tester.tap(find.byKey(const Key('create_submit_btn')));
    await tester.pumpAndSettle();

    expect(find.text('Mela Group'), findsOneWidget);
    expect(find.textContaining('1 / 2 Active'), findsOneWidget);
    expect(find.text('2'), findsOneWidget);

    await tester.enterText(find.byKey(const Key('chat_message_field')), 'Meet near gate!');
    await tester.tap(find.byKey(const Key('chat_send_btn')));
    await tester.pumpAndSettle();

    expect(find.text('Meet near gate!'), findsOneWidget);
  });
}
