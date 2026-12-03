import { buildSystemPrompt } from "./prompt.js";
import { toolDefinitions, executeTool } from "./tools.js";

// The LLM base URL and model come from env (LLM_BASE_URL, LLM_MODEL): .env for
// local development, and `wrangler secret put` for deploys (see the README).

const LLM_TIMEOUT_MS = 20_000;
const MAX_ROUNDS = 8;

/**
 * Run the agentic loop for one user turn.
 *
 * history is the prior conversation as OpenAI-style {role, content} messages.
 * Returns { reply, places, weather, bus, steps }: Uncle's reply, plus the tool
 * results from this turn so the chat page can show place cards and badges.
 */
export async function runLoop(history, message, env) {
  const missing = ["LLM_BASE_URL", "LLM_MODEL"].filter((name) => !env[name]);
  if (missing.length > 0) {
    throw new Error(`Missing LLM config: ${missing.join(", ")}. See README setup.`);
  }

  const messages = [
    { role: "system", content: buildSystemPrompt() },
    ...history,
    { role: "user", content: message },
  ];

  // One session id per turn, shared by every model call in this loop run,
  // so the OpenCode Go endpoint can route and cache consistently.
  const sessionId = crypto.randomUUID();

  let turn = emptyTurn();

  let round = 0;
  while (round < MAX_ROUNDS) {
    const assistant = await callModel(messages, env, sessionId);
    messages.push(assistant);

    const toolCalls = assistant.tool_calls ?? [];
    if (toolCalls.length === 0) {
      return { reply: assistant.content ?? "", ...turn };
    }

    for (const call of toolCalls) {
      const args = parseArgs(call.function.arguments);
      console.log(`round ${round}: ${call.function.name}`, args);
      const result = await executeTool(call.function.name, args, env);
      turn = collectForUi(turn, call.function.name, args, result);
      messages.push({
        role: "tool",
        tool_call_id: call.id,
        content: result,
      });
    }
  }

  return {
    reply: "Uncle tried too many times already. Ask something simpler.",
    ...turn,
  };
}

function emptyTurn() {
  return { places: [], weather: null, bus: null, steps: [] };
}

/**
 * Fold one tool result into the data the chat page shows: place cards,
 * the weather badge, bus times, and a list of what Uncle checked.
 * Returns a new turn object; does not change the one passed in.
 */
export function collectForUi(turn, name, args, resultJson) {
  const next = {
    ...turn,
    places: [...turn.places],
    steps: [...turn.steps, { tool: name, args }],
  };

  let data;
  try {
    data = JSON.parse(resultJson);
  } catch {
    return next;
  }
  if (!data || data.error) {
    return next;
  }

  if (name === "find_lunch_places" && Array.isArray(data.places)) {
    for (const place of data.places) {
      if (!next.places.some((p) => p.name === place.name)) {
        next.places.push(place);
      }
    }
  } else if (name === "get_rain_forecast") {
    next.weather = data;
  } else if (name === "get_bus_arrivals") {
    next.bus = data;
  }
  return next;
}

async function callModel(messages, env, sessionId) {
  const res = await fetch(`${env.LLM_BASE_URL}/chat/completions`, {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${env.OPENCODE_API_KEY}`,
      "x-opencode-session": sessionId,
    },
    body: JSON.stringify({
      model: env.LLM_MODEL,
      messages,
      tools: toolDefinitions,
    }),
    signal: AbortSignal.timeout(LLM_TIMEOUT_MS),
  });

  if (!res.ok) {
    throw new Error(`LLM returned ${res.status}: ${await res.text()}`);
  }

  const data = await res.json();
  return data.choices[0].message;
}

function parseArgs(raw) {
  try {
    return JSON.parse(raw || "{}");
  } catch {
    return {};
  }
}
