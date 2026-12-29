import type { InfraNodeConfig, InfraNodeKind } from './types';

export interface ComponentLearnGuide {
  analogy: string;
  howItWorks: string;
  realTimeExample: string;
  whenToUse: string;
  ifItFails: string;
}

export interface NodeCatalogEntry {
  kind: InfraNodeKind;
  name: string;
  shortName: string;
  category: 'edge' | 'traffic' | 'compute' | 'data';
  accent: string;
  description: string;
  learn: ComponentLearnGuide;
  defaults: InfraNodeConfig;
}

export const NODE_CATALOG: Record<InfraNodeKind, NodeCatalogEntry> = {
  traffic: {
    kind: 'traffic',
    name: 'Client Traffic',
    shortName: 'USERS',
    category: 'edge',
    accent: '#6BA38A',
    description: 'Simulates real users sending read and write requests into your architecture.',
    learn: {
      analogy: 'Thousands of people opening your app or website at the exact same moment.',
      howItWorks:
        'Generates a live stream of requests per second (RPS) from your computer/browser screen into the backend behind it.',
      realTimeExample:
        'At 10:00 AM on IRCTC, millions of users click "Book Now" on their screens simultaneously, sending a 30k+ RPS wave behind the browser.',
      whenToUse:
        'Every architecture starts with user traffic. Adjust Base RPS and Read Ratio to test read-heavy vs write-heavy workloads.',
      ifItFails: 'If turned off, zero traffic enters the system and all downstream services sit idle.',
    },
    defaults: {
      label: 'Client Traffic',
      capacityRps: 200000,
      baseLatencyMs: 2,
      costPerMonth: 0,
      instances: 1,
      minInstances: 1,
      maxInstances: 1,
      autoScale: false,
      baseRps: 6500,
      pattern: 'wave',
      readRatio: 0.78,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  dns: {
    kind: 'dns',
    name: 'GeoDNS Resolver',
    shortName: 'DNS',
    category: 'edge',
    accent: '#C9B896',
    description: 'Translates domain names into nearest healthy server IPs at ultra-low latency.',
    learn: {
      analogy: 'The internet phonebook that directs each user to the closest open branch.',
      howItWorks:
        'Resolves domain lookups in milliseconds and routes incoming requests to healthy edge gateways or CDNs.',
      realTimeExample:
        'When you type "instagram.com" in Chrome, GeoDNS (like Cloudflare DNS or Route 53) instantly picks the nearest Mumbai or Singapore data center IP.',
      whenToUse:
        'Place right after Client Traffic for multi-region apps, media feeds, or high-availability setups.',
      ifItFails:
        'Users cannot resolve your domain name at all, causing 100% connection failure before requests even reach your servers.',
    },
    defaults: {
      label: 'GeoDNS',
      capacityRps: 140000,
      baseLatencyMs: 3,
      costPerMonth: 50,
      instances: 1,
      minInstances: 1,
      maxInstances: 2,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.8,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  cdn: {
    kind: 'cdn',
    name: 'Edge CDN',
    shortName: 'CDN',
    category: 'edge',
    accent: '#C9B896',
    description: 'Caches static assets and frequent reads close to users so origin servers stay calm.',
    learn: {
      analogy: 'Local franchise kiosks stocked with popular items so customers do not travel to the main factory.',
      howItWorks:
        'Intercepts read requests at the network edge. Cache hits return immediately in ~6ms without ever touching your API servers or database.',
      realTimeExample:
        'During an IPL Final on Hotstar, Cloudflare/CloudFront serves scorecard JSON and video chunks from a local city server instead of hitting the main DB.',
      whenToUse:
        'Essential for read-heavy apps like video streaming, e-commerce catalogs, and social feeds (IPL Final, Instagram Feed).',
      ifItFails:
        'All cached traffic suddenly floods straight into your backend origin, often causing an instant overload.',
    },
    defaults: {
      label: 'Edge CDN',
      capacityRps: 90000,
      baseLatencyMs: 6,
      costPerMonth: 180,
      instances: 1,
      minInstances: 1,
      maxInstances: 4,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.8,
      hitRate: 0.56,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  apiGateway: {
    kind: 'apiGateway',
    name: 'API Gateway',
    shortName: 'GW',
    category: 'edge',
    accent: '#C9B896',
    description: 'Single entry point handling authentication, TLS termination, and request routing.',
    learn: {
      analogy: 'The security reception desk at a corporate building checking badges before letting visitors upstairs.',
      howItWorks:
        'Terminates incoming connections, validates tokens, and forwards clean requests to internal load balancers and microservices.',
      realTimeExample:
        'On Uber, Kong / API Gateway verifies your JWT login token first before forwarding your ride request to the Trip Service.',
      whenToUse:
        'Place in front of microservices when you need centralized auth, routing, and clean separation from public traffic.',
      ifItFails:
        'All external API traffic is blocked at the front door, taking down every connected service behind it.',
    },
    defaults: {
      label: 'API Gateway',
      capacityRps: 55000,
      baseLatencyMs: 5,
      costPerMonth: 140,
      instances: 1,
      minInstances: 1,
      maxInstances: 3,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.8,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  rateLimiter: {
    kind: 'rateLimiter',
    name: 'Rate Limiter',
    shortName: 'LIMIT',
    category: 'traffic',
    accent: '#C98C47',
    description: 'Token-bucket shield that drops excess burst/bot load cleanly to keep downstream alive.',
    learn: {
      analogy: 'A bouncer letting only 50 people per minute inside a club so the room never crushes.',
      howItWorks:
        'Caps throughput at its configured RPS limit. Any excess requests are shed immediately as 429s instead of crashing your database.',
      realTimeExample:
        'OpenAI and Twitter APIs allow only 60 requests/min per user — extra bot requests get an instant "429 Too Many Requests" so real users stay fast.',
      whenToUse:
        'Critical during DDoS attacks, scraper floods, or sudden ticket-booking stampedes where graceful shedding beats total outage.',
      ifItFails:
        'Unbounded traffic spikes hit your app servers and databases directly, causing cascading timeouts.',
    },
    defaults: {
      label: 'Rate Limiter',
      capacityRps: 24000,
      baseLatencyMs: 2,
      costPerMonth: 90,
      instances: 1,
      minInstances: 1,
      maxInstances: 2,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.8,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  loadBalancer: {
    kind: 'loadBalancer',
    name: 'Load Balancer',
    shortName: 'LB',
    category: 'traffic',
    accent: '#6BA38A',
    description: 'Splits incoming requests evenly across healthy backend servers and skips dead nodes.',
    learn: {
      analogy: 'A smart checkout coordinator waving customers to whichever cashier line is shortest.',
      howItWorks:
        'Distributes traffic across multiple connected App Servers using Least-Load or Weighted routing, automatically avoiding crashed nodes.',
      realTimeExample:
        'Flipkart Big Billion Days uses NGINX / AWS ALB to split 100k shoppers evenly across 20 backend servers and skip any server that crashes.',
      whenToUse:
        'Always place before multiple App Servers so no single machine bears 100% of the traffic.',
      ifItFails:
        'Traffic cannot reach any backend server behind it unless you have redundant routing paths.',
    },
    defaults: {
      label: 'Load Balancer',
      capacityRps: 65000,
      baseLatencyMs: 4,
      costPerMonth: 120,
      instances: 1,
      minInstances: 1,
      maxInstances: 3,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.8,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'leastLoad',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  circuitBreaker: {
    kind: 'circuitBreaker',
    name: 'Circuit Breaker',
    shortName: 'CB',
    category: 'traffic',
    accent: '#C98C47',
    description: 'Trips OPEN when downstream fails to prevent retry storms and let failing nodes recover.',
    learn: {
      analogy: 'An electrical fuse box that cuts power during a short circuit before your house catches fire.',
      howItWorks:
        'Monitors downstream health. When targets go down, it flips OPEN to fail fast, then tests recovery in HALF_OPEN before closing again.',
      realTimeExample:
        'On Netflix, if the Recommendations service goes down, the Circuit Breaker trips OPEN and instantly returns a cached "Top 10" list instead of freezing the homepage.',
      whenToUse:
        'Place between App Servers and Databases or external APIs when high failure rates could trigger deadly retry storms.',
      ifItFails:
        'Clients keep hammering a dead or struggling service, wasting threads and delaying recovery.',
    },
    defaults: {
      label: 'Circuit Breaker',
      capacityRps: 45000,
      baseLatencyMs: 2,
      costPerMonth: 60,
      instances: 1,
      minInstances: 1,
      maxInstances: 1,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.8,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  appServer: {
    kind: 'appServer',
    name: 'App Server',
    shortName: 'APP',
    category: 'compute',
    accent: '#ECEAE4',
    description: 'Stateless compute cluster running your API business logic with optional auto-scaling.',
    learn: {
      analogy: 'The kitchen chefs actually cooking the orders once tickets arrive.',
      howItWorks:
        'Processes requests up to capacity × active pods. When Auto-Scale is on, overloaded servers spin up extra pods after a realistic boot delay.',
      realTimeExample:
        'When you click "Pay Now" on Razorpay, a Go or Node.js App Server validates your cart, checks inventory, and writes the transaction.',
      whenToUse:
        'Core compute layer in every backend. Scale pod count horizontally or enable Auto-Scale for variable traffic.',
      ifItFails:
        'API requests fail with 500/503 errors. If Retry Amplification is enabled, clients retrying failures can multiply load by 2x+.',
    },
    defaults: {
      label: 'API Server',
      capacityRps: 5500,
      baseLatencyMs: 24,
      costPerMonth: 190,
      instances: 2,
      minInstances: 1,
      maxInstances: 8,
      autoScale: true,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.8,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 2.2,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  queue: {
    kind: 'queue',
    name: 'Message Queue',
    shortName: 'QUEUE',
    category: 'traffic',
    accent: '#DF643F',
    description: 'FIFO buffer that absorbs sudden write bursts and feeds downstream workers at a steady pace.',
    learn: {
      analogy: 'A restaurant ticket rail holding burst orders neatly so the kitchen cooks at a steady, safe speed.',
      howItWorks:
        'Stores excess requests in a memory/disk backlog buffer and drains them downstream at a controlled Drain Rate, smoothing huge spikes.',
      realTimeExample:
        'On Swiggy/Zomato at 8 PM, Kafka accepts your order in 5ms ("Order Placed!") and buffers thousands of orders so the DB never crashes.',
      whenToUse:
        'Ideal for write-heavy bursts (order checkouts, ticket bookings, notifications) where smoothing spikes prevents DB crashes.',
      ifItFails:
        'If buffer overflows or the queue goes down, sudden spikes hit the database raw and drop requests.',
    },
    defaults: {
      label: 'Message Queue',
      capacityRps: 35000,
      baseLatencyMs: 14,
      costPerMonth: 210,
      instances: 1,
      minInstances: 1,
      maxInstances: 4,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.8,
      hitRate: 0,
      bufferSize: 32000,
      drainRateRps: 14000,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  worker: {
    kind: 'worker',
    name: 'Async Worker',
    shortName: 'WORKER',
    category: 'compute',
    accent: '#C98C47',
    description: 'Background consumer pool processing queued jobs (emails, payments, media) off the main path.',
    learn: {
      analogy: 'Dedicated delivery riders picking up packed orders from the queue rail without slowing down the front counter.',
      howItWorks:
        'Pulls jobs from a Message Queue at a controlled rate and writes results to Databases or Object Storage asynchronously.',
      realTimeExample:
        'After you upload a YouTube video, background Workers silently compress it into 1080p/720p/480p and notify subscribers without blocking your browser.',
      whenToUse:
        'Pair directly behind a Message Queue for heavy background work like video encoding, invoices, or order fulfillment.',
      ifItFails:
        'Jobs pile up inside the upstream Message Queue until its buffer overflows and starts dropping.',
    },
    defaults: {
      label: 'Worker Pool',
      capacityRps: 16000,
      baseLatencyMs: 22,
      costPerMonth: 160,
      instances: 1,
      minInstances: 1,
      maxInstances: 4,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.5,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  cache: {
    kind: 'cache',
    name: 'Redis Cache',
    shortName: 'CACHE',
    category: 'data',
    accent: '#DF643F',
    description: 'Ultra-fast in-memory store answering repeated reads in ~4ms before hitting your SQL database.',
    learn: {
      analogy: 'Keeping your most-used textbook open on your desk instead of walking to the library every time.',
      howItWorks:
        'Serves matching read requests from RAM at ~4ms. Only cache misses and writes continue forward to Primary DB.',
      realTimeExample:
        'Dream11 and Cricbuzz store live ball-by-ball cricket scores in Redis RAM so 10 million fans read the same score in 2ms without querying SQL.',
      whenToUse:
        'Place directly in front of Primary DB whenever read traffic is high or repeated lookups slow down SQL.',
      ifItFails:
        'A Cold Cache Flush or crash triggers a Thundering Herd: every read suddenly slams the Primary DB at once.',
    },
    defaults: {
      label: 'Redis Cache',
      capacityRps: 45000,
      baseLatencyMs: 4,
      costPerMonth: 240,
      instances: 1,
      minInstances: 1,
      maxInstances: 4,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.8,
      hitRate: 0.84,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  database: {
    kind: 'database',
    name: 'Primary DB',
    shortName: 'DB',
    category: 'data',
    accent: '#C9B896',
    description: 'Authoritative relational database handling all writes and uncached reads. Supports replica failover.',
    learn: {
      analogy: 'The bank vault ledger — 100% accurate and durable, but slower if thousands line up at one window.',
      howItWorks:
        'Persists writes and serves uncached reads. Offloads read traffic to any connected Read Replica and fails over automatically if killed.',
      realTimeExample:
        'IRCTC uses PostgreSQL (ACID SQL) so two people can never book the same seat; Instagram uses MongoDB/Cassandra (NoSQL) for billions of flexible posts & comments.',
      whenToUse:
        'Required for persistent data. Choose PostgreSQL for strict transactions or MongoDB/Cassandra for flexible, high-write NoSQL.',
      ifItFails:
        'Without a connected Read Replica, all writes and uncached reads fail immediately, crashing the app.',
    },
    defaults: {
      label: 'Postgres Primary',
      capacityRps: 8500,
      baseLatencyMs: 18,
      costPerMonth: 380,
      instances: 1,
      minInstances: 1,
      maxInstances: 1,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.8,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  replica: {
    kind: 'replica',
    name: 'Read Replica',
    shortName: 'REPLICA',
    category: 'data',
    accent: '#6BA38A',
    description: 'Synchronized standby copy of Primary DB that offloads read queries and provides instant failover.',
    learn: {
      analogy: 'A live mirror copy of the bank ledger used for balance checks and emergency backup.',
      howItWorks:
        'Connect from Primary DB to Replica. Absorbs ~60% of read queries during normal operation and takes over automatically if Primary dies.',
      realTimeExample:
        'On Amazon, browsing product reviews reads from Read Replicas while checkout payments write safely to Primary DB — and if Primary crashes, Replica takes over.',
      whenToUse:
        'Essential for High Availability (HA) and read-heavy scaling when Primary DB utilization climbs past 75%.',
      ifItFails:
        'Reads fall back onto Primary DB alone, removing your failover safety net.',
    },
    defaults: {
      label: 'Read Replica',
      capacityRps: 9500,
      baseLatencyMs: 16,
      costPerMonth: 260,
      instances: 1,
      minInstances: 1,
      maxInstances: 1,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.8,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  objectStorage: {
    kind: 'objectStorage',
    name: 'Object Storage',
    shortName: 'S3',
    category: 'data',
    accent: '#C9B896',
    description: 'Massively scalable blob store for images, videos, backups, and static media at low cost.',
    learn: {
      analogy: 'A giant automated warehouse built specifically to store photos, videos, and files cheaply forever.',
      howItWorks:
        'Handles huge throughput of media uploads and static downloads without consuming expensive relational SQL database connections.',
      realTimeExample:
        'Spotify and Instagram store actual MP3 audio files and high-res photos in AWS S3 Object Storage while keeping only the song title/URL in PostgreSQL.',
      whenToUse:
        'Use for user avatars, video feeds, logs, and static assets paired behind an Edge CDN.',
      ifItFails:
        'Media uploads and uncached file downloads fail until storage is restored.',
    },
    defaults: {
      label: 'Object Store',
      capacityRps: 65000,
      baseLatencyMs: 22,
      costPerMonth: 110,
      instances: 1,
      minInstances: 1,
      maxInstances: 1,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.85,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  waf: {
    kind: 'waf',
    name: 'Edge WAF Firewall',
    shortName: 'WAF',
    category: 'edge',
    accent: '#DF643F',
    description: 'Inspects incoming HTTP payloads at the edge and blocks SQL injection, XSS, and malicious bot floods.',
    learn: {
      analogy: 'An airport X-ray scanner catching dangerous luggage before anyone steps onto the plane.',
      howItWorks:
        'Scans headers and request bodies against security rules and drops ~6% malicious/bot traffic cleanly before it touches your API.',
      realTimeExample:
        'Banking apps and Shopify stores put Cloudflare WAF in front of checkout APIs to block SQL injection probes and automated card-testing bots.',
      whenToUse:
        'Always place at the public edge for e-commerce, fintech, login pages, and DDoS defense.',
      ifItFails:
        'Traffic stalls at the edge or passes straight through unfiltered to vulnerable backend servers.',
    },
    defaults: {
      label: 'Edge WAF',
      capacityRps: 95000,
      baseLatencyMs: 3,
      costPerMonth: 130,
      instances: 1,
      minInstances: 1,
      maxInstances: 2,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.8,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  pubsub: {
    kind: 'pubsub',
    name: 'Pub/Sub Event Bus',
    shortName: 'PUBSUB',
    category: 'traffic',
    accent: '#C98C47',
    description: 'Broadcasts a single event simultaneously to multiple independent subscriber services (Email, Analytics, Billing).',
    learn: {
      analogy: 'A radio station broadcasting one announcement that dozens of different listeners hear at the same time.',
      howItWorks:
        'Unlike a single-consumer Queue, Pub/Sub fans out every published event to every connected subscriber topic in parallel.',
      realTimeExample:
        'When a user signs up on Uber, a "UserCreated" event hits Pub/Sub and simultaneously triggers Welcome Email, Fraud Check, and Analytics.',
      whenToUse:
        'Use when one action needs to trigger multiple independent downstream workflows cleanly.',
      ifItFails:
        'Downstream subscribers miss real-time events until the bus recovers.',
    },
    defaults: {
      label: 'Pub/Sub Bus',
      capacityRps: 50000,
      baseLatencyMs: 8,
      costPerMonth: 170,
      instances: 1,
      minInstances: 1,
      maxInstances: 4,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.5,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  search: {
    kind: 'search',
    name: 'Search Index',
    shortName: 'SEARCH',
    category: 'data',
    accent: '#C9B896',
    description: 'Full-text inverted index engine delivering instant autocomplete, fuzzy matching, and filtered queries.',
    learn: {
      analogy: 'The index at the back of a 1,000-page textbook letting you jump straight to any keyword in 1 second.',
      howItWorks:
        'Tokenizes text into an inverted index so search queries finish in ~12ms instead of running slow SQL "LIKE %term%" scans.',
      realTimeExample:
        'On Amazon or Swiggy, typing "biry..." in the search bar queries Elasticsearch/Algolia for instant typo-tolerant results.',
      whenToUse:
        'Use whenever users search products, restaurants, logs, or need faceted filters and autocomplete.',
      ifItFails:
        'Search bars break or fall back to slow full-table SQL scans that overload Primary DB.',
    },
    defaults: {
      label: 'Elasticsearch',
      capacityRps: 28000,
      baseLatencyMs: 12,
      costPerMonth: 290,
      instances: 1,
      minInstances: 1,
      maxInstances: 4,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.9,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
  shard: {
    kind: 'shard',
    name: 'Sharded DB',
    shortName: 'SHARD',
    category: 'data',
    accent: '#DF643F',
    description: 'Horizontally partitions data across multiple database nodes by shard key for massive write & storage scale.',
    learn: {
      analogy: 'Splitting one giant library into 4 regional branches (A-F, G-L, M-R, S-Z) so no single desk gets overwhelmed.',
      howItWorks:
        'Routes each record by hash/range key (like user_id) to one of several independent DB shards, multiplying write throughput.',
      realTimeExample:
        'Instagram and Discord shard billions of messages and user timelines across hundreds of database shards by User/Channel ID.',
      whenToUse:
        'Use when a single Primary DB cannot handle write throughput or exceeds multi-terabyte storage.',
      ifItFails:
        'If a shard goes down, only users mapped to that shard lose access while other shards keep serving.',
    },
    defaults: {
      label: 'Sharded Cluster',
      capacityRps: 24000,
      baseLatencyMs: 15,
      costPerMonth: 580,
      instances: 1,
      minInstances: 1,
      maxInstances: 4,
      autoScale: false,
      baseRps: 0,
      pattern: 'steady',
      readRatio: 0.75,
      hitRate: 0,
      bufferSize: 0,
      drainRateRps: 0,
      retryEnabled: false,
      retryMultiplier: 1,
      lbStrategy: 'roundRobin',
      killed: false,
      injectedLatencyMs: 0,
    },
  },
};

export const CATALOG_ORDER: InfraNodeKind[] = [
  'traffic',
  'dns',
  'waf',
  'cdn',
  'apiGateway',
  'rateLimiter',
  'loadBalancer',
  'circuitBreaker',
  'appServer',
  'queue',
  'pubsub',
  'worker',
  'cache',
  'search',
  'database',
  'shard',
  'replica',
  'objectStorage',
];

export const CATEGORY_LABELS: Record<NodeCatalogEntry['category'], string> = {
  edge: 'Edge',
  traffic: 'Routing',
  compute: 'Compute',
  data: 'Data',
};
