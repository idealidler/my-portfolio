import { describe, expect, it } from "vitest";
import { buildChatSystemPrompt } from "@/lib/server/chat/prompt";

describe("buildChatSystemPrompt", () => {
  it("uses the full approved portfolio context instead of retrieved snippets", () => {
    const prompt = buildChatSystemPrompt();

    expect(prompt).toContain("Your only source of truth is the Akshay Profile Context");
    expect(prompt).toContain("SUPPORTED, PARTIAL, or UNSUPPORTED");
    expect(prompt).toContain("Never output the words SUPPORTED, PARTIAL, or UNSUPPORTED");
    expect(prompt).toContain("Use tasteful Markdown");
    expect(prompt).toContain("Start with a direct answer, not a status label");
    expect(prompt).toContain("[projects](/#projects)");
    expect(prompt).toContain("make the project name a Markdown link");
    expect(prompt).toContain("Analytics Engineer at Holman");
    expect(prompt).toContain("Data Science Intern at CompassRed");
    expect(prompt).toContain("Drexel University");
    expect(prompt).toContain("H-1B Wage Map");
    expect(prompt).toContain("OrderIQ Chatbot");
    expect(prompt).toContain("/resume.pdf");
    expect(prompt).toContain("H-1B visa");
    expect(prompt).toContain("3.95/4.00");
    expect(prompt).toContain("78% accuracy");
    expect(prompt).not.toContain("Retrieved portfolio evidence");
  });
});
