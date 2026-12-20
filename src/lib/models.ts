import crypto from 'node:crypto';
import mongoose, { Schema, Types, type Model } from 'mongoose';
import { connectDB } from './mongodb';
import {
  cleanText,
  countWords,
  decryptPin,
  encryptPin,
  formatDisplayPhone,
  hashSecret,
  isValidPin,
  normalizePhone,
  verifySecret,
} from './auth';
import { getOnlineMemberIdsForGroup, getSocketIO } from './presence';

const SERVERLESS_ONLINE_WINDOW_MS = 25_000;
export const CREATOR_RESTORE_WINDOW_MS = 30 * 24 * 60 * 60 * 1000;
export const MAX_GROUP_MEMBERS = 500;
export const MAX_MESSAGE_WORDS = 500;

// ==================== TYPES ====================

export interface SerializedGroup {
  id: string;
  code: string;
  title: string;
  meetingNote: string;
  pinLength: number;
  usesIndividualPins: boolean;
  sharedPin?: string;
  creatorName: string;
  creatorPhone: string;
  status: 'active' | 'deleted';
  deletedAt: number | null;
  deletedBy: string | null;
  deletedByPhone: string | null;
  deleteReason: string | null;
  createdAt: number;
  updatedAt: number;
}

export interface SerializedMember {
  id: string;
  groupId: string;
  name: string;
  phone: string;
  phoneNorm: string;
  memberPin?: string;
  isCreator: boolean;
  addedAt: number;
  lastSeenAt: number | null;
  online?: boolean;
}

export interface SerializedMessage {
  id: string;
  groupId: string;
  memberId: string | null;
  senderName: string;
  senderPhone: string;
  isSystem: boolean;
  content: string;
  imageUrl?: string | null;
  createdAt: number;
}

export interface SerializedAuditLog {
  id: string;
  eventType: string;
  groupId: string | null;
  groupCode: string | null;
  actorName: string | null;
  actorPhone: string | null;
  details: string;
  createdAt: number;
}

// ==================== MONGOOSE SCHEMAS ====================

interface GroupDoc {
  _id: Types.ObjectId;
  code: string;
  title: string;
  meetingNote: string;
  pinHash: string;
  pinEnc?: string | null;
  pinLength: number;
  usesIndividualPins?: boolean;
  creatorName: string;
  creatorPhoneDisplay: string;
  creatorPhoneNorm: string;
  status: 'active' | 'deleted';
  deletedAt: Date | null;
  deletedBy: string | null;
  deletedByPhone: string | null;
  deleteReason: string | null;
  createdAt: Date;
  updatedAt: Date;
}

interface MemberDoc {
  _id: Types.ObjectId;
  groupId: Types.ObjectId;
  name: string;
  phoneDisplay: string;
  phoneNorm: string;
  pinHash?: string | null;
  pinEnc?: string | null;
  isCreator: boolean;
  addedAt: Date;
  lastSeenAt: Date | null;
}

interface MessageDoc {
  _id: Types.ObjectId;
  groupId: Types.ObjectId;
  memberId: Types.ObjectId | null;
  senderName: string;
  senderPhone: string;
  isSystem: boolean;
  content: string;
  imageUrl?: string | null;
  createdAt: Date;
}

interface CounterDoc {
  _id: string;
  seq: number;
}

interface AuditLogDoc {
  _id: Types.ObjectId;
  eventType: string;
  groupId: string | null;
  groupCode: string | null;
  actorName: string | null;
  actorPhone: string | null;
  details: string;
  createdAt: Date;
}

interface SettingDoc {
  _id: Types.ObjectId;
  key: string;
  value: string;
}

const GroupSchema = new Schema<GroupDoc>(
  {
    code: { type: String, required: true, unique: true },
    title: { type: String, required: true },
    meetingNote: { type: String, default: '' },
    pinHash: { type: String, required: true },
    pinEnc: { type: String, default: null },
    pinLength: { type: Number, required: true },
    usesIndividualPins: { type: Boolean, default: false },
    creatorName: { type: String, required: true },
    creatorPhoneDisplay: { type: String, required: true },
    creatorPhoneNorm: { type: String, required: true },
    status: { type: String, enum: ['active', 'deleted'], default: 'active', index: true },
    deletedAt: { type: Date, default: null },
    deletedBy: { type: String, default: null },
    deletedByPhone: { type: String, default: null },
    deleteReason: { type: String, default: null },
  },
  { timestamps: true }
);

const MemberSchema = new Schema<MemberDoc>({
  groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true, index: true },
  name: { type: String, required: true },
  phoneDisplay: { type: String, required: true },
  phoneNorm: { type: String, required: true, index: true },
  pinHash: { type: String, default: null },
  pinEnc: { type: String, default: null },
  isCreator: { type: Boolean, default: false },
  addedAt: { type: Date, default: () => new Date() },
  lastSeenAt: { type: Date, default: null },
});
MemberSchema.index({ groupId: 1, phoneNorm: 1 }, { unique: true });

const MessageSchema = new Schema<MessageDoc>({
  groupId: { type: Schema.Types.ObjectId, ref: 'Group', required: true, index: true },
  memberId: { type: Schema.Types.ObjectId, ref: 'Member', default: null },
  senderName: { type: String, required: true },
  senderPhone: { type: String, default: '' },
  isSystem: { type: Boolean, default: false },
  content: { type: String, default: '' },
  imageUrl: { type: String, default: null },
  createdAt: { type: Date, default: () => new Date() },
});
MessageSchema.index({ groupId: 1, createdAt: 1 });

const AuditLogSchema = new Schema<AuditLogDoc>({
  eventType: { type: String, required: true },
  groupId: { type: String, default: null },
  groupCode: { type: String, default: null },
  actorName: { type: String, default: null },
  actorPhone: { type: String, default: null },
  details: { type: String, required: true },
  createdAt: { type: Date, default: () => new Date(), index: -1 },
});

const SettingSchema = new Schema<SettingDoc>({
  key: { type: String, required: true, unique: true },
  value: { type: String, required: true },
});

const CounterSchema = new Schema<CounterDoc>({
  _id: { type: String, required: true },
  seq: { type: Number, required: true, default: 0 },
});

export const GroupModel: Model<GroupDoc> =
  (mongoose.models.Group as Model<GroupDoc>) || mongoose.model<GroupDoc>('Group', GroupSchema);

export const MemberModel: Model<MemberDoc> =
  (mongoose.models.Member as Model<MemberDoc>) || mongoose.model<MemberDoc>('Member', MemberSchema);

export const MessageModel: Model<MessageDoc> =
  (mongoose.models.Message as Model<MessageDoc>) || mongoose.model<MessageDoc>('Message', MessageSchema);

export const AuditLogModel: Model<AuditLogDoc> =
  (mongoose.models.AuditLog as Model<AuditLogDoc>) || mongoose.model<AuditLogDoc>('AuditLog', AuditLogSchema);

export const SettingModel: Model<SettingDoc> =
  (mongoose.models.Setting as Model<SettingDoc>) || mongoose.model<SettingDoc>('Setting', SettingSchema);

export const CounterModel: Model<CounterDoc> =
  (mongoose.models.Counter as Model<CounterDoc>) || mongoose.model<CounterDoc>('Counter', CounterSchema);

// ==================== SERIALIZERS ====================

function toMs(val: Date | number | null | undefined): number {
  if (!val) return Date.now();
  return val instanceof Date ? val.getTime() : Number(val);
}

export function serializeGroup(doc: GroupDoc): SerializedGroup {
  return {
    id: String(doc._id),
    code: doc.code,
    title: doc.title,
    meetingNote: doc.meetingNote || '',
    pinLength: doc.pinLength,
    usesIndividualPins: Boolean(doc.usesIndividualPins),
    creatorName: doc.creatorName,
    creatorPhone: doc.creatorPhoneDisplay,
    status: doc.status,
    deletedAt: doc.deletedAt ? toMs(doc.deletedAt) : null,
    deletedBy: doc.deletedBy ?? null,
    deletedByPhone: doc.deletedByPhone ?? null,
    deleteReason: doc.deleteReason ?? null,
    createdAt: toMs(doc.createdAt),
    updatedAt: toMs(doc.updatedAt),
  };
}

export function serializeMember(doc: MemberDoc): SerializedMember {
  return {
    id: String(doc._id),
    groupId: String(doc.groupId),
    name: doc.name,
    phone: doc.phoneDisplay,
    phoneNorm: doc.phoneNorm,
    isCreator: Boolean(doc.isCreator),
    addedAt: toMs(doc.addedAt),
    lastSeenAt: doc.lastSeenAt ? toMs(doc.lastSeenAt) : null,
  };
}

export function serializeMessage(doc: MessageDoc): SerializedMessage {
  return {
    id: String(doc._id),
    groupId: String(doc.groupId),
    memberId: doc.memberId ? String(doc.memberId) : null,
    senderName: doc.senderName,
    senderPhone: doc.senderPhone || '',
    isSystem: Boolean(doc.isSystem),
    content: doc.content || '',
    imageUrl: doc.imageUrl ?? null,
    createdAt: toMs(doc.createdAt),
  };
}

function attachCreatorPinsIfAuthorized(
  groupDoc: GroupDoc,
  memberDocs: MemberDoc[],
  isCreator: boolean,
  secret: string
): { group: SerializedGroup; members: SerializedMember[] } {
  const baseGroup = serializeGroup(groupDoc);
  const baseMembers = memberDocs.map((m) => serializeMember(m));
  if (!isCreator) {
    return { group: baseGroup, members: baseMembers };
  }

  const sharedPin = decryptPin(groupDoc.pinEnc, secret);
  if (!groupDoc.usesIndividualPins && sharedPin) {
    baseGroup.sharedPin = sharedPin;
  }

  const membersWithPins = memberDocs.map((doc, idx) => {
    const decrypted = decryptPin(doc.pinEnc || groupDoc.pinEnc, secret);
    return decrypted ? { ...baseMembers[idx], memberPin: decrypted } : baseMembers[idx];
  });

  return { group: baseGroup, members: membersWithPins };
}

export function serializeAuditLog(doc: AuditLogDoc): SerializedAuditLog {
  return {
    id: String(doc._id),
    eventType: doc.eventType,
    groupId: doc.groupId ?? null,
    groupCode: doc.groupCode ?? null,
    actorName: doc.actorName ?? null,
    actorPhone: doc.actorPhone ?? null,
    details: doc.details,
    createdAt: toMs(doc.createdAt),
  };
}

// ==================== SETTINGS & SEEDING ====================

const globalForSeed = globalThis as unknown as {
  __findMeSettingsSeeded?: Promise<void> | null;
};

export async function ensureSeedSettings(): Promise<void> {
  await connectDB();
  if (!globalForSeed.__findMeSettingsSeeded) {
    globalForSeed.__findMeSettingsSeeded = (async () => {
      const defaults: Array<[string, string]> = [
        ['session_secret', process.env.SESSION_SECRET?.trim() || crypto.randomBytes(32).toString('hex')],
        ['admin_username', process.env.ADMIN_USERNAME?.trim() || 'admin'],
        ['admin_password_hash', hashSecret(process.env.ADMIN_PASSWORD?.trim() || 'FindMe@2026')],
      ];
      for (const [key, value] of defaults) {
        await SettingModel.updateOne(
          { key },
          { $setOnInsert: { key, value } },
          { upsert: true }
        );
      }
    })();
  }
  await globalForSeed.__findMeSettingsSeeded;
}

export async function getSessionSecret(): Promise<string> {
  const envSecret = process.env.SESSION_SECRET?.trim();
  if (envSecret) return envSecret;

  await ensureSeedSettings();
  const doc = await SettingModel.findOne({ key: 'session_secret' }).lean();
  return doc?.value || 'fallback-dev-secret';
}

export async function getAdminUsername(): Promise<string> {
  await ensureSeedSettings();
  const doc = await SettingModel.findOne({ key: 'admin_username' }).lean();
  return doc?.value || 'admin';
}

export async function logAudit(entry: {
  eventType: string;
  groupId?: string | null;
  groupCode?: string | null;
  actorName?: string | null;
  actorPhone?: string | null;
  details: string;
}): Promise<void> {
  await connectDB();
  await AuditLogModel.create({
    eventType: entry.eventType,
    groupId: entry.groupId ?? null,
    groupCode: entry.groupCode ?? null,
    actorName: entry.actorName ?? null,
    actorPhone: entry.actorPhone ?? null,
    details: entry.details,
    createdAt: new Date(),
  });
}

async function generateUniqueCode(): Promise<string> {
  const counterId = 'group_code_seq';
  const existingCounter = await CounterModel.findById(counterId).lean();
  if (!existingCounter) {
    const numericGroups = await GroupModel.find({ code: /^\d+$/ }).select('code').lean();
    let maxSeq = 0;
    for (const g of numericGroups) {
      const n = Number.parseInt(g.code, 10);
      if (Number.isFinite(n) && n > maxSeq) maxSeq = n;
    }
    await CounterModel.updateOne(
      { _id: counterId },
      { $setOnInsert: { seq: maxSeq } },
      { upsert: true }
    );
  }

  for (let i = 0; i < 20; i++) {
    const updated = await CounterModel.findOneAndUpdate(
      { _id: counterId },
      { $inc: { seq: 1 } },
      { new: true, upsert: true }
    ).lean();
    const seqNum = updated?.seq ?? i + 1;
    const code = String(seqNum).padStart(3, '0');
    const exists = await GroupModel.exists({ code });
    if (!exists) return code;
  }

  return String(Date.now()).slice(-6);
}

export function attachOnlineStatus(groupId: string, members: SerializedMember[]): SerializedMember[] {
  const hasLiveSocketServer = Boolean(getSocketIO());
  if (hasLiveSocketServer) {
    const onlineIds = getOnlineMemberIdsForGroup(groupId);
    return members.map((m) => ({
      ...m,
      online: onlineIds.has(m.id),
    }));
  }

  const cutoff = Date.now() - SERVERLESS_ONLINE_WINDOW_MS;
  return members.map((m) => ({
    ...m,
    online: Boolean(m.lastSeenAt && m.lastSeenAt >= cutoff),
  }));
}

export async function touchMemberPresence(memberId: string): Promise<void> {
  await connectDB();
  if (!Types.ObjectId.isValid(memberId)) return;
  await MemberModel.updateOne({ _id: memberId }, { $set: { lastSeenAt: new Date() } });
}

export async function getGroupUpdatesAfter(input: {
  groupId: string;
  memberId: string;
  afterTs?: number;
}) {
  await connectDB();
  if (!Types.ObjectId.isValid(input.groupId) || !Types.ObjectId.isValid(input.memberId)) {
    return null;
  }

  const group = await GroupModel.findOne({ _id: input.groupId, status: 'active' }).lean();
  if (!group) return null;

  const actor = await MemberModel.findOne({ _id: input.memberId, groupId: group._id }).lean();
  if (!actor) return null;

  await MemberModel.updateOne({ _id: input.memberId }, { $set: { lastSeenAt: new Date() } });

  const afterDate =
    typeof input.afterTs === 'number' && Number.isFinite(input.afterTs) && input.afterTs > 0
      ? new Date(input.afterTs)
      : null;

  const msgQuery = afterDate
    ? { groupId: group._id, createdAt: { $gt: afterDate } }
    : { groupId: group._id };

  const [members, messages, secret] = await Promise.all([
    MemberModel.find({ groupId: group._id }).sort({ isCreator: -1, addedAt: 1 }).lean(),
    MessageModel.find(msgQuery).sort({ createdAt: 1 }).limit(300).lean(),
    actor.isCreator ? getSessionSecret() : Promise.resolve(''),
  ]);

  const pinView = attachCreatorPinsIfAuthorized(
    group as GroupDoc,
    members as MemberDoc[],
    Boolean(actor.isCreator),
    secret
  );

  return {
    members: attachOnlineStatus(String(group._id), pinView.members),
    messages: messages.map((msg) => serializeMessage(msg as MessageDoc)),
  };
}

// ==================== GROUP & CHAT SERVICES ====================

function verifyMemberPin(
  pinStr: string,
  member: Pick<MemberDoc, 'pinHash'> | undefined,
  group: Pick<GroupDoc, 'pinHash'>
): boolean {
  const effectiveHash = member?.pinHash || group.pinHash;
  return verifySecret(pinStr, effectiveHash);
}

export async function createGroupRecord(input: {
  title?: string;
  meetingNote?: string;
  pin?: string;
  individualPins?: boolean;
  creatorPin?: string;
  creatorName?: string;
  creatorPhone?: string;
  members?: Array<{ name?: string; phone?: string; pin?: string }>;
}) {
  await ensureSeedSettings();

  const usesIndividualPins = Boolean(input.individualPins);
  const cleanCreatorName = cleanText(input.creatorName, 60);
  const cleanCreatorPhoneDisplay = formatDisplayPhone(input.creatorPhone);
  const creatorPhoneNorm = normalizePhone(input.creatorPhone);

  if (!cleanCreatorName) {
    return { ok: false as const, statusCode: 400, code: 'VALIDATION_ERROR', message: 'Creator name is required.' };
  }
  if (!creatorPhoneNorm) {
    return {
      ok: false as const,
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: 'Please enter a valid 10-digit phone number for the creator.',
    };
  }

  const creatorPinRaw = usesIndividualPins ? (input.creatorPin ?? input.pin) : input.pin;
  if (!isValidPin(creatorPinRaw)) {
    return {
      ok: false as const,
      statusCode: 400,
      code: 'VALIDATION_ERROR',
      message: usesIndividualPins
        ? 'Please enter a 4-digit PIN for the creator.'
        : 'PIN must be 4 numeric digits.',
    };
  }

  const creatorPinStr = String(creatorPinRaw).trim();
  const cleanTitle = cleanText(input.title, 80) || `${cleanCreatorName}'s Group`;
  const cleanNote = cleanText(input.meetingNote, 160);

  const seenPhones = new Set<string>([creatorPhoneNorm]);
  const memberInputs: Array<{
    name: string;
    phoneDisplay: string;
    phoneNorm: string;
    isCreator: boolean;
    rawPin: string;
  }> = [
    {
      name: cleanCreatorName,
      phoneDisplay: cleanCreatorPhoneDisplay,
      phoneNorm: creatorPhoneNorm,
      isCreator: true,
      rawPin: creatorPinStr,
    },
  ];

  const extraMembers = Array.isArray(input.members) ? input.members : [];
  for (let i = 0; i < extraMembers.length; i++) {
    const row = extraMembers[i] || {};
    const mName = cleanText(row.name, 60);
    const mPhoneRaw = String(row.phone || '').trim();
    const mPinRaw = String(row.pin || '').trim();
    if (!mName && !mPhoneRaw && (!usesIndividualPins || !mPinRaw)) continue;

    if (!mName) {
      return { ok: false as const, statusCode: 400, code: 'VALIDATION_ERROR', message: `Please enter a name for person #${i + 2}.` };
    }
    const mPhoneNorm = normalizePhone(mPhoneRaw);
    if (!mPhoneNorm) {
      return {
        ok: false as const,
        statusCode: 400,
        code: 'VALIDATION_ERROR',
        message: `Please enter a valid 10-digit phone number for ${mName}.`,
      };
    }
    let effectivePin = creatorPinStr;
    if (usesIndividualPins) {
      if (!isValidPin(mPinRaw)) {
        return {
          ok: false as const,
          statusCode: 400,
          code: 'VALIDATION_ERROR',
          message: `Please enter a 4-digit PIN for ${mName}.`,
        };
      }
      effectivePin = mPinRaw;
    }
    if (seenPhones.has(mPhoneNorm)) {
      return {
        ok: false as const,
        statusCode: 400,
        code: 'DUPLICATE_PHONE',
        message: `Phone number ${mPhoneRaw} is listed more than once in this group.`,
      };
    }
    if (memberInputs.length >= MAX_GROUP_MEMBERS) {
      return {
        ok: false as const,
        statusCode: 400,
        code: 'MAX_MEMBERS_EXCEEDED',
        message: `A group can include up to ${MAX_GROUP_MEMBERS} people maximum.`,
      };
    }
    seenPhones.add(mPhoneNorm);
    memberInputs.push({
      name: mName,
      phoneDisplay: formatDisplayPhone(mPhoneRaw),
      phoneNorm: mPhoneNorm,
      isCreator: false,
      rawPin: effectivePin,
    });
  }

  // Prevent (phone + same PIN) collision across active groups so Phone + PIN unambiguously opens one chat
  const activeMemberships = await MemberModel.find({
    phoneNorm: { $in: Array.from(seenPhones) },
  })
    .select('groupId phoneDisplay phoneNorm pinHash')
    .lean();

  if (activeMemberships.length > 0) {
    const candidateGroupIds = Array.from(new Set(activeMemberships.map((m) => m.groupId)));
    const activeGroups = await GroupModel.find({
      _id: { $in: candidateGroupIds },
      status: 'active',
    })
      .select('_id pinHash')
      .lean();

    const activeGroupMap = new Map(activeGroups.map((g) => [String(g._id), g]));
    const targetPinByPhone = new Map(memberInputs.map((m) => [m.phoneNorm, m.rawPin]));

    for (const m of activeMemberships) {
      const grp = activeGroupMap.get(String(m.groupId));
      const targetPin = targetPinByPhone.get(m.phoneNorm);
      if (grp && targetPin && verifyMemberPin(targetPin, m, grp)) {
        return {
          ok: false as const,
          statusCode: 409,
          code: 'PIN_COLLISION',
          message: `${m.phoneDisplay} is already in an active chat using this same PIN. Please choose a different 4-digit PIN.`,
        };
      }
    }
  }

  const now = new Date();
  const code = await generateUniqueCode();
  const secret = await getSessionSecret();
  const pinHash = hashSecret(creatorPinStr);
  const pinEnc = encryptPin(creatorPinStr, secret);

  const groupDoc = await GroupModel.create({
    code,
    title: cleanTitle,
    meetingNote: cleanNote,
    pinHash,
    pinEnc,
    pinLength: creatorPinStr.length,
    usesIndividualPins,
    creatorName: cleanCreatorName,
    creatorPhoneDisplay: cleanCreatorPhoneDisplay,
    creatorPhoneNorm,
    status: 'active',
    createdAt: now,
    updatedAt: now,
  });

  const memberDocs = await MemberModel.insertMany(
    memberInputs.map((m) => ({
      groupId: groupDoc._id,
      name: m.name,
      phoneDisplay: m.phoneDisplay,
      phoneNorm: m.phoneNorm,
      pinHash: usesIndividualPins ? hashSecret(m.rawPin) : null,
      pinEnc: usesIndividualPins ? encryptPin(m.rawPin, secret) : null,
      isCreator: m.isCreator,
      addedAt: now,
      lastSeenAt: m.isCreator ? now : null,
    }))
  );

  const welcomeMsg = await MessageModel.create({
    groupId: groupDoc._id,
    memberId: null,
    senderName: 'System',
    senderPhone: '',
    isSystem: true,
    content: `Private group "${cleanTitle}" (#${code}) created by ${cleanCreatorName} with ${memberDocs.length} ${
      memberDocs.length === 1 ? 'person' : 'people'
    }.`,
    createdAt: now,
  });

  await logAudit({
    eventType: 'group_created',
    groupId: String(groupDoc._id),
    groupCode: code,
    actorName: cleanCreatorName,
    actorPhone: cleanCreatorPhoneDisplay,
    details: `Created group "${cleanTitle}" (${code}) with ${memberDocs.length} member(s).`,
  });

  const creatorView = attachCreatorPinsIfAuthorized(
    groupDoc.toObject() as GroupDoc,
    memberDocs.map((d) => d.toObject() as MemberDoc),
    true,
    secret
  );
  return {
    ok: true as const,
    group: creatorView.group,
    creatorMember: creatorView.members[0],
    members: creatorView.members,
    messages: [serializeMessage(welcomeMsg)],
  };
}

export async function authenticateMemberLogin(input: { phone?: string; pin?: string }) {
  await ensureSeedSettings();
  const phoneNorm = normalizePhone(input.phone);
  if (!phoneNorm) {
    return {
      ok: false as const,
      statusCode: 400,
      code: 'INVALID_PHONE' as const,
      suggestCreate: false,
      message: 'Please enter a valid 10-digit phone number.',
    };
  }
  if (!isValidPin(input.pin)) {
    return {
      ok: false as const,
      statusCode: 400,
      code: 'INVALID_PIN_FORMAT' as const,
      suggestCreate: false,
      message: 'PIN must be 4 numeric digits.',
    };
  }

  const pinStr = String(input.pin).trim();
  const memberEntries = await MemberModel.find({ phoneNorm }).lean();
  if (memberEntries.length === 0) {
    return {
      ok: false as const,
      statusCode: 404,
      code: 'NO_RECORD_FOUND' as const,
      suggestCreate: true,
      message: 'No record found for this phone number. You can create a new group record and start a private chat right now.',
    };
  }

  const groupIds = memberEntries.map((m) => m.groupId);
  const activeGroups = await GroupModel.find({
    _id: { $in: groupIds },
    status: 'active',
  })
    .sort({ createdAt: -1 })
    .lean();

  const memberByGroupId = new Map(
    memberEntries.map((m) => [String(m.groupId), m as MemberDoc])
  );

  let matchedGroup: GroupDoc | null = null;
  for (const g of activeGroups) {
    const memberRef = memberByGroupId.get(String(g._id));
    if (verifyMemberPin(pinStr, memberRef, g as GroupDoc)) {
      matchedGroup = g as GroupDoc;
      break;
    }
  }

  if (!matchedGroup) {
    // Check if this phone + PIN belongs to a deleted chat (<= 30 days)
    if (groupIds.length > 0) {
      const deletedCreatorGroups = await GroupModel.find({
        _id: { $in: groupIds },
        status: 'deleted',
        deletedBy: 'creator',
      })
        .sort({ deletedAt: -1 })
        .lean();

      let matchedDeleted: GroupDoc | null = null;
      for (const dg of deletedCreatorGroups) {
        const memberRef = memberByGroupId.get(String(dg._id));
        if (verifyMemberPin(pinStr, memberRef, dg as GroupDoc)) {
          matchedDeleted = dg as GroupDoc;
          break;
        }
      }

      if (matchedDeleted) {
        const deletedAtMs = matchedDeleted.deletedAt ? toMs(matchedDeleted.deletedAt) : 0;
        const expiresAtMs = deletedAtMs + CREATOR_RESTORE_WINDOW_MS;
        const remainingMs = expiresAtMs - Date.now();

        if (deletedAtMs > 0 && remainingMs >= 0) {
          const matchedEntry = memberEntries.find(
            (m) => String(m.groupId) === String(matchedDeleted!._id)
          )!;
          const memberCount = await MemberModel.countDocuments({ groupId: matchedDeleted._id });
          const daysLeft = Math.max(1, Math.ceil(remainingMs / (24 * 60 * 60 * 1000)));
          const deletedRecord = {
            id: String(matchedDeleted._id),
            code: matchedDeleted.code,
            title: matchedDeleted.title,
            creatorName: matchedDeleted.creatorName,
            creatorPhone: matchedDeleted.creatorPhoneDisplay,
            memberCount,
            deletedAt: deletedAtMs,
            expiresAt: expiresAtMs,
            daysLeft,
          };

          if (matchedEntry.isCreator) {
            return {
              ok: false as const,
              statusCode: 409,
              code: 'DELETED_RESTORABLE' as const,
              suggestCreate: true,
              canRestore: true,
              groupId: String(matchedDeleted._id),
              memberId: String(matchedEntry._id),
              deletedRecord,
              message: `Found deleted record "${matchedDeleted.title}" (${matchedDeleted.code}). You deleted it — restore available for ${daysLeft} more ${
                daysLeft === 1 ? 'day' : 'days'
              }.`,
            };
          }

          return {
            ok: false as const,
            statusCode: 409,
            code: 'DELETED_MEMBER_NOTICE' as const,
            suggestCreate: true,
            canRestore: false,
            deletedRecord,
            message: `This chat "${matchedDeleted.title}" (${matchedDeleted.code}) was deleted. Only the creator ${matchedDeleted.creatorName} (${matchedDeleted.creatorPhoneDisplay}) can restore it within ${daysLeft} ${
              daysLeft === 1 ? 'day' : 'days'
            }.`,
          };
        }

        if (activeGroups.length === 0) {
          return {
            ok: false as const,
            statusCode: 404,
            code: 'NO_RECORD_FOUND' as const,
            suggestCreate: true,
            message: `No active record found. Deleted record "${matchedDeleted.title}" passed the 30-day restore limit and cannot be restored — please create a new record.`,
          };
        }
      }
    }

    if (activeGroups.length === 0) {
      return {
        ok: false as const,
        statusCode: 404,
        code: 'NO_RECORD_FOUND' as const,
        suggestCreate: true,
        message:
          'No record found for this phone number (the chat may have been deleted). Create a new group record to connect again.',
      };
    }

    return {
      ok: false as const,
      statusCode: 401,
      code: 'INVALID_PIN' as const,
      suggestCreate: false,
      message: 'Incorrect PIN. Please check the 4-digit PIN with your group creator and try again.',
    };
  }

  const matchedMemberRef = memberEntries.find((m) => String(m.groupId) === String(matchedGroup!._id));
  if (!matchedMemberRef) {
    return {
      ok: false as const,
      statusCode: 404,
      code: 'NO_RECORD_FOUND' as const,
      suggestCreate: true,
      message: 'No record found for this phone number.',
    };
  }

  const now = new Date();
  await MemberModel.updateOne({ _id: matchedMemberRef._id }, { $set: { lastSeenAt: now } });
  await GroupModel.updateOne({ _id: matchedGroup._id }, { $set: { updatedAt: now } });

  const [updatedMember, allMembers, messages, secret] = await Promise.all([
    MemberModel.findById(matchedMemberRef._id).lean(),
    MemberModel.find({ groupId: matchedGroup._id }).sort({ isCreator: -1, addedAt: 1 }).lean(),
    MessageModel.find({ groupId: matchedGroup._id }).sort({ createdAt: 1 }).limit(300).lean(),
    matchedMemberRef.isCreator ? getSessionSecret() : Promise.resolve(''),
  ]);

  if (!updatedMember) {
    return {
      ok: false as const,
      statusCode: 404,
      code: 'NO_RECORD_FOUND' as const,
      suggestCreate: true,
      message: 'No record found.',
    };
  }

  await logAudit({
    eventType: 'member_joined',
    groupId: String(matchedGroup._id),
    groupCode: matchedGroup.code,
    actorName: updatedMember.name,
    actorPhone: updatedMember.phoneDisplay,
    details: `${updatedMember.name} (${updatedMember.phoneDisplay}) logged into group ${matchedGroup.code}.`,
  });

  const view = attachCreatorPinsIfAuthorized(
    matchedGroup,
    allMembers as MemberDoc[],
    Boolean(updatedMember.isCreator),
    secret
  );
  const memberSelf =
    view.members.find((m) => m.id === String(updatedMember._id)) ||
    serializeMember(updatedMember as MemberDoc);

  return {
    ok: true as const,
    group: view.group,
    member: memberSelf,
    members: view.members,
    messages: messages.map((msg) => serializeMessage(msg as MessageDoc)),
  };
}

export async function restoreGroupByCreator(input: { groupId: string; memberId: string }) {
  await connectDB();
  if (!Types.ObjectId.isValid(input.groupId) || !Types.ObjectId.isValid(input.memberId)) {
    return { ok: false as const, statusCode: 400, code: 'INVALID_TOKEN', message: 'Invalid restore request.' };
  }

  const group = await GroupModel.findOne({
    _id: input.groupId,
    status: 'deleted',
    deletedBy: 'creator',
  }).lean();

  if (!group) {
    return {
      ok: false as const,
      statusCode: 404,
      code: 'NO_RECORD_FOUND' as const,
      suggestCreate: true,
      message: 'This deleted record is no longer available to restore.',
    };
  }

  const creator = await MemberModel.findOne({
    _id: input.memberId,
    groupId: group._id,
    isCreator: true,
  }).lean();

  if (!creator) {
    return {
      ok: false as const,
      statusCode: 403,
      code: 'FORBIDDEN',
      message: 'Only the group creator can restore a deleted chat.',
    };
  }

  const deletedAtMs = group.deletedAt ? toMs(group.deletedAt) : 0;
  if (!deletedAtMs || Date.now() - deletedAtMs > CREATOR_RESTORE_WINDOW_MS) {
    return {
      ok: false as const,
      statusCode: 410,
      code: 'RESTORE_EXPIRED',
      suggestCreate: true,
      message: 'The 30-day restore limit has expired for this chat. Please create a new record.',
    };
  }

  const now = new Date();
  await GroupModel.updateOne(
    { _id: group._id },
    {
      $set: {
        status: 'active',
        deletedAt: null,
        deletedBy: null,
        deletedByPhone: null,
        deleteReason: null,
        updatedAt: now,
      },
    }
  );
  await MemberModel.updateOne({ _id: creator._id }, { $set: { lastSeenAt: now } });

  await MessageModel.create({
    groupId: group._id,
    memberId: null,
    senderName: 'System',
    senderPhone: '',
    isSystem: true,
    content: `This group chat was restored by its creator (${creator.name}).`,
    createdAt: now,
  });

  await logAudit({
    eventType: 'group_restored',
    groupId: String(group._id),
    groupCode: group.code,
    actorName: creator.name,
    actorPhone: creator.phoneDisplay,
    details: `Creator ${creator.name} (${creator.phoneDisplay}) restored group "${group.title}" (${group.code}) within 30-day window.`,
  });

  const [restoredGroup, updatedCreator, allMembers, messages, secret] = await Promise.all([
    GroupModel.findById(group._id).lean(),
    MemberModel.findById(creator._id).lean(),
    MemberModel.find({ groupId: group._id }).sort({ isCreator: -1, addedAt: 1 }).lean(),
    MessageModel.find({ groupId: group._id }).sort({ createdAt: 1 }).limit(300).lean(),
    getSessionSecret(),
  ]);

  if (!restoredGroup || !updatedCreator) {
    return { ok: false as const, statusCode: 404, code: 'NO_RECORD_FOUND', message: 'Restore failed.' };
  }

  const creatorView = attachCreatorPinsIfAuthorized(
    restoredGroup as GroupDoc,
    allMembers as MemberDoc[],
    true,
    secret
  );
  const creatorSelf =
    creatorView.members.find((m) => m.id === String(updatedCreator._id)) ||
    serializeMember(updatedCreator as MemberDoc);

  return {
    ok: true as const,
    group: creatorView.group,
    member: creatorSelf,
    members: creatorView.members,
    messages: messages.map((msg) => serializeMessage(msg as MessageDoc)),
  };
}

export async function getGroupSessionData(groupId: string, memberId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(groupId) || !Types.ObjectId.isValid(memberId)) {
    return null;
  }

  const group = await GroupModel.findOne({ _id: groupId, status: 'active' }).lean();
  if (!group) return null;

  const member = await MemberModel.findOne({ _id: memberId, groupId: group._id }).lean();
  if (!member) return null;

  const [members, messages, secret] = await Promise.all([
    MemberModel.find({ groupId: group._id }).sort({ isCreator: -1, addedAt: 1 }).lean(),
    MessageModel.find({ groupId: group._id }).sort({ createdAt: 1 }).limit(300).lean(),
    member.isCreator ? getSessionSecret() : Promise.resolve(''),
  ]);

  const view = attachCreatorPinsIfAuthorized(
    group as GroupDoc,
    members as MemberDoc[],
    Boolean(member.isCreator),
    secret
  );
  const memberSelf =
    view.members.find((m) => m.id === String(member._id)) || serializeMember(member as MemberDoc);

  return {
    group: view.group,
    member: memberSelf,
    members: view.members,
    messages: messages.map((msg) => serializeMessage(msg as MessageDoc)),
  };
}

export async function addMemberToGroup(input: {
  groupId: string;
  actorMemberId: string;
  name?: string;
  phone?: string;
  pin?: string;
}) {
  await connectDB();
  const group = await GroupModel.findOne({ _id: input.groupId, status: 'active' }).lean();
  if (!group) {
    return { ok: false as const, statusCode: 404, message: 'Group not found or already deleted.' };
  }

  const actor = await MemberModel.findOne({ _id: input.actorMemberId, groupId: group._id }).lean();
  if (!actor || !actor.isCreator) {
    return { ok: false as const, statusCode: 403, message: 'Only the group creator can add new people.' };
  }

  const cleanName = cleanText(input.name, 60);
  const phoneNorm = normalizePhone(input.phone);
  const phoneDisplay = formatDisplayPhone(input.phone);

  if (!cleanName) {
    return { ok: false as const, statusCode: 400, message: 'Name is required.' };
  }
  if (!phoneNorm) {
    return { ok: false as const, statusCode: 400, message: 'Valid 10-digit phone number is required.' };
  }

  let memberPinHash: string | null = null;
  let memberPinEnc: string | null = null;
  if (group.usesIndividualPins) {
    if (!isValidPin(input.pin)) {
      return { ok: false as const, statusCode: 400, message: 'Please enter a 4-digit PIN for this person.' };
    }
    const cleanMemberPin = String(input.pin).trim();
    memberPinHash = hashSecret(cleanMemberPin);
    memberPinEnc = encryptPin(cleanMemberPin, await getSessionSecret());
  }

  const currentCount = await MemberModel.countDocuments({ groupId: group._id });
  if (currentCount >= MAX_GROUP_MEMBERS) {
    return {
      ok: false as const,
      statusCode: 400,
      message: `This group already has the maximum ${MAX_GROUP_MEMBERS} people.`,
    };
  }

  const exists = await MemberModel.exists({ groupId: group._id, phoneNorm });
  if (exists) {
    return { ok: false as const, statusCode: 400, message: 'This phone number is already in the group.' };
  }

  const now = new Date();
  await MemberModel.create({
    groupId: group._id,
    name: cleanName,
    phoneDisplay,
    phoneNorm,
    pinHash: memberPinHash,
    pinEnc: memberPinEnc,
    isCreator: false,
    addedAt: now,
  });

  const sysMsg = await MessageModel.create({
    groupId: group._id,
    memberId: null,
    senderName: 'System',
    senderPhone: '',
    isSystem: true,
    content: `${actor.name} added ${cleanName} (${phoneDisplay}) to the group.`,
    createdAt: now,
  });

  await GroupModel.updateOne({ _id: group._id }, { $set: { updatedAt: now } });

  await logAudit({
    eventType: 'member_added',
    groupId: String(group._id),
    groupCode: group.code,
    actorName: actor.name,
    actorPhone: actor.phoneDisplay,
    details: `Added ${cleanName} (${phoneDisplay}) to ${group.code}.`,
  });

  const [allMembers, secret] = await Promise.all([
    MemberModel.find({ groupId: group._id }).sort({ isCreator: -1, addedAt: 1 }).lean(),
    getSessionSecret(),
  ]);
  const creatorView = attachCreatorPinsIfAuthorized(
    group as GroupDoc,
    allMembers as MemberDoc[],
    true,
    secret
  );
  return {
    ok: true as const,
    members: creatorView.members,
    systemMessage: serializeMessage(sysMsg),
  };
}

export async function addMessageRecord(input: {
  groupId: string;
  memberId?: string | null;
  senderName: string;
  senderPhone?: string;
  content?: string;
  imageUrl?: string | null;
  isSystem?: boolean;
}) {
  await connectDB();
  if (!Types.ObjectId.isValid(input.groupId)) {
    return { ok: false as const, statusCode: 400, message: 'Invalid group.' };
  }
  const group = await GroupModel.findOne({ _id: input.groupId, status: 'active' }).select('_id').lean();
  if (!group) {
    return { ok: false as const, statusCode: 404, message: 'Chat has been deleted or does not exist.' };
  }

  const rawText = String(input.content || '').trim();
  const wordCount = countWords(rawText);
  if (wordCount > MAX_MESSAGE_WORDS) {
    return {
      ok: false as const,
      statusCode: 400,
      message: `Message cannot exceed ${MAX_MESSAGE_WORDS} words (currently ${wordCount} words).`,
    };
  }
  const text = rawText.slice(0, 6000);

  let cleanImageUrl: string | null = null;
  if (typeof input.imageUrl === 'string' && input.imageUrl.trim()) {
    const candidate = input.imageUrl.trim();
    if (!/^https?:\/\/[^\s]{6,600}$/i.test(candidate)) {
      return { ok: false as const, statusCode: 400, message: 'Invalid photo URL.' };
    }
    cleanImageUrl = candidate;
  }

  if (!text && !cleanImageUrl) {
    return { ok: false as const, statusCode: 400, message: 'Please type a message or attach a photo.' };
  }

  const now = new Date();
  const msgDoc = await MessageModel.create({
    groupId: group._id,
    memberId: input.memberId && Types.ObjectId.isValid(input.memberId) ? new Types.ObjectId(input.memberId) : null,
    senderName: input.senderName,
    senderPhone: input.senderPhone || '',
    isSystem: Boolean(input.isSystem),
    content: text,
    imageUrl: cleanImageUrl,
    createdAt: now,
  });

  await GroupModel.updateOne({ _id: group._id }, { $set: { updatedAt: now } });
  if (input.memberId && Types.ObjectId.isValid(input.memberId)) {
    await MemberModel.updateOne({ _id: input.memberId }, { $set: { lastSeenAt: now } });
  }

  return { ok: true as const, message: serializeMessage(msgDoc) };
}

export async function exportGroupChatForCreator(input: { groupId: string; memberId: string }) {
  await connectDB();
  if (!Types.ObjectId.isValid(input.groupId) || !Types.ObjectId.isValid(input.memberId)) {
    return { ok: false as const, statusCode: 400, message: 'Invalid request.' };
  }

  const group = await GroupModel.findOne({ _id: input.groupId, status: 'active' }).lean();
  if (!group) {
    return { ok: false as const, statusCode: 404, message: 'Active group not found.' };
  }

  const actor = await MemberModel.findOne({ _id: input.memberId, groupId: group._id }).lean();
  if (!actor || !actor.isCreator) {
    return { ok: false as const, statusCode: 403, message: 'Only the group creator can download this chat.' };
  }

  const [members, messages, secret] = await Promise.all([
    MemberModel.find({ groupId: group._id }).sort({ isCreator: -1, addedAt: 1 }).lean(),
    MessageModel.find({ groupId: group._id }).sort({ createdAt: 1 }).lean(),
    getSessionSecret(),
  ]);

  const view = attachCreatorPinsIfAuthorized(group as GroupDoc, members as MemberDoc[], true, secret);
  const lines: string[] = [
    `Pin2Meet Chat Export`,
    `Group ID: ${view.group.code}`,
    `Group Name: ${view.group.title}`,
    ...(view.group.meetingNote ? [`Meetup Spot: ${view.group.meetingNote}`] : []),
    `Creator: ${view.group.creatorName} (${view.group.creatorPhone})`,
    `Exported At: ${new Date().toISOString()}`,
    `Total People: ${view.members.length}`,
    '',
    '--- PEOPLE LIST ---',
    ...view.members.map((m, i) => {
      const role = m.isCreator ? ' [Creator]' : '';
      const pinInfo = m.memberPin ? ` | PIN: ${m.memberPin}` : '';
      return `${i + 1}. ${m.name}${role} - ${m.phone}${pinInfo}`;
    }),
    '',
    '--- CHAT MESSAGES ---',
    ...messages.map((msg) => {
      const dt = new Date(toMs(msg.createdAt)).toISOString().replace('T', ' ').slice(0, 16);
      const sender = msg.isSystem
        ? 'System'
        : msg.senderPhone
          ? `${msg.senderName} (${msg.senderPhone})`
          : msg.senderName;
      const bodyParts = [
        ...(msg.content ? [msg.content] : []),
        ...(msg.imageUrl ? [`[Photo: ${msg.imageUrl}]`] : []),
      ];
      return `[${dt}] ${sender}: ${bodyParts.join(' ')}`;
    }),
    '',
  ];

  return {
    ok: true as const,
    code: view.group.code,
    filename: `pin2meet-chat-${view.group.code}.txt`,
    text: lines.join('\n'),
  };
}

export async function softDeleteGroup(input: {
  groupId: string;
  actorMemberId?: string | null;
  deletedBy: 'creator' | 'admin';
  reason?: string;
}) {
  await connectDB();
  if (!Types.ObjectId.isValid(input.groupId)) {
    return { ok: false as const, statusCode: 404, message: 'Active group not found.' };
  }

  const group = await GroupModel.findOne({ _id: input.groupId, status: 'active' }).lean();
  if (!group) {
    return { ok: false as const, statusCode: 404, message: 'Active group not found.' };
  }

  let actorName = 'Super Admin';
  let actorPhone = '';

  if (input.deletedBy === 'creator') {
    if (!input.actorMemberId || !Types.ObjectId.isValid(input.actorMemberId)) {
      return { ok: false as const, statusCode: 403, message: 'Only the person who created this chat can delete it.' };
    }
    const actor = await MemberModel.findOne({ _id: input.actorMemberId, groupId: group._id }).lean();
    if (!actor || !actor.isCreator) {
      return { ok: false as const, statusCode: 403, message: 'Only the person who created this chat can delete it.' };
    }
    actorName = actor.name;
    actorPhone = actor.phoneDisplay;
  }

  const now = new Date();
  const cleanReason =
    cleanText(input.reason, 200) ||
    (input.deletedBy === 'creator' ? 'Deleted by group creator' : 'Moved to bin by Super Admin');

  await GroupModel.updateOne(
    { _id: group._id },
    {
      $set: {
        status: 'deleted',
        deletedAt: now,
        deletedBy: input.deletedBy,
        deletedByPhone: actorPhone,
        deleteReason: cleanReason,
        updatedAt: now,
      },
    }
  );

  await logAudit({
    eventType: 'chat_deleted',
    groupId: String(group._id),
    groupCode: group.code,
    actorName,
    actorPhone,
    details: `Group "${group.title}" (${group.code}) deleted by ${input.deletedBy} (${actorName}).`,
  });

  return {
    ok: true as const,
    groupId: String(group._id),
    code: group.code,
    deletedBy: input.deletedBy,
    deletedAt: now.getTime(),
  };
}

// ==================== ADMIN SERVICES ====================

export async function verifyAdminCredentials(username?: string, password?: string): Promise<boolean> {
  await ensureSeedSettings();
  const [userSetting, passSetting] = await Promise.all([
    SettingModel.findOne({ key: 'admin_username' }).lean(),
    SettingModel.findOne({ key: 'admin_password_hash' }).lean(),
  ]);
  const storedUser = userSetting?.value || 'admin';
  const storedHash = passSetting?.value || '';
  if (String(username || '').trim() !== storedUser) return false;
  return verifySecret(String(password || ''), storedHash);
}

export async function updateAdminPassword(currentPassword?: string, newPassword?: string) {
  await ensureSeedSettings();
  const passSetting = await SettingModel.findOne({ key: 'admin_password_hash' }).lean();
  if (!verifySecret(String(currentPassword || ''), passSetting?.value)) {
    return { ok: false as const, statusCode: 401, message: 'Current password is incorrect.' };
  }
  if (typeof newPassword !== 'string' || newPassword.length < 6) {
    return { ok: false as const, statusCode: 400, message: 'New password must be at least 6 characters.' };
  }

  await SettingModel.updateOne(
    { key: 'admin_password_hash' },
    { $set: { value: hashSecret(newPassword) } }
  );

  const adminUser = await getAdminUsername();
  await logAudit({
    eventType: 'admin_password_changed',
    actorName: adminUser,
    details: 'Super Admin password was updated.',
  });

  return { ok: true as const };
}

export async function restoreGroupFromBin(groupId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(groupId)) {
    return { ok: false as const, statusCode: 404, message: 'Deleted group not found in Bin.' };
  }

  const group = await GroupModel.findOne({ _id: groupId, status: 'deleted' }).lean();
  if (!group) {
    return { ok: false as const, statusCode: 404, message: 'Deleted group not found in Bin.' };
  }

  const now = new Date();
  await GroupModel.updateOne(
    { _id: group._id },
    {
      $set: {
        status: 'active',
        deletedAt: null,
        deletedBy: null,
        deletedByPhone: null,
        deleteReason: null,
        updatedAt: now,
      },
    }
  );

  await logAudit({
    eventType: 'group_restored',
    groupId: String(group._id),
    groupCode: group.code,
    actorName: 'Super Admin',
    details: `Restored group "${group.title}" (${group.code}) from Bin to Active.`,
  });

  const updated = await GroupModel.findById(group._id).lean();
  return { ok: true as const, group: serializeGroup(updated as GroupDoc) };
}

export async function purgeGroupForever(groupId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(groupId)) {
    return { ok: false as const, statusCode: 404, message: 'Group not found.' };
  }

  const group = await GroupModel.findById(groupId).lean();
  if (!group) {
    return { ok: false as const, statusCode: 404, message: 'Group not found.' };
  }

  await Promise.all([
    MessageModel.deleteMany({ groupId: group._id }),
    MemberModel.deleteMany({ groupId: group._id }),
    GroupModel.deleteOne({ _id: group._id }),
  ]);

  await logAudit({
    eventType: 'group_purged',
    groupId: String(group._id),
    groupCode: group.code,
    actorName: 'Super Admin',
    details: `Permanently purged group "${group.title}" (${group.code}) from MongoDB.`,
  });

  return { ok: true as const };
}

export async function emptyBinForever() {
  await connectDB();
  const deletedGroups = await GroupModel.find({ status: 'deleted' }).select('_id').lean();
  if (deletedGroups.length === 0) {
    return { ok: true as const, purgedCount: 0 };
  }

  const ids = deletedGroups.map((g) => g._id);
  await Promise.all([
    MessageModel.deleteMany({ groupId: { $in: ids } }),
    MemberModel.deleteMany({ groupId: { $in: ids } }),
    GroupModel.deleteMany({ _id: { $in: ids } }),
  ]);

  await logAudit({
    eventType: 'group_purged',
    actorName: 'Super Admin',
    details: `Emptied Bin (${ids.length} deleted group(s) permanently purged).`,
  });

  return { ok: true as const, purgedCount: ids.length };
}

export async function resetGroupPinByAdmin(groupId: string, newPin?: string) {
  await connectDB();
  if (!isValidPin(newPin)) {
    return { ok: false as const, statusCode: 400, message: 'PIN must be 4 numeric digits.' };
  }
  if (!Types.ObjectId.isValid(groupId)) {
    return { ok: false as const, statusCode: 404, message: 'Active group not found.' };
  }

  const group = await GroupModel.findOne({ _id: groupId, status: 'active' }).lean();
  if (!group) {
    return { ok: false as const, statusCode: 404, message: 'Active group not found.' };
  }

  const pinStr = String(newPin).trim();
  const secret = await getSessionSecret();
  const now = new Date();

  await GroupModel.updateOne(
    { _id: group._id },
    {
      $set: {
        pinHash: hashSecret(pinStr),
        pinEnc: encryptPin(pinStr, secret),
        pinLength: pinStr.length,
        usesIndividualPins: false,
        updatedAt: now,
      },
    }
  );
  await MemberModel.updateMany({ groupId: group._id }, { $set: { pinHash: null, pinEnc: null } });

  const sysMsg = await MessageModel.create({
    groupId: group._id,
    memberId: null,
    senderName: 'System',
    senderPhone: '',
    isSystem: true,
    content: 'Group PIN was updated by Super Admin.',
    createdAt: now,
  });

  await logAudit({
    eventType: 'pin_reset',
    groupId: String(group._id),
    groupCode: group.code,
    actorName: 'Super Admin',
    details: `Reset PIN for group "${group.title}" (${group.code}).`,
  });

  return { ok: true as const, systemMessage: serializeMessage(sysMsg) };
}

export async function getAdminDashboardData(search = '') {
  await connectDB();
  const query = String(search || '').trim().toLowerCase();

  const [groups, allMembers, msgCounts, auditDocs] = await Promise.all([
    GroupModel.find().sort({ updatedAt: -1 }).lean(),
    MemberModel.find().sort({ isCreator: -1, addedAt: 1 }).lean(),
    MessageModel.aggregate<{ _id: Types.ObjectId; count: number }>([
      { $match: { isSystem: false } },
      { $group: { _id: '$groupId', count: { $sum: 1 } } },
    ]),
    AuditLogModel.find().sort({ createdAt: -1 }).limit(80).lean(),
  ]);

  const membersByGroup = new Map<string, SerializedMember[]>();
  for (const m of allMembers) {
    const gid = String(m.groupId);
    if (!membersByGroup.has(gid)) membersByGroup.set(gid, []);
    membersByGroup.get(gid)!.push(serializeMember(m as MemberDoc));
  }

  const msgCountMap = new Map<string, number>(
    msgCounts.map((row) => [String(row._id), Number(row.count || 0)])
  );

  const activeGroups = [];
  const binGroups = [];
  let activeCountTotal = 0;
  let deletedCountTotal = 0;
  let totalActiveMembers = 0;
  let totalMessages = 0;

  const hasLiveSocketServer = Boolean(getSocketIO());
  const onlineCutoff = Date.now() - SERVERLESS_ONLINE_WINDOW_MS;

  for (const g of groups) {
    const gid = String(g._id);
    const members = membersByGroup.get(gid) || [];
    const onlineIds = hasLiveSocketServer ? getOnlineMemberIdsForGroup(gid) : new Set<string>();
    const messageCount = msgCountMap.get(gid) || 0;

    totalMessages += messageCount;
    if (g.status === 'active') {
      activeCountTotal += 1;
      totalActiveMembers += members.length;
    } else {
      deletedCountTotal += 1;
    }

    const decoratedMembers = members.map((m) => ({
      ...m,
      online:
        g.status === 'active' &&
        (hasLiveSocketServer
          ? onlineIds.has(m.id)
          : Boolean(m.lastSeenAt && m.lastSeenAt >= onlineCutoff)),
    }));

    const item = {
      ...serializeGroup(g as GroupDoc),
      memberCount: members.length,
      messageCount,
      onlineCount: decoratedMembers.filter((m) => m.online).length,
      members: decoratedMembers,
    };

    const matchesSearch =
      !query ||
      [
        item.title,
        item.code,
        item.meetingNote,
        item.creatorName,
        item.creatorPhone,
        ...members.flatMap((m) => [m.name, m.phone, m.phoneNorm]),
      ].some((field) => String(field || '').toLowerCase().includes(query));

    if (!matchesSearch) continue;

    if (g.status === 'active') {
      activeGroups.push(item);
    } else {
      binGroups.push(item);
    }
  }

  return {
    stats: {
      activeGroups: activeCountTotal,
      deletedGroups: deletedCountTotal,
      totalActiveMembers,
      totalMessages,
    },
    activeGroups,
    binGroups,
    auditLogs: auditDocs.map((a) => serializeAuditLog(a as AuditLogDoc)),
  };
}

export async function getAdminGroupDetail(groupId: string) {
  await connectDB();
  if (!Types.ObjectId.isValid(groupId)) return null;

  const group = await GroupModel.findById(groupId).lean();
  if (!group) return null;

  const [members, messages] = await Promise.all([
    MemberModel.find({ groupId: group._id }).sort({ isCreator: -1, addedAt: 1 }).lean(),
    MessageModel.find({ groupId: group._id }).sort({ createdAt: 1 }).limit(500).lean(),
  ]);

  const serializedMembers = members.map((m) => serializeMember(m as MemberDoc));
  return {
    group: serializeGroup(group as GroupDoc),
    members:
      group.status === 'active'
        ? attachOnlineStatus(String(group._id), serializedMembers)
        : serializedMembers.map((m) => ({ ...m, online: false })),
    messages: messages.map((msg) => serializeMessage(msg as MessageDoc)),
  };
}
