import { model, Schema } from 'mongoose';

export type CandidateRecord = {
  fullName: string;
  email: string;
  passwordHash: string;
  sessionTokenHash?: string;
  sessionExpiresAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
};

const candidateSchema = new Schema<CandidateRecord>({
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  sessionTokenHash: { type: String, select: false, index: true },
  sessionExpiresAt: { type: Date, select: false },
}, { timestamps: true, collection: 'candidates' });

export const Candidate = model<CandidateRecord>('Candidate', candidateSchema);