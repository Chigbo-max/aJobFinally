import cors from 'cors';
import dotenv from 'dotenv';
import express from 'express';
import multer from 'multer';
import { resolve } from 'node:path';
import { connectDatabase } from './database.js';
import { adminRoutes } from './routes/adminRoutes.js';
import { authRoutes } from './routes/authRoutes.js';
import { candidateRoutes } from './routes/candidateRoutes.js';
import { cvSubmissionRoutes } from './routes/cvSubmissionRoutes.js';
import { dashboardRoutes } from './routes/dashboardRoutes.js';
import { jobPostRoutes } from './routes/jobPostRoutes.js';
import { recruiterAuthRoutes } from './routes/recruiterAuthRoutes.js';
import { recruiterRoutes } from './routes/recruiterRoutes.js';
import { systemRoutes } from './routes/systemRoutes.js';

dotenv.config();
dotenv.config({ path: resolve(process.cwd(), '../.env') });

const app = express();
const frontendOrigins = process.env.FRONTEND_ORIGIN?.split(',').map((origin) => origin.trim()).filter(Boolean);
app.use(cors({ origin: frontendOrigins?.length ? frontendOrigins : '*' }));
app.use(express.json({ limit: '300kb' }));

app.use('/api', systemRoutes);
app.use('/api/auth', authRoutes);
app.use('/api/recruiter-auth', recruiterAuthRoutes);
app.use('/api/recruiter', recruiterRoutes);
app.use('/api/candidate', candidateRoutes);
app.use('/api', dashboardRoutes);
app.use('/api/jobs/open', jobPostRoutes);
app.use('/api/cv-submissions', cvSubmissionRoutes);
app.use('/api/admin', adminRoutes);

app.use((error: unknown, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
	if (error instanceof multer.MulterError) {
		const tooLarge = error.code === 'LIMIT_FILE_SIZE';
		return res.status(tooLarge ? 413 : 400).json({
			message: tooLarge ? 'Your CV must be 10 MB or smaller.' : 'Please upload one CV file.',
		});
	}
	if (error instanceof Error && error.message === 'Please upload a valid PDF or DOCX file.') {
		return res.status(400).json({ message: error.message });
	}
	console.error('Unhandled API error', error);
	return res.status(500).json({ message: 'Something went wrong. Please try again.' });
});

const port = Number(process.env.PORT ?? 4000);

const startServer = async () => {
	try {
		await connectDatabase();
		app.listen(port, () => console.log(`AJOBFINALLY API running at http://localhost:${port}`));
	} catch (error) {
		console.error('Could not connect to MongoDB:', error);
		process.exitCode = 1;
	}
};

void startServer();
