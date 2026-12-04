import phase1 from './phase1.mjs';
import phase2 from './phase2.mjs';
import phase3 from './phase3.mjs';
import phase4 from './phase4.mjs';

/**
 * Natural Language Processing — Beginner to Advanced / Industry Ready.
 *
 * 20 modules, ten learning sections each. Authored source only: `scripts/nlp-course.cjs` validates
 * this file and publishes `public/generated/nlp-course/index.json`. Code that needs NLTK, spaCy,
 * scikit-learn, PyTorch or Hugging Face is stored in the `torch` field as reference code; the
 * browser lab only offers pure Python, NumPy and pandas samples that the bundled Pyodide can run.
 */
export const course = {
  id: 'nlp',
  slug: 'nlp',
  title: 'Natural Language Processing',
  subtitle: 'Beginner to Advanced · Industry Ready',
  tagline:
    'Teach computers to read, classify, summarise, translate and answer with language — from regex and TF-IDF to BERT, Transformers and production NLP.',
  description:
    'A 20-module NLP programme that starts with text, Unicode, tokenization and linguistics, then builds traditional features, classical classifiers, embeddings, RNNs, attention and Transformers. It covers BERT, Hugging Face, generative NLP, summarisation, semantic search, multilingual and Indic text, deployment and a capstone. Every runnable sample uses the offline Python runtime; framework code is clearly separated and never given a fake Run button.',
  standard: 'Python 3.12 · pure Python, NumPy, pandas; framework code labelled for Colab',
  level: 'Beginner → Advanced → Industry Ready',
  hours: 180,
  tone: 'fuchsia',
  prerequisites: [
    'Basic Python: variables, loops, functions, lists and dictionaries',
    'School-level mathematics: averages, vectors and percentages',
    'Helpful but not required: a first machine-learning course',
  ],
  outcomes: [
    'Explain what NLP is, how computers represent text, and where NLP differs from NLU, NLG and generative AI.',
    'Build a reusable text-cleaning and Unicode-normalisation pipeline.',
    'Tokenize words, sentences, characters and subwords; compare stemming and lemmatization.',
    'Tag parts of speech, extract named entities and reason about syntax, semantics and ambiguity.',
    'Represent documents with Bag of Words, n-grams and TF-IDF, and measure similarity.',
    'Train and evaluate classical text classifiers with Naive Bayes, logistic regression and tree models.',
    'Analyse sentiment, handle negation, class imbalance and aspect-level feedback.',
    'Use precision, recall, F1, macro/micro averages, cross-validation and error analysis honestly.',
    'Explain embeddings, Word2Vec, GloVe, FastText and contextual representations.',
    'Implement a neuron, RNN step, attention and a Transformer block in NumPy.',
    'Use BERT, Hugging Face pipelines and pretrained models for classification, NER and QA.',
    'Build summarisation, keyword extraction, semantic search and retrieval-based question answering.',
    'Handle Hindi, Marathi, Hinglish, transliteration and multilingual text responsibly.',
    'Serve an NLP model behind a validated API, with caching, logging and monitoring.',
    'Complete a production-style NLP capstone with documentation, evaluation and a demo.',
  ],
  modules: [
    'nlp01', 'nlp02', 'nlp03', 'nlp04', 'nlp05',
    'nlp06', 'nlp07', 'nlp08', 'nlp09', 'nlp10',
    'nlp11', 'nlp12', 'nlp13', 'nlp14', 'nlp15',
    'nlp16', 'nlp17', 'nlp18', 'nlp19', 'nlp20',
  ],
};

export const modules = [...phase1, ...phase2, ...phase3, ...phase4];

export default { course, modules };
