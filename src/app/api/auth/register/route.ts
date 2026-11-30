import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

import { Prisma } from "@/generated/prisma/client";
import { sendAccountExistsEmail } from "@/lib/email";
import { sendVerificationLink } from "@/lib/email-verification";
import { prisma } from "@/lib/prisma";
import { getClientIp, getRateLimitMessage, getRetryAfterSeconds, rateLimit } from "@/lib/rate-limit";
import { getAppUrl } from "@/lib/tokens";
import { registerSchema } from "@/lib/validations/auth";

const BCRYPT_ROUNDS = 12;

interface RegisterResponse {
  success: boolean;
  error?: string;
}

function respond(body: RegisterResponse, status: number, headers?: HeadersInit) {
  return NextResponse.json(body, { status, headers });
}

// Same response whether or not the email was already registered, so this
// endpoint can't be used to discover accounts.
const REGISTERED = () => respond({ success: true }, 201);

export async function POST(request: Request) {
  const limit = await rateLimit("register", getClientIp(request.headers));
  if (!limit.success) {
    return respond({ success: false, error: getRateLimitMessage(limit.reset) }, 429, {
      "Retry-After": String(getRetryAfterSeconds(limit.reset)),
    });
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return respond({ success: false, error: "Invalid JSON body" }, 400);
  }

  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) {
    return respond({ success: false, error: parsed.error.issues[0].message }, 400);
  }

  const { name, email, password } = parsed.data;

  try {
    // Hashed before the lookup so new and existing emails take about the same time.
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { email: true, name: true, password: true, emailVerified: true },
    });
    if (existing) {
      await notifyExistingAccount(existing);
      return REGISTERED();
    }

    const user = await prisma.user.create({
      data: { name, email, password: passwordHash },
      select: { email: true, name: true },
    });
    // A failed send still counts as a successful registration: users can request a new link.
    await sendVerificationLink(user);
    return REGISTERED();
  } catch (error) {
    // Two registrations for the same email can race past the check above.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return REGISTERED();
    }
    console.error("Registration failed", error);
    return respond({ success: false, error: "Something went wrong. Please try again." }, 500);
  }
}

interface ExistingAccount {
  email: string;
  name: string | null;
  password: string | null;
  emailVerified: Date | null;
}

// The response stays identical to a new registration; the owner of the address
// is told by email instead. Unverified password accounts just get a fresh link.
async function notifyExistingAccount(user: ExistingAccount) {
  if (user.password && !user.emailVerified) {
    await sendVerificationLink(user);
    return;
  }
  await sendAccountExistsEmail({ to: user.email, name: user.name, url: `${getAppUrl()}/sign-in` });
}
