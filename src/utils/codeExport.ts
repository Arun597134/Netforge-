import type { SimEdge, SimNode } from '../sim/types';

function slug(label: string, fallback: string): string {
  const s = label
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return s || fallback;
}

export function generateDockerCompose(nodes: SimNode[], edges: SimEdge[]): string {
  const services: string[] = [];
  const usedNames = new Set<string>();
  const nameOf = new Map<string, string>();

  for (const n of nodes) {
    if (n.kind === 'traffic' || n.kind === 'dns' || n.kind === 'cdn') continue;
    let base = slug(n.config.label, n.kind);
    if (usedNames.has(base)) base = `${base}-${n.id.slice(-3)}`;
    usedNames.add(base);
    nameOf.set(n.id, base);
  }

  const depsFor = (id: string): string[] =>
    edges
      .filter((e) => e.source === id && !e.severed)
      .map((e) => nameOf.get(e.target))
      .filter((x): x is string => !!x);

  for (const n of nodes) {
    const svc = nameOf.get(n.id);
    if (!svc) continue;
    const v = n.config.variantId;
    const deps = depsFor(n.id);
    const depBlock =
      deps.length > 0
        ? `    depends_on:\n${deps.map((d) => `      - ${d}`).join('\n')}\n`
        : '';

    switch (n.kind) {
      case 'loadBalancer': {
        const img = v === 'haproxy' ? 'haproxy:2.9-alpine' : 'nginx:1.27-alpine';
        services.push(
          `  ${svc}:\n` +
            `    image: ${img}\n` +
            `    ports:\n      - "80:80"\n` +
            (v !== 'haproxy' ? `    volumes:\n      - ./nginx.conf:/etc/nginx/nginx.conf:ro\n` : '') +
            depBlock +
            `    restart: unless-stopped`
        );
        break;
      }
      case 'apiGateway': {
        const img = v === 'kong' ? 'kong:3.6-alpine' : 'traefik:v3.0';
        services.push(
          `  ${svc}:\n` +
            `    image: ${img}\n` +
            `    ports:\n      - "8080:8080"\n` +
            depBlock +
            `    restart: unless-stopped`
        );
        break;
      }
      case 'appServer':
      case 'worker': {
        const img =
          v === 'golang'
            ? 'golang:1.23-alpine'
            : v === 'fastapi'
              ? 'python:3.12-slim'
              : 'node:22-alpine';
        const replicas = Math.max(1, n.config.instances);
        services.push(
          `  ${svc}:\n` +
            `    image: ${img}\n` +
            `    environment:\n` +
            `      - MAX_RPS=${n.config.capacityRps}\n` +
            `      - AUTO_SCALE=${n.config.autoScale}\n` +
            `    deploy:\n      replicas: ${replicas}\n` +
            depBlock +
            `    restart: unless-stopped`
        );
        break;
      }
      case 'cache': {
        const img = v === 'memcached' ? 'memcached:1.6-alpine' : 'redis:7.4-alpine';
        const port = v === 'memcached' ? '11211:11211' : '6379:6379';
        services.push(
          `  ${svc}:\n` +
            `    image: ${img}\n` +
            `    ports:\n      - "${port}"\n` +
            `    restart: unless-stopped`
        );
        break;
      }
      case 'queue': {
        const img = v === 'rabbitmq' ? 'rabbitmq:3.13-management-alpine' : 'bitnami/kafka:3.7';
        const port = v === 'rabbitmq' ? '5672:5672' : '9092:9092';
        services.push(
          `  ${svc}:\n` +
            `    image: ${img}\n` +
            `    ports:\n      - "${port}"\n` +
            `    environment:\n      - BUFFER_LIMIT=${n.config.bufferSize}\n` +
            `    restart: unless-stopped`
        );
        break;
      }
      case 'database':
      case 'replica': {
        const img =
          v === 'mongodb'
            ? 'mongo:7.0'
            : v === 'cassandra'
              ? 'cassandra:5.0'
              : 'postgres:16-alpine';
        const port =
          v === 'mongodb'
            ? '27017:27017'
            : v === 'cassandra'
              ? '9042:9042'
              : n.kind === 'replica'
                ? '5433:5432'
                : '5432:5432';
        services.push(
          `  ${svc}:\n` +
            `    image: ${img}\n` +
            `    ports:\n      - "${port}"\n` +
            (img.startsWith('postgres')
              ? `    environment:\n      - POSTGRES_PASSWORD=netforge_dev\n      - POSTGRES_DB=app\n`
              : '') +
            `    restart: unless-stopped`
        );
        break;
      }
      case 'objectStorage': {
        services.push(
          `  ${svc}:\n` +
            `    image: minio/minio:latest\n` +
            `    command: server /data --console-address ":9001"\n` +
            `    ports:\n      - "9000:9000"\n      - "9001:9001"\n` +
            `    restart: unless-stopped`
        );
        break;
      }
      case 'search': {
        services.push(
          `  ${svc}:\n` +
            `    image: docker.elastic.co/elasticsearch/elasticsearch:8.13.0\n` +
            `    environment:\n      - discovery.type=single-node\n` +
            `    ports:\n      - "9200:9200"\n` +
            `    restart: unless-stopped`
        );
        break;
      }
      case 'pubsub': {
        services.push(
          `  ${svc}:\n` +
            `    image: nats:2.10-alpine\n` +
            `    ports:\n      - "4222:4222"\n` +
            `    restart: unless-stopped`
        );
        break;
      }
      case 'shard': {
        services.push(
          `  ${svc}:\n` +
            `    image: citusdata/citus:12.1\n` +
            `    ports:\n      - "5434:5432"\n` +
            `    environment:\n      - POSTGRES_PASSWORD=netforge_dev\n` +
            `    restart: unless-stopped`
        );
        break;
      }
    }
  }

  return (
    `# Generated by NetForge Studio — Runnable starter topology\n` +
    `services:\n` +
    (services.length > 0 ? services.join('\n\n') : '  # Add compute or data services to generate containers') +
    `\n`
  );
}

export function generateNginxConf(nodes: SimNode[], edges: SimEdge[]): string {
  const apps = nodes.filter((n) => n.kind === 'appServer' && !n.config.killed);
  const rl = nodes.find((n) => n.kind === 'rateLimiter' && !n.config.killed);
  const lb = nodes.find((n) => n.kind === 'loadBalancer' && !n.config.killed);

  const upstreams =
    apps.length > 0
      ? apps
          .flatMap((a) => {
            const base = slug(a.config.label, 'api');
            return Array.from({ length: Math.max(1, a.config.instances) }).map(
              (_, idx) => `    server ${base}:${3000 + idx} max_fails=3 fail_timeout=10s;`
            );
          })
          .join('\n')
      : '    server app-server:3000;';

  const rateLimitZone = rl
    ? `  limit_req_zone $binary_remote_addr zone=nf_shield:10m rate=${Math.max(10, Math.round(rl.config.capacityRps / 100))}r/s;\n`
    : '';
  const rateLimitApply = rl ? `      limit_req zone=nf_shield burst=40 nodelay;\n` : '';
  const lbMethod = lb?.config.lbStrategy === 'leastLoad' ? '    least_conn;\n' : '';

  const activeEdges = edges.filter((e) => !e.severed).length;

  return (
    `# Generated by NetForge Studio (${activeEdges} active routes)\n` +
    `events { worker_connections 4096; }\n\n` +
    `http {\n` +
    rateLimitZone +
    `  upstream backend_pool {\n` +
    lbMethod +
    upstreams +
    `\n  }\n\n` +
    `  server {\n` +
    `    listen 80;\n` +
    `    location / {\n` +
    rateLimitApply +
    `      proxy_pass http://backend_pool;\n` +
    `      proxy_connect_timeout 2s;\n` +
    `      proxy_read_timeout 5s;\n` +
    `      proxy_next_upstream error timeout http_502 http_503;\n` +
    `    }\n` +
    `  }\n` +
    `}\n`
  );
}
