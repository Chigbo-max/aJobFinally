import { model, Schema } from 'mongoose';

export type JobPostRecord = {
  title: string;
  company: string;
  description: string;
  location: string;
  employmentType: string;
  active: boolean;
};

const jobPostSchema = new Schema<JobPostRecord>({
  title: { type: String, required: true, trim: true, maxlength: 120 },
  company: { type: String, required: true, trim: true, maxlength: 120 },
  description: { type: String, required: true, trim: true, maxlength: 10000 },
  location: { type: String, default: '', trim: true, maxlength: 120 },
  employmentType: { type: String, default: 'Full-time', trim: true, maxlength: 60 },
  active: { type: Boolean, default: true, index: true },
}, { timestamps: true, collection: 'job_posts' });

jobPostSchema.index({ active: 1, title: 1 });

export const JobPost = model<JobPostRecord>('JobPost', jobPostSchema);