import { model, Schema } from 'mongoose';

export type RecruiterInviteRecord = {
  email: string;
  fullName: string;
  tokenHash: string;
  expiresAt: Date;
  acceptedAt?: Date;
};

const recruiterInviteSchema = new Schema<RecruiterInviteRecord>({
  email: { type: String, required: true, lowercase: true, index: true, maxlength: 254 },
  fullName: { type: String, required: true, maxlength: 120 },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  acceptedAt: { type: Date, default: undefined },
}, { timestamps: true, collection: 'recruiter_invites' });

export const RecruiterInvite = model<RecruiterInviteRecord>('RecruiterInvite', recruiterInviteSchema);
