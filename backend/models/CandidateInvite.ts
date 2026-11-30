import { model, Schema } from 'mongoose';

export type CandidateInviteRecord = {
  email: string;
  fullName: string;
  tokenHash: string;
  expiresAt: Date;
  usedAt?: Date;
};

const candidateInviteSchema = new Schema<CandidateInviteRecord>({
  email: { type: String, required: true, lowercase: true, index: true },
  fullName: { type: String, required: true, maxlength: 120 },
  tokenHash: { type: String, required: true, unique: true },
  expiresAt: { type: Date, required: true, index: { expires: 0 } },
  usedAt: { type: Date, default: undefined },
}, { timestamps: true, collection: 'candidate_invites' });

export const CandidateInvite = model<CandidateInviteRecord>('CandidateInvite', candidateInviteSchema);