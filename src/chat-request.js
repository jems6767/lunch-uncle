/**
 * Check and clean the body of a POST /chat request before it reaches the LLM.
 *
 * The browser sends { message, history }, where history is the earlier chat as
 * { role: "user" | "assistant", content } messages. Anything else is rejected,
 * so a client cannot inject system or tool messages or send an unbounded
 * transcript on our API key.
 */

// The chat box allows 500 characters; leave some room above that.
export const MAX_MESSAGE_CHARS = 1_000;
// Uncle's replies are kept under 120 words, so this is generous.
export const MAX_HISTORY_CONTENT_CHARS = 4_000;
// The chat page sends its last 20 messages; older ones are dropped here too.
export const MAX_HISTORY_MESSAGES = 20;

const HISTORY_ROLES = new Set(["user", "assistant"]);

/**
 * Returns { message, history } when the body is valid, or { error } when not.
 */
export function parseChatRequest(body) {
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    return { error: "Body must be a JSON object" };
  }

  const { message, history = [] } = body;
  if (typeof message !== "string" || message.trim() === "") {
    return { error: "message is required" };
  }
  if (message.length > MAX_MESSAGE_CHARS) {
    return { error: `message must be at most ${MAX_MESSAGE_CHARS} characters` };
  }

  if (!Array.isArray(history)) {
    return { error: "history must be a list" };
  }

  const cleaned = [];
  for (const entry of history.slice(-MAX_HISTORY_MESSAGES)) {
    if (!entry || !HISTORY_ROLES.has(entry.role) || typeof entry.content !== "string") {
      return { error: "history may only hold user and assistant text messages" };
    }
    if (entry.content.length > MAX_HISTORY_CONTENT_CHARS) {
      return { error: "history message is too long" };
    }
    // Copy only role and content, dropping fields like tool_calls.
    cleaned.push({ role: entry.role, content: entry.content });
  }

  return { message, history: cleaned };
}
