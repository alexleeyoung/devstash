import bcrypt from "bcryptjs";
import { NextResponse } from "next/server";

import { Prisma } from "@/generated/prisma/client";
import { sendVerificationLink } from "@/lib/email-verification";
import { prisma } from "@/lib/prisma";
import { registerSchema } from "@/lib/validations/auth";

const BCRYPT_ROUNDS = 12;

interface RegisterResponse {
  success: boolean;
  data?: { id: string; name: string | null; email: string };
  error?: string;
}

function respond(body: RegisterResponse, status: number) {
  return NextResponse.json(body, { status });
}

export async function POST(request: Request) {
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
    const existing = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });
    if (existing) {
      return respond({ success: false, error: "An account with this email already exists" }, 409);
    }

    const user = await prisma.user.create({
      data: { name, email, password: await bcrypt.hash(password, BCRYPT_ROUNDS) },
      select: { id: true, name: true, email: true },
    });
    // A failed send still counts as a successful registration: users can request a new link.
    await sendVerificationLink(user);
    return respond({ success: true, data: user }, 201);
  } catch (error) {
    // Two registrations for the same email can race past the check above.
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      return respond({ success: false, error: "An account with this email already exists" }, 409);
    }
    console.error("Registration failed", error);
    return respond({ success: false, error: "Something went wrong. Please try again." }, 500);
  }
}
