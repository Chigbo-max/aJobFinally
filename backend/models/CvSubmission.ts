import { model, Schema } from 'mongoose';

export type CvSubmissionStatus = 'queued' | 'processing' | 'completed' | 'failed';

export type CvSubmissionRecord = {
  submissionId: string;
  fullName: string;
  email: string;
  targetRole: string;
  jobPostId: string;
  candidateId?: string;
  cv: { originalName: string; mimeType: string; size: number };
  consentAt: Date;
  status: CvSubmissionStatus;
  confirmationEmailStatus?: 'pending' | 'sent' | 'failed';
  confirmationEmailSentAt?: Date;
  result?: Record<string, unknown>;
  error?: string;
  processedAt?: Date;
  createdAt?: Date;
  updatedAt?: Date;
};

const cvSubmissionSchema = new Schema<CvSubmissionRecord>({
  submissionId: { type: String, required: true, unique: true, index: true },
  fullName: { type: String, required: true, maxlength: 120 },
  email: { type: String, required: true, maxlength: 254, index: true },
  targetRole: { type: String, default: '', maxlength: 120 },
  jobPostId: { type: String, required: true, index: true },
  candidateId: { type: String, index: true },
  cv: {
    originalName: { type: String, required: true, maxlength: 255 },
    mimeType: { type: String, required: true },
    size: { type: Number, required: true },
  },
  consentAt: { type: Date, required: true },
  status: {
    type: String,
    enum: ['queued', 'processing', 'completed', 'failed'],
    default: 'queued',
    index: true,
  },
  confirmationEmailStatus: { type: String, enum: ['pending', 'sent', 'failed'], default: 'pending' },
  confirmationEmailSentAt: { type: Date, default: undefined },
  result: { type: Schema.Types.Mixed, default: undefined },
  error: { type: String, default: undefined, maxlength: 1000 },
  processedAt: { type: Date, default: undefined },
}, { timestamps: true, collection: 'cv_submissions' });

export const CvSubmission = model<CvSubmissionRecord>('CvSubmission', cvSubmissionSchema);