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
    var exportPostCalled = false;
    var exportGetCalled = false;
    final mockClient = MockClient((request) async {
      if (request.url.path == '/api/groups' && request.method == 'POST') {
        return http.Response(
          jsonEncode({
            'ok': true,
            'token': 'mock-token-123',
            'group': {
              'id': 'grp1',
              'code': '001',
              'title': 'Mela Group',
              'meetingNote': '',
              'pinLength': 4,
              'sharedPin': '4829',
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
              'memberPin': '4829',
            },
            'members': [
              {
                'id': 'mem1',
                'groupId': 'grp1',
                'name': 'Rahul',
                'phone': '9876543210',
                'isCreator': true,
                'online': true,
                'memberPin': '4829',
              },
              {
                'id': 'mem2',
                'groupId': 'grp1',
                'name': 'Priya',
                'phone': '9876500001',
                'isCreator': false,
                'online': false,
                'memberPin': '4829',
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
                'createdAt': DateTime.now().millisecondsSinceEpoch - 60000,
              }
            ],
          }),
          201,
        );
      }

      if (request.url.path == '/api/groups/export') {
        if (request.method == 'POST') {
          exportPostCalled = true;
          return http.Response(
            jsonEncode({
              'ok': true,
              'downloadPath': '/api/groups/export?dl=dl1',
              'filename': 'pin2meet-chat-001.txt',
            }),
            200,
          );
        }
        exportGetCalled = true;
        return http.Response(
          '=== Pin2Meet Chat Transcript ===\nGroup: Mela Group (#001)\nRahul: Meet near gate!',
          200,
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
    expect(find.textContaining('1 / 2'), findsOneWidget);
    expect(find.textContaining('Active'), findsNothing);
    expect(find.byTooltip('Delete Chat'), findsNothing);
    expect(find.text('2'), findsOneWidget);
    expect(find.text('Today'), findsOneWidget);
    expect(find.text('Where are you? 📍'), findsOneWidget);
    expect(find.byKey(const Key('chat_attach_photo_btn')), findsOneWidget);
    final msgField = tester.widget<TextField>(find.byKey(const Key('chat_message_field')));
    expect(msgField.maxLines, 1);

    // Tapping the chat input opens focus immediately in a single frame
    await tester.tap(find.byKey(const Key('chat_message_field')));
    await tester.pump();
    expect(msgField.focusNode?.hasFocus, isTrue);

    // Entering 501 words disables Send and displays counter alert
    final tooLongText = List.filled(501, 'hello').join(' ');
    await tester.enterText(find.byKey(const Key('chat_message_field')), tooLongText);
    await tester.pumpAndSettle();
    expect(find.text('501 / 500 words'), findsOneWidget);
    final disabledSend = tester.widget<IconButton>(find.byKey(const Key('chat_send_btn')));
    expect(disabledSend.onPressed, isNull);

    await tester.enterText(find.byKey(const Key('chat_message_field')), 'Meet near gate!');
    await tester.pumpAndSettle();
    await tester.tap(find.byKey(const Key('chat_send_btn')));
    await tester.pumpAndSettle();

    expect(find.text('Meet near gate!'), findsOneWidget);

    // Full-page Contacts list with S.No. and Creator-only View PINs toggle
    await tester.tap(find.byKey(const Key('chat_people_btn')));
    await tester.pumpAndSettle();
    expect(find.text('Group People (2)'), findsOneWidget);
    expect(find.text('1.'), findsOneWidget);
    expect(find.text('2.'), findsOneWidget);
    expect(find.byKey(const Key('contacts_toggle_pins_btn')), findsOneWidget);
    await tester.tap(find.byKey(const Key('contacts_toggle_pins_btn')));
    await tester.pumpAndSettle();
    expect(find.text('Group Shared PIN: 4829'), findsOneWidget);
    expect(find.text('PIN: 4829'), findsNWidgets(2));
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();

    // Profile screen: numeric Group ID, Group PIN, 1-line Exit/Delete, Creator Download
    await tester.tap(find.byKey(const Key('chat_profile_btn')));
    await tester.pumpAndSettle();
    expect(find.text('001'), findsOneWidget);
    expect(find.text('4829'), findsOneWidget);
    expect(find.text('9876543210 • Group Creator'), findsOneWidget);
    expect(find.text('Exit Chat'), findsOneWidget);
    expect(find.text('Delete Chat'), findsOneWidget);
    expect(find.byKey(const Key('profile_download_chat_btn')), findsOneWidget);

    await tester.ensureVisible(find.byKey(const Key('profile_download_chat_btn')));
    await tester.tap(find.byKey(const Key('profile_download_chat_btn')));
    await tester.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 150)));
    await tester.pumpAndSettle();
    expect(exportPostCalled, isTrue);
    final dialogShown = find.byKey(const Key('chat_export_preview_dialog')).evaluate().isNotEmpty;
    final snackShown = find.text('Downloading full chat transcript...').evaluate().isNotEmpty;
    expect(dialogShown || snackShown, isTrue);
    if (dialogShown) {
      expect(exportGetCalled, isTrue);
      expect(find.textContaining('Pin2Meet Chat Transcript'), findsOneWidget);
      await tester.tap(find.text('Close'));
      await tester.pumpAndSettle();
    }
  });

  testWidgets('Non-creator cannot view PINs, Delete Chat, or Download Full Chat', (
    WidgetTester tester,
  ) async {
    final mockClient = MockClient((request) async {
      if (request.url.path == '/api/groups/login') {
        return http.Response(
          jsonEncode({
            'ok': true,
            'token': 'member-token-1',
            'group': {
              'id': 'grp1',
              'code': '005',
              'title': 'Temple Group',
              'meetingNote': '',
              'pinLength': 4,
              'creatorName': 'Rahul',
              'creatorPhone': '9876543210',
              'status': 'active',
            },
            'member': {
              'id': 'mem2',
              'groupId': 'grp1',
              'name': 'Priya',
              'phone': '9876500001',
              'isCreator': false,
              'online': true,
            },
            'members': [
              {
                'id': 'mem1',
                'groupId': 'grp1',
                'name': 'Rahul',
                'phone': '9876543210',
                'isCreator': true,
                'online': false,
              },
              {
                'id': 'mem2',
                'groupId': 'grp1',
                'name': 'Priya',
                'phone': '9876500001',
                'isCreator': false,
                'online': true,
              },
            ],
            'messages': const [],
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

    await tester.enterText(find.byKey(const Key('open_phone_field')), '9876500001');
    await tester.enterText(find.byKey(const Key('open_pin_field')), '4829');
    await tester.tap(find.byKey(const Key('open_submit_btn')));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('chat_people_btn')));
    await tester.pumpAndSettle();
    expect(find.byKey(const Key('contacts_toggle_pins_btn')), findsNothing);
    expect(find.text('1.'), findsOneWidget);
    await tester.tap(find.byTooltip('Back'));
    await tester.pumpAndSettle();

    await tester.tap(find.byKey(const Key('chat_profile_btn')));
    await tester.pumpAndSettle();
    expect(find.text('Exit Chat'), findsOneWidget);
    expect(find.text('Delete Chat'), findsNothing);
    expect(find.byKey(const Key('profile_download_chat_btn')), findsNothing);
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
              'code': '002',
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
              'code': '002',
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

    expect(find.text('Found Deleted Record: "Mela Family" (002)'), findsOneWidget);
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
              'code': '002',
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

    expect(find.text('Chat Deleted: "Mela Family" (002)'), findsOneWidget);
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

  testWidgets(
    'Per-person PIN checkbox reveals Creator and each member PIN field and submits individual PINs',
    (WidgetTester tester) async {
      Map<String, dynamic>? capturedPayload;
      final mockClient = MockClient((request) async {
        if (request.url.path == '/api/groups' && request.method == 'POST') {
          capturedPayload = jsonDecode(request.body) as Map<String, dynamic>;
          return http.Response(
            jsonEncode({
              'ok': true,
              'token': 'ind-pin-token',
              'group': {
                'id': 'grp_ind',
                'code': '003',
                'title': 'Custom PIN Team',
                'meetingNote': '',
                'pinLength': 4,
                'usesIndividualPins': true,
                'creatorName': 'Amit',
                'creatorPhone': '9811111111',
                'status': 'active',
              },
              'member': {
                'id': 'm1',
                'groupId': 'grp_ind',
                'name': 'Amit',
                'phone': '9811111111',
                'isCreator': true,
                'online': true,
              },
              'members': [
                {
                  'id': 'm1',
                  'groupId': 'grp_ind',
                  'name': 'Amit',
                  'phone': '9811111111',
                  'isCreator': true,
                  'online': true,
                },
                {
                  'id': 'm2',
                  'groupId': 'grp_ind',
                  'name': 'Priya',
                  'phone': '9822222222',
                  'isCreator': false,
                  'online': false,
                },
              ],
              'messages': const [],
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

      await tester.tap(find.text('Create'));
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('creator_pin_field')), findsNothing);
      expect(find.byKey(const Key('member_pin_0')), findsNothing);
      expect(find.byKey(const Key('create_pin_field')), findsOneWidget);

      await tester.ensureVisible(find.byKey(const Key('individual_pins_checkbox')));
      await tester.tap(find.byKey(const Key('individual_pins_checkbox')));
      await tester.pumpAndSettle();

      expect(find.byKey(const Key('creator_pin_field')), findsOneWidget);
      expect(find.byKey(const Key('member_pin_0')), findsOneWidget);
      expect(find.byKey(const Key('create_pin_field')), findsNothing);

      await tester.enterText(find.byKey(const Key('create_title_field')), 'Custom PIN Team');
      await tester.enterText(find.byKey(const Key('creator_name_field')), 'Amit');
      await tester.enterText(find.byKey(const Key('creator_phone_field')), '9811111111');
      await tester.enterText(find.byKey(const Key('creator_pin_field')), '1122');

      await tester.enterText(find.widgetWithText(TextField, 'Person #2 Name'), 'Priya');
      await tester.enterText(
        find.widgetWithText(TextField, 'Person #2 Phone'),
        '9822222222',
      );
      await tester.enterText(find.byKey(const Key('member_pin_0')), '3344');

      await tester.ensureVisible(find.byKey(const Key('create_submit_btn')));
      await tester.tap(find.byKey(const Key('create_submit_btn')));
      await tester.pumpAndSettle();

      expect(capturedPayload?['individualPins'], true);
      expect(capturedPayload?['creatorPin'], '1122');
      expect((capturedPayload?['members'] as List).first['pin'], '3344');
      expect(find.text('Custom PIN Team'), findsOneWidget);
    },
  );

  testWidgets(
    'Scrolling down and pressing Next between inputs keeps focus inside text fields cleanly',
    (WidgetTester tester) async {
      final api = FindMeApiService(
        baseUrl: 'http://localhost:3000',
        client: MockClient((_) async => http.Response('{}', 404)),
      );

      await tester.pumpWidget(
        FindMeApp(apiService: api, skipBootRestore: true, enableRealtime: false),
      );
      await tester.pumpAndSettle();

      await tester.tap(find.text('Create'));
      await tester.pumpAndSettle();

      // Verify default shared PIN sits above People List (inside Creator box) and no "10 Digits" text in inputs
      expect(find.textContaining('10 Digits'), findsNothing);
      final pinTop = tester.getTopLeft(find.byKey(const Key('create_pin_field'))).dy;
      final peopleHeaderTop = tester.getTopLeft(find.text('People List (2/500)')).dy;
      expect(pinTop, lessThan(peopleHeaderTop));

      // Focus Creator Name
      await tester.tap(find.byKey(const Key('creator_name_field')));
      await tester.pumpAndSettle();
      expect(FocusManager.instance.primaryFocus, isNotNull);
      final initialFocus = FocusManager.instance.primaryFocus;

      // Drag/scroll down on the form while typing — focus must NOT drop!
      await tester.drag(find.byType(SingleChildScrollView).first, const Offset(0, -180));
      await tester.pumpAndSettle();
      expect(FocusManager.instance.primaryFocus, same(initialFocus));

      // Next action jumps cleanly from Creator Name -> Creator Phone -> Person #2 Name -> Person #2 Phone -> PIN
      for (var i = 0; i < 4; i++) {
        final prev = FocusManager.instance.primaryFocus;
        await tester.testTextInput.receiveAction(TextInputAction.next);
        await tester.pumpAndSettle();
        final next = FocusManager.instance.primaryFocus;
        expect(next, isNotNull);
        expect(next, isNot(same(prev)));
        final focusWidget = next?.context?.widget;
        expect(focusWidget, isA<Focus>());
        expect((focusWidget as Focus).debugLabel, 'EditableText');
      }
    },
  );

  testWidgets('Chat input sits cleanly above Android bottom navigation bar insets', (
    WidgetTester tester,
  ) async {
    final dpr = tester.view.devicePixelRatio;
    tester.view.padding = FakeViewPadding(bottom: 48 * dpr);
    tester.view.viewPadding = FakeViewPadding(bottom: 48 * dpr);
    addTearDown(() {
      tester.view.resetPadding();
      tester.view.resetViewPadding();
    });

    final mockClient = MockClient((request) async {
      if (request.url.path == '/api/groups/login') {
        return http.Response(
          jsonEncode({
            'ok': true,
            'token': 'nav-test-token',
            'group': {
              'id': 'grp_nav',
              'code': '009',
              'title': 'Nav Safe Chat',
              'meetingNote': '',
              'pinLength': 4,
              'creatorName': 'Rahul',
              'creatorPhone': '9876543210',
              'status': 'active',
            },
            'member': {
              'id': 'mem1',
              'groupId': 'grp_nav',
              'name': 'Rahul',
              'phone': '9876543210',
              'isCreator': true,
              'online': true,
            },
            'members': [
              {
                'id': 'mem1',
                'groupId': 'grp_nav',
                'name': 'Rahul',
                'phone': '9876543210',
                'isCreator': true,
                'online': true,
              },
            ],
            'messages': const [],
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

    final logicalHeight = tester.view.physicalSize.height / tester.view.devicePixelRatio;
    final fieldRect = tester.getRect(find.byKey(const Key('chat_message_field')));
    expect(fieldRect.bottom, lessThanOrEqualTo(logicalHeight - 48));
  });

  testWidgets('Cached session opens ChatScreen immediately and top logo tap refreshes HomeScreen', (
    WidgetTester tester,
  ) async {
    SharedPreferences.setMockInitialValues({
      'findme_session_token': 'cached-tok-1',
      'findme_session_cache': jsonEncode({
        'token': 'cached-tok-1',
        'group': {
          'id': 'grp_cached',
          'code': '012',
          'title': 'Instant Group',
          'meetingNote': '',
          'pinLength': 4,
          'creatorName': 'Rahul',
          'creatorPhone': '9876543210',
          'status': 'active',
        },
        'member': {
          'id': 'm1',
          'groupId': 'grp_cached',
          'name': 'Rahul',
          'phone': '9876543210',
          'isCreator': true,
          'online': true,
        },
        'members': [
          {
            'id': 'm1',
            'groupId': 'grp_cached',
            'name': 'Rahul',
            'phone': '9876543210',
            'isCreator': true,
            'online': true,
          },
        ],
        'messages': const [],
      }),
    });

    final slowApi = FindMeApiService(
      baseUrl: 'http://localhost:3000',
      client: MockClient((request) async {
        if (request.url.path == '/api/groups/session') {
          await Future<void>.delayed(const Duration(seconds: 2));
        }
        return http.Response('{}', 500);
      }),
    );

    await tester.pumpWidget(
      FindMeApp(apiService: slowApi, enableRealtime: false),
    );
    await tester.pump();
    await tester.pump();
    // Instant open: shows ChatScreen immediately from local cache without blocking spinner!
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.text('Instant Group'), findsOneWidget);
    await tester.pump(const Duration(seconds: 3));

    // Fresh launch with no session renders HomeScreen immediately and logo tap refreshes
    SharedPreferences.setMockInitialValues({});
    await tester.pumpWidget(
      FindMeApp(
        key: const ValueKey('fresh-home'),
        apiService: FindMeApiService(
          baseUrl: 'http://localhost:3000',
          client: MockClient((_) async => http.Response('{}', 404)),
        ),
        skipBootRestore: true,
        enableRealtime: false,
      ),
    );
    await tester.pump();
    expect(find.byType(CircularProgressIndicator), findsNothing);
    expect(find.byKey(const Key('home_brand_refresh_btn')), findsOneWidget);
    await tester.tap(find.byKey(const Key('home_brand_refresh_btn')));
    await tester.pump();
    expect(find.text('Refreshed'), findsOneWidget);
  });
}
