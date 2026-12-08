export type Dashboard = {
  databaseConnected: boolean;
  metrics: { submissions: number; activeJobs: number; processing: number; completed: number; failed: number };
  jobs: { id: string; title: string; company: string; location: string; employmentType: string; active: boolean }[];
  submissions: { id: string; fullName: string; email: string; targetRole: string; status: string; createdAt: string }[];
  submissionPagination: { page: number; limit: number; total: number; totalPages: number };
  updatedAt: string;
};
