import {
  ORDER_STATUSES,
  upsertArticleSchema,
  upsertProductSchema,
  type OauthScope,
} from "@magic-cottage/shared";
import { z } from "zod";

const idInput = z.object({
  id: z.string().uuid(),
});

const listProductsInput = z.object({
  q: z.string().trim().max(120).optional(),
  page: z.number().int().min(1).max(10_000).optional(),
  pageSize: z.number().int().min(1).max(50).optional(),
});

const listOrdersInput = z.object({
  status: z.enum(ORDER_STATUSES).optional(),
  limit: z.number().int().min(1).max(100).optional(),
});

const updateOrderStatusInput = z.object({
  id: z.string().uuid(),
  status: z.enum(ORDER_STATUSES),
});

const updateArticleInput = upsertArticleSchema.extend({
  id: z.string().uuid(),
});

const updateProductInput = upsertProductSchema.extend({
  id: z.string().uuid(),
});

export type McpToolDefinition = {
  name: string;
  title: string;
  description: string;
  scope: OauthScope;
  input: z.ZodType;
  inputSchema: Record<string, unknown>;
  annotations: {
    readOnlyHint: boolean;
    destructiveHint: boolean;
    idempotentHint: boolean;
    openWorldHint: boolean;
  };
};

function defineTool(tool: Omit<McpToolDefinition, "inputSchema">): McpToolDefinition {
  return { ...tool, inputSchema: mcpInputSchema(tool.input) };
}

export function mcpInputSchema(schema: z.ZodType): Record<string, unknown> {
  const json = z.toJSONSchema(schema, {
    target: "draft-7",
    io: "input",
    unrepresentable: "any",
  }) as Record<string, unknown>;
  delete json.$schema;
  return json;
}

const readOnly = { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false };
const write = { readOnlyHint: false, destructiveHint: false, idempotentHint: false, openWorldHint: false };
const destroy = { readOnlyHint: false, destructiveHint: true, idempotentHint: true, openWorldHint: false };

export const MCP_TOOLS: McpToolDefinition[] = [
  defineTool({
    name: "list_articles",
    title: "List articles",
    description: "List shop articles, including drafts. Requires articles:read.",
    scope: "articles:read",
    input: z.object({}),
    annotations: readOnly,
  }),
  defineTool({
    name: "get_article",
    title: "Get article",
    description: "Get one article by id, including drafts and sections. Requires articles:read.",
    scope: "articles:read",
    input: idInput,
    annotations: readOnly,
  }),
  defineTool({
    name: "create_article",
    title: "Create article",
    description: "Create an article. Requires articles:write. Write does not include read.",
    scope: "articles:write",
    input: upsertArticleSchema,
    annotations: write,
  }),
  defineTool({
    name: "update_article",
    title: "Update article",
    description: "Replace an article's fields. Requires articles:write.",
    scope: "articles:write",
    input: updateArticleInput,
    annotations: write,
  }),
  defineTool({
    name: "delete_article",
    title: "Delete article",
    description: "Delete an article by id. Requires articles:write.",
    scope: "articles:write",
    input: idInput,
    annotations: destroy,
  }),
  defineTool({
    name: "list_products",
    title: "List products",
    description: "List or search products, including inactive ones. Requires products:read.",
    scope: "products:read",
    input: listProductsInput,
    annotations: readOnly,
  }),
  defineTool({
    name: "get_product",
    title: "Get product",
    description: "Get one product by id, including inactive products. Requires products:read.",
    scope: "products:read",
    input: idInput,
    annotations: readOnly,
  }),
  defineTool({
    name: "list_categories",
    title: "List categories",
    description: "List shop shelves (categories). Requires products:read.",
    scope: "products:read",
    input: z.object({}),
    annotations: readOnly,
  }),
  defineTool({
    name: "create_product",
    title: "Create product",
    description: "Create a product. Requires products:write. Write does not include read.",
    scope: "products:write",
    input: upsertProductSchema,
    annotations: write,
  }),
  defineTool({
    name: "update_product",
    title: "Update product",
    description: "Replace a product's fields. Requires products:write.",
    scope: "products:write",
    input: updateProductInput,
    annotations: write,
  }),
  defineTool({
    name: "delete_product",
    title: "Delete product",
    description: "Delete a product by id. Requires products:write.",
    scope: "products:write",
    input: idInput,
    annotations: destroy,
  }),
  defineTool({
    name: "list_orders",
    title: "List orders",
    description: "List recent orders, optionally filtered by status. Requires orders:read.",
    scope: "orders:read",
    input: listOrdersInput,
    annotations: readOnly,
  }),
  defineTool({
    name: "get_order",
    title: "Get order",
    description: "Get one order by id. Requires orders:read.",
    scope: "orders:read",
    input: idInput,
    annotations: readOnly,
  }),
  defineTool({
    name: "update_order_status",
    title: "Update order status",
    description: "Change an order's status. Requires orders:write. Cancelling releases reserved stock.",
    scope: "orders:write",
    input: updateOrderStatusInput,
    annotations: { readOnlyHint: false, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  }),
  defineTool({
    name: "get_store_summary",
    title: "Get store summary",
    description: "Read site settings, shipping methods, and catalog counts. Requires store:manage.",
    scope: "store:manage",
    input: z.object({}),
    annotations: readOnly,
  }),
];

export function mcpToolByName(name: string) {
  return MCP_TOOLS.find((tool) => tool.name === name) ?? null;
}

export function mcpToolCatalog() {
  return MCP_TOOLS.map((tool) => ({
    name: tool.name,
    title: tool.title,
    description: tool.description,
    inputSchema: tool.inputSchema,
    annotations: tool.annotations,
  }));
}
