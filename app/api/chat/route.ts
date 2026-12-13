import { aiConfig } from "@/lib/server/config/ai-config";
import { parseAiEnvironment } from "@/lib/server/config/env";
import { requestLimits } from "@/lib/server/config/limits";
import { validateChatMessages } from "@/lib/server/chat/abuse-guard";
import { buildChatSystemPrompt } from "@/lib/server/chat/prompt";
import { enforceChatRateLimit } from "@/lib/server/chat/rate-limit";
import { type ChatMessage, parseChatRequestBody } from "@/lib/server/contracts/chat";
import { createLogger, createRequestId } from "@/lib/server/observability/logger";

export const runtime = "edge";

const responseCache = new Map<string, string>();

function toOpenAIInput(messages: ChatMessage[]) {
  return messages.map((message) => ({
    role: message.role,
    content: message.content,
  }));
}

function trimConversation(messages: ChatMessage[]) {
  return messages
    .filter((message) => message.role !== "system")
    .slice(-requestLimits.chat.maxHistoryMessages)
    .map((message) => ({
      role: message.role,
      content: message.content.slice(0, requestLimits.chat.maxMessageCharacters),
    }));
}

function normalizeCacheKey(value: string) {
  return value.trim().toLowerCase().replace(/\s+/g, " ").slice(0, 240);
}

function setCachedResponse(key: string, value: string) {
  if (!value.trim()) {
    return;
  }

  responseCache.set(key, value);

  if (responseCache.size > requestLimits.chat.maxCachedResponses) {
    const oldestKey = responseCache.keys().next().value as string | undefined;
    if (oldestKey) {
      responseCache.delete(oldestKey);
    }
  }
}

function createCachedJsonLineResponse(content: string, requestId: string) {
  return new Response(`${JSON.stringify({ message: { content } })}\n`, {
    headers: {
      "Content-Type": "application/x-ndjson",
      "Cache-Control": "private, max-age=60",
      "X-AkshayGPT-Cache": "HIT",
      "X-Request-Id": requestId,
    },
  });
}

function createLeadingGroundingLabelStripper() {
  let prefixResolved = false;
  let pendingPrefix = "";
  const labels = ["SUPPORTED", "PARTIAL", "UNSUPPORTED"];

  return {
    push(delta: string) {
      if (prefixResolved) {
        return delta;
      }

      pendingPrefix += delta;
      const leadingWhitespace = pendingPrefix.match(/^\s*/)?.[0] ?? "";
      const candidate = pendingPrefix.slice(leadingWhitespace.length);
      const labelMatch = candidate.match(/^(SUPPORTED|PARTIAL|UNSUPPORTED)\b\s*[:\-]?\s*/i);

      if (labelMatch) {
        prefixResolved = true;
        pendingPrefix = "";
        return candidate.slice(labelMatch[0].length);
      }

      const normalizedCandidate = candidate.toUpperCase();
      const couldStillBeLabel =
        candidate.length === 0 ||
        (candidate.length < 16 && labels.some((label) => label.startsWith(normalizedCandidate)));

      if (couldStillBeLabel) {
        return "";
      }

      prefixResolved = true;
      const content = pendingPrefix;
      pendingPrefix = "";
      return content;
    },
    flush() {
      if (prefixResolved || !pendingPrefix) {
        return "";
      }

      prefixResolved = true;
      const candidate = pendingPrefix.trimStart();
      const labelMatch = candidate.match(/^(SUPPORTED|PARTIAL|UNSUPPORTED)\b\s*[:\-]?\s*/i);
      const leftover = labelMatch ? candidate.slice(labelMatch[0].length) : pendingPrefix;
      pendingPrefix = "";
      return leftover;
    },
  };
}

function createJsonLineStream(
  openAiStream: ReadableStream<Uint8Array>,
  onComplete?: (content: string) => void,
) {
  const decoder = new TextDecoder();
  const encoder = new TextEncoder();
  const labelStripper = createLeadingGroundingLabelStripper();
  let buffer = "";
  let fullContent = "";
  let closed = false;

  function emitContent(controller: ReadableStreamDefaultController<Uint8Array>, text: string) {
    if (!text) {
      return;
    }

    fullContent += text;
    controller.enqueue(
      encoder.encode(`${JSON.stringify({ message: { content: text } })}\n`),
    );
  }

  function close(controller: ReadableStreamDefaultController<Uint8Array>) {
    if (closed) {
      return;
    }
    closed = true;
    emitContent(controller, labelStripper.flush());
    onComplete?.(fullContent);
    controller.close();
  }

  function processEventBlock(
    controller: ReadableStreamDefaultController<Uint8Array>,
    eventBlock: string,
  ): "continue" | "stop" {
    const lines = eventBlock.split("\n");
    const dataLines = lines
      .filter((line) => line.startsWith("data:"))
      .map((line) => line.slice(5).trim());

    if (dataLines.length === 0) {
      return "continue";
    }

    const payload = dataLines.join("\n");
    if (payload === "[DONE]") {
      close(controller);
      return "stop";
    }

    try {
      const parsed = JSON.parse(payload) as
        | {
            type?: string;
            delta?: string;
            error?: { message?: string };
            response?: { error?: { message?: string }; status?: string };
          }
        | undefined;

      if (parsed?.type === "response.output_text.delta" && parsed.delta) {
        const contentDelta = labelStripper.push(parsed.delta);
        emitContent(controller, contentDelta);
      } else if (parsed?.type === "error" || parsed?.type === "response.failed") {
        const message =
          parsed.error?.message ??
          parsed.response?.error?.message ??
          "The model returned an unexpected error.";
        controller.enqueue(encoder.encode(`${JSON.stringify({ error: message })}\n`));
        closed = true;
        onComplete?.("");
        controller.close();
        return "stop";
      }
    } catch {
      // Ignore incomplete or non-JSON SSE fragments.
    }

    return "continue";
  }

  return new ReadableStream({
    async start(controller) {
      const reader = openAiStream.getReader();

      try {
        while (true) {
          const { done, value } = await reader.read();
          if (done) {
            break;
          }

          buffer += decoder.decode(value, { stream: true }).replace(/\r\n?/g, "\n");
          const events = buffer.split("\n\n");
          buffer = events.pop() ?? "";

          for (const eventBlock of events) {
            if (processEventBlock(controller, eventBlock) === "stop") {
              return;
            }
          }
        }

        const remaining = `${buffer}${decoder.decode().replace(/\r\n?/g, "\n")}`.trim();
        if (remaining) {
          for (const eventBlock of remaining.split("\n\n")) {
            if (processEventBlock(controller, eventBlock) === "stop") {
              return;
            }
          }
        }

        close(controller);
      } catch (error) {
        const message =
          error instanceof Error ? error.message : "Streaming failed unexpectedly.";
        controller.enqueue(encoder.encode(`${JSON.stringify({ error: message })}\n`));
        closed = true;
        onComplete?.("");
        controller.close();
      }
    },
  });
}

export async function POST(request: Request) {
  const requestId = createRequestId();
  const logger = createLogger({ requestId, route: "chat" });
  const jsonResponse = (body: unknown, status: number) =>
    Response.json(body, { status, headers: { "X-Request-Id": requestId } });

  try {
    let messages: ChatMessage[];
    try {
      ({ messages } = parseChatRequestBody(await request.text()));
    } catch (error) {
      const message = error instanceof Error ? error.message : "Invalid chat request.";
      logger.warn("request.validation_failed", { reason: message });
      return jsonResponse({ error: message, requestId }, 400);
    }

    let apiKey: string;
    try {
      ({ OPENAI_API_KEY: apiKey } = parseAiEnvironment());
    } catch {
      logger.error("environment.invalid");
      return jsonResponse(
        { error: "OPENAI_API_KEY is missing. Add it to your environment to enable AkshayGPT.", requestId },
        500,
      );
    }

    const latestUserMessage = [...messages].reverse().find((message) => message.role === "user");
    const validationMessage = validateChatMessages(messages);
    if (validationMessage) {
      logger.warn("request.validation_failed", { reason: validationMessage });
      return jsonResponse({ error: validationMessage, requestId }, 400);
    }

    const rateLimit = await enforceChatRateLimit(request);
    if (!rateLimit.allowed) {
      logger.warn("request.rate_limited", { backend: rateLimit.backend });
      return Response.json(
        { error: rateLimit.reason, requestId },
        {
          status: 429,
          headers: {
            "Retry-After": String(rateLimit.retryAfterSeconds),
            "X-Request-Id": requestId,
          },
        },
      );
    }

    logger.info("request.rate_limit_allowed", { backend: rateLimit.backend });

    const cacheKey = normalizeCacheKey(latestUserMessage?.content ?? "");
    const canUseCache = messages.length <= 1 && cacheKey.length > 0;
    const cachedResponse = canUseCache ? responseCache.get(cacheKey) : undefined;

    if (cachedResponse) {
      logger.info("cache.hit");
      return createCachedJsonLineResponse(cachedResponse, requestId);
    }

    const controller = new AbortController();
    let timedOut = false;
    const timeout = setTimeout(() => {
      timedOut = true;
      controller.abort();
    }, aiConfig.chat.modelTimeoutMs);
    const abortOnClientDisconnect = () => controller.abort();
    request.signal?.addEventListener("abort", abortOnClientDisconnect, { once: true });

    let openAiResponse: Response;
    try {
      openAiResponse = await fetch("https://api.openai.com/v1/responses", {
        method: "POST",
        signal: controller.signal,
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
          "X-Client-Request-Id": requestId,
        },
        body: JSON.stringify({
          model: aiConfig.chat.model,
          max_output_tokens: aiConfig.chat.maxOutputTokens,
          reasoning: { effort: aiConfig.chat.reasoningEffort },
          text: { verbosity: aiConfig.chat.verbosity },
          stream: true,
          instructions: buildChatSystemPrompt(),
          input: toOpenAIInput(trimConversation(messages)),
        }),
      });
    } catch (error) {
      if (timedOut) {
        logger.warn("openai.request_timeout", { timeoutMs: aiConfig.chat.modelTimeoutMs });
        return jsonResponse(
          { error: "AkshayGPT timed out waiting for a response. Please try again.", requestId },
          504,
        );
      }
      if (error instanceof Error && error.name === "AbortError") {
        logger.info("request.client_aborted");
        return jsonResponse({ error: "Chat request was canceled.", requestId }, 499);
      }
      throw error;
    } finally {
      clearTimeout(timeout);
      request.signal?.removeEventListener("abort", abortOnClientDisconnect);
    }

    if (!openAiResponse.ok || !openAiResponse.body) {
      const errorText = await openAiResponse.text();
      let message = "The chat request failed.";

      try {
        const parsed = JSON.parse(errorText) as { error?: { message?: string } };
        message = parsed.error?.message ?? message;
      } catch {
        if (openAiResponse.status === 429) {
          message = "AkshayGPT is temporarily rate-limited. Please try again in a moment.";
        }
      }

      logger.warn("openai.request_failed", { status: openAiResponse.status });
      return jsonResponse({ error: message, requestId }, openAiResponse.status || 500);
    }

    const stream = createJsonLineStream(openAiResponse.body, (content) => {
      if (canUseCache) {
        setCachedResponse(cacheKey, content);
      }
      if (!content.trim()) {
        // Most commonly caused by max_output_tokens being too small for the model's reasoning
        // budget, which silently truncates the visible answer to nothing.
        logger.warn("request.completed_empty", { reasoningEffort: aiConfig.chat.reasoningEffort });
      } else {
        logger.info("request.completed", { cacheStatus: "miss" });
      }
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "application/x-ndjson",
        "Cache-Control": "no-store",
        "X-AkshayGPT-Cache": "MISS",
        "X-Request-Id": requestId,
      },
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "Internal Server Error";
    logger.error("request.failed", { error: message });
    return jsonResponse({ error: "Internal Server Error", details: message, requestId }, 500);
  }
}
