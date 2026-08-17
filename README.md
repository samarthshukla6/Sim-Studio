# WebGPU Studio

**A local-first AI copilot workspace for chat, vision, embeddings, and structured output — running on WebGPU with zero cloud API keys.**

WebGPU Studio is a Next.js application that leverages open-source AI models for a comprehensive AI workspace. It runs models in the browser and on your server using Transformers.js and WebLLM, eliminating the need for external API keys.

---

## Features

- **Chat** — conversational AI with streaming responses
- **Vision** — image analysis using vision-language models
- **Structured JSON** — typed object generation with Zod schemas
- **Embeddings** — vector embeddings for semantic search and RAG
- **WebGPU inference** — browser-based model execution via WebLLM

---

## Getting Started

```bash
cd webgpu-studio
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

---

## Related Project

**Sim Studio** (sibling project) — standalone MuJoCo WASM simulator for the SO-101 robot arm. Runs on port 3001.

```bash
cd ../sim-studio
npm install
npm run dev
```

---

## Tech Stack

- Next.js 15 · React 19 · TypeScript
- [@built-in-ai/transformers-js](https://github.com/built-in-ai/transformers-js) — server-side inference
- [@built-in-ai/web-llm](https://github.com/built-in-ai/web-llm) — WebGPU browser inference
- Vercel AI SDK — streaming, structured output, embeddings

---

## License

MIT
