import phase1 from './phase1.mjs';
import phase2 from './phase2.mjs';
import phase3 from './phase3.mjs';
import phase4 from './phase4.mjs';
import phase5 from './phase5.mjs';
import phase6 from './phase6.mjs';

/**
 * Generative AI — Beginner to Advanced.
 *
 * 24 modules, six phases, ten sections per module. Every Learn topic owns an adjacent executable
 * Python sample; every coding lab has a working solution and a verified output.
 */
export const course = {
  id: 'generative-ai',
  slug: 'generative-ai',
  title: 'Generative AI — Beginner to Advanced',
  subtitle: 'Understand models, build applications, ship responsibly',
  tagline:
    'A 24-module generative AI school: understand the model, write the Python, build the application, evaluate it, secure it and ship it.',
  description:
    'This course starts with the AI vocabulary, Python and the mathematics behind a model, then builds forward: neural networks, NLP, transformers, LLMs, prompt engineering, APIs, chatbots, embeddings, vector databases and RAG. The later modules cover LangChain concepts, multimodal systems, image generation, fine-tuning, full-stack applications, evaluation, security, deployment and advanced engineering. Every Learn topic has adjacent executable Python, every module has a coding lab, a debug challenge and a checkpoint, and the five capstone briefs turn the work into a portfolio. Hosted APIs use deterministic mocks or clearly labelled reference syntax so a beginner can learn without buying a key.',
  standard: 'Beginner → Intermediate → Advanced → Production',
  level: 'beginner → advanced',
  hours: 150,
  tone: 'violet',
  prerequisites: [
    'Basic computer confidence',
    'Enough Python to write a function and a loop',
    'Curiosity about how models generate text and images',
    'Willingness to run, break and explain small programs',
  ],
  outcomes: [
    'Explain generative AI, deep learning, transformers, LLMs and diffusion with correct boundaries.',
    'Use vectors, probability, gradients and softmax to reason about model behaviour.',
    'Build a small neural network and a text-processing pipeline in pure Python.',
    'Describe tokenization, attention, next-token prediction and sampling without hand-waving.',
    'Write prompt contracts that produce validated structured output and resist basic injection.',
    'Call a model through a secure backend, with mock mode, timeouts, retries and cost limits.',
    'Build a multi-turn chatbot with history, context management and error handling.',
    'Create embeddings, measure similarity and build a semantic search index.',
    'Design a RAG pipeline with chunking, retrieval, citations and measurable failure cases.',
    'Evaluate quality, faithfulness, latency and cost with a repeatable test set.',
    'Secure prompts, keys, documents and outputs, and deploy the application with monitoring.',
    'Present five capstone projects with a README, demo, architecture note and interview defence.',
  ],
  modules: [
    'g01', 'g02', 'g03', 'g04', 'g05', 'g06', 'g07', 'g08',
    'g09', 'g10', 'g11', 'g12', 'g13', 'g14', 'g15', 'g16',
    'g17', 'g18', 'g19', 'g20', 'g21', 'g22', 'g23', 'g24',
  ],
};

export const modules = [...phase1, ...phase2, ...phase3, ...phase4, ...phase5, ...phase6];

export default { course, modules };
