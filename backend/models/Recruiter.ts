import { model, Schema } from 'mongoose';

export type RecruiterRecord = {
  fullName: string;
  email: string;
  passwordHash: string;
  sessionTokenHash?: string;
  sessionExpiresAt?: Date;
  createdAt?: Date;
};

const recruiterSchema = new Schema<RecruiterRecord>({
  fullName: { type: String, required: true, trim: true, maxlength: 120 },
  email: { type: String, required: true, trim: true, lowercase: true, unique: true, index: true, maxlength: 254 },
  passwordHash: { type: String, required: true, select: false },
  sessionTokenHash: { type: String, select: false, index: true },
  sessionExpiresAt: { type: Date, select: false },
}, { timestamps: true, collection: 'recruiters' });

export const Recruiter = model<RecruiterRecord>('Recruiter', recruiterSchema);
