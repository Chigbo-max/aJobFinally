// import nodemailer, { type SendMailOptions, type Transporter } from 'nodemailer';

// const gmailHost = 'smtp.gmail.com';
// const gmailPort = 465;
// let transporter: Transporter | undefined;

// export class MailConfigurationError extends Error {
//   constructor(message: string) {
//     super(message);
//     this.name = 'MailConfigurationError';
//   }
// }

// const getTransporter = () => {
//   const user = process.env.MAIL_FROM_EMAIL;
//   const clientId = process.env.GMAIL_OAUTH_CLIENT_ID;
//   const clientSecret = process.env.GMAIL_OAUTH_CLIENT_SECRET;
//   const refreshToken = process.env.GMAIL_OAUTH_REFRESH_TOKEN;
//   if (!user || !clientId || !clientSecret || !refreshToken) {
//     throw new MailConfigurationError('Gmail OAuth2 SMTP is not configured. Set GMAIL_USER, GMAIL_OAUTH_CLIENT_ID, GMAIL_OAUTH_CLIENT_SECRET, and GMAIL_OAUTH_REFRESH_TOKEN.');
//   }

//   transporter ??= nodemailer.createTransport({
//     host: gmailHost,
//     port: gmailPort,
//     secure: true,
//     auth: {
//       type: 'OAuth2',
//       user,
//       clientId,
//       clientSecret,
//       refreshToken,
//     },
//   });
//   return { transporter, user };
// };


// export const sendMail = async (options: Omit<SendMailOptions, 'from'>) => {
//   const { transporter: mailTransporter, user } = getTransporter();
//   return mailTransporter.sendMail({
//     ...options,
//     from: { name: process.env.MAIL_FROM_NAME || 'aJobFinally', address: user },
//   });
// };





import { Resend } from 'resend';

let resend: Resend | undefined;

const getResendClient = () => {
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    throw new Error('RESEND_API_KEY is not configured.');
  }

  resend ??= new Resend(apiKey);

  return resend;
};

interface MailOptions {
  to: string | string[];
  subject: string;
  text?: string;
  html?: string;
}

export const sendMail = async (options: MailOptions) => {
  const client = getResendClient();

  const fromEmail = process.env.MAIL_FROM_EMAIL;

  if (!fromEmail) {
    throw new Error('MAIL_FROM_EMAIL is not configured.');
  }

  const fromName = process.env.MAIL_FROM_NAME || 'aJobFinally';

  const result = await client.emails.send({
    from: `${fromName} <${fromEmail}>`,
    to: Array.isArray(options.to) ? options.to : [options.to],
    subject: options.subject,
    html: options.html ?? '',
    text: options.text ?? '',
  });

  if (result.error) {
    throw new Error(`Email delivery failed: ${result.error.message}`);
  }

  return result.data;
};



const escapeHtml = (value: string) => value.replace(/[&<>"']/g, (character) => ({
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
})[character]!);

export const sendApplicationConfirmation = async ({
  to,
  fullName,
  jobTitle,
  submissionId,
  accountUrl,
  hasAccount,
}: {
  to: string;
  fullName: string;
  jobTitle: string;
  submissionId: string;
  accountUrl: string;
  hasAccount: boolean;
}) => {
  const action = hasAccount ? 'Sign in to track your application' : 'Create your account to track your results';
  const greetingName = escapeHtml(fullName);
  const safeJobTitle = escapeHtml(jobTitle);
  const safeAccountUrl = escapeHtml(accountUrl);

  return sendMail({
    to,
    subject: `We received your application for ${jobTitle}`,
    text: [
      `Hello ${fullName},`,
      '',
      `We received your application for ${jobTitle}. Our team will review your CV and update your application status as it progresses.`,
      '',
      `${action}: ${accountUrl}`,
      '',
      `Application reference: ${submissionId}`,
      '',
      'Thank you,',
      '',
      'The aJobFinally team',
    ].join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;color:#20382e;line-height:1.6;max-width:560px;margin:0 auto">
        <h1 style="margin:0 0 20px;font-size:22px">Application received</h1>
        <p style="margin:0 0 16px">Hello ${greetingName},</p>
        <p style="margin:0 0 20px">We received your application for <strong>${safeJobTitle}</strong>. Our team will review your CV and update your application status as it progresses.</p>
        <p style="margin:0 0 20px"><a href="${safeAccountUrl}" style="display:inline-block;background:#b8d85c;color:#1c3428;padding:12px 18px;text-decoration:none;border-radius:4px;font-weight:bold">${action}</a></p>
        <p style="margin:0 0 20px;color:#66776d;font-size:13px">Application reference: ${escapeHtml(submissionId)}</p>
        <p style="margin:0">Thank you,<br /><br />The aJobFinally team</p>
      </div>
    `,
  });
};

export const sendRecruiterInvite = async ({
  to,
  fullName,
  inviteUrl,
  expiresAt,
}: {
  to: string;
  fullName: string;
  inviteUrl: string;
  expiresAt: Date;
}) => {
  const safeName = escapeHtml(fullName);
  const safeUrl = escapeHtml(inviteUrl);
  const expiration = expiresAt.toLocaleString('en', { dateStyle: 'medium', timeStyle: 'short', timeZone: 'UTC' });

  return sendMail({
    to,
    subject: 'Set up your aJobFinally recruiter account',
    text: [
      `Hello ${fullName},`,
      '',
      'An admin invited you to submit recruiter verdicts on aJobFinally.',
      `Set your password using this one-time link: ${inviteUrl}`,
      `This link expires on ${expiration} UTC.`,
      '',
      'If you were not expecting this invitation, you can ignore this email.',
      '',
      'The aJobFinally team',
    ].join('\n'),
    html: `
      <div style="font-family:Arial,sans-serif;color:#20382e;line-height:1.6;max-width:560px;margin:0 auto">
        <h1 style="margin:0 0 20px;font-size:22px">Recruiter account invitation</h1>
        <p style="margin:0 0 16px">Hello ${safeName},</p>
        <p style="margin:0 0 20px">An admin invited you to submit recruiter verdicts on aJobFinally. Set a password to activate your account.</p>
        <p style="margin:0 0 20px"><a href="${safeUrl}" style="display:inline-block;background:#b8d85c;color:#1c3428;padding:12px 18px;text-decoration:none;border-radius:4px;font-weight:bold">Set up recruiter account</a></p>
        <p style="margin:0 0 20px;color:#66776d;font-size:13px">This one-time link expires on ${escapeHtml(expiration)} UTC.</p>
        <p style="margin:0;color:#66776d;font-size:13px">If you were not expecting this invitation, you can ignore this email.</p>
      </div>
    `,
  });
};