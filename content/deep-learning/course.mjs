import phase0 from './phase0.mjs';
import phase1 from './phase1.mjs';
import phase2 from './phase2.mjs';
import phase3 from './phase3.mjs';
import phase4 from './phase4.mjs';
import phase5 from './phase5.mjs';
import phase6 from './phase6.mjs';
import phase7 from './phase7.mjs';
import phase8 from './phase8.mjs';
import { expansionA } from './expansion-a.mjs';
import { expansionB } from './expansion-b.mjs';

/**
 * Deep Learning — Zero to Production: authored source.
 *
 * Every module owns its real topics, interview answers, coding tasks, logic questions, debug
 * challenges, mini project, project lab, defense answers and checkpoint questions.
 * `scripts/deep-learning-course.cjs` derives the paired output/practice records, validates the
 * contract and publishes `public/generated/deep-learning-course/index.json`.
 */
export const course = {
  id: 'deep-learning',
  slug: 'deep-learning',
  title: 'Deep Learning — Zero to Production',
  subtitle: 'Neural networks, PyTorch, vision, transformers and production AI',
  tagline:
    'A 26-module, ten-section deep learning school: derive the gradient, write the NumPy, debug the loss, defend the architecture and ship the model.',
  description:
    'This course builds deep learning from the first artificial neuron to a deployed model. It starts with the Python, NumPy, data and mathematics a beginner actually needs, then covers neural networks, backpropagation, training, PyTorch, TensorFlow, computer vision, sequence models, attention and transformers, Hugging Face, generative models, optimization, deployment, MLOps and responsible AI. Each module ends with a checkpoint, a mini project, a project lab and an interview-style defense. The code samples are small enough to run on a CPU; framework work is shown where a GPU and a real framework environment are appropriate.',
  standard: 'Beginner → Intermediate → Advanced → Professional',
  level: 'beginner → advanced',
  hours: 432,
  tone: 'cyan',
  prerequisites: [
    'Basic computer confidence',
    'School-level mathematics',
    'Enough Python to write a loop and a function',
    'Willingness to run and break small programs',
  ],
  outcomes: [
    'Explain what a neural network is, how it learns and where deep learning is the wrong tool.',
    'Write NumPy implementations of forward propagation, losses, backpropagation and gradient descent.',
    'Train and debug networks with PyTorch, including datasets, dataloaders, optimizers and checkpoints.',
    'Build convolutional networks for images and reason about kernels, padding, stride and pooling.',
    'Implement recurrent models and explain the attention mechanism behind transformers.',
    'Fine-tune pretrained models from Hugging Face for a downstream text task.',
    'Explain autoencoders, VAEs, GANs and diffusion models and their failure modes.',
    'Measure memory, latency and throughput, then apply mixed precision, quantization and distillation.',
    'Serve a validated model behind FastAPI and document it with a model card and monitoring plan.',
    'Defend architecture, evaluation and deployment decisions in an interview-style conversation.',
  ],
  modules: [
    'dl01', 'dl02', 'dl03', 'dl04', 'dl05', 'dl06', 'dl07', 'dl08', 'dl09', 'dl10',
    'dl11', 'dl12', 'dl13', 'dl14', 'dl15', 'dl16', 'dl17', 'dl18', 'dl19', 'dl20',
    'dl21', 'dl22', 'dl23', 'dl24', 'dl25', 'dl26',
  ],
};

const baseModules = [
  ...phase0,
  ...phase1,
  ...phase2,
  ...phase3,
  ...phase4,
  ...phase5,
  ...phase6,
  ...phase7,
  ...phase8,
];

export const modules = baseModules.map((module) => {
  const expansion = expansionA[module.id] ?? expansionB[module.id];
  if (!expansion) return module;
  return {
    ...module,
    interview: [...module.interview, ...expansion.interview],
    coding: [...module.coding, ...expansion.coding],
    logic: [...module.logic, ...expansion.logic],
    debug: [...module.debug, ...expansion.debug],
  };
});

export default { course, modules };
