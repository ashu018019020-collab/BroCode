import phase1 from './phase1.mjs';
import phase2 from './phase2.mjs';
import phase3 from './phase3.mjs';
import phase4 from './phase4.mjs';

/**
 * Agentic AI Engineering — From AI Fundamentals to Building Autonomous AI Agent Systems.
 *
 * Ten-section mastery contract, same as NumPy/ML/Deep Learning/LLMs. Every coding task is pure
 * Python, executed by `npm run agentic:fill`; framework and hosted-API samples are marked as
 * reference syntax and never pretend to run in the browser.
 */
export const course = {
  id: 'agentic-ai',
  slug: 'agentic-ai',
  title: 'Agentic AI Engineering — Beginner to Advanced',
  subtitle: 'From AI fundamentals to autonomous agent systems',
  tagline:
    'A 16-module, ten-section agent school: design the loop, call tools safely, plan, remember, retrieve, orchestrate, evaluate and ship an agent you can defend.',
  description:
    'This course treats agents as an engineering discipline, not magic autonomy. It starts with Python, LLM behaviour and the agent loop, then builds prompt contracts, tool calling, planning, memory, retrieval, workflows, framework-independent orchestration, multi-agent roles, human approval, security, evaluation and deployment. Every module has a topic-matched coding lab, debug challenge and checkpoint. Hosted-API and framework lessons use deterministic mocks or labelled reference syntax, so a beginner can learn the architecture without buying an API key; the production modules show the secure server-side shape to wire in later.',
  standard: 'Beginner → Intermediate → Advanced → Production',
  level: 'beginner → advanced',
  hours: 260,
  tone: 'emerald',
  prerequisites: [
    'Basic computer confidence',
    'Enough Python to write a function and a list',
    'Curiosity about how AI assistants use tools',
    'Willingness to run, break and explain small programs',
  ],
  outcomes: [
    'Explain AI, generative AI, LLMs, agents and agentic workflows with the correct boundaries.',
    'Build a bounded agent loop with clear goals, observations, actions, state and stopping rules.',
    'Write prompt contracts that produce validated structured output and resist basic prompt injection.',
    'Define typed tools, validate arguments, handle failures and require approval for risky actions.',
    'Plan multi-step tasks, replan from observations and terminate loops on a budget.',
    'Add working, short-term and long-term memory with privacy and deletion rules.',
    'Build retrieval-augmented answers with chunking, similarity search and citations.',
    'Orchestrate sequential, conditional and graph-shaped workflows with retries and checkpoints.',
    'Design multi-agent systems with explicit roles, delegation, shared state and a reviewer.',
    'Secure an agent with allowlists, input/output validation, secret handling and audit logs.',
    'Evaluate agent behaviour with golden tasks, traces, cost and latency, then deploy it behind an API.',
  ],
  modules: [
    'ag01', 'ag02', 'ag03', 'ag04', 'ag05', 'ag06', 'ag07', 'ag08',
    'ag09', 'ag10', 'ag11', 'ag12', 'ag13', 'ag14', 'ag15', 'ag16',
  ],
};

export const modules = [...phase1, ...phase2, ...phase3, ...phase4];

export default { course, modules };
