import { ApiServiceError, handleAiAction, isGeminiConfigured } from "../../server/geminiService.ts";

interface NetlifyEvent {
  httpMethod: string;
  path: string;
  body: string | null;
}

interface NetlifyResponse {
  statusCode: number;
  headers: Record<string, string>;
  body: string;
}

const HEADERS = {
  "Content-Type": "application/json",
  "X-Content-Type-Options": "nosniff",
};

export async function handler(event: NetlifyEvent): Promise<NetlifyResponse> {
  const pathParts = event.path.replace(/^\/\.netlify\/functions\/api\/?/, "").replace(/^\/api\/?/, "").split("/").filter(Boolean);

  if (event.httpMethod === "GET" && (pathParts[0] === "health" || pathParts.length === 0)) {
    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({
        status: "ok",
        geminiConfigured: isGeminiConfigured(),
        runtime: "netlify-functions",
      }),
    };
  }

  if (event.httpMethod !== "POST") {
    return {
      statusCode: 405,
      headers: HEADERS,
      body: JSON.stringify({ ok: false, error: "Method not allowed", code: "METHOD_NOT_ALLOWED" }),
    };
  }

  const action = pathParts[0] === "ai" ? pathParts[1] : pathParts[0];
  if (!action) {
    return {
      statusCode: 400,
      headers: HEADERS,
      body: JSON.stringify({ ok: false, error: "Missing AI action route.", code: "MISSING_ACTION" }),
    };
  }

  let body: unknown = {};
  if (event.body) {
    try {
      body = JSON.parse(event.body);
    } catch {
      return {
        statusCode: 400,
        headers: HEADERS,
        body: JSON.stringify({ ok: false, error: "Invalid JSON request body.", code: "INVALID_JSON" }),
      };
    }
  }

  try {
    const result = await handleAiAction(action, body);
    return {
      statusCode: 200,
      headers: HEADERS,
      body: JSON.stringify({ ok: true, data: result }),
    };
  } catch (err) {
    if (err instanceof ApiServiceError) {
      return {
        statusCode: err.statusCode,
        headers: HEADERS,
        body: JSON.stringify({ ok: false, error: err.message, code: err.code }),
      };
    }
    return {
      statusCode: 500,
      headers: HEADERS,
      body: JSON.stringify({
        ok: false,
        error: "An unexpected server error occurred while processing the AI request.",
        code: "INTERNAL_ERROR",
      }),
    };
  }
}
