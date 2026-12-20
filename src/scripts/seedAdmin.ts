import { connectDB, disconnectDB, getMongoModeLabel } from '../lib/mongodb';
import { hashSecret } from '../lib/auth';
import { SettingModel, logAudit } from '../lib/models';

async function seedAdmin() {
  await connectDB();

  const username = process.env.ADMIN_USERNAME?.trim() || 'admin';
  const password = process.env.ADMIN_PASSWORD?.trim() || 'FindMe@2026';

  await SettingModel.updateOne(
    { key: 'admin_username' },
    { $set: { key: 'admin_username', value: username } },
    { upsert: true }
  );
  await SettingModel.updateOne(
    { key: 'admin_password_hash' },
    { $set: { key: 'admin_password_hash', value: hashSecret(password) } },
    { upsert: true }
  );

  await logAudit({
    eventType: 'admin_seeded',
    actorName: username,
    details: `Super Admin account "${username}" seeded/synced via seed:admin script.`,
  });

  console.log(`[Pin2Meet] MongoDB Mode: ${getMongoModeLabel()}`);
  console.log(`[Pin2Meet] Super Admin seeded successfully (username: ${username})`);
  await disconnectDB();
}

seedAdmin()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('[Pin2Meet] Failed to seed admin:', err);
    process.exit(1);
  });
