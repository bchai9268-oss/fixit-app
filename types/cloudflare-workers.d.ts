/// <reference types="vite/client" />

/**
 * Minimal local declarations for the Cloudflare runtime module.
 * Vinext supplies the real bindings at build/deploy time; these declarations
 * keep editor and `tsc --noEmit` checks usable in a plain Node workspace.
 */
declare module "cloudflare:workers" {
  export function waitUntil(promise: Promise<unknown>): void;
  export const env: {
    [key: string]: unknown;
    AI?: WorkersAI;
    TAVILY_API_KEY?: string;
    DB?: D1Database;
    UPLOADS?: R2Bucket;
    ASSETS?: Fetcher;
    IMAGES?: unknown;
  };
}

interface WorkersAI {
  run(model: string, input: {
    messages: { role: "system" | "user" | "assistant"; content: string }[];
    max_tokens: number;
    temperature: number;
  }): Promise<{ choices?: { message?: { content?: string } }[]; response?: string }>;
}

interface D1PreparedStatement {
    bind(...values: unknown[]): D1PreparedStatement;
    first<T = unknown>(columnName?: string): Promise<T | null>;
    all<T = unknown>(): Promise<{ results: T[] }>;
    run(): Promise<unknown>;
}

interface D1Database {
    prepare(query: string): D1PreparedStatement;
    batch(statements: D1PreparedStatement[]): Promise<unknown>;
}

interface Fetcher {
    fetch(input: RequestInfo | URL, init?: RequestInit): Promise<Response>;
}

interface R2Bucket {
    put(key: string, value: unknown, options?: unknown): Promise<unknown>;
    get(key: string): Promise<{ body: ReadableStream; httpMetadata?: { contentType?: string } } | null>;
    delete(key: string): Promise<void>;
}
