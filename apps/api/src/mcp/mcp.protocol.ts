export const MCP_PROTOCOL_LATEST = "2025-06-18";

const DATE_VERSION = /^\d{4}-\d{2}-\d{2}$/;

export type JsonRpcId = string | number | null;

export type McpMessage = {
  jsonrpc: "2.0";
  method: string;
  params?: unknown;
  id?: JsonRpcId;
  hasId: boolean;
};

export function negotiateProtocol(requested: unknown): string {
  if (typeof requested === "string" && DATE_VERSION.test(requested)) return requested;
  return MCP_PROTOCOL_LATEST;
}

export function protocolHeaderAccepted(header: string | undefined): boolean {
  if (!header) return true;
  return DATE_VERSION.test(header);
}

export function rpcResult(id: JsonRpcId, result: unknown) {
  return { jsonrpc: "2.0" as const, id, result };
}

export function rpcError(id: JsonRpcId, code: number, message: string, data?: unknown) {
  return {
    jsonrpc: "2.0" as const,
    id,
    error: data === undefined ? { code, message } : { code, message, data },
  };
}

export function parseMcpMessage(
  body: unknown,
): { ok: true; message: McpMessage } | { ok: false; status: number; body: ReturnType<typeof rpcError> } {
  if (Array.isArray(body)) {
    return { ok: false, status: 400, body: rpcError(null, -32600, "JSON-RPC batches are not supported") };
  }
  if (!body || typeof body !== "object") {
    return { ok: false, status: 400, body: rpcError(null, -32600, "Invalid Request") };
  }
  const msg = body as Record<string, unknown>;
  const id = normalizeId(msg.id);
  if (msg.jsonrpc !== "2.0" || typeof msg.method !== "string" || !msg.method) {
    return { ok: false, status: 400, body: rpcError(id, -32600, "Invalid Request") };
  }
  return {
    ok: true,
    message: {
      jsonrpc: "2.0",
      method: msg.method,
      params: msg.params,
      id,
      hasId: Object.prototype.hasOwnProperty.call(msg, "id"),
    },
  };
}

function normalizeId(id: unknown): JsonRpcId {
  if (typeof id === "string" || typeof id === "number" || id === null) return id;
  return null;
}

export function toolTextResult(value: unknown, isError = false) {
  const structuredContent = Array.isArray(value) ? { items: value } : value && typeof value === "object" ? value : { value };
  return {
    content: [{ type: "text" as const, text: JSON.stringify(value) }],
    structuredContent,
    isError,
  };
}
