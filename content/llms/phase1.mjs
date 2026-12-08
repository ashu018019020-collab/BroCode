import { t, q, c, d, m } from './_shared.mjs';

/** Level 1 — the five foundation modules every later level assumes. */
export default [
  {
    id: 'llm01',
    no: 1,
    phase: 'Level 1 · LLM Foundations',
    phaseNo: 1,
    title: 'Introduction to AI and LLMs',
    level: 'beginner',
    hours: 8,
    goal: 'Place LLMs inside AI, explain next-token prediction in plain language, and recognise what a language model can and cannot know.',
    brief: 'AI, machine learning, deep learning and NLP, the language-model idea, context windows, grounding, sampling and the LLM ecosystem.',
    topics: [
      t('AI, machine learning, deep learning, NLP and LLMs', 'Artificial intelligence is the goal of machines doing tasks that need intelligence. Machine learning reaches that goal by fitting patterns from data instead of following hand-written rules. Deep learning is machine learning with many-layer neural networks, and natural language processing is the part that works on text. A large language model is a deep network trained on a very large text corpus to predict the next token.', {
        simple: 'AI sabse bada box hai. ML usme data se seekhne ka tarika hai. Deep learning ML ke andar neural networks hai. NLP text ko samajhne ka field hai, aur LLM ek bada NLP model hai jo next token predict karta hai.',
        pro: 'Treat the terms as nested scopes, not synonyms: AI is the problem class, ML is a solution family, deep learning is one model family inside it, NLP is one application domain, and an LLM is a pretrained autoregressive model used for language tasks.',
        code: `def is_spam(text):
    return "prize" in text.lower()

for message in ["Win a prize now", "Meeting at 4pm"]:
    print(message, "->", is_spam(message))`,
        output: `Win a prize now -> True
Meeting at 4pm -> False`,
        realWorld: 'This hand-written rule is classical programming. A spam classifier learns the same decision from labelled examples, and an LLM can classify without task-specific training because it already learned language.',
        mistakes: ['Using AI, ML and LLM as if they were the same thing', 'Assuming a bigger model is always the right tool'],
        revision: ['AI ⊃ ML ⊃ deep learning', 'NLP is a domain, an LLM is a model', 'Rules encode behaviour; models learn it'],
      }),
      t('Next-token prediction is the whole trick', 'A language model assigns a probability to every token in its vocabulary given the tokens before it. Training adjusts the weights so the observed next token becomes more likely. Generation repeats the step: pick a token, append it, predict again. Fluency, translation and question answering are emergent consequences of doing this well at scale.', {
        pro: 'The model factorises a sequence as the product of conditional next-token distributions. That single objective explains both the strength (any text task can be phrased as continuation) and the weakness (the model optimises plausibility, not truth).',
        code: `from collections import Counter

text = "the cat sat on the mat the cat ran"
words = text.split()
counts = Counter(zip(words, words[1:]))
print(counts[("the", "cat")])
print(counts.most_common(1)[0][0])`,
        output: `2
('the', 'cat')`,
        visual: 'prompt tokens → model → probability per token → sample one → append → repeat\n"the cat" → {sat: 0.4, ran: 0.2, …} → "sat" → "the cat sat"',
        mistakes: ['Thinking the model stores a sentence database', 'Expecting a probability distribution to be a fact'],
        revision: ['One objective: p(next token | previous tokens)', 'Generation is repeated prediction', 'Plausible is not the same as true'],
      }),
      t('Context windows and token budgets', 'The context window is the maximum number of tokens the model can attend to at once: prompt plus conversation history plus the answer. A larger window costs more memory and money, and attention over very long contexts is slower. Budget the window before writing a prompt so the answer is not silently truncated.', {
        code: `page_tokens = 500
context = 8192
print(context // page_tokens)
print(context % page_tokens)`,
        output: `16
192`,
        realWorld: 'A document assistant that stuffs a 200-page PDF into an 8K window either fails or drops most of the document; retrieval selects the few pages that fit.',
        mistakes: ['Counting characters as tokens', 'Forgetting that the output tokens share the same budget'],
        revision: ['Window = input + output', 'Tokens are not words', 'Retrieval exists because windows are finite'],
      }),
      t('Grounding, hallucination and the limits of an LLM', 'An LLM has no built-in database lookup. Its knowledge is compressed into weights with a training cut-off, so it can be fluent, out of date and confidently wrong in the same sentence. Grounding means supplying the facts in the prompt and asking the model to answer only from them; it reduces hallucination but does not prove correctness.', {
        pro: 'Hallucination is a calibration and objective problem, not a moral one: the model is rewarded for likely continuations. Production systems add retrieval, citations, refusal rules and output checks rather than trusting the model to police itself.',
        code: `context = "Refunds are allowed within 30 days of purchase."
answer = "Refunds are allowed within 30 days."
answer_words = set(answer.lower().split())
support = len(answer_words & set(context.lower().split())) / len(answer_words)
print(round(support, 2))`,
        output: '0.83',
        realWorld: 'A support bot that says "30 days" when the policy says 14 is a business risk; retrieving the policy and quoting it is the fix.',
        mistakes: ['Asking for a citation the model cannot produce', 'Treating a confident tone as evidence'],
        revision: ['Weights are not a live database', 'Grounding needs retrieved text', 'Check claims against sources'],
      }),
      t('Why the same prompt gives different answers', 'Generation samples from a probability distribution unless temperature is zero. Temperature divides the logits before softmax: below 1 sharpens the distribution, above 1 flattens it. Top-p keeps the smallest set of tokens whose probabilities sum to p. Determinism also depends on the provider and hardware.', {
        code: `import math

logits = [2.0, 1.0, 0.0]
t = 0.5
scaled = [z / t for z in logits]
exps = [math.exp(z) for z in scaled]
total = sum(exps)
print([round(e / total, 3) for e in exps])`,
        output: '[0.867, 0.117, 0.016]',
        mistakes: ['Using temperature 0 and expecting bit-identical output everywhere', 'Raising temperature to make a model more accurate'],
        revision: ['Temperature reshapes probabilities', 'Lower = focused, higher = diverse', 'Sampling explains run-to-run variation'],
      }),
    ],
    interview: [
      q('What is the difference between AI, machine learning and an LLM?', 'AI is the broad goal, machine learning is a data-driven way to reach it, and an LLM is one kind of machine-learning model: a large neural network trained to predict the next token.'),
      q('Why can an LLM answer a question it was never explicitly trained on?', 'It learned general language patterns and task formats during pretraining. A new question is a new continuation, so the model can compose familiar patterns instead of needing a memorised answer.'),
      q('What is a context window, and why does it cost money?', 'It is the maximum number of tokens the model can read and write in one call. Attention and memory grow with sequence length, so providers price input and output tokens separately.'),
      q('How would you reduce hallucination in a document assistant?', 'Retrieve the relevant passages, instruct the model to answer only from them, ask for citations, refuse when the context is insufficient, and validate the output against the sources.'),
    ],
    coding: [
      c('Estimate a token budget',
        'Approximate tokens as one per four characters, rounding up, and print the estimate for the sentence.',
        `text = "Language models predict the next token from context."
# TODO: print the estimated token count
`,
        `text = "Language models predict the next token from context."
tokens = -(-len(text) // 4)
print(tokens)`,
        '13',
        'Integer ceiling without importing math: -(-a // b).'),
      c('Most frequent next word',
        'Count adjacent word pairs and print the most common pair once.',
        `from collections import Counter

text = "ai ml ai dl ai"
# TODO: print the most common adjacent pair
`,
        `from collections import Counter

text = "ai ml ai dl ai"
counts = Counter(zip(text.split(), text.split()[1:]))
print(counts.most_common(1)[0][0])`,
        "('ai', 'ml')",
        'zip(words, words[1:]) pairs each word with the next one.'),
      c('Temperature-scaled distribution',
        'Turn logits [1, 1, 1] into probabilities with temperature 2 and print them rounded to three decimals.',
        `import math

logits = [1.0, 1.0, 1.0]
temperature = 2.0
# TODO: print the scaled distribution
`,
        `import math

logits = [1.0, 1.0, 1.0]
temperature = 2.0
exps = [math.exp(z / temperature) for z in logits]
print([round(e / sum(exps), 3) for e in exps])`,
        '[0.333, 0.333, 0.333]',
        'Equal logits give a uniform distribution at any temperature.'),
    ],
    logic: [
      q('A 4096-token window holds how many full 500-token pages, and how many tokens remain?', 'Eight pages (4000 tokens) and 96 tokens remain. The remainder is not enough for a ninth page.'),
      q('Two prompts differ only in temperature: 0.2 versus 1.5. Which is more likely to repeat itself across runs?', 'The 0.2 run. A sharper distribution concentrates probability on a few tokens, so sampling changes less.'),
      q('A model answers a policy question fluently but with the wrong refund period. Is that a bug in the tokenizer?', 'No. Tokenisation only decides how text is split. The wrong fact comes from the weights or missing context, so the fix is grounding, retrieval or a corrected source.'),
    ],
    debug: [
      d('The rule that forgot case',
        `def is_spam(text):
    return "prize" in text

print(is_spam("WIN A PRIZE"))`,
        'The function prints False because the rule is case-sensitive.',
        `def is_spam(text):
    return "prize" in text.lower()

print(is_spam("WIN A PRIZE"))`),
      d('The page count that drops the remainder',
        `tokens = 8192
page = 500
print(tokens // page)`,
        'It prints 16 pages and silently loses the last 192 tokens.',
        `import math

tokens = 8192
page = 500
print(math.ceil(tokens / page))`),
      d('Probabilities that do not sum to one',
        `import math

logits = [2.0, 1.0]
probs = [math.exp(z) for z in logits]
print(probs)`,
        'The values are unnormalised exponentiated logits, not probabilities.',
        `import math

logits = [2.0, 1.0]
exps = [math.exp(z) for z in logits]
probs = [e / sum(exps) for e in exps]
print([round(p, 3) for p in probs])`),
    ],
    practice: [
      { title: 'Count unique tokens', task: 'Print how many distinct words are in the sentence.', solution: `text = "the model reads the prompt and the context"
print(len(set(text.split())))`, expected: '6' },
      { title: 'Context remainder', task: 'For a 2048-token window and 300-token chunks, print the chunk count and the leftover tokens.', solution: `print(2048 // 300, 2048 % 300)`, expected: '6 248' },
      { title: 'Normalise two logits', task: 'Print the softmax of [0, 0] rounded to two decimals.', solution: `import math
exps = [math.exp(0), math.exp(0)]
print([round(e / sum(exps), 2) for e in exps])`, expected: '[0.5, 0.5]' },
    ],
    mini: {
      title: 'Prompt budget calculator',
      brief: 'Write a function that accepts a system prompt, a user prompt and a reserved answer length, then reports whether the request fits an 8192-token window.',
      steps: ['Estimate tokens with one token per four characters, rounding up.', 'Add system, user and reserved answer tokens.', 'Print the total, the remaining budget and a clear fits/overflows message.', 'Test one request that fits and one that does not.'],
    },
    lab: {
      title: 'Model capability brief',
      brief: 'Produce a one-page engineering brief for a support assistant that separates what the model knows, what must be retrieved and what must be refused.',
      milestones: ['List three questions answerable from model knowledge alone.', 'List three that require retrieved policy text.', 'Define the refusal message for missing context.', 'Estimate input and output token budgets for one conversation.'],
    },
    defense: [
      q('A stakeholder asks why the assistant cannot simply remember the whole knowledge base. What do you say?', 'The model reads only the tokens in its context window, and weights are compressed patterns rather than a searchable store. A retrieval layer selects the relevant passages per question, which also keeps cost and latency bounded.'),
      q('How do you explain temperature to a non-technical product owner?', 'It controls how adventurous the next-word choice is. Low temperature picks the safest likely word; high temperature considers less likely words, which can feel creative or unstable.'),
    ],
    checkpoint: [
      m('Which statement is correct?', ['An LLM is a deep-learning model trained to predict the next token', 'An LLM is a database of sentences', 'An LLM is a rule engine written by engineers'], 'An LLM is a deep-learning model trained to predict the next token', 'Next-token prediction is the training objective; stored sentences are not.'),
      m('What does the context window limit?', ['The tokens the model can attend to in one call', 'The number of users who can sign in', 'The size of the training dataset'], 'The tokens the model can attend to in one call', 'Prompt, history and answer all share the window.'),
      m('What usually reduces hallucination most directly?', ['Grounding the answer in retrieved source text', 'Increasing temperature', 'Using a longer prompt with no sources'], 'Grounding the answer in retrieved source text', 'A supplied, checkable source is stronger evidence than model memory.'),
      m('What does temperature below 1 do?', ['Sharpens the next-token distribution', 'Flattens the distribution', 'Changes the tokenizer vocabulary'], 'Sharpens the next-token distribution', 'Dividing logits by a number below 1 increases their spread before softmax.'),
    ],
  },
  {
    id: 'llm02',
    no: 2,
    phase: 'Level 1 · LLM Foundations',
    phaseNo: 1,
    title: 'Python and Mathematics for LLMs',
    level: 'beginner',
    hours: 14,
    goal: 'Write the Python and reason with the vectors, probabilities and gradients that every LLM explanation depends on.',
    brief: 'Functions and classes, NumPy shapes, matrix multiplication, softmax, probability, gradients, gradient descent and summary statistics.',
    topics: [
      t('Functions and classes for a text pipeline', 'An LLM application is a pipeline of small functions: clean, tokenize, batch, score. A class is useful when state must travel with behaviour, such as a tokenizer that owns its vocabulary. Keep each step pure so it can be tested without a network or a model.', {
        code: `def stats(text):
    words = text.split()
    return len(words), sum(len(w) for w in words) / len(words)

print(stats("llm agents reason with tools"))`,
        output: '(5, 4.8)',
        mistakes: ['Mutating a shared list inside a helper', 'Hiding a network call inside a pure-looking function'],
        revision: ['Pure functions compose', 'A class owns state, not globals'],
      }),
      t('Vectors, matrices and a linear layer', 'A vector is an ordered list of numbers. A matrix maps one vector space to another. A dense layer computes XW + b, and the shapes must agree: (batch, in) times (in, out) gives (batch, out). Nearly every transformer operation lowers to this pattern.', {
        code: `import numpy as np

X = np.array([[1.0, 2.0]])
W = np.array([[0.5], [1.5]])
print((X @ W).tolist())`,
        output: '[[3.5]]',
        visual: 'X (1×2)  @  W (2×1)  =  out (1×1)\ninner dimensions agree at 2',
        mistakes: ['Multiplying element-wise with * instead of @', 'Forgetting the bias broadcasts across the batch'],
        revision: ['Inner dimensions must match', 'Output shape is (batch, out)'],
      }),
      t('Probability, softmax and cross-entropy', 'A language model outputs one logit per vocabulary token. Softmax turns logits into a probability distribution; cross-entropy measures how much probability the model gave to the correct next token. Minimising cross-entropy is exactly what next-token training does.', {
        code: `import numpy as np

z = np.array([0.0, 0.0, 0.0])
p = np.exp(z) / np.exp(z).sum()
print(np.round(p, 3).tolist())`,
        output: '[0.333, 0.333, 0.333]',
        realWorld: 'A model that gives the right token 0.9 probability has a cross-entropy near 0.11; one that gives it 0.1 has one near 2.3.',
        mistakes: ['Calling logits probabilities', 'Computing exp without subtracting the maximum'],
        revision: ['Softmax normalises logits', 'Cross-entropy punishes confident mistakes'],
      }),
      t('Derivatives and gradient descent', 'A derivative is a local slope. A gradient collects the partial derivatives for every parameter and points uphill. Training steps in the opposite direction: θ ← θ − learning_rate × gradient. The learning rate decides whether the step converges, crawls or explodes.', {
        code: `x = 0.0
for _ in range(3):
    x = x - 0.2 * 2 * (x - 3)
    print(round(x, 2))`,
        output: `1.2
1.92
2.35`,
        pro: 'For f(x) = (x − 3)² the gradient is 2(x − 3). Each step moves x toward the minimum at 3; the residual shrinks by 40% per step because 1 − 0.2·2 = 0.6.',
        mistakes: ['Stepping in the direction of the gradient', 'Using a learning rate so large the loss diverges'],
        revision: ['Gradient points uphill', 'Training steps downhill', 'Learning rate controls step size'],
      }),
      t('Summary statistics for token data', 'Mean, variance and percentiles describe a corpus before a single weight is trained. Token-length outliers decide truncation, a long tail decides vocabulary size, and duplicate rates decide deduplication effort. These are cheap measurements that prevent expensive surprises.', {
        code: `lengths = [3, 6, 6, 4, 5]
mean = sum(lengths) / len(lengths)
var = sum((n - mean) ** 2 for n in lengths) / len(lengths)
print(mean, round(var, 2))`,
        output: '4.8 1.36',
        realWorld: 'A batch pads every sequence to the longest one, so one 8K-token document can waste most of the memory in a batch of short prompts.',
        mistakes: ['Reporting only the mean and hiding a long tail', 'Padding every batch to the global maximum length'],
        revision: ['Inspect percentiles, not just the mean', 'Variance explains batch-size surprises'],
      }),
    ],
    interview: [
      q('Why is matrix multiplication the core operation of a transformer?', 'Every projection, attention score and feed-forward layer is a learned linear map over a batch. GPUs are fast at exactly that operation, which is why transformer scale became practical.'),
      q('What does softmax do, and why subtract the maximum logit?', 'Softmax exponentiates logits and divides by their sum, producing probabilities. Subtracting the maximum leaves the ratios unchanged and prevents overflow in exp.'),
      q('Explain gradient descent in one sentence.', 'Repeatedly move each parameter a small step opposite its gradient so the loss decreases.'),
      q('Why inspect a token-length distribution before training?', 'It determines truncation limits, padding waste and memory per batch. A long tail can dominate cost even when the mean looks small.'),
    ],
    coding: [
      c('Mean token length',
        'Print the mean word length of the sentence rounded to two decimals.',
        `text = "agents plan then act"
# TODO: print the mean length
`,
        `text = "agents plan then act"
words = text.split()
print(round(sum(len(w) for w in words) / len(words), 2))`,
        '4.25',
        'Sum the lengths and divide by the number of words.'),
      c('A two-feature dot product',
        'Compute the dot product of [1, 2] and [3, 4] with NumPy and print it as a float.',
        `import numpy as np

a = np.array([1, 2])
b = np.array([3, 4])
# TODO: print the dot product
`,
        `import numpy as np

a = np.array([1, 2])
b = np.array([3, 4])
print(float(a @ b))`,
        '11.0',
        '1×3 + 2×4 = 11.'),
      c('Variance of lengths',
        'Print the population variance of [2, 4, 6], rounded to two decimals.',
        `values = [2, 4, 6]
# TODO: compute the population variance
`,
        `values = [2, 4, 6]
mean = sum(values) / len(values)
variance = sum((v - mean) ** 2 for v in values) / len(values)
print(round(variance, 2))`,
        '2.67',
        'Population variance divides by n, not n−1.'),
    ],
    logic: [
      q('A (4, 3) batch is multiplied by W of shape (3, 8). What is the output shape?', '(4, 8). The inner dimension 3 agrees and the output takes the batch and the new feature count.'),
      q('Logits [0, 0, 0, 0] go through softmax. What is each probability?', '0.25. Equal logits produce a uniform distribution over the four tokens.'),
      q('A gradient step uses a learning rate of 2.0 on f(x) = x² starting at x=1. Where does x land?', 'x = 1 − 2·2 = −3. The step overshoots the minimum and the loss grows, which is divergence.'),
    ],
    debug: [
      d('The element-wise layer',
        `import numpy as np

X = np.array([[1.0, 2.0]])
W = np.array([[0.5], [1.5]])
print((X * W).tolist())`,
        'The shapes cannot be broadcast, and even when they can, * is not a linear layer.',
        `import numpy as np

X = np.array([[1.0, 2.0]])
W = np.array([[0.5], [1.5]])
print((X @ W).tolist())`),
      d('The softmax that overflows',
        `import numpy as np

z = np.array([1000.0, 1001.0])
p = np.exp(z) / np.exp(z).sum()
print(p)`,
        'exp(1000) overflows to infinity and the result becomes NaN.',
        `import numpy as np

z = np.array([1000.0, 1001.0])
e = np.exp(z - z.max())
p = e / e.sum()
print(np.round(p, 3).tolist())`),
      d('The mean divided by the wrong count',
        `words = ["a", "bb", "ccc"]
print(sum(len(w) for w in words) / len(words) - 1)`,
        'Subtracting one after the division is not a corrected mean; it silently reports 1.0.',
        `words = ["a", "bb", "ccc"]
print(round(sum(len(w) for w in words) / len(words), 2))`),
    ],
    practice: [
      { title: 'Scale a vector', task: 'Print [1, 2, 3] multiplied by 2 as a list.', solution: `print([x * 2 for x in [1, 2, 3]])`, expected: '[2, 4, 6]' },
      { title: 'Cross-entropy of one prediction', task: 'For true-class probability 0.8, print the cross-entropy rounded to three decimals.', solution: `import math
print(round(-math.log(0.8), 3))`, expected: '0.223' },
      { title: 'Gradient of a square', task: 'For f(x) = x², print the gradient at x=3.', solution: `x = 3
print(2 * x)`, expected: '6' },
    ],
    mini: {
      title: 'A text statistics module',
      brief: 'Build a small Python module that reports word count, mean length, longest token and the ten most common words for any text.',
      steps: ['Write one function per statistic, each accepting raw text.', 'Use Counter for the frequency table.', 'Print a compact report with labels.', 'Run it on a paragraph of documentation.'],
    },
    lab: {
      title: 'NumPy transformer primitive',
      brief: 'Implement softmax and a scaled dot-product score matrix with shape assertions and a stable max-subtraction.',
      milestones: ['Implement a numerically stable softmax along the last axis.', 'Compute QKᵀ / sqrt(d) for a small batch.', 'Assert the output shapes and that each row sums to 1 after softmax.', 'Print the attention weights for a three-token example.'],
    },
    defense: [
      q('Why does a transformer need a bias vector as well as a weight matrix?', 'The matrix maps the input space, but without a bias every output is forced through the origin. The bias shifts each output unit independently, which lets the layer represent affine maps rather than only linear ones.'),
      q('How do you justify a learning-rate choice in an interview?', 'Start from the optimizer and model size, run a short sweep on a validation split, and inspect loss curves: divergence means too high, flat progress means too low. Report the schedule and the evidence, not just a number.'),
    ],
    checkpoint: [
      m('What shape must W have for X of shape (32, 128) to produce 256 outputs?', ['(128, 256)', '(256, 128)', '(32, 256)'], '(128, 256)', 'The input feature dimension comes first and the output dimension second.'),
      m('Softmax is applied to…', ['Logits, producing a probability distribution', 'Token ids, producing embeddings', 'Gradients, producing weights'], 'Logits, producing a probability distribution', 'It normalises scores over the vocabulary axis.'),
      m('Gradient descent updates parameters…', ['Opposite the gradient', 'Along the gradient', 'Without using the gradient'], 'Opposite the gradient', 'The gradient points uphill, so the negative direction reduces the loss.'),
      m('Why subtract the maximum logit before exp?', ['To avoid numerical overflow without changing the ratios', 'To make the model faster', 'To change the prediction'], 'To avoid numerical overflow without changing the ratios', 'Softmax is invariant to a constant shift.'),
    ],
  },
  {
    id: 'llm03',
    no: 3,
    phase: 'Level 1 · LLM Foundations',
    phaseNo: 1,
    title: 'Natural Language Processing Foundations',
    level: 'beginner',
    hours: 12,
    goal: 'Clean and represent text with the classical NLP pipeline, and explain what modern LLMs replaced and what they still rely on.',
    brief: 'Preprocessing, stop words, stemming and lemmatization, POS tagging, NER, bag of words, TF-IDF, n-grams and the limits of classical NLP.',
    topics: [
      t('Preprocessing and sentence segmentation', 'Raw text carries case, punctuation, HTML and inconsistent whitespace. Normalisation lowers the noise before any model sees it. Sentence segmentation splits a document into units small enough to embed or retrieve, and it is harder than splitting on periods because of abbreviations and decimals.', {
        code: `import re

text = "LLMs, are trained on text!"
words = re.findall(r"[a-z]+", text.lower())
print(words)`,
        output: `['llms', 'are', 'trained', 'on', 'text']`,
        realWorld: 'A retrieval pipeline that splits on every period turns "Dr. Rao" into two fragments and produces a useless chunk.',
        mistakes: ['Lowercasing before removing case-sensitive identifiers', 'Splitting sentences with text.split(". ") everywhere'],
        revision: ['Normalise consistently', 'Sentence boundaries need rules, not one character'],
      }),
      t('Tokenization and stop words', 'Tokenization splits text into units. Stop words are frequent words that carry little topical signal in classical retrieval, so many pipelines remove them. The trade-off is real: "not good" and "good" become the same bag, which is why modern models keep function words and learn their effect.', {
        code: `tokens = "the model learns from the data".split()
stop = {"the", "from"}
print([t for t in tokens if t not in stop])`,
        output: `['model', 'learns', 'data']`,
        mistakes: ['Removing negation as a stop word', 'Assuming every language has the same stop-word list'],
        revision: ['Stop words trade signal for size', 'Negation must survive'],
      }),
      t('Stemming and lemmatization', 'Stemming chops suffixes with rules and often produces non-words. Lemmatization uses a dictionary and part of speech to return a real base form. Both reduce vocabulary size; neither understands meaning, so "bank" as a river and as a financial institution stay identical.', {
        code: `words = ["training", "trained", "models"]
print([w[:-3] if w.endswith("ing") else w[:-2] if w.endswith("ed") else w for w in words])`,
        output: `['train', 'train', 'models']`,
        pro: 'The naive rule above is a stemmer: it never checks that "train" is a word. A lemmatizer would use the POS tag and a lexicon, so "better" can become "good".',
        mistakes: ['Treating a stem as a readable word', 'Stemming before named-entity recognition'],
        revision: ['Stemming is rule-based', 'Lemmatization is dictionary and POS aware'],
      }),
      t('Bag of words, TF-IDF and n-grams', 'Bag of words counts terms and discards order. TF-IDF weights a term by how often it appears in a document and how rare it is across the corpus, so common words stop dominating. N-grams keep short sequences, recovering some order at the cost of a much larger feature space.', {
        code: `import math

docs = [["cat", "sat"], ["dog", "sat"]]
df = {w: sum(w in d for d in docs) for w in ["cat", "dog", "sat"]}
idf = {w: round(math.log(2 / n) + 1, 2) for w, n in df.items()}
print([idf[w] for w in ["cat", "dog", "sat"]])`,
        output: '[1.69, 1.69, 1.0]',
        realWorld: 'TF-IDF is still a strong baseline for keyword search and a cheap first-stage retriever beside embeddings.',
        mistakes: ['Ignoring document length', 'Using raw counts when a rare term is the signal'],
        revision: ['TF-IDF = term frequency × inverse document frequency', 'N-grams restore local order'],
      }),
      t('POS tagging, NER and classical limits', 'Part-of-speech tagging labels grammatical roles; named-entity recognition finds people, organisations, places and dates. These tasks still matter in pipelines that must extract structured fields. Their limitation is that every task needs its own labels and model, while an LLM can attempt all of them zero-shot from a prompt.', {
        code: `text = "Sundar Pichai visited London"
orgs = {"Sundar Pichai"}
places = {"London"}
for name in orgs:
    if name in text:
        print(name, "ORG")
for name in places:
    if name in text:
        print(name, "GPE")`,
        output: `Sundar Pichai ORG
London GPE`,
        mistakes: ['Assuming capitalisation alone is a reliable entity rule', 'Comparing a classical model with an untuned prompt unfairly'],
        revision: ['NER is span classification', 'LLMs generalise, classical models are cheaper and narrower'],
      }),
    ],
    interview: [
      q('When would you still choose TF-IDF over an embedding retriever?', 'When the corpus is small, exact keyword matches matter, latency and cost must be minimal, or you need a transparent baseline. Hybrid search often combines both.'),
      q('Why is removing stop words risky for sentiment analysis?', 'Negations and intensifiers are stop-word-like but flip or scale meaning. Removing "not" can turn a negative review into a positive bag of words.'),
      q('What is the difference between stemming and lemmatization?', 'Stemming applies suffix rules and may output a non-word; lemmatization uses vocabulary and part of speech to return a valid base form.'),
      q('What information does a bag-of-words representation lose?', 'Word order, syntax and long-range dependencies. "Dog bites man" and "man bites dog" have the same bag.'),
    ],
    coding: [
      c('Remove stop words',
        'Print the tokens of the sentence without the words in the stop set.',
        `tokens = "the cat sat on the mat".split()
stop = {"the", "on"}
# TODO: print the filtered tokens
`,
        `tokens = "the cat sat on the mat".split()
stop = {"the", "on"}
print([t for t in tokens if t not in stop])`,
        "['cat', 'sat', 'mat']",
        'Keep the original order with a comprehension.'),
      c('Bigram counts',
        'Print the number of distinct adjacent pairs in the sentence.',
        `words = "a b a b a".split()
# TODO: print the number of distinct bigrams
`,
        `words = "a b a b a".split()
pairs = set(zip(words, words[1:]))
print(len(pairs))`,
        '2',
        'zip(words, words[1:]) gives every adjacent pair.'),
      c('Inverse document frequency',
        'For three documents where a term appears in one, print its smoothed IDF rounded to two decimals using log(3 / df).',
        `import math

df = 1
# TODO: print the IDF
`,
        `import math

df = 1
print(round(math.log(3 / df), 2))`,
        '1.1',
        'log(3) is about 1.0986.'),
    ],
    logic: [
      q('Documents: [["a", "b"], ["a"], ["c"]]. What is the document frequency of "a"?', 'Two: it appears in the first two documents. Counting total occurrences would wrongly give three.'),
      q('Why can a unigram model score "not good" and "good" similarly?', 'A unigram bag ignores order and negation, so it sees the same informative word "good" plus a low-weight function word.'),
      q('A stemmer maps "universe" and "university" to "univers". What breaks?', 'Distinct concepts collapse into one feature, so retrieval and classification lose the distinction.'),
    ],
    debug: [
      d('The sentence splitter that breaks decimals',
        `text = "The model scored 3.5 on the test. It passed."
print(text.split(". "))`,
        'The decimal point splits the first sentence into two fragments.',
        `import re

text = "The model scored 3.5 on the test. It passed."
print(re.split(r"(?<=[.!?])\\s+", text))`),
      d('Stop words that remove negation',
        `tokens = "not good at all".split()
stop = {"not", "at", "all"}
print([t for t in tokens if t not in stop])`,
        'The filtered text is just ["good"], which reverses the sentiment.',
        `tokens = "not good at all".split()
stop = {"at", "all"}
print([t for t in tokens if t not in stop])`),
      d('TF-IDF with division by zero',
        `import math

df = 0
print(math.log(3 / df))`,
        'A term with document frequency zero raises ZeroDivisionError; the term should not be in the vocabulary.',
        `import math

df = 1
print(round(math.log(3 / df), 2))`),
    ],
    practice: [
      { title: 'Lowercase tokens', task: 'Print the lowercase alphabetic tokens of "NLP, LLMs!" as a list.', solution: `import re
print(re.findall(r"[a-z]+", "NLP, LLMs!".lower()))`, expected: "['nlp', 'llms']" },
      { title: 'Unigram vocabulary size', task: 'Print the number of distinct words in "one two two three three three".', solution: `print(len(set("one two two three three three".split())))`, expected: '3' },
      { title: 'Term frequency', task: 'For "go go stop", print the frequency of "go" as a fraction of all tokens.', solution: `words = "go go stop".split()
print(round(words.count("go") / len(words), 2))`, expected: '0.67' },
    ],
    mini: {
      title: 'Classical text cleaner',
      brief: 'Build a reusable cleaner that normalises case, strips punctuation, removes a configurable stop list and returns tokens with optional bigrams.',
      steps: ['Write clean(text) as a pure function.', 'Add a stop_words argument with a safe default.', 'Add an optional bigrams flag.', 'Print the tokens and bigrams for two sample sentences.'],
    },
    lab: {
      title: 'Search baseline milestone',
      brief: 'Implement TF-IDF scoring over a small document set and rank documents for a query.',
      milestones: ['Tokenize and lowercase each document.', 'Compute document frequency and smoothed IDF.', 'Score each document by summed TF-IDF for the query terms.', 'Print the ranked titles and assert the exact match ranks first.'],
    },
    defense: [
      q('Why not use a classical pipeline for every text task in 2026?', 'Each task needs labels, training and maintenance, and classical models do not transfer across tasks. An LLM handles extraction, classification and generation from a prompt, at higher per-call cost. The engineering choice depends on volume, latency, privacy and accuracy.'),
      q('How would you explain TF-IDF to a product manager?', 'It scores a word by how often it appears in one document compared with how common it is everywhere. A word that is frequent here but rare overall is a strong signal for this document.'),
    ],
    checkpoint: [
      m('What does TF-IDF weight?', ['A term by local frequency and corpus rarity', 'A document by its length', 'A token by its embedding norm'], 'A term by local frequency and corpus rarity', 'Rare terms that appear locally carry more signal.'),
      m('Which representation keeps word order?', ['Bigrams', 'Bag of words', 'A set of stop words'], 'Bigrams', 'Adjacent pairs encode short local order.'),
      m('Why can removing "not" be harmful?', ['It reverses sentiment', 'It increases the vocabulary', 'It changes the tokenizer'], 'It reverses sentiment', 'Negation flips meaning rather than adding topic.'),
      m('What is lemmatization?', ['Returning a dictionary base form using part of speech', 'Truncating suffixes with fixed rules', 'Splitting text into sentences'], 'Returning a dictionary base form using part of speech', 'It produces a valid lemma, unlike a raw stem.'),
    ],
  },
  {
    id: 'llm04',
    no: 4,
    phase: 'Level 1 · LLM Foundations',
    phaseNo: 1,
    title: 'Tokenization and Language Representation',
    level: 'beginner',
    hours: 12,
    goal: 'Explain why text becomes tokens, how BPE, WordPiece and SentencePiece build a vocabulary, and how token counts drive cost and limits.',
    brief: 'Characters, words and subwords, BPE, WordPiece, SentencePiece, vocabulary and special tokens, token ids, context length and counting.',
    topics: [
      t('Words, characters and subwords', 'A tokenizer maps text to integers from a fixed vocabulary. Character tokenization has a tiny vocabulary but long sequences; word tokenization is short but fails on unseen words and typos. Subword tokenization sits between them and is the default for modern LLMs.', {
        code: `text = "token"
print(list(text))
print(len(text), len(text.split()))`,
        output: `['t', 'o', 'k', 'e', 'n']
5 1`,
        visual: 'character: 5 tokens, vocabulary ~100\nword:      1 token,  vocabulary ~1,000,000 and growing\nsubword:   1–3 tokens, vocabulary ~50,000 and generalises',
        mistakes: ['Assuming one word equals one token', 'Comparing token counts from two different tokenizers'],
        revision: ['Vocabulary size trades against sequence length', 'Subwords handle unseen words'],
      }),
      t('Byte Pair Encoding', 'BPE starts from characters or bytes and repeatedly merges the most frequent adjacent pair into a new symbol. The merge list is learned from the corpus and shipped with the tokenizer, so encoding a new text replays the merges. Because it begins from bytes, any string can be represented.', {
        code: `from collections import Counter

words = ["low", "lower", "lowest"]
pairs = Counter((w[i], w[i + 1]) for w in words for i in range(len(w) - 1))
print(pairs.most_common(1)[0])`,
        output: `(('l', 'o'), 3)`,
        pro: 'A real BPE trainer counts pairs across the corpus weighted by word frequency, merges the winner, rewrites every word with the new symbol, and repeats until the vocabulary reaches its target size. Ties are broken deterministically by the implementation.',
        mistakes: ['Thinking BPE merges are chosen by meaning', 'Forgetting that merge order is part of the tokenizer'],
        revision: ['Start from characters or bytes', 'Merge the most frequent pair', 'The merge list is learned once and reused'],
      }),
      t('WordPiece and SentencePiece', 'WordPiece scores candidate merges by likelihood rather than raw frequency and marks continuation pieces with a prefix such as ##. SentencePiece treats the input as a raw character stream, including spaces, so it does not need language-specific pre-tokenization and works well for languages without spaces.', {
        code: `vocab = {"un", "##happy"}
word = "unhappy"
pieces = []
i = 0
while i < len(word):
    for end in range(len(word), i, -1):
        part = word[i:end] if i == 0 else "##" + word[i:end]
        if part in vocab:
            pieces.append(part)
            i = end
            break
    else:
        pieces.append("[UNK]")
        break
print(pieces)`,
        output: `['un', '##happy']`,
        realWorld: 'BERT uses WordPiece; T5, ALBERT and many multilingual models use SentencePiece. The choice affects sequence length and how rare words are split.',
        mistakes: ['Mixing a tokenizer with a model trained on a different vocabulary', 'Assuming ## is part of the text'],
        revision: ['WordPiece is likelihood-based', 'SentencePiece works from raw text', 'Always use the model’s own tokenizer'],
      }),
      t('Vocabulary, special tokens and token ids', 'The vocabulary is a fixed mapping from token strings to integer ids. Special tokens carry control meaning: beginning and end of sequence, padding, unknown, and chat role markers. The model sees only ids, so the same word can be one token in one model and several in another.', {
        code: `vocab = {"[BOS]": 0, "hello": 1, "world": 2, "[EOS]": 3}
tokens = ["[BOS]", "hello", "world", "[EOS]"]
print([vocab[token] for token in tokens])`,
        output: '[0, 1, 2, 3]',
        mistakes: ['Hard-coding token ids that belong to one model', 'Forgetting to add an end-of-sequence token during training'],
        revision: ['Ids are model-specific', 'Special tokens control structure'],
      }),
      t('Context length, truncation and token counting', 'Every request has a maximum sequence length. Prompts longer than the window are truncated or rejected, and the answer shares the budget. Token counts are also the billing unit, so a cost estimate is a token estimate. Always count with the same tokenizer the model uses.', {
        code: `ids = [10, 11, 12, 13, 14]
window = 3
kept = ids[-window:]
print(kept, len(ids) - len(kept))`,
        output: `[12, 13, 14] 2`,
        realWorld: 'Keeping the last tokens preserves the most recent turn; keeping the first preserves the system prompt. A real chat app budgets both and summarises the middle.',
        mistakes: ['Estimating tokens from characters for a cost quote', 'Truncating the system prompt before the conversation'],
        revision: ['Window covers input and output', 'Count with the model tokenizer', 'Decide what to drop deliberately'],
      }),
    ],
    interview: [
      q('Why do LLMs use subword tokenization instead of words?', 'A word vocabulary cannot cover typos, names, code and morphology without growing without bound. Subwords keep the vocabulary fixed and represent unseen strings as a sequence of known pieces.'),
      q('What is the difference between BPE and WordPiece?', 'Both greedily build a vocabulary, but BPE merges the most frequent pair while WordPiece selects the merge that most improves the corpus likelihood. WordPiece also marks continuation pieces.'),
      q('Why must you use the model’s own tokenizer?', 'Token ids are indices into that model’s embedding table. A different tokenizer maps the same text to different ids, so the model reads nonsense.'),
      q('What happens when a prompt exceeds the context window?', 'The request is rejected or truncated depending on the API. Truncation must be deliberate because dropping the system prompt or the question changes behaviour.'),
    ],
    coding: [
      c('Character token count',
        'Print the number of characters and the number of whitespace-separated words in the text.',
        `text = "tokens are not words"
# TODO: print both counts
`,
        `text = "tokens are not words"
print(len(text), len(text.split()))`,
        '20 4',
        'len(text) includes spaces.'),
      c('Greedy longest match',
        'Split "lowest" with the vocabulary {low, est} and print the pieces.',
        `word = "lowest"
vocab = {"low", "est"}
pieces = []
i = 0
# TODO: greedily match and print the pieces
`,
        `word = "lowest"
vocab = {"low", "est"}
pieces = []
i = 0
while i < len(word):
    for end in range(len(word), i, -1):
        if word[i:end] in vocab:
            pieces.append(word[i:end])
            i = end
            break
    else:
        pieces.append("[UNK]")
        break
print(pieces)`,
        "['low', 'est']",
        'Try the longest candidate first, then shorten.'),
      c('Token id lookup',
        'Map the tokens [BOS, hi, EOS] through the vocabulary and print the ids.',
        `vocab = {"[BOS]": 1, "hi": 7, "[EOS]": 2}
tokens = ["[BOS]", "hi", "[EOS]"]
# TODO: print the ids
`,
        `vocab = {"[BOS]": 1, "hi": 7, "[EOS]": 2}
tokens = ["[BOS]", "hi", "[EOS]"]
print([vocab[t] for t in tokens])`,
        '[1, 7, 2]',
        'A list comprehension keeps the order.'),
    ],
    logic: [
      q('A tokenizer splits "unbelievable" into un + believ + able. How many ids does the model receive for that word?', 'Three, plus any special tokens the template adds.'),
      q('Why can a 10,000-word English document exceed a 16K-token window?', 'Words split into more than one token on average, especially rare words, code and punctuation, so token count often exceeds word count.'),
      q('Two models both claim a 128K context window. Is their cost per document identical?', 'No. Tokenizers differ, so the same text can produce different token counts, and pricing per token can differ too.'),
    ],
    debug: [
      d('The tokenizer that drops spaces',
        `text = "a b"
print(list(text))`,
        'Character tokenization without a space symbol loses the word boundary needed to reconstruct the text.',
        `text = "a b"
print(text.encode("utf-8"))`),
      d('The id from another model',
        `ids = [101, 7592, 102]
print(ids)`,
        'The ids are BERT-specific; feeding them to a different model indexes unrelated embeddings.',
        `text = "hello"
ids = [ord(ch) for ch in text]
print(ids)`),
      d('Truncating the system prompt',
        `messages = [{"role": "system", "content": "be brief"}, {"role": "user", "content": "explain RAG"}]
kept = messages[-1:]
print(kept)`,
        'Keeping only the last message silently discards the system instruction.',
        `messages = [{"role": "system", "content": "be brief"}, {"role": "user", "content": "explain RAG"}]
system = [m for m in messages if m["role"] == "system"]
rest = [m for m in messages if m["role"] != "system"]
print(system + rest[-1:])`),
    ],
    practice: [
      { title: 'Vocabulary size', task: 'Print the vocabulary size for the mapping {a:0, b:1, c:2}.', solution: `vocab = {"a": 0, "b": 1, "c": 2}
print(len(vocab))`, expected: '3' },
      { title: 'Escape a special token', task: 'Print the list of tokens for "[EOS] is special" after lowercasing and splitting.', solution: `print("[EOS] is special".lower().split())`, expected: "['[eos]', 'is', 'special']" },
      { title: 'Budget check', task: 'For 1200 prompt tokens, 300 reserved answer tokens and a 2048 window, print the remaining tokens.', solution: `print(2048 - 1200 - 300)`, expected: '548' },
    ],
    mini: {
      title: 'A tiny character tokenizer',
      brief: 'Build a tokenizer that maps characters to ids, encodes text, decodes ids and reports unknown characters.',
      steps: ['Build the vocabulary from the distinct characters of a training string.', 'Add an [UNK] token for unseen characters.', 'Implement encode and decode.', 'Round-trip two sentences and print both the ids and the decoded text.'],
    },
    lab: {
      title: 'Token cost report',
      brief: 'Compare character, word and a toy subword tokenizer on the same paragraph and produce a cost estimate at a per-million-token price.',
      milestones: ['Implement all three counters.', 'Print tokens and tokens-per-word for each.', 'Estimate input and output cost for a sample request.', 'Recommend which tokenizer setting a production app should use and why.'],
    },
    defense: [
      q('Why is a tokenizer part of the model, not a preprocessing detail you can swap?', 'The embedding table and the output layer are indexed by token id, and the model was trained on that exact segmentation. Swapping it changes the meaning of every id.'),
      q('How would you reduce cost for a high-volume summarisation service?', 'Measure real token counts per request, truncate or chunk deliberately, cache repeated summaries, cap output length, and choose a model whose quality clears the task at the lowest token price.'),
    ],
    checkpoint: [
      m('What does BPE merge?', ['The most frequent adjacent pair', 'The rarest character', 'A random pair of words'], 'The most frequent adjacent pair', 'Merging frequent pairs shortens common strings.'),
      m('Which tokenizer treats spaces as part of the input stream?', ['SentencePiece', 'WordPiece with ##', 'A whitespace splitter'], 'SentencePiece', 'It works from raw characters, including the space symbol.'),
      m('What do token ids index?', ['The model’s embedding table', 'The user’s account', 'The document sentence number'], 'The model’s embedding table', 'Ids must come from the same vocabulary the model was trained with.'),
      m('Why does the answer share the context budget?', ['Generated tokens extend the same sequence', 'The API counts only input', 'Answers are free'], 'Generated tokens extend the same sequence', 'Input plus output must fit the maximum sequence length.'),
    ],
  },
  {
    id: 'llm05',
    no: 5,
    phase: 'Level 1 · LLM Foundations',
    phaseNo: 1,
    title: 'Embeddings and Vector Representations',
    level: 'beginner',
    hours: 14,
    goal: 'Turn text into vectors, compare them with cosine similarity, and build semantic search that returns the right passage for a query.',
    brief: 'Word and sentence embeddings, vector spaces, Word2Vec and GloVe, contextual embeddings, cosine and Euclidean distance, normalisation and semantic search.',
    topics: [
      t('What an embedding is', 'An embedding is a dense vector learned so that similar meanings land near each other. Each dimension is not a human label; the geometry is what carries meaning. Embeddings turn text into numbers a vector database can index and a model can consume.', {
        simple: 'Embedding text ko numbers ki list bana deta hai. Similar meaning wale text ke vectors paas hote hain, isliye search similarity se hoti hai.',
        code: `import math

def cosine(a, b):
    dot = sum(x * y for x, y in zip(a, b))
    norm = math.sqrt(sum(x * x for x in a)) * math.sqrt(sum(y * y for y in b))
    return dot / norm

print(round(cosine([1, 0], [0.9, 0.1]), 2))
print(round(cosine([1, 0], [0, 1]), 2))`,
        output: `0.99
0.0`,
        mistakes: ['Reading a single dimension as a concept', 'Comparing vectors from two different embedding models'],
        revision: ['Meaning is geometric', 'Never mix embedding spaces'],
      }),
      t('Word2Vec, GloVe and contextual embeddings', 'Word2Vec learns vectors by predicting a word from its neighbours or neighbours from the word. GloVe factorises a global co-occurrence matrix. Both give one vector per word, so "bank" is a single point. Contextual models such as BERT produce a different vector for each occurrence, which is why they handle polysemy.', {
        code: `import numpy as np

words = np.array([[1.0, 0.0], [0.0, 1.0]])
sentence = words.mean(axis=0)
print(sentence.tolist())`,
        output: '[0.5, 0.5]',
        pro: 'A sentence embedding is often a pooled token embedding: mean, CLS token or a dedicated sentence-encoder head trained for retrieval. The pooling choice is part of the model contract.',
        mistakes: ['Averaging embeddings from different models', 'Assuming a sentence embedding is automatically good for retrieval'],
        revision: ['Static vectors: one per word', 'Contextual vectors: one per occurrence', 'Pooling defines a sentence vector'],
      }),
      t('Cosine similarity and Euclidean distance', 'Cosine compares direction and ignores magnitude; Euclidean distance compares absolute position. Embedding models are usually evaluated with cosine, and normalising vectors to unit length makes cosine a dot product. Magnitude can still carry confidence, so do not normalise blindly.', {
        code: `import math

a, b = [1, 0], [0, 1]
print(round(math.dist(a, b), 2))`,
        output: '1.41',
        mistakes: ['Comparing a normalised and an unnormalised index', 'Assuming a distance threshold transfers between models'],
        revision: ['Cosine = angle, Euclidean = position', 'Calibrate thresholds per model'],
      }),
      t('Semantic search and vector indexes', 'Semantic search embeds the query and every document, then returns the nearest document vectors. A brute-force scan is exact but linear; approximate indexes such as HNSW trade a little recall for speed. Metadata filters and hybrid keyword scores often matter as much as the embedding.', {
        code: `docs = {"cat": [1, 0], "dog": [0.9, 0.1], "car": [0, 1]}
query = [1, 0]
ranked = sorted(docs, key=lambda k: -sum(x * y for x, y in zip(query, docs[k])))
print(ranked)`,
        output: `['cat', 'dog', 'car']`,
        realWorld: 'A support search that only embeds questions misses exact error codes; adding a keyword score fixes it.',
        mistakes: ['Embedding the query with a different model than the documents', 'Ignoring chunk size and overlap'],
        revision: ['Embed once, search many times', 'Approximate indexes trade recall for speed'],
      }),
      t('Normalisation, dimensions and storage', 'Embedding dimension decides index size and search cost: 1536 floats per vector is about 6 KB in float32, so a million chunks is several gigabytes before index overhead. Normalisation, quantisation and smaller models reduce cost. Re-embedding everything is required if the model changes.', {
        code: `import numpy as np

v = np.array([3.0, 4.0])
unit = v / np.linalg.norm(v)
print(np.round(unit, 2).tolist())`,
        output: '[0.6, 0.8]',
        realWorld: 'A million 1536-dimensional float32 vectors occupy roughly 6 GB; int8 quantisation cuts that to about 1.5 GB with a small recall cost.',
        mistakes: ['Storing embeddings without the model name and version', 'Re-embedding only new documents after a model upgrade'],
        revision: ['Dimension drives storage', 'Record model and version with every vector'],
      }),
    ],
    interview: [
      q('What does cosine similarity measure?', 'The cosine of the angle between two vectors: 1 means the same direction, 0 orthogonal and −1 opposite. It ignores magnitude unless the vectors are normalised.'),
      q('Why can static word embeddings not handle polysemy?', 'They assign one vector per word type, so every occurrence of "bank" shares the same point. A contextual model produces a different vector per token.'),
      q('How do you choose a chunk size for semantic search?', 'Test against real queries: chunks must be large enough to contain a complete answer and small enough to stay specific. Overlap preserves boundary context at the cost of storage and duplicates.'),
      q('What is an approximate nearest-neighbour index?', 'A data structure such as HNSW that finds most of the true nearest neighbours much faster than a full scan, trading a measurable amount of recall for latency and memory.'),
    ],
    coding: [
      c('Cosine of identical vectors',
        'Print the cosine similarity of [1, 2] with itself, rounded to two decimals.',
        `import math

a = [1, 2]
# TODO: print the cosine similarity
`,
        `import math

a = [1, 2]
dot = sum(x * y for x, y in zip(a, a))
norm = math.sqrt(sum(x * x for x in a)) ** 2
print(round(dot / norm, 2))`,
        '1.0',
        'A vector always points in its own direction.'),
      c('Rank by dot product',
        'Rank the documents {a: [2, 0], b: [1, 1]} for query [1, 0] and print the titles.',
        `docs = {"a": [2, 0], "b": [1, 1]}
query = [1, 0]
# TODO: print the ranked titles
`,
        `docs = {"a": [2, 0], "b": [1, 1]}
query = [1, 0]
ranked = sorted(docs, key=lambda k: -sum(x * y for x, y in zip(query, docs[k])))
print(ranked)`,
        "['a', 'b']",
        'Sort by descending dot product.'),
      c('Unit vector',
        'Normalise [0, 5] and print it rounded to two decimals.',
        `import numpy as np

v = np.array([0.0, 5.0])
# TODO: print the unit vector
`,
        `import numpy as np

v = np.array([0.0, 5.0])
print(np.round(v / np.linalg.norm(v), 2).tolist())`,
        '[0.0, 1.0]',
        'Divide by the L2 norm.'),
    ],
    logic: [
      q('Two vectors point in the same direction but one is ten times longer. What is their cosine similarity?', '1.0. Cosine ignores magnitude; the Euclidean distance is large.'),
      q('A 768-dimension float32 embedding of one million chunks is about how many GB?', 'About 3 GB (768 × 4 bytes × 1,000,000 ≈ 3.07 GB), before index overhead.'),
      q('Why does re-embedding only new documents break a search index after a model upgrade?', 'Old and new vectors live in different spaces, so distances between them are meaningless. The whole corpus must be re-embedded with the new model.'),
    ],
    debug: [
      d('The mismatched embedding model',
        `query = [[1.0, 0.0]]
docs = [[0.0, 1.0]]
print(query[0] @ docs[0])`,
        'A dot product of zero looks like no relevance, but the two vectors may come from different models and cannot be compared at all.',
        `import numpy as np

query = np.array([1.0, 0.0])
docs = np.array([1.0, 0.0])
print(float(query @ docs))`),
      d('The unnormalised threshold',
        `import math

score = 12.0
print(score > 0.8)`,
        'A dot product is not a cosine; its scale depends on vector length, so a fixed 0.8 threshold is meaningless.',
        `import math

a, b = [3.0, 4.0], [3.0, 4.0]
cos = sum(x * y for x, y in zip(a, b)) / (math.dist([0, 0], a) * math.dist([0, 0], b))
print(round(cos, 2) > 0.8)`),
      d('The zero vector',
        `import numpy as np

v = np.array([0.0, 0.0])
print(v / np.linalg.norm(v))`,
        'The norm is zero, so the normalised vector is NaN.',
        `import numpy as np

v = np.array([0.0, 0.0])
print(np.zeros_like(v))`),
    ],
    practice: [
      { title: 'Dot product of two vectors', task: 'Print the dot product of [1, 2] and [2, 3].', solution: `print(sum(x * y for x, y in zip([1, 2], [2, 3])))`, expected: '8' },
      { title: 'L2 norm', task: 'Print the L2 norm of [3, 4] rounded to two decimals.', solution: `import math
print(round(math.hypot(3, 4), 2))`, expected: '5.0' },
      { title: 'Mean of three vectors', task: 'Print the mean of [[1, 0], [0, 1], [1, 1]] as a list.', solution: `import numpy as np
v = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])
print(v.mean(axis=0).tolist())`, expected: '[0.6666666666666666, 0.6666666666666666]' },
    ],
    mini: {
      title: 'Semantic similarity explorer',
      brief: 'Embed a small set of sentences with toy vectors and print the closest pair for each query.',
      steps: ['Store a list of (text, vector) records.', 'Implement cosine similarity without libraries.', 'Rank all records for a query vector.', 'Print the top two and their scores rounded to two decimals.'],
    },
    lab: {
      title: 'Retrieval quality milestone',
      brief: 'Build a mini search index over ten FAQ answers and measure recall@1 and recall@3 on five queries.',
      milestones: ['Prepare the documents with stable ids.', 'Implement brute-force cosine ranking.', 'Run the five queries and record the gold document id.', 'Print recall@1, recall@3 and the queries that failed.'],
    },
    defense: [
      q('How would you decide between a hosted embedding API and a local embedding model?', 'Compare quality on a labelled retrieval set, latency, per-token cost, privacy, availability and operational burden. A local model avoids sending data out but adds a deployment and an index that must be versioned with it.'),
      q('What would you monitor after deploying semantic search?', 'Click and success signals, zero-result and low-score rates, retrieval recall on a golden set, latency, index freshness, and the embedding model version attached to every vector.'),
    ],
    checkpoint: [
      m('Cosine similarity ignores…', ['Vector magnitude', 'Vector direction', 'The number of dimensions'], 'Vector magnitude', 'It compares angle only, which is why normalisation is common.'),
      m('Which model gives a different vector for "bank" in two sentences?', ['A contextual transformer', 'A static GloVe vector', 'A TF-IDF matrix'], 'A contextual transformer', 'Contextual embeddings depend on the surrounding tokens.'),
      m('What breaks if documents and queries use different embedding models?', ['Distances become meaningless', 'The corpus becomes larger', 'The tokenizer gets faster'], 'Distances become meaningless', 'Vector spaces are model-specific.'),
      m('What does an approximate index trade away?', ['A little recall for speed', 'All accuracy for storage', 'Tokenization for normalisation'], 'A little recall for speed', 'ANN finds most nearest neighbours, not always every exact one.'),
    ],
  },
];
