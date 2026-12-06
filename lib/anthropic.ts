import Anthropic from "@anthropic-ai/sdk";
import { TemplateMeta } from "./templateMeta";

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
});

/**
 * Sends the user's free-text prompt plus the target schema description to
 * Claude and returns parsed JSON matching that schema. Throws if the model
 * doesn't return valid JSON — the API route turns that into a 502 with a
 * plain-language error rather than a raw stack trace.
 */
export async function fillTemplateData(template: TemplateMeta, userPrompt: string): Promise<any> {
  const systemPrompt = `You fill document templates with realistic, well-written content based on a user's description.

Return ONLY a single JSON object matching this field list — no prose, no markdown code fences, no explanation:
${template.schemaDescription}

Rules:
- Every field listed must be present. Use empty strings/arrays only when the user gave no basis to invent one — an empty array (e.g. "bullets": []) is always valid; never omit an array field or replace it with a string, an object, or null.
- ${
    template.category === "PM docs"
      ? 'Fields that hold a single date (date, startDate, targetEndDate, dueDate, nextMeetingDate, and a milestone\'s date) must be "YYYY-MM-DD" when the full day is known or clearly implied, otherwise an empty string. Never put words like "next week" in them.'
      : 'Dates should be human-readable strings (e.g. "September 3, 2026"), not ISO timestamps, unless the user gave exact dates.'
  }
- Write complete sentences for narrative fields (summary, discussion, purpose) — don't just echo the user's shorthand back.
- Do not invent contact details, dollar amounts, or names the user didn't provide or imply; ask yourself if a reasonable person would consider it fabricated, and if so leave it blank instead.`;

  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 4000,
    system: systemPrompt,
    messages: [{ role: "user", content: userPrompt }],
  });

  const textBlock = response.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") {
    throw new Error("Claude returned no text content");
  }

  const cleaned = textBlock.text.trim().replace(/^```json\s*/i, "").replace(/```\s*$/i, "");

  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error("Claude did not return valid JSON for this template");
  }
}


/** Asks Claude for one JSON value (object or array) and parses it. Throws a plain-language error when it cannot. */
export async function askClaudeJson(system: string, userPrompt: string, maxTokens = 6000): Promise<unknown> {
  const response = await client.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: maxTokens,
    system,
    messages: [{ role: "user", content: userPrompt }],
  });
  const textBlock = response.content.find((block) => block.type === "text");
  if (!textBlock || textBlock.type !== "text") throw new Error("Claude returned no text content");
  const cleaned = textBlock.text.trim().replace(/^```json\s*/i, "").replace(/```\s*$/i, "");
  try {
    return JSON.parse(cleaned);
  } catch {
    throw new Error("Claude did not return a usable draft. Try again, or add a little more detail.");
  }
}
