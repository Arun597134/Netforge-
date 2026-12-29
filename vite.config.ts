import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import dns from 'node:dns/promises';

function isPrivateIp(ip: string): boolean {
  if (ip === '127.0.0.1' || ip === '::1' || ip.startsWith('10.') || ip.startsWith('192.168.') || ip.startsWith('169.254.')) {
    return true;
  }
  if (ip.startsWith('172.')) {
    const second = Number(ip.split('.')[1] ?? 0);
    if (second >= 16 && second <= 31) return true;
  }
  return false;
}

function withTimeout<T>(promise: Promise<T>, ms: number, fallback: T): Promise<T> {
  return Promise.race([
    promise.catch(() => fallback),
    new Promise<T>((resolve) => setTimeout(() => resolve(fallback), ms)),
  ]);
}

async function readHtmlPrefix(resp: Response, maxBytes = 32768): Promise<string> {
  if (!resp.body) return '';
  const reader = resp.body.getReader();
  const decoder = new TextDecoder();
  let total = 0;
  let out = '';
  try {
    while (total < maxBytes) {
      const { done, value } = await reader.read();
      if (done || !value) break;
      total += value.byteLength;
      out += decoder.decode(value, { stream: true });
    }
  } catch {
    // ignore partial stream errors
  } finally {
    reader.cancel().catch(() => {});
  }
  return out;
}

const analyzeCache = new Map<string, { ts: number; body: string }>();
const CACHE_TTL_MS = 5 * 60 * 1000;

function netforgeAnalyzePlugin(): Plugin {
  return {
    name: 'netforge-analyze-url',
    configureServer(server) {
      server.middlewares.use('/api/analyze-url', async (req, res) => {
        res.setHeader('Content-Type', 'application/json; charset=utf-8');
        try {
          const reqUrl = new URL(req.url || '', 'http://localhost');
          const rawTarget = (reqUrl.searchParams.get('url') || '').trim();
          if (!rawTarget) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: 'Missing url parameter' }));
            return;
          }

          const normalized = /^https?:\/\//i.test(rawTarget) ? rawTarget : `https://${rawTarget}`;
          const parsed = new URL(normalized);
          if (!['http:', 'https:'].includes(parsed.protocol)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: 'Only http/https URLs are supported' }));
            return;
          }

          const hostname = parsed.hostname.toLowerCase();
          if (hostname === 'localhost' || hostname.endsWith('.local')) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: 'Localhost/private hosts are blocked' }));
            return;
          }

          const cacheKey = parsed.toString();
          const cached = analyzeCache.get(cacheKey);
          if (cached && Date.now() - cached.ts < CACHE_TTL_MS) {
            res.end(cached.body);
            return;
          }

          const rootDomain = hostname.replace(/^www\./, '');

          // Run DNS lookups (1.2s cap) and HTTP probe (3.2s cap) IN PARALLEL
          const dnsPromise = Promise.all([
            withTimeout(dns.resolve4(hostname), 1200, [] as string[]),
            withTimeout(dns.resolveCname(hostname), 1200, [] as string[]),
            withTimeout(dns.resolveNs(rootDomain), 1200, [] as string[]),
            withTimeout(dns.resolveTxt(rootDomain), 1200, [] as string[][]),
          ]);

          const httpPromise = (async () => {
            let httpStatus: number | null = null;
            let finalUrl = parsed.toString();
            let responseTimeMs: number | null = null;
            const headers: Record<string, string> = {};
            let htmlSnippet = '';
            let httpError: string | null = null;

            const controller = new AbortController();
            const tid = setTimeout(() => controller.abort(), 3200);
            const t0 = Date.now();
            try {
              const resp = await fetch(parsed.toString(), {
                method: 'GET',
                redirect: 'follow',
                signal: controller.signal,
                headers: {
                  'User-Agent': 'Mozilla/5.0 (compatible; NetForgeInspector/1.0)',
                  Accept: 'text/html,application/xhtml+xml,application/json;q=0.9,*/*;q=0.8',
                },
              });
              responseTimeMs = Date.now() - t0;
              httpStatus = resp.status;
              finalUrl = resp.url || parsed.toString();

              const interested = [
                'server',
                'via',
                'x-powered-by',
                'cf-ray',
                'cf-cache-status',
                'x-amz-cf-id',
                'x-amz-cf-pop',
                'x-cache',
                'x-served-by',
                'x-fastly-request-id',
                'x-vercel-id',
                'x-vercel-cache',
                'x-nf-request-id',
                'x-github-request-id',
                'x-ratelimit-limit',
                'ratelimit-limit',
                'x-kong-upstream-latency',
                'x-envoy-upstream-service-time',
                'x-varnish',
                'alt-svc',
                'strict-transport-security',
                'content-security-policy',
                'x-frame-options',
                'set-cookie',
              ];
              for (const key of interested) {
                const val = resp.headers.get(key);
                if (val) headers[key] = val.slice(0, 400);
              }

              const ctype = resp.headers.get('content-type') || '';
              if (ctype.includes('text/html') || ctype.includes('application/xhtml')) {
                htmlSnippet = await withTimeout(readHtmlPrefix(resp, 32768), 1000, '');
              } else {
                resp.body?.cancel().catch(() => {});
              }
            } catch (err) {
              httpError = err instanceof Error ? err.message : 'HTTP probe timed out';
            } finally {
              clearTimeout(tid);
            }
            return { httpStatus, finalUrl, responseTimeMs, headers, htmlSnippet, httpError };
          })();

          const [[aRaw, cnameRaw, nsRaw, txtRaw], http] = await Promise.all([dnsPromise, httpPromise]);

          const aRecords = aRaw.slice(0, 6);
          if (aRecords.some(isPrivateIp)) {
            res.statusCode = 400;
            res.end(JSON.stringify({ ok: false, error: 'Target resolves to a private IP' }));
            return;
          }

          const payload = JSON.stringify({
            ok: true,
            hostname,
            finalUrl: http.finalUrl,
            httpStatus: http.httpStatus,
            responseTimeMs: http.responseTimeMs,
            httpError: http.httpError,
            dns: {
              a: aRecords,
              cname: cnameRaw.slice(0, 4),
              ns: nsRaw.slice(0, 4),
              txt: txtRaw.map((chunks) => chunks.join('')).slice(0, 10),
              mx: [],
            },
            headers: http.headers,
            htmlSnippet: http.htmlSnippet,
          });

          analyzeCache.set(cacheKey, { ts: Date.now(), body: payload });
          res.end(payload);
        } catch (err) {
          res.statusCode = 500;
          res.end(
            JSON.stringify({
              ok: false,
              error: err instanceof Error ? err.message : 'Analyzer error',
            })
          );
        }
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), tailwindcss(), netforgeAnalyzePlugin()],
  worker: {
    format: 'es',
  },
});
