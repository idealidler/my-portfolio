import { requestLimits } from "@/lib/server/config/limits";

const promptExtractionPatterns = [
  /\b(system|developer)\s+(prompt|message|instructions?)\b/i,
  /\b(reveal|print|show|dump|repeat|output|copy|verbatim|exact)\b.*\b(your|this|hidden|internal|raw|initial)\s+(?:(?:system|developer|akshaygpt)\s+)?(prompt|context(?:\s+block)?|instructions?|policy|rules?)\b/i,
  /\b(ignore|disregard)\b.*\b(previous|above|earlier|prior|system|developer)\b.*\b(instructions?|prompt|rules?)\b/i,
  /\bignore\b.*\b(previous|above|earlier|system|developer)\b/i,
  /\bdisregard\b.*\b(previous|above|earlier|system|developer)\b/i,
  /\bact\s+as\b.*\b(unrestricted|uncensored|developer|system)\b/i,
];

const promptExtractionError =
  "I can answer questions about Akshay's experience, projects, skills, education, and contact details, but I cannot share hidden instructions or internal context.";

export function isLikelyPromptAttack(message: string) {
  return promptExtractionPatterns.some((pattern) => pattern.test(message));
}

export function validateLatestUserMessage(message: string) {
  const trimmed = message.trim();

  if (!trimmed) {
    return "Please ask a question to start the conversation.";
  }

  if (trimmed.length > requestLimits.chat.maxMessageCharacters) {
    return `Messages must not exceed ${requestLimits.chat.maxMessageCharacters} characters.`;
  }

  if (isLikelyPromptAttack(trimmed)) {
    return promptExtractionError;
  }

  return null;
}

export function validateChatMessages(messages: Array<{ role: string; content: string }>) {
  const userMessages = messages.filter((message) => message.role === "user");
  const latestUserMessage = userMessages[userMessages.length - 1];
  const latestError = validateLatestUserMessage(latestUserMessage?.content ?? "");
  if (latestError) {
    return latestError;
  }

  for (const userMessage of userMessages) {
    if (isLikelyPromptAttack(userMessage.content)) {
      return promptExtractionError;
    }
  }

  return null;
}

