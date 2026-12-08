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

Frontend entrypoint and tooling live in `frontend/` (`index.html`, `vite.config.ts`, and `tsconfig.json`). The root `package.json` coordinates local development; `frontend/` and `backend/` also have independent package manifests and lockfiles for separate deployments.

Set the backend variables in `backend/.env` for local development or in the backend platform's environment settings: `MONGODB_URI`, `ADMIN_TOKEN`, `N8N_CV_WEBHOOK_URL`, `N8N_CALLBACK_URL`, `N8N_CALLBACK_SECRET`, `N8N_VERDICT_WEBHOOK_URL`, `N8N_VERDICT_WEBHOOK_AUTH_TOKEN`, `APP_PUBLIC_URL`, `RESEND_API_KEY`, `MAIL_FROM_EMAIL`, `MAIL_FROM_NAME`, and `FRONTEND_ORIGIN`. These values are server-only. The backend loads `backend/.env` first; a root `.env` is also accepted as a fallback. `N8N_CALLBACK_URL` must be reachable by n8n; for local development, expose the backend through a secure tunnel. The backend can start without `MONGODB_URI` for non-submission routes, but CV submissions, recruiter accounts, and callbacks require Atlas.

## CV submission and n8n

The public job board is at `/`; visitors can browse active roles and apply directly to a selected job. The admin application overview is at `/dashboard` (application totals by status and a paginated platform-wide list); admins manage job posts at `/admin` using the backend's `ADMIN_TOKEN`. The job-post page links directly to the application overview. Candidate sign-in and invite-based registration are at `/candidate/login` and `/candidate/register`. Candidates can delete an application from their portal; this permanently removes the application record from Atlas and does not cancel an n8n workflow already in progress. Candidate applications and the admin's platform-wide application list are paginated 10 records per page. Create/publish an active job before visitors can apply; paused roles disappear from the public board. The dashboard reads real job and CV submission records from Atlas and shows an explicit unavailable state if Atlas is disconnected.

### Backend to n8n: CV submission webhook

Set `N8N_CV_WEBHOOK_URL` in the backend environment to the production URL of an n8n **Webhook** node. For local testing, use the node's test URL while the workflow is listening.

The backend sends **POST** with `multipart/form-data`. The `cv` field is a binary file; the other fields are text:

- `submissionId` - unique submission reference
- `fullName` - applicant's name
- `email` - applicant's email address
- `jobPostId` - selected role's database ID
- `targetRole` - canonical role title
- `jobPost` - JSON string containing `title`, `company`, `description`, `location`, and `employmentType`
- `consent` - the string `"true"`
- `cv` - the uploaded PDF or DOCX file, received by n8n as binary data
- `callbackUrl` - included only when the backend's `N8N_CALLBACK_URL` is configured

The backend resolves the job fields from MongoDB, so clients cannot supply arbitrary screening criteria. The n8n Webhook workflow must return a **2xx** HTTP response to confirm receipt; the response body is not used. Return it promptly after accepting the request rather than waiting for a long screening workflow. The backend waits up to 15 seconds for this response and treats non-2xx responses or timeouts as a failed delivery.

After n8n returns 2xx, the backend responds to the frontend with **202 Accepted**, for example:

```json
{
  "message": "Your application was received. Your confirmation email is being sent separately.",
  "submissionId": "258d2a89-bc91-4cff-be5a-481e60bd02c7",
  "confirmationEmailSent": false,
  "confirmationEmailStatus": "pending"
}
```

The API accepts one PDF or DOCX up to 10 MB, requires name, valid email, and processing consent, and persists the submission record in Atlas before calling n8n. The file is forwarded from memory and is not stored in Atlas. Configure the n8n workflow to respond with a successful HTTP status.

After n8n accepts the submission, the backend responds to the applicant and sends the confirmation email asynchronously through Resend. Email delivery therefore does not delay the submission receipt; the confirmation-email status is saved to Atlas, and a delivery failure is logged without undoing an accepted application. The message includes the role, submission reference, and next step: a single-use, seven-day account invitation for first-time applicants or the sign-in page for existing candidates. The invitation is stored hashed in Atlas. Candidate accounts use salted scrypt password hashes and expiring bearer sessions. Candidate progress is private to the signed-in candidate; the dashboard also shows aggregate platform submission, completion, and active-role counts. n8n only handles CV screening and should not send a duplicate confirmation email.

Configure Resend with `RESEND_API_KEY` and a verified sender in `MAIL_FROM_EMAIL`; `MAIL_FROM_NAME` optionally changes the sender display name. The same mail service sends recruiter account invitations.

### n8n to backend: workflow status callback

The `callbackUrl` delivered with the CV submission is the full backend callback endpoint. Configure an n8n **HTTP Request** node to send **POST** to that URL. Do not send this request to the frontend host.

Set the request headers:

```text
Content-Type: application/json
x-n8n-callback-secret: <same value as backend N8N_CALLBACK_SECRET>
```

In the backend environment, set `N8N_CALLBACK_URL` to the full public callback endpoint, for example `https://your-backend.example.com/api/cv-submissions/n8n-callback`, and set `N8N_CALLBACK_SECRET` to a private random secret. Configure n8n to use that same secret in the header. The endpoint accepts one JSON object, **not an array**. Use the `submissionId` from the incoming webhook payload.

Report a workflow start or progress update with `processing`:

```json
{
  "submissionId": "{{ $json.submissionId }}",
  "status": "processing",
  "result": {
    "stage": "cv_received"
  }
}
```

Report successful completion with `completed` and an optional result object:

```json
{
  "submissionId": "{{ $json.submissionId }}",
  "status": "completed",
  "result": {
    "profile": {
      "role": "Product designer",
      "skills": ["Research", "Figma"]
    },
    "matches": []
  }
}
```

Report an unsuccessful workflow with `failed` and an optional error message:

```json
{
  "submissionId": "{{ $json.submissionId }}",
  "status": "failed",
  "error": "Could not extract text from the uploaded CV."
}
```

`submissionId` is required. `status` must be `processing`, `completed`, or `failed`. `result`, when supplied, must be a JSON object no larger than 256 KB; `error`, when supplied, must be a string of at most 1,000 characters. Send `error` with `failed`; completed and processing updates clear any previous error. `completed` and `failed` are terminal: a later conflicting callback receives `409`. Repeating a callback for the same terminal status returns `200` with `"message": "Callback already applied."` and does not reapply its payload.

A successful update returns **200 OK**:

```json
{
  "message": "Submission updated.",
  "submissionId": "258d2a89-bc91-4cff-be5a-481e60bd02c7",
  "status": "completed"
}
```

The callback endpoint returns JSON errors: `400` for invalid fields or status, `401` for a missing or incorrect secret, `404` for an unknown submission, `409` for a conflicting terminal status, `413` when `result` exceeds 256 KB, and `503` when callback authentication is not configured or submission storage is unavailable. The endpoint is `POST /api/cv-submissions/n8n-callback`.

Example local development setup (keep credentials in `backend/.env` rather than shell history):

```bash
N8N_CV_WEBHOOK_URL=https://your-n8n-host/webhook/your-webhook-id npm run dev
```

## Deploy frontend and backend separately

The two folders are standalone npm projects. Configure each platform's service root to the matching folder so it installs from that folder's `package.json` and lockfile.

### Frontend

- Root directory: `frontend`
- Build command: `npm ci && npm run build`
- Static publish directory: `dist`
- Set the build-time variable `VITE_API_BASE_URL` to the backend's public URL followed by `/api`, for example `https://your-backend.example.com/api`.
- Configure the static host's SPA fallback so routes such as `/candidate/login`, `/recruiter/register`, `/verdict`, and `/admin/recruiters` serve `index.html`.

The frontend API URL is embedded at build time, so rebuild after changing it. Set `VITE_API_BASE_URL` in `frontend/.env` for local development or in the frontend platform's build environment. Locally, `/api` uses the Vite dev proxy; `VITE_API_PROXY_TARGET` can override its default of `http://localhost:4000`.

### Recruiter verdict form

Admins can manage recruiter accounts at `/admin/recruiters` using `ADMIN_TOKEN`. An admin invites a recruiter by name and email; the recruiter receives a single-use account setup link that expires after 24 hours and sets their own password. Passwords are never emailed. Recruiters sign in on the verdict page before applicant information is loaded or a decision can be submitted. Recruiter passwords are salted and hashed, and the backend stores only a hash of each expiring bearer session token.

The verdict form is available at `/verdict`. Generate applicant-specific links with the submission ID from the workflow:

```text
https://your-frontend.example.com/verdict?id={{ encodeURIComponent($('fetch existing details of the applicant').item.json.submissionId) }}&score={{ encodeURIComponent($('fetch existing details of the applicant').item.json.Score) }}
```

Only the submission ID is required in the link; name and email are loaded from the backend after recruiter sign-in, so do not include them in the URL. The optional score is passed through as workflow context. Set `N8N_VERDICT_WEBHOOK_URL` and `N8N_VERDICT_WEBHOOK_AUTH_TOKEN` in the **backend** environment. Configure the n8n Webhook node with Header Auth requiring `Authorization: Bearer <same token>`. The backend sends this header only after verifying the recruiter's session; it is never sent to or stored in the browser. Do not set these as frontend `VITE_` variables. The webhook does not need browser CORS access.

After recruiter authentication, the backend sends JSON containing `name`, `email`, `id`, `interviewStatus` (`Completed` or `No show`), `hiringVerdict` (`Hire`, `Reject`, or `Hold`), `decisionConfirmed`, and `reviewedBy` (the signed-in recruiter's name and email). n8n should return a 2xx response promptly; the browser shows a success toast and does not display the webhook response body.

Recruiter invitation emails use the configured Resend settings (`RESEND_API_KEY`, `MAIL_FROM_EMAIL`, and optional `MAIL_FROM_NAME`).

### Backend

- Root directory: `backend`
- Build command: `npm ci && npm run build`
- Start command: `npm start`
- Set `FRONTEND_ORIGIN` to the frontend's exact public origin (scheme and host, no path). Multiple origins can be comma-separated.
- Set the backend secrets and service configuration listed above as environment variables, including `N8N_VERDICT_WEBHOOK_URL` and `N8N_VERDICT_WEBHOOK_AUTH_TOKEN`. Let the platform provide `PORT` (the local default is `4000`).

The backend serves the API only; the frontend platform serves the static site. Set `APP_PUBLIC_URL` to the frontend's public URL so candidate invitation links point to the deployed site.

## API

- `GET /api/health` - service health
- `POST /api/cv-submissions` - persist a visitor submission and forward the CV to n8n
- `GET /api/jobs/open` - list active job roles for the public intake form
- `POST /api/auth/register` - create a candidate account from a valid email invitation
- `POST /api/auth/login` - candidate sign-in
- `POST /api/auth/logout` - revoke the current candidate session
- `POST /api/recruiter-auth/login` - recruiter sign-in
- `POST /api/recruiter-auth/accept-invite` - create a recruiter account from a valid admin invitation
- `POST /api/recruiter-auth/logout` - revoke the current recruiter session
- `GET /api/recruiter/me` - current recruiter profile; requires recruiter bearer token
- `GET /api/recruiter/verdict-applicants/:submissionId` - applicant details for a verdict; requires recruiter bearer token
- `POST /api/recruiter/verdict` - validate and forward a verdict to n8n; requires recruiter bearer token
- `GET /api/candidate/dashboard?page=1` - candidate's paginated applications and aggregate platform counts; requires candidate bearer token
- `DELETE /api/candidate/submissions/:submissionId` - permanently delete an application belonging to the signed-in candidate; requires candidate bearer token
- `GET /api/dashboard?page=1` - platform-wide paginated applications and job/submission metrics; requires `Authorization: Bearer <ADMIN_TOKEN>`
- `POST /api/cv-submissions/n8n-callback` - authenticated n8n status/result callback
- `GET /api/admin/cv-submissions?limit=50` - recent submissions and workflow results; requires `Authorization: Bearer <ADMIN_TOKEN>`
- `GET /api/admin/job-posts` - list all roles; requires admin token
- `POST /api/admin/job-posts` - create and publish a role; requires admin token
- `PATCH /api/admin/job-posts/:jobId` - activate or pause a role with `{ "active": true|false }`; requires admin token
- `DELETE /api/admin/job-posts/:jobId` - delete a role while retaining past application records; requires admin token
- `GET /api/admin/recruiters` - list recruiter accounts and pending invitations; requires admin token
- `POST /api/admin/recruiters/invites` - invite a recruiter by email; requires admin token
- `DELETE /api/admin/recruiters/:recruiterId` - revoke a recruiter account; requires admin token

Job posting timestamps are stored by MongoDB and displayed as relative time on the public board and admin role list.

## Validate

```bash
npm run check
npm run build
```
# aJobFinally
