import { parseRateLimitEnvironment } from "@/lib/server/config/env";
import { requestLimits } from "@/lib/server/config/limits";

type RateLimitResult =
  | { allowed: true; backend: "memory" | "redis" }
  | { allowed: false; backend: "memory" | "redis"; retryAfterSeconds: number; reason: string };

type MemoryCounter = {
  count: number;
  resetAt: number;
};

const memoryCounters = new Map<string, MemoryCounter>();

function now() {
  return Date.now();
}

function pruneExpiredMemoryCounters(currentTime: number) {
  if (memoryCounters.size < 250) {
    return;
  }

  for (const [key, counter] of memoryCounters.entries()) {
    if (counter.resetAt <= currentTime) {
      memoryCounters.delete(key);
    }
  }
}

function memoryIncrement(key: string, windowMs: number) {
  const currentTime = now();
  pruneExpiredMemoryCounters(currentTime);
  const existing = memoryCounters.get(key);

  if (!existing || existing.resetAt <= currentTime) {
    const counter = { count: 1, resetAt: currentTime + windowMs };
    memoryCounters.set(key, counter);
    return counter;
  }

  existing.count += 1;
  return existing;
}

function retryAfterSeconds(resetAt: number) {
  return Math.max(1, Math.ceil((resetAt - now()) / 1000));
}

async function redisIncrement(
  url: string,
  token: string,
  key: string,
  windowSeconds: number,
) {
  const response = await fetch(`${url}/pipeline`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${token}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify([
      ["INCR", key],
      ["EXPIRE", key, windowSeconds, "NX"],
    ]),
  });

  if (!response.ok) {
    throw new Error("Redis rate-limit request failed.");
  }

  const payload = (await response.json()) as [{ result?: number }];
  return Number(payload[0]?.result ?? 1);
}

function rateLimitIdentifier(request: Request) {
  const forwardedFor = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const realIp = request.headers.get("x-real-ip")?.trim();
  const connectingIp = request.headers.get("cf-connecting-ip")?.trim();

  return forwardedFor || realIp || connectingIp || "unknown";
}

export type RateLimitOptions = {
  namespace: string;
  maxRequestsPerMinute: number;
  maxRequestsPerDay: number;
  minuteReason: string;
  dayReason: string;
};

export async function enforceRateLimit(
  request: Request,
  options: RateLimitOptions,
): Promise<RateLimitResult> {
  const identifier = rateLimitIdentifier(request);
  const minuteWindowSeconds = 60;
  const dayWindowSeconds = 24 * 60 * 60;

  let redisConfig: ReturnType<typeof parseRateLimitEnvironment>;
  try {
    redisConfig = parseRateLimitEnvironment();
  } catch {
    redisConfig = {};
  }

  if (redisConfig.UPSTASH_REDIS_REST_URL && redisConfig.UPSTASH_REDIS_REST_TOKEN) {
    const minuteKey = `${options.namespace}:${identifier}:minute`;
    const dayKey = `${options.namespace}:${identifier}:day`;
    try {
      const [minuteCount, dayCount] = await Promise.all([
        redisIncrement(
          redisConfig.UPSTASH_REDIS_REST_URL,
          redisConfig.UPSTASH_REDIS_REST_TOKEN,
          minuteKey,
          minuteWindowSeconds,
        ),
        redisIncrement(
          redisConfig.UPSTASH_REDIS_REST_URL,
          redisConfig.UPSTASH_REDIS_REST_TOKEN,
          dayKey,
          dayWindowSeconds,
        ),
      ]);

      if (minuteCount > options.maxRequestsPerMinute) {
        return {
          allowed: false,
          backend: "redis",
          retryAfterSeconds: minuteWindowSeconds,
          reason: options.minuteReason,
        };
      }

      if (dayCount > options.maxRequestsPerDay) {
        return {
          allowed: false,
          backend: "redis",
          retryAfterSeconds: dayWindowSeconds,
          reason: options.dayReason,
        };
      }

      return { allowed: true, backend: "redis" };
    } catch {
      // Fall back to isolate-local counters when Redis is temporarily unreachable.
    }
  }

  const minuteCounter = memoryIncrement(`${options.namespace}:minute:${identifier}`, minuteWindowSeconds * 1000);
  const dayCounter = memoryIncrement(`${options.namespace}:day:${identifier}`, dayWindowSeconds * 1000);

  if (minuteCounter.count > options.maxRequestsPerMinute) {
    return {
      allowed: false,
      backend: "memory",
      retryAfterSeconds: retryAfterSeconds(minuteCounter.resetAt),
      reason: options.minuteReason,
    };
  }

  if (dayCounter.count > options.maxRequestsPerDay) {
    return {
      allowed: false,
      backend: "memory",
      retryAfterSeconds: retryAfterSeconds(dayCounter.resetAt),
      reason: options.dayReason,
    };
  }

  return { allowed: true, backend: "memory" };
}

export async function enforceChatRateLimit(request: Request): Promise<RateLimitResult> {
  return enforceRateLimit(request, {
    namespace: "akshaygpt:chat",
    maxRequestsPerMinute: requestLimits.chat.maxRequestsPerMinute,
    maxRequestsPerDay: requestLimits.chat.maxRequestsPerDay,
    minuteReason: "Too many chat requests. Please try again in a minute.",
    dayReason: "Daily AkshayGPT request limit reached. Please try again tomorrow.",
  });
}

