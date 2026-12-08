import phase1 from './phase1.mjs';
import phase2 from './phase2.mjs';
import phase3 from './phase3.mjs';
import phase4 from './phase4.mjs';
import phase5 from './phase5.mjs';

/**
 * Large Language Models — Beginner to Advanced: authored source.
 *
 * Every module owns its real topics, interview answers, coding tasks, logic questions, debug
 * challenges, practice solutions, mini project, project lab, defense answers and checkpoint
 * questions. `scripts/llm-course.cjs` validates the contract and publishes the artifact the shared
 * ten-section mastery workspace renders.
 */
export const course = {
  id: 'llms',
  slug: 'llms',
  title: 'Large Language Models — Beginner to Advanced',
  subtitle: 'Master the technology behind ChatGPT, RAG and AI agents',
  tagline:
    'A 24-module, ten-section LLM school: tokenize the text, derive the attention, prompt the model, fine-tune the adapter, ground the answer, evaluate the system and ship it.',
  description:
    'This course builds large language model engineering from the first next-token prediction to a deployed, evaluated application. It starts with the Python, mathematics, NLP and tokenization a beginner needs, then covers neural networks, attention, the transformer, GPT and the full pretraining lifecycle. The later levels use real models through Hugging Face, write production prompts and APIs, fine-tune with LoRA and QLoRA, align with preference data, build RAG and agent systems, evaluate quality and safety, and deploy with a cost and latency budget. Code samples are small enough to run on a CPU; GPU and hosted-API work is clearly labelled and explained rather than pretended to run in the browser.',
  standard: 'Beginner → Intermediate → Advanced → Professional',
  level: 'beginner → advanced',
  hours: 384,
  tone: 'violet',
  prerequisites: [
    'Basic computer confidence',
    'School-level mathematics',
    'Enough Python to write a loop and a function',
    'Willingness to run, break and explain small programs',
  ],
  outcomes: [
    'Explain AI, machine learning, NLP and LLMs precisely, and describe how a language model predicts the next token.',
    'Implement tokenization, embeddings, scaled dot-product attention and a simplified transformer block in Python and NumPy.',
    'Describe the GPT training lifecycle, scaling laws, checkpointing and the memory cost of training and inference.',
    'Load an open model, apply its chat template and choose generation settings that fit the task and budget.',
    'Write prompts that produce validated structured output, and test them against a versioned golden set.',
    'Build a server-side LLM API integration with streaming, retries, rate limits, caching and cost controls.',
    'Fine-tune a small model with LoRA or QLoRA and evaluate quality, regressions and serving cost honestly.',
    'Build a RAG pipeline with chunking, hybrid retrieval, reranking, citations and retrieval evaluation.',
    'Design a bounded agent with typed tools, memory, approvals and a step budget.',
    'Deploy an LLM application with monitoring, safety guardrails, a rollback plan and a defended architecture.',
  ],
  modules: [
    'llm01', 'llm02', 'llm03', 'llm04', 'llm05', 'llm06', 'llm07', 'llm08',
    'llm09', 'llm10', 'llm11', 'llm12', 'llm13', 'llm14', 'llm15', 'llm16',
    'llm17', 'llm18', 'llm19', 'llm20', 'llm21', 'llm22', 'llm23', 'llm24',
  ],
};

export const modules = [
  ...phase1,
  ...phase2,
  ...phase3,
  ...phase4,
  ...phase5,
];

export default { course, modules };
