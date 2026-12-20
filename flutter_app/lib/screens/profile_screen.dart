import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';
import '../models/chat_models.dart';
import '../services/api_service.dart';

class ProfileScreen extends StatelessWidget {
  const ProfileScreen({
    super.key,
    this.session,
    this.onlineCount,
    this.memberCount,
    this.onExitChat,
    this.onDeleteChat,
    this.onDownloadChat,
  });

  final ChatSession? session;
  final int? onlineCount;
  final int? memberCount;
  final VoidCallback? onExitChat;
  final VoidCallback? onDeleteChat;
  final VoidCallback? onDownloadChat;

  static const String supportEmail = 'anilarangi6@gmail.com';

  Future<void> _openUrl(String url) async {
    await launchUrl(
      Uri.parse(url),
      mode: LaunchMode.externalApplication,
    );
  }

  Future<void> _openHelpEmail() async {
    await launchUrl(
      Uri(
        scheme: 'mailto',
        path: supportEmail,
        queryParameters: const {'subject': 'Pin2Meet Help'},
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final activeSession = session;

    return Scaffold(
      backgroundColor: Colors.white,
      appBar: AppBar(
        backgroundColor: Colors.white,
        surfaceTintColor: Colors.white,
        elevation: 0,
        bottom: const PreferredSize(
          preferredSize: Size.fromHeight(1),
          child: Divider(height: 1, thickness: 1, color: Color(0xFFE2E8F0)),
        ),
        title: const Text(
          'Pin2Meet Profile',
          style: TextStyle(fontSize: 18, fontWeight: FontWeight.w700),
        ),
      ),
      body: SafeArea(
        child: SingleChildScrollView(
          padding: const EdgeInsets.fromLTRB(20, 20, 20, 32),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
            Row(
              children: [
                Image.asset(
                  'assets/images/logo.png',
                  width: 48,
                  height: 48,
                  fit: BoxFit.contain,
                ),
                const SizedBox(width: 14),
                const Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(
                        'Pin2Meet',
                        style: TextStyle(fontSize: 20, fontWeight: FontWeight.w800),
                      ),
                      SizedBox(height: 2),
                      Text(
                        'Simple group contact & chat with a 4-digit PIN',
                        style: TextStyle(fontSize: 13, color: Color(0xFF64748B)),
                      ),
                    ],
                  ),
                ),
              ],
            ),
            if (activeSession != null) ...[
              const SizedBox(height: 24),
              _buildActiveSessionSection(context, activeSession),
            ],
            const SizedBox(height: 24),
            const Text(
              'About App',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 8),
            const Text(
              'Pin2Meet helps you stay connected with your family, friends, or group without making an account. '
              'Before a trip, mela, wedding, or visiting a place where phones are not allowed, save everyone\'s '
              '10-digit phone number with a 4-digit PIN. Later, anyone in the group can open the chat from any phone '
              'to see numbers, call, and send messages.',
              style: TextStyle(
                fontSize: 14,
                height: 1.55,
                color: Color(0xFF334155),
              ),
            ),
            const SizedBox(height: 24),
            const Divider(height: 1, color: Color(0xFFE2E8F0)),
            const SizedBox(height: 20),
            const Text(
              'How to Use (Easy Steps)',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 12),
            const _StepRow(
              number: '1',
              title: 'Create a Group',
              description:
                  'Open Create, enter your name and 10-digit phone number, add up to 500 people, and choose a 4-digit PIN.',
            ),
            const SizedBox(height: 12),
            const _StepRow(
              number: '2',
              title: 'Share Your 4-Digit PIN',
              description:
                  'Tell your 4-digit PIN to the people you added so they can unlock the group anytime.',
            ),
            const SizedBox(height: 12),
            const _StepRow(
              number: '3',
              title: 'Open Chat From Any Phone',
              description:
                  'Open the app on any phone, enter a saved 10-digit number and the 4-digit PIN to view contacts, call, or chat.',
            ),
            const SizedBox(height: 12),
            const _StepRow(
              number: '4',
              title: 'Delete & 30-Day Restore',
              description:
                  'When done, the group creator can delete the chat. Creators can also restore it within 30 days using the same phone and PIN.',
            ),
            const SizedBox(height: 24),
            const Divider(height: 1, color: Color(0xFFE2E8F0)),
            const SizedBox(height: 20),
            const Text(
              'Help',
              style: TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
            ),
            const SizedBox(height: 8),
            ListTile(
              key: const Key('profile_help_email'),
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.mail_outline_rounded, color: Color(0xFF0F766E)),
              title: const Text(
                'Need Help? Email Us',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
              ),
              subtitle: const Text(
                supportEmail,
                style: TextStyle(fontSize: 13, color: Color(0xFF475569)),
              ),
              trailing: const Icon(Icons.chevron_right, color: Color(0xFF94A3B8)),
              onTap: _openHelpEmail,
            ),
            const Divider(height: 1, color: Color(0xFFF1F5F9)),
            ListTile(
              key: const Key('profile_website_link'),
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.language_rounded, color: Color(0xFF0F766E)),
              title: const Text(
                'Website',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
              ),
              subtitle: const Text(
                FindMeApiService.productionBaseUrl,
                style: TextStyle(fontSize: 13, color: Color(0xFF475569)),
              ),
              trailing: const Icon(Icons.chevron_right, color: Color(0xFF94A3B8)),
              onTap: () => _openUrl(FindMeApiService.productionBaseUrl),
            ),
            const Divider(height: 1, color: Color(0xFFF1F5F9)),
            ListTile(
              key: const Key('profile_privacy_link'),
              contentPadding: EdgeInsets.zero,
              leading: const Icon(Icons.privacy_tip_outlined, color: Color(0xFF0F766E)),
              title: const Text(
                'Privacy Policy',
                style: TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
              ),
              subtitle: const Text(
                '${FindMeApiService.productionBaseUrl}/privacy',
                style: TextStyle(fontSize: 13, color: Color(0xFF475569)),
              ),
              trailing: const Icon(Icons.chevron_right, color: Color(0xFF94A3B8)),
              onTap: () => _openUrl('${FindMeApiService.productionBaseUrl}/privacy'),
            ),
          ],
        ),
        ),
      ),
    );
  }

  Widget _buildActiveSessionSection(BuildContext context, ChatSession active) {
    final me = active.member;
    final grp = active.group;
    final totalMembers = memberCount ?? active.members.length;
    final activeNow = onlineCount ?? active.members.where((m) => m.online).length;

    return Container(
      padding: const EdgeInsets.all(16),
      decoration: BoxDecoration(
        color: const Color(0xFFF8FAFC),
        borderRadius: BorderRadius.circular(12),
        border: Border.all(color: const Color(0xFFE2E8F0)),
      ),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(
            me.name,
            style: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
          ),
          const SizedBox(height: 2),
          Text(
            '${me.phone} • ${me.isCreator ? "Group Creator" : "Team Member"}',
            style: const TextStyle(fontSize: 13, color: Color(0xFF64748B)),
          ),
          const SizedBox(height: 12),
          const Divider(height: 1, color: Color(0xFFE2E8F0)),
          const SizedBox(height: 10),
          _infoRow('Group', grp.title),
          const SizedBox(height: 6),
          _infoRow('Group ID', grp.code),
          const SizedBox(height: 6),
          _infoRow('Active Now', '$activeNow / $totalMembers online'),
          const SizedBox(height: 6),
          _infoRow('PIN Length', '${grp.pinLength} digits'),
          if (me.isCreator && grp.sharedPin != null) ...[
            const SizedBox(height: 6),
            _infoRow('Group PIN', grp.sharedPin!),
          ],
          const SizedBox(height: 14),
          Row(
            children: [
              Expanded(
                child: OutlinedButton.icon(
                  style: OutlinedButton.styleFrom(
                    padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 11),
                  ),
                  onPressed: () {
                    Navigator.of(context).pop();
                    onExitChat?.call();
                  },
                  icon: const Icon(Icons.logout_rounded, size: 17),
                  label: const Text(
                    'Exit Chat',
                    maxLines: 1,
                    softWrap: false,
                    overflow: TextOverflow.ellipsis,
                  ),
                ),
              ),
              if (me.isCreator && onDeleteChat != null) ...[
                const SizedBox(width: 8),
                Expanded(
                  child: OutlinedButton.icon(
                    style: OutlinedButton.styleFrom(
                      padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 11),
                      foregroundColor: const Color(0xFFE11D48),
                      side: const BorderSide(color: Color(0xFFFDA4AF)),
                    ),
                    onPressed: () {
                      Navigator.of(context).pop();
                      onDeleteChat?.call();
                    },
                    icon: const Icon(Icons.delete_outline, size: 17),
                    label: const Text(
                      'Delete Chat',
                      maxLines: 1,
                      softWrap: false,
                      overflow: TextOverflow.ellipsis,
                    ),
                  ),
                ),
              ],
            ],
          ),
          if (me.isCreator && onDownloadChat != null) ...[
            const SizedBox(height: 10),
            OutlinedButton.icon(
              key: const Key('profile_download_chat_btn'),
              style: OutlinedButton.styleFrom(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 11),
                foregroundColor: const Color(0xFF0F766E),
                side: const BorderSide(color: Color(0xFF99F6E4)),
              ),
              onPressed: () {
                Navigator.of(context).pop();
                onDownloadChat?.call();
              },
              icon: const Icon(Icons.download_rounded, size: 18),
              label: const Text(
                'Download Full Chat',
                maxLines: 1,
                softWrap: false,
              ),
            ),
          ],
        ],
      ),
    );
  }

  Widget _infoRow(String label, String value) {
    return Row(
      mainAxisAlignment: MainAxisAlignment.spaceBetween,
      children: [
        Text(label, style: const TextStyle(fontSize: 13, color: Color(0xFF64748B))),
        Text(value, style: const TextStyle(fontSize: 13, fontWeight: FontWeight.w600)),
      ],
    );
  }
}

class _StepRow extends StatelessWidget {
  const _StepRow({
    required this.number,
    required this.title,
    required this.description,
  });

  final String number;
  final String title;
  final String description;

  @override
  Widget build(BuildContext context) {
    return Row(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Container(
          width: 24,
          height: 24,
          alignment: Alignment.center,
          decoration: BoxDecoration(
            color: const Color(0xFFF1F5F9),
            borderRadius: BorderRadius.circular(6),
            border: Border.all(color: const Color(0xFFCBD5E1)),
          ),
          child: Text(
            number,
            style: const TextStyle(
              fontSize: 12,
              fontWeight: FontWeight.w700,
              color: Color(0xFF0F766E),
            ),
          ),
        ),
        const SizedBox(width: 12),
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                title,
                style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600),
              ),
              const SizedBox(height: 2),
              Text(
                description,
                style: const TextStyle(
                  fontSize: 13,
                  height: 1.45,
                  color: Color(0xFF475569),
                ),
              ),
            ],
          ),
        ),
      ],
    );
  }
}
