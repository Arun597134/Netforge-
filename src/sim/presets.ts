import { NODE_CATALOG } from './catalog';
import type { InfraNodeConfig, InfraNodeKind, ScenarioSpec, SimEdge, SimNode } from './types';

function makeNode(
  id: string,
  kind: InfraNodeKind,
  x: number,
  y: number,
  overrides: Partial<InfraNodeConfig> = {}
): SimNode {
  return {
    id,
    kind,
    x,
    y,
    config: {
      ...NODE_CATALOG[kind].defaults,
      ...overrides,
    },
  };
}

function makeEdge(id: string, source: string, target: string, latencyMs = 4): SimEdge {
  return { id, source, target, severed: false, latencyMs };
}

export const SCENARIOS: ScenarioSpec[] = [
  {
    id: 'blank',
    name: 'Blank Custom Design',
    tag: 'SCRATCH BUILD',
    subtitle: 'Empty 3D stage — build from zero',
    description:
      'Start with a completely empty 3D stage. Drop Users, Load Balancers, APIs, Caches, Queues, and Databases from the bottom tray and wire them together yourself.',
    learningGoal:
      'Design your own distributed architecture from scratch, test it under traffic spikes, and inspect bottlenecks.',
    whyItCrashes:
      'Any missing tier (like no Load Balancer or no Cache) will become a bottleneck once you add Users and increase RPS.',
    whyWeSolveIt:
      'Adding each tier step-by-step and connecting them teaches how requests flow from Users to Database.',
    hints: [
      'Start by clicking "Users" in the bottom tray, then add an "API" and "Primary" DB.',
      'Use the "Link" button in the top-left to connect services together.',
    ],
    isChallenge: false,
    durationSec: 60,
    budgetCap: 3500,
    targetP99Ms: 220,
    targetErrorPct: 1.0,
    nodes: [],
    edges: [],
  },
  {
    id: 'sandbox',
    name: 'Open Sandbox',
    tag: 'FREE LAB',
    subtitle: 'Full Production Architecture',
    description:
      'A balanced multi-tier production cluster streaming live requests. Experiment freely: inject a 10x spike, flush Redis, sever links, or kill Postgres Primary to watch failover.',
    learningGoal:
      'Understand how Edge CDN, Rate Limiter, Load Balancer, Queue, Redis Cache, Primary DB, and Read Replica work together as one resilient system.',
    whyItCrashes:
      'Under a 10x Tsunami or Primary DB kill, single-tier components saturate or become Single Points of Failure if caches/queues overflow.',
    whyWeSolveIt:
      'Combining Edge CDN + Rate Limiting + Load Balancing + Redis Cache + Message Queue + Read Replica absorbs spikes and fails over cleanly.',
    hints: [
      'Click any 3D module on the stage to read its plain-English Role, How It Works, and Failure Impact.',
      'Open the Chaos tab and press "10x Spike" to watch the Message Queue buffer absorb burst traffic.',
      'Press "Kill Primary" in Chaos to watch Postgres Primary fail over automatically to Read Replica.',
    ],
    isChallenge: false,
    durationSec: 60,
    budgetCap: 3500,
    targetP99Ms: 220,
    targetErrorPct: 1.0,
    nodes: [
      makeNode('users', 'traffic', 40, 220, { label: 'Global Users', baseRps: 7800, pattern: 'wave', readRatio: 0.8 }),
      makeNode('cdn', 'cdn', 280, 110, { label: 'Edge CDN', hitRate: 0.45, costPerMonth: 180 }),
      makeNode('rl', 'rateLimiter', 280, 325, { label: 'API Shield', capacityRps: 26000, costPerMonth: 90 }),
      makeNode('lb', 'loadBalancer', 520, 220, { label: 'Edge LB', capacityRps: 60000, costPerMonth: 120 }),
      makeNode('appA', 'appServer', 760, 115, { label: 'Checkout API', instances: 2, maxInstances: 6, capacityRps: 5200, costPerMonth: 190 }),
      makeNode('queue', 'queue', 760, 330, { label: 'Order Queue', bufferSize: 28000, drainRateRps: 12000, costPerMonth: 210 }),
      makeNode('cache', 'cache', 1010, 145, { label: 'Redis Cluster', hitRate: 0.84, capacityRps: 45000, costPerMonth: 240 }),
      makeNode('db', 'database', 1245, 225, { label: 'Postgres Primary', capacityRps: 9000, costPerMonth: 380 }),
      makeNode('rep', 'replica', 1245, 415, { label: 'Read Replica', capacityRps: 10000, costPerMonth: 260 }),
    ],
    edges: [
      makeEdge('e1', 'users', 'cdn', 6),
      makeEdge('e2', 'users', 'rl', 3),
      makeEdge('e3', 'cdn', 'lb', 5),
      makeEdge('e4', 'rl', 'lb', 2),
      makeEdge('e5', 'lb', 'appA', 2),
      makeEdge('e6', 'lb', 'queue', 3),
      makeEdge('e7', 'appA', 'cache', 2),
      makeEdge('e8', 'queue', 'db', 5),
      makeEdge('e9', 'cache', 'db', 3),
      makeEdge('e10', 'db', 'rep', 6),
    ],
  },
  {
    id: 'tatkal',
    name: 'Tatkal 10:00 AM',
    tag: 'BURST SPIKE',
    subtitle: '28k RPS Ticket Stampede',
    description:
      'Booking opens in seconds. This starter cluster only has 1 API server with bad retry settings and 1 Primary DB — upgrade it under $2,100/mo before the 10:00 AM stampede crashes it.',
    learningGoal:
      'Learn why retry storms amplify outages and how Load Balancing, Caching, and Queuing tame sudden traffic spikes.',
    whyItCrashes:
      'One unscaled server (6.5k cap) gets hit by 28k RPS; failed requests trigger Retry Amplification (2.3x), multiplying load into a self-inflicted DDoS that crashes Ticket DB.',
    whyWeSolveIt:
      'We disable aggressive retries, spread load with a Load Balancer, serve repeated seat-checks from Redis Cache (~4ms), and smooth booking bursts with a Queue.',
    hints: [
      'Click Booking Server and turn OFF "Retry Amplification" — retries multiply failures into a self-inflicted DDoS.',
      'Enable Auto-Scale or scale Booking Server pods, and add a Redis Cache in front of Ticket DB.',
      'If Ticket DB still exceeds 90%, add a Message Queue or Read Replica within the $2,100 budget.',
    ],
    guidedSteps: [
      {
        title: 'Add a Load Balancer',
        targetKind: 'loadBalancer',
        instruction: 'Click the pointed Balancer button in the tray below to add traffic distribution.',
        explanation: 'A Load Balancer spreads 28k RPS evenly across servers and skips any crashed server automatically.',
        realTimeExample: 'Flipkart Big Billion Days uses NGINX/ALB to split 100k shoppers across dozens of API servers.',
      },
      {
        title: 'Add Redis Cache',
        targetKind: 'cache',
        instruction: 'Click the pointed Cache button in the tray to shield Ticket DB from repeated seat-check reads.',
        explanation: 'Redis serves repeated seat-availability lookups from RAM in ~4ms instead of slamming SQL disk.',
        realTimeExample: 'IRCTC and Dream11 keep hot seat counts and live scores in Redis RAM for instant reads.',
      },
      {
        title: 'Add a Message Queue',
        targetKind: 'queue',
        instruction: 'Click the pointed Queue button to absorb sudden 10:00 AM booking bursts.',
        explanation: 'A Queue buffers excess burst requests safely and drains them at a steady pace your DB can survive.',
        realTimeExample: 'BookMyShow and Swiggy buffer peak ticket/order spikes in Kafka so checkout never freezes.',
      },
    ],
    isChallenge: true,
    durationSec: 40,
    budgetCap: 2100,
    targetP99Ms: 260,
    targetErrorPct: 1.5,
    nodes: [
      makeNode('users', 'traffic', 80, 230, { label: 'Tatkal Rush', baseRps: 9200, pattern: 'tatkal', readRatio: 0.72 }),
      makeNode('app1', 'appServer', 430, 230, {
        label: 'Booking Server',
        instances: 1,
        minInstances: 1,
        maxInstances: 6,
        autoScale: false,
        capacityRps: 6500,
        retryEnabled: true,
        retryMultiplier: 2.3,
        costPerMonth: 190,
      }),
      makeNode('db1', 'database', 790, 230, { label: 'Ticket DB', capacityRps: 7000, costPerMonth: 380 }),
    ],
    edges: [
      makeEdge('t1', 'users', 'app1', 4),
      makeEdge('t2', 'app1', 'db1', 5),
    ],
  },
  {
    id: 'ipl',
    name: 'IPL Final Surge',
    tag: 'READ SCALE',
    subtitle: '50k RPS Read-Heavy Spike',
    description:
      'Last-over thriller triggers a 50k RPS read storm (94% reads). Keep p99 under 180ms and errors below 0.8% without exceeding $2,400/mo.',
    learningGoal:
      'Master read-scaling: offload repeated reads at the Edge (CDN), in memory (Redis), and across Read Replicas.',
    whyItCrashes:
      '50k RPS of 94% read traffic goes straight through API servers into one Score DB (9k cap), exhausting DB connections and spiking latency past 3,000ms.',
    whyWeSolveIt:
      'Edge CDN answers >50% of reads at city PoPs, Redis Cache serves repeated score lookups from RAM in 4ms, and Read Replica splits remaining SQL reads.',
    hints: [
      'Click "CDN" in the bottom tray — it inserts at the edge and answers >50% of reads in 6ms.',
      'Add a Redis Cache right before Score DB to absorb remaining repeated scorecard lookups.',
      'Attach a Read Replica from Score DB if DB load stays elevated during peak overs.',
    ],
    guidedSteps: [
      {
        title: 'Add Edge CDN',
        targetKind: 'cdn',
        instruction: 'Click the pointed CDN button in the tray to cache static/read traffic near viewers.',
        explanation: 'Edge CDN answers >50% of read requests in ~6ms right at city edge servers before reaching your origin.',
        realTimeExample: 'Hotstar uses Cloudflare/CloudFront during IPL finals so 50M viewers do not hit one central server.',
      },
      {
        title: 'Add Redis Cache',
        targetKind: 'cache',
        instruction: 'Click the pointed Cache button to serve live scorecards from in-memory RAM.',
        explanation: 'Redis handles tens of thousands of repeated score lookups per second without stressing SQL.',
        realTimeExample: 'Cricbuzz caches live ball-by-ball score JSON in Redis for 2ms reads.',
      },
      {
        title: 'Attach a Read Replica',
        targetKind: 'replica',
        instruction: 'Click the pointed Replica button to offload SQL reads and add failover safety.',
        explanation: 'Read Replicas mirror Primary DB and absorb ~60% of read queries while acting as hot standby.',
        realTimeExample: 'Amazon product pages read reviews from Replicas while payments write safely to Primary.',
      },
    ],
    isChallenge: true,
    durationSec: 40,
    budgetCap: 2400,
    targetP99Ms: 180,
    targetErrorPct: 0.8,
    nodes: [
      makeNode('users', 'traffic', 60, 230, { label: 'Live Viewers', baseRps: 14500, pattern: 'spike', readRatio: 0.94 }),
      makeNode('lb', 'loadBalancer', 320, 230, { label: 'Stream LB', capacityRps: 80000, costPerMonth: 120 }),
      makeNode('app1', 'appServer', 590, 160, { label: 'Score API', instances: 2, maxInstances: 8, autoScale: true, capacityRps: 7500, costPerMonth: 190 }),
      makeNode('db', 'database', 900, 230, { label: 'Score DB', capacityRps: 9000, costPerMonth: 380 }),
    ],
    edges: [
      makeEdge('i1', 'users', 'lb', 4),
      makeEdge('i2', 'lb', 'app1', 2),
      makeEdge('i3', 'app1', 'db', 4),
    ],
  },
  {
    id: 'flashsale',
    name: 'Flash Sale Herd',
    tag: 'COLD CACHE',
    subtitle: 'Thundering Herd at t=12s',
    description:
      'At t=12s, Redis flushes cold right during peak demand! Protect Inventory DB with buffering and redundancy so the sudden cache miss storm never kills checkout.',
    learningGoal:
      'Learn how a cold cache flush triggers a Thundering Herd and how Queues + Read Replicas protect your database.',
    whyItCrashes:
      'At t=12s, Redis flushes cold (0% hit rate). Suddenly 100% of reads bypass cache and slam Inventory DB simultaneously (Thundering Herd), crashing checkout.',
    whyWeSolveIt:
      'Adding a Read Replica shares the sudden SQL read surge while a Message Queue buffers burst writes so Inventory DB stays under 80% load.',
    hints: [
      'When Redis flushes at t=12s, hit rate drops near 0% and every read slams Inventory DB.',
      'Add a Read Replica connected from Inventory DB to split read pressure immediately.',
      'Insert a Message Queue before Cart Service or Inventory DB to smooth the burst.',
    ],
    guidedSteps: [
      {
        title: 'Attach a Read Replica',
        targetKind: 'replica',
        instruction: 'Click the pointed Replica button in the tray to give Inventory DB read backup during cache flush.',
        explanation: 'When Redis goes cold, Read Replica absorbs ~60% of the sudden SQL read flood.',
        realTimeExample: 'Flipkart Big Billion Days keeps warm Read Replicas so a cache restart never takes down product pages.',
      },
      {
        title: 'Add a Message Queue',
        targetKind: 'queue',
        instruction: 'Click the pointed Queue button in the tray to buffer checkout spikes.',
        explanation: 'A Message Queue holds burst requests in a buffer and feeds downstream services at a safe rate.',
        realTimeExample: 'Ticketmaster uses queues during concert drops so databases never choke on cold-cache spikes.',
      },
    ],
    isChallenge: true,
    durationSec: 40,
    budgetCap: 2300,
    targetP99Ms: 240,
    targetErrorPct: 1.5,
    autoEvent: {
      atSec: 12,
      type: 'flushCache',
      label: 'Redis Cold Flush',
    },
    nodes: [
      makeNode('users', 'traffic', 50, 230, { label: 'Sale Buyers', baseRps: 9500, pattern: 'tatkal', readRatio: 0.76 }),
      makeNode('lb', 'loadBalancer', 300, 230, { label: 'Ingress LB', capacityRps: 70000, costPerMonth: 120 }),
      makeNode('app1', 'appServer', 560, 230, { label: 'Cart Service', instances: 2, maxInstances: 6, autoScale: true, capacityRps: 6500, costPerMonth: 190 }),
      makeNode('cache', 'cache', 820, 230, { label: 'Redis Cache', hitRate: 0.88, capacityRps: 45000, costPerMonth: 240 }),
      makeNode('db', 'database', 1090, 230, { label: 'Inventory DB', capacityRps: 9000, costPerMonth: 380 }),
    ],
    edges: [
      makeEdge('f1', 'users', 'lb', 3),
      makeEdge('f2', 'lb', 'app1', 2),
      makeEdge('f3', 'app1', 'cache', 2),
      makeEdge('f4', 'cache', 'db', 3),
    ],
  },
  {
    id: 'zomato',
    name: 'NYE Order Rush',
    tag: 'ASYNC QUEUE',
    subtitle: 'Write-Heavy Checkout Storm',
    description:
      'New Year Eve dinner rush brings heavy write orders (65% writes) that bypass caches. Decouple order intake using a Message Queue and Async Worker pool under $2,200/mo.',
    learningGoal:
      'Understand why caches do not save write-heavy workloads and how Queue + Async Worker decoupling keeps checkout fast.',
    whyItCrashes:
      '65% of NYE rush requests are new order writes, which cannot be cached in Redis — they overwhelm Order API and Orders DB synchronously.',
    whyWeSolveIt:
      'A Message Queue accepts order bursts in milliseconds while Async Workers drain and write orders to Orders DB at a safe, steady pace.',
    hints: [
      'Notice Read Ratio is only 35% — meaning 65% of traffic is writes that bypass Redis.',
      'Add a Message Queue and an Async Worker pool to buffer and drain orders smoothly into Orders DB.',
      'Scale Order API instances or add a Read Replica for the remaining 35% order-tracking reads.',
    ],
    guidedSteps: [
      {
        title: 'Add a Message Queue',
        targetKind: 'queue',
        instruction: 'Click the pointed Queue button in the tray to decouple burst order writes.',
        explanation: 'Kafka/Queue stores incoming orders immediately in 5ms so users never wait on slow DB writes.',
        realTimeExample: 'Zomato & Swiggy accept your order instantly via Kafka while kitchen/SMS jobs run asynchronously.',
      },
      {
        title: 'Add an Async Worker Pool',
        targetKind: 'worker',
        instruction: 'Click the pointed Worker button to process queued orders cleanly.',
        explanation: 'Workers pull queued jobs steadily and persist them to Orders DB without overloading connections.',
        realTimeExample: 'Uber Eats uses background Go/Node workers to process receipts, driver pings, and restaurant alerts.',
      },
    ],
    isChallenge: true,
    durationSec: 40,
    budgetCap: 2200,
    targetP99Ms: 280,
    targetErrorPct: 1.5,
    nodes: [
      makeNode('users', 'traffic', 60, 230, { label: 'Hungry Users', baseRps: 8800, pattern: 'tatkal', readRatio: 0.35 }),
      makeNode('gw', 'apiGateway', 290, 230, { label: 'Order Gateway', capacityRps: 50000, costPerMonth: 140 }),
      makeNode('app1', 'appServer', 540, 230, { label: 'Order API', instances: 2, maxInstances: 6, autoScale: true, capacityRps: 5500, costPerMonth: 190 }),
      makeNode('db', 'database', 840, 230, { label: 'Orders DB', capacityRps: 8000, costPerMonth: 380 }),
    ],
    edges: [
      makeEdge('z1', 'users', 'gw', 3),
      makeEdge('z2', 'gw', 'app1', 3),
      makeEdge('z3', 'app1', 'db', 5),
    ],
  },
  {
    id: 'failover',
    name: 'Primary DB Outage',
    tag: 'HIGH AVAIL',
    subtitle: 'Survive Sudden DB Crash at t=10s',
    description:
      'At t=10s, Primary DB suffers a fatal hardware crash! Design High Availability so traffic fails over cleanly and uptime stays above 98% under $2,000/mo.',
    learningGoal:
      'Learn High Availability (HA): eliminate Single Points of Failure (SPOF) using Read Replicas and Circuit Breakers.',
    whyItCrashes:
      'At t=10s, Primary DB goes offline. With only a single database node, it is a Single Point of Failure and 100% of queries fail.',
    whyWeSolveIt:
      'Attaching a Read Replica enables automatic standby failover when Primary DB dies, while Redis Cache keeps cached reads alive.',
    hints: [
      'Right now Primary DB is a Single Point of Failure — if it dies at t=10s, 100% of requests drop.',
      'Click Primary DB and add a Read Replica ("Replica" in tray) so automatic failover activates.',
      'Optionally add a Redis Cache before Primary DB so cached reads stay fast even during failover.',
    ],
    guidedSteps: [
      {
        title: 'Attach a Standby Read Replica',
        targetKind: 'replica',
        instruction: 'Click the pointed Replica button in the tray to eliminate the Single Point of Failure.',
        explanation: 'When Primary DB dies at t=10s, traffic automatically fails over to the connected Read Replica.',
        realTimeExample: 'AWS RDS Multi-AZ automatically promotes a standby Replica in seconds during hardware failure.',
      },
      {
        title: 'Add Redis Cache',
        targetKind: 'cache',
        instruction: 'Click the pointed Cache button to reduce load on the standby Replica during failover.',
        explanation: 'Redis handles ~84% of reads in RAM, protecting the Replica from being overwhelmed post-failover.',
        realTimeExample: 'Stripe keeps critical lookup caches warm so database failovers stay invisible to users.',
      },
    ],
    isChallenge: true,
    durationSec: 36,
    budgetCap: 2000,
    targetP99Ms: 250,
    targetErrorPct: 2.0,
    autoEvent: {
      atSec: 10,
      type: 'killPrimary',
      label: 'Primary DB Failure',
    },
    nodes: [
      makeNode('users', 'traffic', 60, 230, { label: 'App Users', baseRps: 7200, pattern: 'wave', readRatio: 0.85 }),
      makeNode('lb', 'loadBalancer', 320, 230, { label: 'App LB', capacityRps: 60000, costPerMonth: 120 }),
      makeNode('app1', 'appServer', 580, 230, { label: 'Core API', instances: 2, maxInstances: 6, autoScale: true, capacityRps: 6500, costPerMonth: 190 }),
      makeNode('db', 'database', 880, 230, { label: 'Primary DB', capacityRps: 9000, costPerMonth: 380 }),
    ],
    edges: [
      makeEdge('ha1', 'users', 'lb', 3),
      makeEdge('ha2', 'lb', 'app1', 3),
      makeEdge('ha3', 'app1', 'db', 4),
    ],
  },
  {
    id: 'ddos',
    name: 'Botnet DDoS Wave',
    tag: 'EDGE SHIELD',
    subtitle: '60k RPS Malicious Tsunami',
    description:
      'A botnet floods your API with periodic 60k RPS waves! Shield your backend with Rate Limiting and Edge Caching so legitimate traffic survives under $1,800/mo.',
    learningGoal:
      'Learn defensive edge architecture: Rate Limiting (429 shedding) + CDN absorption keeps your core compute safe from floods.',
    whyItCrashes:
      'Periodic 60k RPS botnet tsunamis flood Public Gateway and overwhelm unscaled Web API (13k total capacity) and Core DB.',
    whyWeSolveIt:
      'Edge WAF + Rate Limiter drop malicious/excess bot requests right at the perimeter so legitimate users still get fast responses under budget.',
    hints: [
      'A Rate Limiter sheds excess flood traffic at the edge (429) without crashing your App Servers.',
      'Add Edge CDN ahead of API Gateway to absorb static/read waves cheaply.',
      'Keep total monthly cost under $1,800/mo — do not just throw 8 expensive app pods at a botnet!',
    ],
    guidedSteps: [
      {
        title: 'Add Edge WAF Firewall',
        targetKind: 'waf',
        instruction: 'Click the pointed WAF button to inspect and block malicious bot payloads at the edge.',
        explanation: 'WAF filters SQL injection, XSS, and automated scraper bots before they consume backend CPU.',
        realTimeExample: 'Shopify and banking portals sit behind Cloudflare WAF to stop automated card-testing bots.',
      },
      {
        title: 'Add Rate Limiter',
        targetKind: 'rateLimiter',
        instruction: 'Click the pointed Limiter button to cap flood traffic cleanly with 429 responses.',
        explanation: 'Rate Limiter protects your API and database by shedding excess burst requests at the door.',
        realTimeExample: 'OpenAI and X/Twitter enforce per-minute rate limits so bots cannot starve real users.',
      },
    ],
    isChallenge: true,
    durationSec: 40,
    budgetCap: 1800,
    targetP99Ms: 220,
    targetErrorPct: 2.0,
    nodes: [
      makeNode('users', 'traffic', 60, 230, { label: 'Mixed + Bots', baseRps: 13500, pattern: 'tsunami', readRatio: 0.82 }),
      makeNode('gw', 'apiGateway', 320, 230, { label: 'Public Gateway', capacityRps: 50000, costPerMonth: 140 }),
      makeNode('app1', 'appServer', 580, 230, { label: 'Web API', instances: 2, maxInstances: 4, autoScale: false, capacityRps: 6500, costPerMonth: 190 }),
      makeNode('db', 'database', 880, 230, { label: 'Core DB', capacityRps: 9000, costPerMonth: 380 }),
    ],
    edges: [
      makeEdge('d1', 'users', 'gw', 3),
      makeEdge('d2', 'gw', 'app1', 3),
      makeEdge('d3', 'app1', 'db', 4),
    ],
  },
  {
    id: 'media',
    name: 'Social Media Feed',
    tag: 'MEDIA & S3',
    subtitle: '45k RPS Photos & Stories',
    description:
      'Millions scrolling photos and reels (90% reads). Offload media files to Object Storage + CDN + GeoDNS + Redis instead of hammering a single SQL database.',
    learningGoal:
      'Learn modern media architecture: separate metadata (SQL + Redis) from large media blobs (CDN + Object Storage S3).',
    whyItCrashes:
      '14k–20k RPS of photo and feed reads hit Metadata DB directly without CDN or Redis, saturating database connections.',
    whyWeSolveIt:
      'GeoDNS + Edge CDN + Object Storage (S3) offload heavy media files while Redis Cache serves hot feed metadata in 4ms.',
    hints: [
      'Add GeoDNS and Edge CDN at the front so 50%+ of media feed views never reach your origin.',
      'Add Object Storage (S3) behind Media API or CDN for high-throughput cheap blob serving.',
      'Add Redis Cache in front of Metadata DB for fast feed & profile lookups.',
    ],
    guidedSteps: [
      {
        title: 'Add Edge CDN',
        targetKind: 'cdn',
        instruction: 'Click the pointed CDN button in the tray to cache photos and reels at the edge.',
        explanation: 'CDN delivers popular photos/reels from local edge servers without touching your backend.',
        realTimeExample: 'Instagram serves reels and profile photos from Cloudflare/Fastly edge PoPs worldwide.',
      },
      {
        title: 'Add Object Storage (S3)',
        targetKind: 'objectStorage',
        instruction: 'Click the pointed S3 Store button to store heavy media blobs cheaply.',
        explanation: 'Object Storage handles huge image/video throughput separately from your relational SQL DB.',
        realTimeExample: 'Spotify & Instagram keep actual audio/images in S3 while storing only metadata links in SQL.',
      },
      {
        title: 'Add Redis Cache',
        targetKind: 'cache',
        instruction: 'Click the pointed Cache button to speed up feed metadata queries.',
        explanation: 'Redis caches user timelines and profiles in RAM so Metadata DB stays calm.',
        realTimeExample: 'X/Twitter caches active home timelines in Redis for instant scrolling.',
      },
    ],
    isChallenge: true,
    durationSec: 40,
    budgetCap: 2200,
    targetP99Ms: 190,
    targetErrorPct: 1.0,
    nodes: [
      makeNode('users', 'traffic', 60, 230, { label: 'Feed Viewers', baseRps: 14000, pattern: 'wave', readRatio: 0.9 }),
      makeNode('lb', 'loadBalancer', 320, 230, { label: 'Feed LB', capacityRps: 75000, costPerMonth: 120 }),
      makeNode('app1', 'appServer', 580, 230, { label: 'Media API', instances: 2, maxInstances: 6, autoScale: true, capacityRps: 7500, costPerMonth: 190 }),
      makeNode('db', 'database', 880, 230, { label: 'Metadata DB', capacityRps: 8500, costPerMonth: 380 }),
    ],
    edges: [
      makeEdge('m1', 'users', 'lb', 3),
      makeEdge('m2', 'lb', 'app1', 3),
      makeEdge('m3', 'app1', 'db', 4),
    ],
  },
  // === 2:00 AM INCIDENT DETECTIVE CAMPAIGNS ===
  {
    id: 'inc-retry',
    name: '2:14 AM · 504 Storm',
    tag: 'INCIDENT',
    subtitle: 'Checkout Returning 504 Timeouts',
    description:
      'PagerDuty Alert: Checkout API error rate jumped above 40% with retry storms amplifying DB load. Diagnose the root cause and stabilize errors < 1.5% and P99 < 240ms.',
    learningGoal:
      'Practice live incident triage: inspect saturated nodes, spot Retry Amplification + missing Cache, and restore SLA.',
    whyItCrashes:
      'Night traffic (11.5k RPS) exceeds Checkout API capacity (10.4k) and triggers Retry Amplification (2.5x), flooding Checkout DB into 504 timeouts.',
    whyWeSolveIt:
      'Adding Redis Cache immediately absorbs 80% of repeated reads, while disabling Retry Amplification stops the self-inflicted traffic multiplier.',
    hints: [
      'Open the Audit tab or click Checkout API — notice Retry Amplification is multiplying failed requests.',
      'Turn OFF Retry Amplification on Checkout API and insert Redis Cache before Primary DB.',
      'Keep errors below 1.5% and P99 below 240ms for 5 seconds to resolve the incident.',
    ],
    guidedSteps: [
      {
        title: 'Insert Redis Cache',
        targetKind: 'cache',
        instruction: 'Click the pointed Cache button in the tray to immediately relieve Checkout DB.',
        explanation: 'Redis absorbs ~84% of repeated read queries in 4ms, dropping DB load back into safe range.',
        realTimeExample: 'During an e-commerce outage, enabling Redis read caching is often the fastest emergency relief.',
      },
    ],
    isChallenge: false,
    isIncident: true,
    incidentPrompt: 'P0 ALERT: Checkout 504 errors surging! Triage Logs & Audit to stabilize < 1.5% err & < 240ms p99.',
    durationSec: 45,
    budgetCap: 2400,
    targetP99Ms: 240,
    targetErrorPct: 1.5,
    nodes: [
      makeNode('users', 'traffic', 60, 230, { label: 'Night Shoppers', baseRps: 11500, pattern: 'wave', readRatio: 0.8 }),
      makeNode('lb', 'loadBalancer', 300, 230, { label: 'Edge LB', capacityRps: 60000, costPerMonth: 120 }),
      makeNode('app1', 'appServer', 540, 230, {
        label: 'Checkout API',
        instances: 2,
        maxInstances: 6,
        autoScale: false,
        capacityRps: 5200,
        retryEnabled: true,
        retryMultiplier: 2.5,
        costPerMonth: 190,
      }),
      makeNode('db', 'database', 820, 230, { label: 'Checkout DB', capacityRps: 7000, costPerMonth: 380 }),
    ],
    edges: [
      makeEdge('ir1', 'users', 'lb', 3),
      makeEdge('ir2', 'lb', 'app1', 3),
      makeEdge('ir3', 'app1', 'db', 4),
    ],
  },
  {
    id: 'inc-severed',
    name: '3:40 AM · Dead DB Link',
    tag: 'INCIDENT',
    subtitle: 'Primary DB Offline & Link Cut',
    description:
      'PagerDuty Alert: Database outage! Primary DB is offline and the backup route to Read Replica was accidentally severed during maintenance. Restore uptime immediately.',
    learningGoal:
      'Practice emergency failover triage: inspect severed traces, revive crashed DB nodes, or repair standby links.',
    whyItCrashes:
      'Primary DB crashed AND the replication/failover link to Read Replica was severed, leaving zero healthy database paths.',
    whyWeSolveIt:
      'Click the red severed link to Reconnect it (enabling standby failover) OR click Primary DB and press Restore.',
    hints: [
      'Notice Primary DB is red/offline AND the trace to Read Replica is severed!',
      'Click the severed red link to Reconnect it, or click Primary DB -> Restore.',
      'Hold errors < 1.5% and P99 < 240ms for 5 seconds to close the incident.',
    ],
    isChallenge: false,
    isIncident: true,
    incidentPrompt: 'P0 ALERT: 100% write/read outage! Repair severed replica link or restore Primary DB.',
    durationSec: 45,
    budgetCap: 2400,
    targetP99Ms: 240,
    targetErrorPct: 1.5,
    nodes: [
      makeNode('users', 'traffic', 60, 230, { label: 'App Users', baseRps: 6800, pattern: 'steady', readRatio: 0.85 }),
      makeNode('lb', 'loadBalancer', 300, 230, { label: 'Edge LB', capacityRps: 60000, costPerMonth: 120 }),
      makeNode('app1', 'appServer', 540, 230, { label: 'Core API', instances: 2, maxInstances: 6, capacityRps: 6500, costPerMonth: 190 }),
      makeNode('db', 'database', 820, 230, { label: 'Primary DB', capacityRps: 9000, killed: true, costPerMonth: 380 }),
      makeNode('rep', 'replica', 1060, 230, { label: 'Read Replica', capacityRps: 9500, costPerMonth: 260 }),
    ],
    edges: [
      makeEdge('is1', 'users', 'lb', 3),
      makeEdge('is2', 'lb', 'app1', 3),
      makeEdge('is3', 'app1', 'db', 4),
      { id: 'is4', source: 'db', target: 'rep', severed: true, latencyMs: 5 },
    ],
  },
  // === REAL-WORLD COMPANY ARCHITECTURE BLUEPRINTS ===
  {
    id: 'bp-netflix',
    name: 'How Netflix Streams',
    tag: 'BLUEPRINT',
    subtitle: 'Global CDN + S3 + Control Plane',
    description:
      'Explorable blueprint of video streaming at global scale: users in India hit a local Edge CDN for video chunks (S3/R2), while lightweight API calls hit Go microservices, Redis, and Metadata DB.',
    learningGoal:
      'See why video streaming separates heavy video bytes (Edge CDN + Object Storage) from lightweight metadata (API + Redis + SQL).',
    whyItCrashes:
      'Without Edge CDN & EVCache, millions of video chunk & catalog requests would cross the ocean to US-East and overload Origin DB.',
    whyWeSolveIt:
      'Local India-South Edge CDN + S3 deliver video chunks in ~6ms while Go API + Memcached serve metadata smoothly.',
    hints: [
      'Notice Viewers are in India-South while Metadata DB is in US-East — switch User Region in the top bar to see cross-ocean latency!',
      'Edge CDN in India-South answers >55% of requests locally without crossing the ocean.',
      'Try "Flush Cache" in Chaos to see what happens when edge/Redis caches go cold.',
    ],
    isChallenge: false,
    durationSec: 60,
    budgetCap: 3500,
    targetP99Ms: 180,
    targetErrorPct: 1.0,
    nodes: [
      makeNode('users', 'traffic', 40, 230, { label: 'Global Viewers', baseRps: 16000, pattern: 'wave', readRatio: 0.94, region: 'india-south', variantId: 'web-browser' }),
      makeNode('dns', 'dns', 220, 230, { label: 'Cloudflare DNS', region: 'india-south', variantId: 'cloudflare-dns' }),
      makeNode('cdn', 'cdn', 400, 120, { label: 'Edge CDN (IN)', hitRate: 0.65, region: 'india-south', variantId: 'cloudfront' }),
      makeNode('gw', 'apiGateway', 400, 340, { label: 'Zuul / API GW', region: 'us-east', variantId: 'kong' }),
      makeNode('app', 'appServer', 650, 340, { label: 'Playback API', instances: 3, capacityRps: 9000, baseLatencyMs: 16, region: 'us-east', variantId: 'golang' }),
      makeNode('cache', 'cache', 900, 280, { label: 'EVCache / Redis', hitRate: 0.88, region: 'us-east', variantId: 'memcached' }),
      makeNode('s3', 'objectStorage', 900, 110, { label: 'Video Chunks S3', capacityRps: 85000, region: 'india-south', variantId: 's3' }),
      makeNode('db', 'database', 1140, 340, { label: 'Catalog DB', region: 'us-east', variantId: 'cassandra', capacityRps: 18000, baseLatencyMs: 13 }),
    ],
    edges: [
      makeEdge('nf1', 'users', 'dns', 2),
      makeEdge('nf2', 'dns', 'cdn', 3),
      makeEdge('nf3', 'dns', 'gw', 4),
      makeEdge('nf4', 'cdn', 's3', 4),
      makeEdge('nf5', 'gw', 'app', 3),
      makeEdge('nf6', 'app', 'cache', 2),
      makeEdge('nf7', 'cache', 'db', 3),
    ],
  },
  {
    id: 'bp-whatsapp',
    name: 'How WhatsApp Chats',
    tag: 'BLUEPRINT',
    subtitle: 'High-Concurrency Sockets + Cassandra',
    description:
      'Explorable blueprint of real-time messaging: mobile clients connect via API Gateway to high-concurrency Go chat servers, pushing messages through Kafka & Workers into Cassandra.',
    learningGoal:
      'Understand why chat apps rely on asynchronous queues (Kafka) and write-optimized NoSQL (Cassandra) instead of blocking SQL writes.',
    whyItCrashes:
      'If 14k RPS of write-heavy messages hit a traditional relational SQL DB synchronously, lock contention and disk writes cause timeouts.',
    whyWeSolveIt:
      'Go Socket servers push messages into Apache Kafka in 10ms, and Go Workers write smoothly into horizontally scalable Cassandra.',
    hints: [
      'Notice Read Ratio is only 35% — chat is super write-heavy!',
      'Kafka buffers sudden group-chat storms so Workers drain smoothly into Cassandra.',
      'Click "Trace 1 Req" to ride along a single chat message from the phone screen to storage.',
    ],
    isChallenge: false,
    durationSec: 60,
    budgetCap: 3500,
    targetP99Ms: 180,
    targetErrorPct: 1.0,
    nodes: [
      makeNode('users', 'traffic', 40, 230, { label: 'Mobile Phones', baseRps: 14000, pattern: 'wave', readRatio: 0.35, region: 'india-south', variantId: 'mobile-app' }),
      makeNode('gw', 'apiGateway', 250, 230, { label: 'Socket Gateway', region: 'india-south', variantId: 'kong' }),
      makeNode('app', 'appServer', 500, 230, { label: 'Go Chat Nodes', instances: 3, capacityRps: 9075, baseLatencyMs: 16, region: 'india-south', variantId: 'golang' }),
      makeNode('q', 'queue', 750, 230, { label: 'Apache Kafka', bufferSize: 45000, drainRateRps: 18000, region: 'us-east', variantId: 'kafka' }),
      makeNode('w', 'worker', 980, 230, { label: 'Go Consumers', capacityRps: 24800, baseLatencyMs: 16, region: 'us-east', variantId: 'go-worker' }),
      makeNode('db', 'database', 1200, 230, { label: 'Cassandra', capacityRps: 19550, baseLatencyMs: 13, costPerMonth: 475, region: 'us-east', variantId: 'cassandra' }),
    ],
    edges: [
      makeEdge('wa1', 'users', 'gw', 3),
      makeEdge('wa2', 'gw', 'app', 2),
      makeEdge('wa3', 'app', 'q', 2),
      makeEdge('wa4', 'q', 'w', 3),
      makeEdge('wa5', 'w', 'db', 3),
    ],
  },
  {
    id: 'bp-uber',
    name: 'How Uber Matches Rides',
    tag: 'BLUEPRINT',
    subtitle: 'Geo Cache + ACID Trip Locking',
    description:
      'Explorable blueprint of ride dispatch: mobile riders & drivers pass through Rate Limiter & Load Balancer to Go Dispatch APIs, reading driver locations from Redis and locking trips in PostgreSQL.',
    learningGoal:
      'Learn why Uber pairs fast Redis Geo lookups with strict PostgreSQL ACID transactions so two riders never book the same cab.',
    whyItCrashes:
      'If live GPS pings hit Postgres directly or if Redis is flushed cold, database locks slow down ride matching.',
    whyWeSolveIt:
      'Token Bucket sheds abuse, Redis Geo serves driver location pings in 4ms, and Postgres + Sync Standby guarantees ACID trip locking.',
    hints: [
      'Redis handles high-frequency driver location pings in ~4ms.',
      'PostgreSQL locks the final ride assignment with strict ACID consistency.',
      'Try killing Postgres Primary to watch Read Replica failover protect ongoing read lookups.',
    ],
    isChallenge: false,
    durationSec: 60,
    budgetCap: 3500,
    targetP99Ms: 200,
    targetErrorPct: 1.0,
    nodes: [
      makeNode('users', 'traffic', 40, 230, { label: 'Riders & Drivers', baseRps: 12000, pattern: 'wave', readRatio: 0.72, region: 'india-south', variantId: 'mobile-app' }),
      makeNode('rl', 'rateLimiter', 240, 230, { label: 'Token Bucket', capacityRps: 35000, region: 'india-south', variantId: 'token-bucket' }),
      makeNode('lb', 'loadBalancer', 450, 230, { label: 'HAProxy LB', capacityRps: 85000, region: 'india-south', variantId: 'haproxy' }),
      makeNode('app', 'appServer', 680, 230, { label: 'Dispatch API', instances: 3, capacityRps: 9075, baseLatencyMs: 16, region: 'india-south', variantId: 'golang' }),
      makeNode('cache', 'cache', 920, 140, { label: 'Redis Geo', hitRate: 0.85, region: 'india-south', variantId: 'redis' }),
      makeNode('db', 'database', 1140, 230, { label: 'Trips Postgres', capacityRps: 9500, region: 'india-south', variantId: 'postgres' }),
      makeNode('rep', 'replica', 1140, 410, { label: 'Sync Standby', region: 'eu-west', variantId: 'sync-standby' }),
    ],
    edges: [
      makeEdge('ub1', 'users', 'rl', 2),
      makeEdge('ub2', 'rl', 'lb', 2),
      makeEdge('ub3', 'lb', 'app', 2),
      makeEdge('ub4', 'app', 'cache', 2),
      makeEdge('ub5', 'cache', 'db', 3),
      makeEdge('ub6', 'db', 'rep', 5),
    ],
  },
];
