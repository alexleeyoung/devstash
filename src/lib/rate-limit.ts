import { Ratelimit, type Duration } from "@upstash/ratelimit";
import { Redis } from "@upstash/redis";

export type RateLimitAction =
  | "login"
  | "register"
  | "forgotPassword"
  | "resetPassword"
  | "resendVerification"
  | "takeover";

interface RateLimitRule {
  requests: number;
  window: Duration;
}

const RATE_LIMIT_RULES: Record<RateLimitAction, RateLimitRule> = {
  login: { requests: 5, window: "15 m" },
  register: { requests: 3, window: "1 h" },
  forgotPassword: { requests: 3, window: "1 h" },
  resetPassword: { requests: 5, window: "15 m" },
  resendVerification: { requests: 3, window: "15 m" },
  takeover: { requests: 5, window: "15 m" },
};

export interface RateLimitResult {
  success: boolean;
  remaining: number;
  // Unix time in milliseconds when the next attempt is allowed.
  reset: number;
}

// Wait at most this long for Upstash; on timeout the request is allowed.
const UPSTASH_TIMEOUT_MS = 2000;

const limiters = new Map<RateLimitAction, Ratelimit>();
let redis: Redis | null | undefined;

// Lazily created so a missing config only disables limiting instead of crashing.
function getRedis() {
  if (redis === undefined) {
    const url = process.env.UPSTASH_REDIS_REST_URL;
    const token = process.env.UPSTASH_REDIS_REST_TOKEN;
    redis = url && token ? new Redis({ url, token }) : null;
    if (!redis) {
      console.warn("Upstash is not configured: auth rate limiting is disabled.");
    }
  }
  return redis;
}

function getLimiter(action: RateLimitAction) {
  const client = getRedis();
  if (!client) return null;

  let limiter = limiters.get(action);
  if (!limiter) {
    const { requests, window } = RATE_LIMIT_RULES[action];
    limiter = new Ratelimit({
      redis: client,
      limiter: Ratelimit.slidingWindow(requests, window),
      prefix: `devstash:ratelimit:${action}`,
      timeout: UPSTASH_TIMEOUT_MS,
    });
    limiters.set(action, limiter);
  }
  return limiter;
}

// Fails open: if Upstash is missing or unreachable, the request is allowed.
export async function rateLimit(
  action: RateLimitAction,
  ...keyParts: string[]
): Promise<RateLimitResult> {
  const allowed = { success: true, remaining: RATE_LIMIT_RULES[action].requests, reset: 0 };
  const limiter = getLimiter(action);
  if (!limiter) return allowed;

  try {
    const { success, remaining, reset } = await limiter.limit(keyParts.join(":"));
    return { success, remaining, reset };
  } catch (error) {
    console.error(`Rate limit check failed (${action}); allowing the request`, error);
    return allowed;
  }
}

// First address in x-forwarded-for is the client (set by Vercel and most proxies).
export function getClientIp(headers: Headers) {
  const forwarded = headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  return forwarded || headers.get("x-real-ip")?.trim() || "unknown";
}

export function getRetryAfterSeconds(reset: number) {
  return Math.max(1, Math.ceil((reset - Date.now()) / 1000));
}

export function getRateLimitMessage(reset: number) {
  const minutes = Math.max(1, Math.ceil(getRetryAfterSeconds(reset) / 60));
  return `Too many attempts. Please try again in ${minutes} minute${minutes === 1 ? "" : "s"}.`;
}
