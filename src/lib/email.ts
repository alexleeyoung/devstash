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

interface LinkEmail {
  to: string;
  name: string | null;
  url: string;
}

interface LinkEmailContent {
  kind: string;
  subject: string;
  intro: string;
  linkLabel: string;
  outro: string;
}

// Returns true when Resend accepted the email; failures are logged, not thrown,
// so callers can carry on (users can request a new link).
async function sendLinkEmail(
  { to, name, url }: LinkEmail,
  { kind, subject, intro, linkLabel, outro }: LinkEmailContent,
) {
  const greeting = name ? `Hi ${name},` : "Hi,";
  try {
    const { error } = await getResend().emails.send({
      from: process.env.EMAIL_FROM || DEFAULT_FROM,
      to,
      subject,
      text: `${greeting}\n\n${intro}:\n${url}\n\n${outro}`,
      html: `<p>${escapeHtml(greeting)}</p>
<p>${escapeHtml(intro)}.</p>
<p><a href="${escapeHtml(url)}">${escapeHtml(linkLabel)}</a></p>
<p>${escapeHtml(outro)}</p>`,
    });
    if (error) {
      console.error(`Resend rejected the ${kind} email`, error);
      return false;
    }
    return true;
  } catch (error) {
    console.error(`Sending the ${kind} email failed`, error);
    return false;
  }
}

export function sendVerificationEmail(email: LinkEmail) {
  return sendLinkEmail(email, {
    kind: "verification",
    subject: "Verify your DevStash email",
    intro: "Confirm your email address to finish setting up your DevStash account",
    linkLabel: "Verify email",
    outro: "The link expires in 24 hours. If you didn't create an account, you can ignore this email.",
  });
}

// Sent when someone registers with an email that already has an account, so the
// register response can be identical for new and existing emails.
export function sendAccountExistsEmail(email: LinkEmail) {
  return sendLinkEmail(email, {
    kind: "account exists",
    subject: "You already have a DevStash account",
    intro:
      "Someone tried to create a DevStash account with this email, but you already have one. Sign in here",
    linkLabel: "Sign in",
    outro:
      "Forgot your password? Use \"Forgot password?\" on the sign-in page. If this wasn't you, you can ignore this email.",
  });
}

export function sendPasswordResetEmail(email: LinkEmail) {
  return sendLinkEmail(email, {
    kind: "password reset",
    subject: "Reset your DevStash password",
    intro: "We received a request to reset your DevStash password. Choose a new one here",
    linkLabel: "Reset password",
    outro:
      "The link expires in 1 hour. If you didn't ask to reset your password, you can ignore this email.",
  });
}
