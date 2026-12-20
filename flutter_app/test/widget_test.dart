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

  test('defaultBaseUrl points to live Pin2Meet domain unless overridden', () {
    expect(FindMeApiService.defaultBaseUrl(), 'https://pin2meet.xpertbite.in');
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
    expect(find.byIcon(Icons.dns_outlined), findsNothing);
    expect(find.byKey(const Key('home_profile_btn')), findsOneWidget);

    await tester.tap(find.byKey(const Key('home_profile_btn')));
    await tester.pumpAndSettle();
    expect(find.text('Pin2Meet Profile'), findsOneWidget);
    expect(find.text('About App'), findsOneWidget);
    expect(find.text('How to Use (Easy Steps)'), findsOneWidget);
    expect(find.text('Help'), findsOneWidget);
    expect(find.byKey(const Key('profile_help_email')), findsOneWidget);
    expect(find.text('anilarangi6@gmail.com'), findsOneWidget);
    expect(find.byType(BottomSheet), findsNothing);
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();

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
              'code': 'P2M-12AB',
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

    await tester.tap(find.byKey(const Key('chat_profile_btn')));
    await tester.pumpAndSettle();
    expect(find.text('P2M-12AB'), findsOneWidget);
    expect(find.text('9876543210 • Group Creator'), findsOneWidget);
  });

  testWidgets('Creator can restore a deleted chat within 30 days by found record name', (
    WidgetTester tester,
  ) async {
    final mockClient = MockClient((request) async {
      if (request.url.path == '/api/groups/login') {
        return http.Response(
          jsonEncode({
            'ok': false,
            'code': 'DELETED_RESTORABLE',
            'canRestore': true,
            'suggestCreate': true,
            'restoreToken': 'restore-tok-999',
            'deletedRecord': {
              'id': 'grp9',
              'code': 'P2M-7788',
              'title': 'Mela Family',
              'creatorName': 'Rahul',
              'memberCount': 3,
              'deletedAt': 1700000000000,
              'daysLeft': 28,
            },
            'message': 'Found deleted record "Mela Family" (P2M-7788).',
          }),
          409,
        );
      }

      if (request.url.path == '/api/groups/restore' && request.method == 'POST') {
        return http.Response(
          jsonEncode({
            'ok': true,
            'token': 'restored-member-token',
            'group': {
              'id': 'grp9',
              'code': 'P2M-7788',
              'title': 'Mela Family',
              'meetingNote': '',
              'pinLength': 4,
              'creatorName': 'Rahul',
              'creatorPhone': '9876543210',
              'status': 'active',
            },
            'member': {
              'id': 'mem1',
              'groupId': 'grp9',
              'name': 'Rahul',
              'phone': '9876543210',
              'isCreator': true,
              'online': true,
            },
            'members': [
              {
                'id': 'mem1',
                'groupId': 'grp9',
                'name': 'Rahul',
                'phone': '9876543210',
                'isCreator': true,
                'online': true,
              },
            ],
            'messages': [
              {
                'id': 'm1',
                'groupId': 'grp9',
                'memberId': 'mem1',
                'senderName': 'Rahul',
                'senderPhone': '9876543210',
                'isSystem': false,
                'content': 'Old message before delete',
                'createdAt': 1700000000000,
              },
            ],
          }),
          200,
        );
      }

      return http.Response('{}', 404);
    });

    final api = FindMeApiService(baseUrl: 'http://localhost:3000', client: mockClient);

    await tester.pumpWidget(
      FindMeApp(apiService: api, skipBootRestore: true, enableRealtime: false),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('open_phone_field')), '9876543210');
    await tester.enterText(find.byKey(const Key('open_pin_field')), '4829');
    await tester.tap(find.byKey(const Key('open_submit_btn')));
    await tester.pumpAndSettle();

    expect(find.text('Found Deleted Record: "Mela Family" (P2M-7788)'), findsOneWidget);
    expect(find.textContaining('28 days left'), findsOneWidget);

    await tester.tap(find.byKey(const Key('restore_submit_btn')));
    await tester.pumpAndSettle();

    expect(find.text('Mela Family'), findsOneWidget);
    expect(find.text('Old message before delete'), findsOneWidget);
  });

  testWidgets('Team member sees creator name and phone when chat was deleted', (
    WidgetTester tester,
  ) async {
    final mockClient = MockClient((request) async {
      if (request.url.path == '/api/groups/login') {
        return http.Response(
          jsonEncode({
            'ok': false,
            'code': 'DELETED_MEMBER_NOTICE',
            'canRestore': false,
            'suggestCreate': true,
            'deletedRecord': {
              'id': 'grp9',
              'code': 'P2M-7788',
              'title': 'Mela Family',
              'creatorName': 'Rahul',
              'creatorPhone': '9876543210',
              'memberCount': 3,
              'deletedAt': 1700000000000,
              'daysLeft': 28,
            },
            'message': 'Only creator Rahul (9876543210) can restore it.',
          }),
          409,
        );
      }
      return http.Response('{}', 404);
    });

    final api = FindMeApiService(baseUrl: 'http://localhost:3000', client: mockClient);

    await tester.pumpWidget(
      FindMeApp(apiService: api, skipBootRestore: true, enableRealtime: false),
    );
    await tester.pumpAndSettle();

    await tester.enterText(find.byKey(const Key('open_phone_field')), '9876500001');
    await tester.enterText(find.byKey(const Key('open_pin_field')), '4829');
    await tester.tap(find.byKey(const Key('open_submit_btn')));
    await tester.pumpAndSettle();

    expect(find.text('Chat Deleted: "Mela Family" (P2M-7788)'), findsOneWidget);
    expect(find.text('Creator: Rahul (9876543210)'), findsOneWidget);
    expect(find.text('Call Creator (Rahul)'), findsOneWidget);
    expect(find.byKey(const Key('restore_submit_btn')), findsNothing);
  });

  testWidgets(
    'Top switcher stays locked full width, enforces 10-digit phone & 4-digit PIN, and exposes links',
    (WidgetTester tester) async {
      final api = FindMeApiService(baseUrl: 'http://localhost:3000', client: MockClient((_) async => http.Response('{}', 404)));

      await tester.pumpWidget(
        FindMeApp(apiService: api, skipBootRestore: true, enableRealtime: false),
      );
      await tester.pumpAndSettle();

      // Website & Privacy Policy links present on main screen
      expect(find.byKey(const Key('home_website_link')), findsOneWidget);
      expect(find.byKey(const Key('home_privacy_link')), findsOneWidget);

      // Measure top switcher bar before switching tabs
      final openRect = tester.getRect(find.byKey(const Key('top_tab_switcher_bar')));
      expect(openRect.top, lessThan(120));

      // Phone caps at 10 digits & PIN caps at 4 digits; no "only" text on PIN labels
      await tester.enterText(find.byKey(const Key('open_phone_field')), '9876543210999');
      await tester.enterText(find.byKey(const Key('open_pin_field')), '482956');
      final openPhone = tester.widget<TextField>(find.byKey(const Key('open_phone_field')));
      final openPin = tester.widget<TextField>(find.byKey(const Key('open_pin_field')));
      expect(openPhone.controller?.text, '9876543210');
      expect(openPin.controller?.text, '4829');
      expect(find.textContaining('only'), findsNothing);

      // Switch to Create tab and verify top switcher bar keeps exact same position & full width
      await tester.tap(find.text('Create'));
      await tester.pumpAndSettle();

      final createRect = tester.getRect(find.byKey(const Key('top_tab_switcher_bar')));
      expect(createRect, openRect);

      // Initially shows 1 person field (Person #2); clicking Add Person reveals next (Person #3)
      expect(find.text('People List (2/500)'), findsOneWidget);
      expect(find.text('Person #2 Name'), findsOneWidget);
      expect(find.text('Person #3 Name'), findsNothing);
      await tester.ensureVisible(find.byKey(const Key('add_person_btn')));
      await tester.tap(find.byKey(const Key('add_person_btn')));
      await tester.pumpAndSettle();
      expect(find.text('People List (3/500)'), findsOneWidget);
      expect(find.text('Person #3 Name'), findsOneWidget);

      // Create PIN also strictly caps at 4 digits
      await tester.enterText(find.byKey(const Key('create_pin_field')), '123456');
      final createPin = tester.widget<TextField>(find.byKey(const Key('create_pin_field')));
      expect(createPin.controller?.text, '1234');
    },
  );
}
