# AJOBFINALLY

A visitor-facing CV intake site with an n8n handoff and a job application dashboard.

## Stack

- Frontend: React 19, TypeScript, Vite, Lucide React
- Backend: Node.js, Express, TypeScript, MongoDB Atlas via Mongoose
- API: REST endpoints under `/api`

## Run locally

```bash
npm install
npm run dev
```

The React app runs at `http://localhost:5173` and proxies API requests to the Node server at `http://localhost:4000`.

Frontend entrypoint and tooling live in `frontend/` (`index.html`, `vite.config.ts`, and `tsconfig.json`). Root `package.json` coordinates the frontend and backend scripts; production frontend assets are built into root `dist/` for Express to serve.

Copy `backend/.env.example` to `backend/.env` and set the Atlas URI, webhook URL, callback URL, Gmail OAuth2 credentials, and separate random secrets before accepting real submissions. These values are server-only. On Render, add the same settings as service environment variables. The backend loads `backend/.env` first; a root `.env` is still accepted as a fallback for existing deployments. `N8N_CALLBACK_URL` must be reachable by n8n; for local development, expose the backend through a secure tunnel. The backend can start without `MONGODB_URI` for non-submission routes, but CV submissions and callbacks return `503` until Atlas is connected.

## CV submission and n8n

The public job board is at `/`; visitors can browse active roles and apply directly to a selected job. The admin operations dashboard is at `/dashboard`, and admins manage job posts at `/admin` using the backend's `ADMIN_TOKEN`. Candidate sign-in and invite-based registration are at `/candidate/login` and `/candidate/register`. Create/publish an active job before visitors can apply; paused roles disappear from the public board. The dashboard reads real job and CV submission records from Atlas and shows an explicit unavailable state if Atlas is disconnected.

Set `N8N_CV_WEBHOOK_URL` in the environment where the backend runs to the production webhook URL for an n8n **Webhook** node. For local testing, use the node's test URL while the workflow is listening. CV submissions are sent as `multipart/form-data` with these fields:

- `submissionId` - unique submission reference
- `fullName`, `email`, `jobPostId`, `targetRole`, `jobPost`, `consent`
- `cv` - the uploaded PDF or DOCX file, received by n8n as binary data

`jobPostId` identifies the selected role, `targetRole` is its canonical title, and `jobPost` is a JSON string containing the saved title, company, description, location, and employment type. The backend resolves these values from MongoDB, so clients cannot supply arbitrary screening criteria.

The API accepts one PDF or DOCX up to 10 MB, requires name, valid email, and processing consent, and persists the submission record in Atlas before calling n8n. The file is forwarded from memory and is not stored in Atlas. Configure the n8n workflow to respond with a successful HTTP status.

After n8n accepts the submission, the backend sends the applicant a confirmation using Nodemailer over Gmail SMTP. The message includes the role, submission reference, and next step: a single-use, seven-day account invitation for first-time applicants or the sign-in page for existing candidates. The invitation is stored hashed in Atlas. Candidate accounts use salted scrypt password hashes and expiring bearer sessions. Candidate progress is private to the signed-in candidate; the dashboard also shows aggregate platform submission, completion, and active-role counts. n8n only handles CV screening and should not send a duplicate confirmation email.

Gmail SMTP uses OAuth2, not an account password or App Password. Create OAuth credentials in Google Cloud, enable the Gmail API, configure the OAuth consent screen, and authorize the sender account with the `https://mail.google.com/` scope. Generate a refresh token for that account, then set `GMAIL_USER`, `GMAIL_OAUTH_CLIENT_ID`, `GMAIL_OAUTH_CLIENT_SECRET`, and `GMAIL_OAUTH_REFRESH_TOKEN`. Keep the client secret and refresh token private; store them as Render environment variables for deployment. Gmail SMTP has account sending limits and is best suited to modest volume; consider a transactional email service if sending volume grows.

To report workflow progress/results, add an HTTP Request node in n8n that posts JSON to the provided `callbackUrl`. Send the `N8N_CALLBACK_SECRET` value in the `x-n8n-callback-secret` header. The request body must include `submissionId` and one of the supported statuses; `result` is an optional JSON object (up to 256 KB), and `error` is an optional message for failed workflows:

```json
{
	"submissionId": "the-submissionId-from-the-incoming-webhook",
	"status": "completed",
	"result": {
		"profile": { "role": "Product designer", "skills": ["Research", "Figma"] },
		"matches": []
	}
}
```

Supported statuses are `processing`, `completed`, and `failed`. Callbacks are authenticated, duplicate updates are safe, and terminal statuses cannot be overwritten by later callbacks. The callback endpoint is `POST /api/cv-submissions/n8n-callback`.

Example local development setup (keep credentials in `backend/.env` rather than shell history):

```bash
N8N_CV_WEBHOOK_URL=https://your-n8n-host/webhook/your-webhook-id npm run dev
```

For deployment, build with `npm run build`, set `N8N_CV_WEBHOOK_URL`, and run `npm start`. The backend serves the built app and API on `PORT` (defaults to `4000`).

## API

- `GET /api/health` - service health
- `POST /api/cv-submissions` - persist a visitor submission and forward the CV to n8n
- `GET /api/jobs/open` - list active job roles for the public intake form
- `POST /api/auth/register` - create a candidate account from a valid email invitation
- `POST /api/auth/login` - candidate sign-in
- `POST /api/auth/logout` - revoke the current candidate session
- `GET /api/candidate/dashboard` - candidate's own applications and aggregate platform counts; requires candidate bearer token
- `GET /api/dashboard` - live submission and job summary; requires `Authorization: Bearer <ADMIN_TOKEN>`
- `POST /api/cv-submissions/n8n-callback` - authenticated n8n status/result callback
- `GET /api/admin/cv-submissions?limit=50` - recent submissions and workflow results; requires `Authorization: Bearer <ADMIN_TOKEN>`
- `GET /api/admin/job-posts` - list all roles; requires admin token
- `POST /api/admin/job-posts` - create and publish a role; requires admin token
- `PATCH /api/admin/job-posts/:jobId` - activate or pause a role with `{ "active": true|false }`; requires admin token
- `DELETE /api/admin/job-posts/:jobId` - delete a role while retaining past application records; requires admin token

Job posting timestamps are stored by MongoDB and displayed as relative time on the public board and admin role list.

## Validate

```bash
npm run check
npm run build
```
# aJobFinally
