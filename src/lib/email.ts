import { Resend } from "resend";

const DEFAULT_FROM = "DevStash <onboarding@resend.dev>";

let client: Resend | undefined;

function getResend() {
  const apiKey = process.env.RESEND_API_KEY;
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not set");
  }
  client ??= new Resend(apiKey);
  return client;
}

function escapeHtml(value: string) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

interface VerificationEmail {
  to: string;
  name: string | null;
  url: string;
}

// Returns true when Resend accepted the email; failures are logged, not thrown,
// so callers can carry on (users can request a new link).
export async function sendVerificationEmail({ to, name, url }: VerificationEmail) {
  const greeting = name ? `Hi ${name},` : "Hi,";
  try {
    const { error } = await getResend().emails.send({
      from: process.env.EMAIL_FROM || DEFAULT_FROM,
      to,
      subject: "Verify your DevStash email",
      text: `${greeting}\n\nConfirm your email address to finish setting up your DevStash account:\n${url}\n\nThe link expires in 24 hours. If you didn't create an account, you can ignore this email.`,
      html: `<p>${escapeHtml(greeting)}</p>
<p>Confirm your email address to finish setting up your DevStash account.</p>
<p><a href="${escapeHtml(url)}">Verify email</a></p>
<p>The link expires in 24 hours. If you didn't create an account, you can ignore this email.</p>`,
    });
    if (error) {
      console.error("Resend rejected the verification email", error);
      return false;
    }
    return true;
  } catch (error) {
    console.error("Sending the verification email failed", error);
    return false;
  }
}
