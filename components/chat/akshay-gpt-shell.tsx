"use client";

import { FormEvent, KeyboardEvent, useEffect, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { ArrowLeft, Send, Square, Trash2 } from "lucide-react";
import { chatPrompts } from "@/data/portfolio";
import { buttonVariants } from "@/components/ui/button";
import { readNdjsonStream } from "@/lib/client/ndjson-stream-reader";
import { requestLimits } from "@/lib/server/config/limits";
import { cn } from "@/lib/utils";

type Message = {
  id: string;
  role: "user" | "bot";
  content: string;
};

const heroPhrases = [
  "Ask about my work at Holman",
  "Ask about my projects",
  "Ask about my impact",
  "Ask about my strengths",
  "Ask about role fit",
];

const BotMessageMarkdown = dynamic(
  () =>
    import("@/components/chat/bot-message-markdown").then((module) => module.BotMessageMarkdown),
  {
    loading: () => <div className="text-sm text-ink-muted">Formatting response...</div>,
  },
);

function toApiMessages(messages: Message[], latestQuestion: string) {
  const history = messages
    .slice(-(requestLimits.chat.maxSubmittedMessages - 1))
    .map((message) => ({
      role: message.role === "bot" ? "assistant" : "user",
      content: message.content.slice(0, requestLimits.chat.maxMessageCharacters),
    }));

  return [
    ...history,
    {
      role: "user",
      content: latestQuestion.slice(0, requestLimits.chat.maxMessageCharacters),
    },
  ] as Array<{
    role: "user" | "assistant";
    content: string;
  }>;
}

export function AkshayGptShell() {
  const [question, setQuestion] = useState("");
  const [messages, setMessages] = useState<Message[]>([]);
  const [isAnswering, setIsAnswering] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [phraseIndex, setPhraseIndex] = useState(0);
  const listRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const requestControllerRef = useRef<AbortController | null>(null);
  const revealTargetRef = useRef("");
  const revealedContentRef = useRef("");
  const streamDoneRef = useRef(false);
  const revealIntervalRef = useRef<number | null>(null);
  const hasMessages = messages.length > 0;

  function stopReveal() {
    if (revealIntervalRef.current !== null) {
      window.clearInterval(revealIntervalRef.current);
      revealIntervalRef.current = null;
    }
  }

  function startReveal(botId: string, onDone?: () => void) {
    stopReveal();

    revealIntervalRef.current = window.setInterval(() => {
      const target = revealTargetRef.current;
      const revealed = revealedContentRef.current;

      if (revealed.length < target.length) {
        const remaining = target.slice(revealed.length);
        const nextSpaceIndex = remaining.search(/\s/);
        const wordChunkLength = nextSpaceIndex === -1 ? remaining.length : nextSpaceIndex + 1;
        const catchUpChunkLength = Math.ceil(remaining.length / 40);
        const chunkLength = Math.max(wordChunkLength, catchUpChunkLength);
        const nextRevealed = target.slice(0, Math.min(target.length, revealed.length + chunkLength));

        revealedContentRef.current = nextRevealed;
        setMessages((prev) =>
          prev.map((message) => (message.id === botId ? { ...message, content: nextRevealed } : message)),
        );
      }

      if (revealedContentRef.current.length >= revealTargetRef.current.length && streamDoneRef.current) {
        stopReveal();
        onDone?.();
      }
    }, 35);
  }

  useEffect(() => {
    inputRef.current?.focus();

    return () => {
      requestControllerRef.current?.abort();
      stopReveal();
    };
  }, []);

  useEffect(() => {
    if (listRef.current) {
      listRef.current.scrollTop = listRef.current.scrollHeight;
    }
  }, [messages, isAnswering]);

  useEffect(() => {
    const input = inputRef.current;
    if (!input) {
      return;
    }

    input.style.height = "0px";
    input.style.height = `${Math.min(input.scrollHeight, 160)}px`;
  }, [question]);

  useEffect(() => {
    if (hasMessages) {
      return;
    }

    const interval = window.setInterval(() => {
      setPhraseIndex((current) => (current + 1) % heroPhrases.length);
    }, 2200);

    return () => window.clearInterval(interval);
  }, [hasMessages]);

  async function askQuestion(prompt?: string) {
    const currentQuestion = (prompt ?? question).trim();
    if (!currentQuestion || isAnswering) {
      return;
    }

    const userMessage: Message = {
      id: `user-${Date.now()}`,
      role: "user",
      content: currentQuestion,
    };

    setMessages((prev) => [...prev, userMessage]);
    setQuestion("");
    setError(null);
    setIsAnswering(true);

    let activeBotId: string | null = null;
    let handedOffToReveal = false;

    const completeTurn = () => {
      requestControllerRef.current = null;
      setIsAnswering(false);
      window.requestAnimationFrame(() => inputRef.current?.focus());
    };

    try {
      const controller = new AbortController();
      requestControllerRef.current = controller;
      const response = await fetch("/api/chat", {
        method: "POST",
        signal: controller.signal,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messages: toApiMessages(messages, currentQuestion),
        }),
      });

      if (!response.ok) {
        let errorMessage = "The chat request failed.";
        try {
          const payload = (await response.json()) as { error?: string };
          if (payload.error) {
            errorMessage = payload.error;
          }
        } catch {
          // Keep default error message when error body is not JSON.
        }
        throw new Error(errorMessage);
      }

      if (!response.body) {
        throw new Error("Streaming is unavailable in this environment.");
      }

      const botId = `bot-${Date.now()}`;
      activeBotId = botId;
      revealTargetRef.current = "";
      revealedContentRef.current = "";
      streamDoneRef.current = false;

      setMessages((prev) => [...prev, { id: botId, role: "bot", content: "" }]);
      startReveal(botId, completeTurn);

      await readNdjsonStream<{ message?: { content?: string }; error?: string }>({
        stream: response.body,
        signal: controller.signal,
        onFrame: (parsed) => {
          if (parsed.error) {
            throw new Error(parsed.error);
          }
          if (parsed.message?.content) {
            revealTargetRef.current += parsed.message.content;
          }
        },
      });

      streamDoneRef.current = true;

      if (!revealTargetRef.current.trim()) {
        stopReveal();
        setMessages((prev) =>
          prev.map((message) =>
            message.id === botId
              ? {
                  ...message,
                  content: "I couldn't find a supported answer in the current portfolio data.",
                }
              : message,
          ),
        );
        completeTurn();
      } else if (revealedContentRef.current.length >= revealTargetRef.current.length) {
        stopReveal();
        completeTurn();
      } else {
        handedOffToReveal = true;
      }
    } catch (chatError) {
      if (chatError instanceof Error && chatError.name === "AbortError") {
        stopReveal();
        if (activeBotId) {
          setMessages((prev) =>
            prev.filter((message) => message.id !== activeBotId || message.content.trim().length > 0),
          );
        }
        completeTurn();
        return;
      }

      stopReveal();
      if (activeBotId) {
        setMessages((prev) => prev.filter((message) => message.id !== activeBotId || message.content.trim().length > 0));
      }
      const message =
        chatError instanceof Error ? chatError.message : "Something went wrong while answering.";
      setError(message);
      completeTurn();
    } finally {
      if (!handedOffToReveal) {
        requestControllerRef.current = null;
      }
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void askQuestion();
  }

  function handleComposerKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Enter" && !event.shiftKey) {
      event.preventDefault();
      void askQuestion();
    }
  }

  function stopAnswering() {
    requestControllerRef.current?.abort();
    stopReveal();
    setIsAnswering(false);
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }

  function clearConversation() {
    requestControllerRef.current?.abort();
    stopReveal();
    setIsAnswering(false);
    setMessages([]);
    setError(null);
    setQuestion("");
    window.requestAnimationFrame(() => inputRef.current?.focus());
  }

  const composerBox = (
    <div className="rounded-lg border border-border-strong bg-surface p-2.5">
      <form onSubmit={handleSubmit} className="flex items-end gap-2.5">
        <textarea
          ref={inputRef}
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
          onKeyDown={handleComposerKeyDown}
          rows={1}
          maxLength={requestLimits.chat.maxMessageCharacters}
          placeholder="Ask about Holman, projects, skills, or role fit..."
          aria-label="Ask AkshayGPT a question"
          className="max-h-40 min-h-11 flex-1 resize-none bg-transparent px-2 py-2 text-sm leading-6 text-ink outline-none placeholder:text-ink-muted"
          disabled={isAnswering}
        />
        {isAnswering ? (
          <button
            type="button"
            onClick={stopAnswering}
            aria-label="Stop generating"
            className={cn(buttonVariants({ variant: "secondary", size: "md" }), "shrink-0")}
          >
            <Square className="mr-1.5 h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>Stop</span>
          </button>
        ) : (
          <button
            type="submit"
            disabled={!question.trim()}
            aria-label="Send question"
            className={cn(buttonVariants({ variant: "primary", size: "md" }), "shrink-0")}
          >
            <Send className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            <span>Ask</span>
          </button>
        )}
      </form>
    </div>
  );

  return (
    <div className="py-8">
      <div className="flex min-h-[74vh] flex-col rounded-lg border border-border bg-surface">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3 sm:px-6">
          <Link href="/" className={cn(buttonVariants({ variant: "ghost", size: "sm" }))}>
            <ArrowLeft className="mr-1.5 h-4 w-4" aria-hidden="true" />
            Back home
          </Link>

          <nav
            aria-label="AI tools"
            className="inline-flex items-center rounded-md border border-border bg-surface-subtle p-0.5 text-xs font-medium"
          >
            <Link
              href="/akshaygpt"
              aria-current="page"
              className="rounded px-2.5 py-1.5 bg-surface text-ink shadow-sm"
            >
              AkshayGPT
            </Link>
            <Link
              href="/recruiter-fit"
              className="rounded px-2.5 py-1.5 text-ink-secondary transition-colors hover:text-ink"
            >
              Recruiter Fit
            </Link>
          </nav>

          <button
            type="button"
            onClick={clearConversation}
            className={cn(buttonVariants({ variant: "secondary", size: "sm" }))}
          >
            <Trash2 className="mr-1.5 h-3.5 w-3.5" aria-hidden="true" />
            Clear
          </button>
        </div>

        {!hasMessages ? (
          <div className="flex flex-1 flex-col items-center justify-center px-5 py-10 text-center sm:px-10">
            <p className="text-sm font-semibold text-accent">AkshayGPT</p>
            <h1 className="mt-3 min-h-[3.25rem] max-w-2xl text-3xl font-bold tracking-tight text-ink sm:text-4xl">
              {heroPhrases[phraseIndex]}
            </h1>
            <p className="mt-2 max-w-[54ch] text-sm leading-6 text-ink-secondary">
              Answers are grounded strictly in Akshay&apos;s experience, projects, and skills data.
            </p>

            <div className="mt-7 w-full max-w-2xl text-left">
              {composerBox}

              <div className="mt-4 space-y-2">
                {chatPrompts.map((prompt) => (
                  <button
                    key={prompt}
                    type="button"
                    onClick={() => void askQuestion(prompt)}
                    className="flex min-h-[44px] w-full items-center rounded-md border border-border bg-surface-subtle px-4 py-2.5 text-left text-sm font-medium text-ink-secondary transition-colors hover:border-border-strong hover:text-ink"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-6 sm:px-6">
            <div className="space-y-4">
              {messages.map((message) => (
                <div
                  key={message.id}
                  className={cn(
                    "rounded-lg border p-4",
                    message.role === "user"
                      ? "ml-auto max-w-[88%] border-border bg-surface-subtle text-ink sm:max-w-[75%]"
                      : "max-w-[94%] border-border bg-surface sm:max-w-[85%]",
                  )}
                >
                  {message.role === "bot" ? (
                    message.content ? (
                      <BotMessageMarkdown content={message.content} />
                    ) : isAnswering ? (
                      <p className="text-sm text-ink-muted">Thinking...</p>
                    ) : (
                      ""
                    )
                  ) : (
                    <p className="text-sm leading-6 text-ink">{message.content}</p>
                  )}
                </div>
              ))}

              {isAnswering && messages[messages.length - 1]?.role !== "bot" ? (
                <div className="max-w-[85%] rounded-lg border border-border bg-surface p-4 text-sm text-ink-muted">
                  Thinking...
                </div>
              ) : null}
            </div>
          </div>
        )}

        {hasMessages ? (
          <div className="border-t border-border bg-surface-subtle/50 p-4 sm:p-5">{composerBox}</div>
        ) : null}

        {error ? (
          <div className="border-t border-status-danger bg-surface-subtle px-4 py-3 text-sm font-medium text-status-danger sm:px-6">
            {error}
          </div>
        ) : null}
      </div>
    </div>
  );
}
