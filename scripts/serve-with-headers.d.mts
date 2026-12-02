import type { IncomingMessage, ServerResponse } from 'node:http'

/** The types of scripts/serve-with-headers.mjs, for the TypeScript that imports it (e2e, tests). */

export interface HeaderRule {
  pattern: RegExp
  headers: { key: string; value: string }[]
}

export interface Rewrite {
  pattern: RegExp
  destination: string
}

export interface VercelConfig {
  headers: HeaderRule[]
  rewrites: Rewrite[]
}

export const DIST: string
export const TYPES: Record<string, string>
export function sourcePattern(source: string): RegExp
export function loadConfig(file?: string): Promise<VercelConfig>
export function headersFor(config: VercelConfig, pathname: string): Record<string, string>
export function rewriteFor(config: VercelConfig, pathname: string): string | null
export function applyHeaders(config: VercelConfig, pathname: string, res: Pick<ServerResponse, 'setHeader'>): void
export function siteHandler(
  config: VercelConfig,
  dist?: string,
): (req: IncomingMessage, res: ServerResponse, pathname: string) => Promise<void>
