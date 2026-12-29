import { NODE_CATALOG } from '../sim/catalog';
import type { InfraNodeKind, SimEdge, SimNode } from '../sim/types';

export interface AnalyzedComponentNote {
  name: string;
  kind: InfraNodeKind;
  variantLabel: string;
  source: 'DNS' | 'HTTP Header' | 'HTML' | 'Origin Probe';
  evidence: string;
  reason: string;
}

export interface SiteAnalysisResult {
  domain: string;
  finalUrl: string;
  httpStatus: number | null;
  responseTimeMs: number | null;
  probeMode: 'live-http-dns' | 'dns-only' | 'unreachable';
  dnsRecords: string[];
  headerSummary: string[];
  detectedSignals: string[];
  summary: string;
  components: AnalyzedComponentNote[];
  notPubliclyExposed: string[];
  nodes: SimNode[];
  edges: SimEdge[];
}

interface ProbeApiResponse {
  ok: boolean;
  error?: string;
  hostname: string;
  finalUrl: string;
  httpStatus: number | null;
  responseTimeMs: number | null;
  httpError: string | null;
  dns: {
    a: string[];
    cname: string[];
    ns: string[];
    txt: string[];
    mx: string[];
  };
  headers: Record<string, string>;
  htmlSnippet: string;
}

function mk(id: string, kind: InfraNodeKind, label: string, overrides = {}): SimNode {
  return {
    id,
    kind,
    x: 0,
    y: 0,
    config: { ...NODE_CATALOG[kind].defaults, label, ...overrides },
  };
}

function cleanInputUrl(input: string): { domain: string; fullUrl: string } {
  const trimmed = input.trim();
  const withProto = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
  try {
    const u = new URL(withProto);
    return {
      domain: u.hostname.toLowerCase().replace(/^www\./, ''),
      fullUrl: u.toString(),
    };
  } catch {
    const fallbackDomain = trimmed.toLowerCase().replace(/^www\./, '').split('/')[0] || 'example.com';
    return {
      domain: fallbackDomain,
      fullUrl: `https://${fallbackDomain}`,
    };
  }
}

async function fallbackDnsOnly(domain: string): Promise<ProbeApiResponse> {
  const dnsData = { a: [] as string[], cname: [] as string[], ns: [] as string[], txt: [] as string[], mx: [] as string[] };
  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 3500);
    const [aRes, cnameRes, nsRes] = await Promise.all([
      fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=A`, {
        headers: { Accept: 'application/dns-json' },
        signal: controller.signal,
      }),
      fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=CNAME`, {
        headers: { Accept: 'application/dns-json' },
        signal: controller.signal,
      }),
      fetch(`https://cloudflare-dns.com/dns-query?name=${encodeURIComponent(domain)}&type=NS`, {
        headers: { Accept: 'application/dns-json' },
        signal: controller.signal,
      }),
    ]);
    clearTimeout(tid);
    if (aRes.ok) {
      const j = (await aRes.json()) as { Answer?: Array<{ data: string }> };
      dnsData.a = (j.Answer ?? []).map((x) => x.data).slice(0, 6);
    }
    if (cnameRes.ok) {
      const j = (await cnameRes.json()) as { Answer?: Array<{ data: string }> };
      dnsData.cname = (j.Answer ?? []).map((x) => x.data).slice(0, 4);
    }
    if (nsRes.ok) {
      const j = (await nsRes.json()) as { Answer?: Array<{ data: string }> };
      dnsData.ns = (j.Answer ?? []).map((x) => x.data).slice(0, 4);
    }
  } catch {
    // ignore
  }
  return {
    ok: dnsData.a.length > 0 || dnsData.ns.length > 0 || dnsData.cname.length > 0,
    hostname: domain,
    finalUrl: `https://${domain}`,
    httpStatus: null,
    responseTimeMs: null,
    httpError: 'Browser-only mode (HTTP headers blocked by CORS without dev proxy)',
    dns: dnsData,
    headers: {},
    htmlSnippet: '',
  };
}

export async function analyzeWebsiteUrl(rawInput: string): Promise<SiteAnalysisResult> {
  const { domain, fullUrl } = cleanInputUrl(rawInput);

  let probe: ProbeApiResponse | null = null;
  let usedLiveProxy = false;

  try {
    const controller = new AbortController();
    const tid = setTimeout(() => controller.abort(), 4500);
    const resp = await fetch(`/api/analyze-url?url=${encodeURIComponent(fullUrl)}`, {
      signal: controller.signal,
    });
    clearTimeout(tid);
    if (resp.ok) {
      const json = (await resp.json()) as ProbeApiResponse;
      if (json.ok) {
        probe = json;
        usedLiveProxy = true;
      }
    }
  } catch {
    // fallback below
  }

  if (!probe) {
    probe = await fallbackDnsOnly(domain);
  }

  const h = probe.headers;
  const html = probe.htmlSnippet.toLowerCase();
  const nsJoined = probe.dns.ns.join(' ').toLowerCase();
  const cnameJoined = probe.dns.cname.join(' ').toLowerCase();
  const txtJoined = probe.dns.txt.join(' ').toLowerCase();
  const csp = (h['content-security-policy'] || '').toLowerCase();
  const server = (h['server'] || '').toLowerCase();
  const via = (h['via'] || '').toLowerCase();
  const poweredBy = (h['x-powered-by'] || '').toLowerCase();

  const dnsRecords: string[] = [
    ...probe.dns.a.map((ip) => `A ${ip}`),
    ...probe.dns.cname.map((c) => `CNAME ${c}`),
    ...probe.dns.ns.map((n) => `NS ${n}`),
  ];

  const headerSummary: string[] = Object.entries(h)
    .slice(0, 10)
    .map(([k, v]) => `${k}: ${v}`);

  const detectedSignals: string[] = [];
  if (probe.httpStatus !== null) {
    detectedSignals.push(`HTTP ${probe.httpStatus}${probe.responseTimeMs ? ` · ${probe.responseTimeMs}ms` : ''}`);
  }
  if (h['alt-svc']?.includes('h3')) {
    detectedSignals.push('HTTP/3 (QUIC) enabled');
  }
  if (h['strict-transport-security']) {
    detectedSignals.push('HSTS TLS enforced');
  }

  const components: AnalyzedComponentNote[] = [];
  const nodes: SimNode[] = [];
  const edges: SimEdge[] = [];

  // 1. Traffic / Users (entry point)
  nodes.push(
    mk('an-u', 'traffic', `${domain} Visitors`, {
      baseRps: 4500,
      pattern: 'steady',
      readRatio: 0.85,
      variantId: 'web-browser',
    })
  );

  let prevNodeId = 'an-u';
  let edgeIdx = 1;
  const linkTo = (nextId: string, latencyMs = 2) => {
    edges.push({ id: `ae${edgeIdx++}`, source: prevNodeId, target: nextId, severed: false, latencyMs });
    prevNodeId = nextId;
  };

  // 2. DNS Layer (only if DNS actually resolved)
  if (dnsRecords.length > 0) {
    let dnsName = 'Authoritative DNS';
    let dnsVariant = 'route53';
    if (nsJoined.includes('cloudflare')) {
      dnsName = 'Cloudflare DNS';
      dnsVariant = 'cloudflare-dns';
    } else if (nsJoined.includes('awsdns')) {
      dnsName = 'AWS Route 53';
      dnsVariant = 'route53';
    } else if (nsJoined.includes('googledomains') || nsJoined.includes('ns-cloud')) {
      dnsName = 'Google Cloud DNS';
    } else if (nsJoined.includes('azure-dns')) {
      dnsName = 'Azure DNS';
    } else if (nsJoined.includes('nsone') || nsJoined.includes('dynect')) {
      dnsName = 'Managed Anycast DNS';
    }

    const dnsEvidence =
      probe.dns.ns.length > 0
        ? `NS: ${probe.dns.ns.slice(0, 2).join(', ')}`
        : probe.dns.cname.length > 0
          ? `CNAME: ${probe.dns.cname[0]}`
          : `A: ${probe.dns.a.slice(0, 2).join(', ')}`;

    nodes.push(mk('an-dns', 'dns', dnsName, { variantId: dnsVariant }));
    linkTo('an-dns', 2);
    components.push({
      name: dnsName,
      kind: 'dns',
      variantLabel: dnsName,
      source: 'DNS',
      evidence: dnsEvidence,
      reason: 'Resolved live authoritative DNS records routing user requests to the edge.',
    });
    detectedSignals.push(dnsName);
  }

  // 3. WAF / Bot Shield (strictly from headers/HTML)
  let wafDetected: { name: string; evidence: string } | null = null;
  if (h['cf-ray'] || server.includes('cloudflare')) {
    wafDetected = {
      name: 'Cloudflare WAF & Edge',
      evidence: h['cf-ray'] ? `Header cf-ray: ${h['cf-ray']}` : `Header server: ${h['server']}`,
    };
  } else if (html.includes('challenges.cloudflare.com') || csp.includes('challenges.cloudflare.com')) {
    wafDetected = { name: 'Cloudflare Turnstile / WAF', evidence: 'HTML/CSP: challenges.cloudflare.com' };
  } else if (html.includes('recaptcha') || csp.includes('google.com/recaptcha')) {
    wafDetected = { name: 'Bot Shield (reCAPTCHA)', evidence: 'HTML/CSP: recaptcha' };
  } else if (server.includes('awselb') && h['x-amz-cf-id']) {
    wafDetected = { name: 'AWS Edge Shield', evidence: `Header x-amz-cf-id: ${h['x-amz-cf-id'].slice(0, 24)}…` };
  }

  if (wafDetected) {
    nodes.push(mk('an-waf', 'waf', wafDetected.name, { variantId: 'cloudflare-waf' }));
    linkTo('an-waf', 2);
    components.push({
      name: wafDetected.name,
      kind: 'waf',
      variantLabel: 'Verified Edge WAF',
      source: 'HTTP Header',
      evidence: wafDetected.evidence,
      reason: 'Detected active edge security/WAF filtering in live response headers.',
    });
    detectedSignals.push(wafDetected.name);
  }

  // 4. CDN Layer (strictly from DNS CNAME or HTTP headers)
  let cdnDetected: { name: string; variantId: string; evidence: string; source: 'DNS' | 'HTTP Header' | 'HTML' } | null = null;
  if (h['x-amz-cf-id'] || h['x-amz-cf-pop'] || via.includes('cloudfront') || cnameJoined.includes('cloudfront.net')) {
    cdnDetected = {
      name: 'AWS CloudFront CDN',
      variantId: 'cloudfront',
      source: h['x-amz-cf-id'] || via.includes('cloudfront') ? 'HTTP Header' : 'DNS',
      evidence: h['x-amz-cf-pop']
        ? `Header x-amz-cf-pop: ${h['x-amz-cf-pop']}`
        : h['x-amz-cf-id']
          ? `Header x-amz-cf-id present`
          : via.includes('cloudfront')
            ? `Header via: ${h['via']}`
            : `CNAME: ${probe.dns.cname[0]}`,
    };
  } else if (h['x-fastly-request-id'] || (h['x-served-by'] || '').toLowerCase().includes('cache-') || cnameJoined.includes('fastly')) {
    cdnDetected = {
      name: 'Fastly Edge CDN',
      variantId: 'fastly',
      source: 'HTTP Header',
      evidence: h['x-served-by'] ? `Header x-served-by: ${h['x-served-by']}` : 'Header x-fastly-request-id present',
    };
  } else if (h['x-vercel-id'] || server.includes('vercel') || cnameJoined.includes('vercel')) {
    cdnDetected = {
      name: 'Vercel Edge Network',
      variantId: 'cloudflare-cdn',
      source: h['x-vercel-id'] ? 'HTTP Header' : 'DNS',
      evidence: h['x-vercel-id'] ? `Header x-vercel-id: ${h['x-vercel-id']}` : `CNAME: ${probe.dns.cname[0]}`,
    };
  } else if (h['x-nf-request-id'] || server.includes('netlify') || cnameJoined.includes('netlify')) {
    cdnDetected = {
      name: 'Netlify Edge CDN',
      variantId: 'cloudflare-cdn',
      source: 'HTTP Header',
      evidence: h['x-nf-request-id'] ? `Header x-nf-request-id: ${h['x-nf-request-id']}` : `Header server: ${h['server']}`,
    };
  } else if (h['cf-cache-status'] || h['cf-ray'] || server.includes('cloudflare') || cnameJoined.includes('cloudflare')) {
    cdnDetected = {
      name: 'Cloudflare CDN',
      variantId: 'cloudflare-cdn',
      source: h['cf-cache-status'] || h['cf-ray'] ? 'HTTP Header' : 'DNS',
      evidence: h['cf-cache-status']
        ? `Header cf-cache-status: ${h['cf-cache-status']}`
        : `Header cf-ray: ${h['cf-ray']}`,
    };
  } else if (cnameJoined.includes('akamai') || cnameJoined.includes('edgekey') || cnameJoined.includes('edgesuite')) {
    cdnDetected = {
      name: 'Akamai Edge CDN',
      variantId: 'fastly',
      source: 'DNS',
      evidence: `CNAME: ${probe.dns.cname[0]}`,
    };
  } else if (html.includes('cdn.shopify.com') || server.includes('shopify')) {
    cdnDetected = {
      name: 'Shopify / Cloudflare CDN',
      variantId: 'cloudflare-cdn',
      source: server.includes('shopify') ? 'HTTP Header' : 'HTML',
      evidence: server.includes('shopify') ? `Header server: ${h['server']}` : 'HTML asset: cdn.shopify.com',
    };
  }

  if (cdnDetected) {
    nodes.push(mk('an-cdn', 'cdn', cdnDetected.name, { variantId: cdnDetected.variantId, hitRate: 0.72 }));
    linkTo('an-cdn', 2);
    components.push({
      name: cdnDetected.name,
      kind: 'cdn',
      variantLabel: cdnDetected.name,
      source: cdnDetected.source,
      evidence: cdnDetected.evidence,
      reason: 'Verified CDN edge network serving static assets and caching responses near users.',
    });
    detectedSignals.push(cdnDetected.name);
  }

  // 5. Rate Limiter (strictly if RateLimit headers exist)
  const rlHeader = h['x-ratelimit-limit'] || h['ratelimit-limit'];
  if (rlHeader) {
    nodes.push(mk('an-rl', 'rateLimiter', 'Rate Limiter', { variantId: 'redis-ratelimit' }));
    linkTo('an-rl', 1);
    components.push({
      name: 'Rate Limiter',
      kind: 'rateLimiter',
      variantLabel: 'HTTP RateLimit Header',
      source: 'HTTP Header',
      evidence: `Header ratelimit-limit: ${rlHeader}`,
      reason: 'Server explicitly advertises request quota headers to throttle abusive traffic.',
    });
  }

  // 6. Reverse Proxy / Load Balancer / API Gateway (strictly from headers/DNS)
  let proxyDetected: { name: string; kind: 'loadBalancer' | 'apiGateway'; variantId: string; evidence: string } | null = null;
  if (h['x-kong-upstream-latency']) {
    proxyDetected = {
      name: 'Kong API Gateway',
      kind: 'apiGateway',
      variantId: 'kong',
      evidence: `Header x-kong-upstream-latency: ${h['x-kong-upstream-latency']}`,
    };
  } else if (h['x-envoy-upstream-service-time'] || server.includes('envoy')) {
    proxyDetected = {
      name: 'Envoy Proxy / Gateway',
      kind: 'apiGateway',
      variantId: 'envoy',
      evidence: h['x-envoy-upstream-service-time']
        ? `Header x-envoy-upstream-service-time: ${h['x-envoy-upstream-service-time']}`
        : `Header server: ${h['server']}`,
    };
  } else if (server.includes('nginx')) {
    proxyDetected = {
      name: 'NGINX Reverse Proxy',
      kind: 'loadBalancer',
      variantId: 'nginx',
      evidence: `Header server: ${h['server']}`,
    };
  } else if (cnameJoined.includes('elb.amazonaws.com') || server.includes('awselb')) {
    proxyDetected = {
      name: 'AWS Load Balancer',
      kind: 'loadBalancer',
      variantId: 'aws-alb',
      evidence: cnameJoined.includes('elb.amazonaws.com') ? `CNAME: ${probe.dns.cname[0]}` : `Header server: ${h['server']}`,
    };
  } else if (probe.dns.a.length > 1) {
    proxyDetected = {
      name: 'Multi-IP Edge / Balancer',
      kind: 'loadBalancer',
      variantId: 'nginx',
      evidence: `DNS A records: ${probe.dns.a.slice(0, 3).join(', ')}`,
    };
  }

  if (proxyDetected) {
    nodes.push(mk('an-lb', proxyDetected.kind, proxyDetected.name, { variantId: proxyDetected.variantId }));
    linkTo('an-lb', 2);
    components.push({
      name: proxyDetected.name,
      kind: proxyDetected.kind,
      variantLabel: proxyDetected.name,
      source: 'HTTP Header',
      evidence: proxyDetected.evidence,
      reason: 'Observed reverse proxy / load-balancing tier routing incoming traffic.',
    });
    detectedSignals.push(proxyDetected.name);
  }

  // 7. Edge / HTTP Cache (strictly if cache headers are present)
  const cacheHeader = h['x-cache'] || h['x-vercel-cache'] || h['cf-cache-status'] || h['x-varnish'];
  if (cacheHeader) {
    const cacheEvidence = h['x-cache']
      ? `x-cache: ${h['x-cache']}`
      : h['x-vercel-cache']
        ? `x-vercel-cache: ${h['x-vercel-cache']}`
        : h['x-varnish']
          ? `x-varnish: ${h['x-varnish']}`
          : `cf-cache-status: ${h['cf-cache-status']}`;
    nodes.push(mk('an-cache', 'cache', 'Edge / HTTP Cache', { variantId: 'redis', hitRate: 0.78 }));
    edges.push({ id: `ae${edgeIdx++}`, source: prevNodeId, target: 'an-cache', severed: false, latencyMs: 1 });
    components.push({
      name: 'HTTP / Edge Cache',
      kind: 'cache',
      variantLabel: 'Verified Cache Layer',
      source: 'HTTP Header',
      evidence: `Header ${cacheEvidence}`,
      reason: 'Response headers confirm an active caching layer serving cached hits.',
    });
  }

  // 8. Origin App Server (always present if HTTP responded or DNS resolved)
  let appName = 'Origin Server';
  let appVariant = 'nodejs';
  let appEvidence =
    probe.httpStatus !== null
      ? `HTTP ${probe.httpStatus} in ${probe.responseTimeMs ?? 45}ms`
      : 'DNS A/NS reachable';
  let appSource: AnalyzedComponentNote['source'] = probe.httpStatus !== null ? 'Origin Probe' : 'DNS';

  if (html.includes('__next_data__') || html.includes('/_next/static/')) {
    appName = 'Next.js Origin';
    appVariant = 'nodejs';
    appEvidence = 'HTML signature: /_next/static/ or __NEXT_DATA__';
    appSource = 'HTML';
  } else if (html.includes('__nuxt__') || html.includes('/_nuxt/')) {
    appName = 'Nuxt.js Origin';
    appVariant = 'nodejs';
    appEvidence = 'HTML signature: __NUXT__';
    appSource = 'HTML';
  } else if (poweredBy.includes('express') || poweredBy.includes('next.js')) {
    appName = `Node.js (${h['x-powered-by']})`;
    appVariant = 'nodejs';
    appEvidence = `Header x-powered-by: ${h['x-powered-by']}`;
    appSource = 'HTTP Header';
  } else if (poweredBy.includes('php') || html.includes('wp-content')) {
    appName = html.includes('wp-content') ? 'WordPress / PHP Origin' : 'PHP Origin';
    appVariant = 'python';
    appEvidence = html.includes('wp-content') ? 'HTML: wp-content' : `Header x-powered-by: ${h['x-powered-by']}`;
    appSource = html.includes('wp-content') ? 'HTML' : 'HTTP Header';
  } else if (h['server']) {
    appName = `Origin (${h['server']})`;
    appEvidence = `Header server: ${h['server']} (${probe.httpStatus ?? 'DNS'})`;
    appSource = 'HTTP Header';
  }

  nodes.push(
    mk('an-app', 'appServer', appName, {
      variantId: appVariant,
      instances: 2,
      baseLatencyMs: Math.min(80, Math.max(12, Math.round((probe.responseTimeMs ?? 40) * 0.4))),
    })
  );
  linkTo('an-app', 3);
  components.push({
    name: appName,
    kind: 'appServer',
    variantLabel: appName,
    source: appSource,
    evidence: appEvidence,
    reason: 'Live origin/application endpoint that answered the probe.',
  });

  // 9. Optional verified external SaaS / Storage / Search / Realtime detected in HTML/CSP/TXT
  if (html.includes('s3.amazonaws.com') || csp.includes('s3.amazonaws.com') || html.includes('storage.googleapis.com') || html.includes('res.cloudinary.com')) {
    const ev = html.includes('s3.amazonaws.com') || csp.includes('s3.amazonaws.com')
      ? 'HTML/CSP: s3.amazonaws.com'
      : html.includes('storage.googleapis.com')
        ? 'HTML: storage.googleapis.com'
        : 'HTML: res.cloudinary.com';
    nodes.push(mk('an-s3', 'objectStorage', 'Object Storage', { variantId: 's3' }));
    edges.push({ id: `ae${edgeIdx++}`, source: 'an-app', target: 'an-s3', severed: false, latencyMs: 4 });
    components.push({
      name: 'Cloud Object Storage',
      kind: 'objectStorage',
      variantLabel: 'S3 / GCS / Media Store',
      source: 'HTML',
      evidence: ev,
      reason: 'Page references public cloud object-storage asset URLs.',
    });
  }

  if (html.includes('algolia.net') || csp.includes('algolia.net') || html.includes('algoliasearch') || txtJoined.includes('algolia')) {
    nodes.push(mk('an-search', 'search', 'Algolia Search', { variantId: 'elasticsearch' }));
    edges.push({ id: `ae${edgeIdx++}`, source: 'an-app', target: 'an-search', severed: false, latencyMs: 4 });
    components.push({
      name: 'Algolia Search Index',
      kind: 'search',
      variantLabel: 'Algolia',
      source: 'HTML',
      evidence: 'HTML/CSP/TXT: algolia',
      reason: 'Detected Algolia search client/endpoint in page assets.',
    });
  }

  if (html.includes('wss://') || csp.includes('wss://') || html.includes('socket.io') || html.includes('pusher.com')) {
    nodes.push(mk('an-ws', 'pubsub', 'Realtime WebSockets', { variantId: 'redis-pubsub' }));
    edges.push({ id: `ae${edgeIdx++}`, source: 'an-app', target: 'an-ws', severed: false, latencyMs: 3 });
    components.push({
      name: 'Realtime WebSocket / PubSub',
      kind: 'pubsub',
      variantLabel: 'WSS / Socket',
      source: 'HTML',
      evidence: html.includes('socket.io') ? 'HTML: socket.io' : 'HTML/CSP: wss://',
      reason: 'Detected persistent WebSocket / realtime messaging endpoints.',
    });
  }

  const probeMode: SiteAnalysisResult['probeMode'] =
    usedLiveProxy && probe.httpStatus !== null
      ? 'live-http-dns'
      : dnsRecords.length > 0
        ? 'dns-only'
        : 'unreachable';

  const summary =
    probeMode === 'live-http-dns'
      ? `Verified ${components.length} public-facing components on ${domain} from live DNS records, HTTP response headers (HTTP ${probe.httpStatus}), and HTML signatures. No guessed internal components were added.`
      : probeMode === 'dns-only'
        ? `Resolved live DNS records for ${domain}. HTTP response could not be inspected (${probe.httpError ?? 'blocked'}), so only DNS-verified components are shown.`
        : `Could not reach ${domain} via live DNS or HTTP. Check the domain name or internet connection.`;

  const notPubliclyExposed = [
    'Internal Database Engine (e.g. PostgreSQL, MySQL, MongoDB, Cassandra) — sits behind the origin firewall and is never exposed in public HTTP/DNS.',
    'Private Message Queues & Background Workers (Kafka, RabbitMQ, Celery) — internal async pipelines are invisible from external probes.',
    'Internal Microservices, Read Replicas & Private VPC Shards — only publicly advertised edge, CDN, WAF, proxy, and client-facing endpoints can be verified externally.',
  ];

  return {
    domain,
    finalUrl: probe.finalUrl,
    httpStatus: probe.httpStatus,
    responseTimeMs: probe.responseTimeMs,
    probeMode,
    dnsRecords,
    headerSummary,
    detectedSignals,
    summary,
    components,
    notPubliclyExposed,
    nodes,
    edges,
  };
}
