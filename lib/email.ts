// No "server-only" import here: the seed script loads this file outside Next.js.
import { Resend } from "resend";
import { SITE_NAME } from "./site";

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

export async function sendEmailLink(options: {
  to: string;
  subject: string;
  heading: string;
  intro: string;
  link: string;
  buttonLabel: string;
}): Promise<void> {
  const { to, subject, heading, intro, link, buttonLabel } = options;
  const from =
    process.env.EMAIL_FROM ?? `${SITE_NAME} <onboarding@resend.dev>`;
  const apiKey = process.env.RESEND_API_KEY;

  if (!apiKey) {
    if (process.env.NODE_ENV !== "production") {
      // Local development: surface the link in the terminal instead of
      // silently dropping the email.
      console.info(`[email:${subject}] to=${to} link=${link}`);
      return;
    }
    throw new Error("RESEND_API_KEY is not configured");
  }

  const resend = new Resend(apiKey);
  const { error } = await resend.emails.send({
    from,
    to,
    subject,
    text: `${heading}\n\n${intro}\n\n${buttonLabel}: ${link}\n`,
    html: `
      <div style="font-family: Arial, Helvetica, sans-serif; max-width: 520px; margin: 0 auto; color: #1c1c1c;">
        <h1 style="font-size: 22px;">${escapeHtml(heading)}</h1>
        <p>${escapeHtml(intro)}</p>
        <p>
          <a href="${escapeHtml(link)}"
             style="display: inline-block; padding: 12px 20px; background: #111111; color: #ffffff; text-decoration: none; border-radius: 6px;">
            ${escapeHtml(buttonLabel)}
          </a>
        </p>
        <p style="color: #666666; font-size: 13px;">
          If the button does not work, copy this link:<br />
          <a href="${escapeHtml(link)}">${escapeHtml(link)}</a>
        </p>
      </div>
    `,
  });

  if (error) {
    throw new Error(`Failed to send email: ${error.message}`);
  }
}
