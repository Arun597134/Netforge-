<p align="center">
  <img src="./docs/hero-3d-banner.svg" alt="NetForge — 3D Distributed Systems & Chaos Simulator" width="100%" />
</p>

<p align="center">
  <img src="https://img.shields.io/badge/Three.js-3D%20WebGL-131312?style=for-the-badge&logo=threedotjs&logoColor=ECEAE4" alt="Three.js" />
  <img src="https://img.shields.io/badge/React%2019-TypeScript-131312?style=for-the-badge&logo=react&logoColor=6BA38A" alt="React 19" />
  <img src="https://img.shields.io/badge/Web%20Worker-20%20Hz%20Engine-131312?style=for-the-badge&color=C9B896" alt="20 Hz Simulation" />
  <img src="https://img.shields.io/badge/Live%20Probe-DNS%20%2B%20HTTP%20%2B%20HTML-131312?style=for-the-badge&color=DF643F" alt="Live URL Probe" />
</p>

# NetForge — 3D Distributed Systems & Chaos Simulator

**NetForge** is an interactive **3D backend architecture playground, chaos engineering lab, and system design studio** built to visualize what happens *behind the screen* when millions of users hit your servers.

Instead of static 2D boxes, NetForge renders a live **Three.js 3D infrastructure stage** powered by a **20 Hz Web Worker simulation engine** — complete with real-time packet flows, cross-ocean geo-latency, chaos fault injection, tech-stack swapping, live website URL probing, 2D SVG/Mermaid diagrams, and timed system design interviews.

<p align="center">
  <img src="./docs/architecture-3d-flow.svg" alt="NetForge Live 3D Packet Pipeline" width="100%" />
</p>

---

## Key Features

### 1. Interactive 3D Backend Stage (18 Real Components)
- Drop, drag, connect, and inspect **18 infrastructure building blocks** across 7 architectural tiers:
  - **Clients & Edge:** `Users`, `GeoDNS`, `WAF`, `CDN`, `API Gateway`
  - **Routing & Protection:** `Rate Limiter`, `Load Balancer`, `Circuit Breaker`
  - **Compute & Async:** `API Server`, `Message Queue`, `Pub/Sub`, `Background Worker`
  - **Data & Storage:** `Redis/Memcached Cache`, `Search Index`, `Primary DB`, `Shard DB`, `Read Replica`, `S3 Object Storage`
- **Blank Custom Design:** Start from a completely empty 3D stage (`New Blank Custom Design`) and architect from scratch, or load pre-built labs.
- **Save My Architectures:** Save and reload custom 3D builds locally (`localStorage`).

### 2. Chaos Engineering & Auto-Diagnosis
- Inject **10x Traffic Spikes**, **Flush Cache**, **Kill Primary DB / API Pods**, or **Sever Network Links** mid-flight.
- Watch queue saturation, retry storms, tail latency (`P99`), and error rates spike in real time.
- **Audit & Logs Tab:** Automatically diagnoses *why* a crash happened and offers **1-click architectural fixes**.

### 3. Tech Stack Swapping & Live A/B Battle
- Swap implementations on any node and compare throughput, latency, and monthly cloud cost:
  - **Databases:** `PostgreSQL` vs `MongoDB` vs `Cassandra`
  - **Caching:** `Redis` vs `Memcached`
  - **Messaging:** `Kafka` vs `RabbitMQ`
  - **Proxies:** `NGINX` vs `Envoy` vs `AWS ALB`
- **Compare A/B Modal:** Run two architectures side-by-side under identical traffic bursts.

### 4. Evidence-Based Live Website URL Analyzer (`Analyze URL`)
- Enter any domain (e.g. `github.com`, `vercel.com`, `netflix.com`) to run a **live parallel DNS + HTTP + HTML probe** via `/api/analyze-url` ([api/analyze-url.ts](file:///api/analyze-url.ts) & [vite.config.ts](file:///vite.config.ts)):
  - Inspects real `A`, `CNAME`, `NS`, and `TXT` DNS records, HTTP response headers (`server`, `cf-ray`, `x-vercel-id`, `x-amz-cf-id`, `x-cache`, `x-ratelimit-*`, `content-security-policy`), and HTML signatures (`_next/static`, `wp-content`, `cdn.shopify.com`, `algolia`, `wss://`).
  - **Zero fake guesses:** Only verified public components with exact raw proof are loaded onto the 3D stage, while private firewall-behind layers (internal DBs/queues) are transparently separated.

### 5. 2D Architecture Diagram (`Diagram`) & Code Export
- Render a clean tier-by-tier **2D SVG Architecture Diagram** for any live 3D topology with **1-click Copy Mermaid** and **Download SVG**.
- **Capacity Estimator:** Convert DAU, requests/user, and payload size into an auto-built 3D cluster.
- **Code Export:** Generate runnable `docker-compose.yml` and `nginx.conf` from your 3D stage.

### 6. Learning Studio, Blueprints & Interview Mode
- **Real-World Blueprints:** Explore *How Netflix Streams Video*, *How WhatsApp Delivers Messages*, and *How Uber Matches Drivers*.
- **Geo-Region Mode:** Switch simulated users between `US-East`, `EU-West`, and `India-South` to observe cross-ocean fiber latency (`+140ms`) vs CDN/Replica placement.
- **Guided Hand-Coach & Spotlight Tour:** Step-by-step interactive 7-step studio walkthrough (`Tour`) + animated hand-coach Learn labs.
- **System Design Interview Mode:** Timed architecture prompts (*BookMyShow Seat Rush*, *WhatsApp Messaging*, *Swiggy Live Tracking*) with live grading and a shareable **Report Card (`S`–`F`)**.

---

## System Architecture

```mermaid
flowchart LR
  UI["React 19 + Tailwind UI"] --> Store["Zustand Store"]
  Store --> Stage["Three.js 3D WebGL Stage (60 FPS)"]
  Store <--> Worker["Web Worker Sim Engine (20 Hz)"]
  UI --> Probe["/api/analyze-url (Parallel DNS + HTTP + HTML)"]
  UI --> Diagram["2D SVG + Mermaid Diagrammer"]
  UI --> Export["Docker Compose & NGINX Generator"]
```

---

## Tech Stack

| Layer | Technology |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 6, Tailwind CSS v4, Framer Motion |
| **3D Engine** | Three.js (Isometric/Orbit Camera, Raycasting, Pooled Particle Pulses, Mobile Fast-Path) |
| **Simulation** | Web Worker (`src/sim/simWorker.ts`) running discrete-tick 20 Hz engine |
| **State** | Zustand (`src/store/useNetForgeStore.ts`) |
| **Live URL Probe** | Node.js `dns/promises` + `fetch` stream prefix (`/api/analyze-url` in Vite & Vercel Serverless) |

---

## Getting Started

### Prerequisites
- **Node.js 18+** and **npm**

### Run Locally
```bash
git clone https://github.com/Arun597134/Netforge-.git
cd Netforge-
npm install
npm run dev
```
Open `http://127.0.0.1:5173/` in your browser.

### Production Build
```bash
npm run build
npm run preview
```

### Deploy to Vercel
The `/api/analyze-url` serverless function in [`api/analyze-url.ts`](./api/analyze-url.ts) works out-of-the-box on Vercel alongside the Vite static bundle, so live DNS + HTTP + HTML probing works in production too.

---

<p align="center">
  Built for engineers, students, and system designers who want to <strong>see</strong> how distributed systems behave under pressure.
</p>
