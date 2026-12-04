import { t, q, c, l, d, p, m } from './_shared.mjs';

export default {
  id: 'nlp13', no: 13, phase: 'Phase 3 · Deep Learning & Transformers', phaseNo: 3,
  title: 'Transformer Architecture', level: 'advanced', hours: 13,
  goal: 'Trace a token through a transformer block and choose the right model family for a task.',
  brief: 'Encoder/decoder blocks, self-attention, feed-forward layers, residuals, layer norm, causal masks and model families.',
  topics: [
    t('From recurrence to parallelism', 'The transformer removes recurrence and processes all tokens in parallel with attention. That makes large-corpus training efficient and lets the model capture long-range dependencies. The cost is quadratic attention and a need for positional information.', { simple: 'Transformer recurrence hata kar attention se sab tokens parallel process karta hai.', revision: ['No recurrence', 'Parallel training', 'Quadratic attention'], code: 'tokens = ["the", "cat", "sat"]\nprint([(i, j) for i in range(len(tokens)) for j in range(len(tokens))])' }),
    t('The encoder block', 'An encoder block applies self-attention, adds the residual input, normalises, applies a position-wise feed-forward network, adds that residual and normalises again. Stacking blocks builds contextual representations at the same sequence length.', { pro: 'Pre-norm and post-norm variants order residual and normalisation differently; both preserve a residual path.', revision: ['Attention then feed-forward', 'Residual plus normalisation'], code: 'x = [1.0, 2.0]\nattn = [0.5, 0.5]\nresidual = [a + b for a, b in zip(x, attn)]\nprint(residual)' }),
    t('The decoder and causal masking', 'A decoder adds masked self-attention so each position can only see earlier positions, plus cross-attention to the encoder. Causal masking makes autoregressive next-token training possible because the model cannot peek at the answer.', { simple: 'Decoder me causal mask hota hai, isliye current token future tokens ko nahi dekh sakta.', realWorld: 'GPT-style generation trains with causal masking.', revision: ['Causal mask hides the future', 'Cross-attention reads the source'], code: 'scores = [[1, 2, 3], [4, 5, 6], [7, 8, 9]]\nmasked = [[v if j <= i else None for j, v in enumerate(row)] for i, row in enumerate(scores)]\nprint(masked)' }),
    t('Feed-forward networks', 'Each block contains a position-wise feed-forward network, usually expanding the hidden dimension and applying a non-linearity. It adds capacity at each position; attention mixes information across positions, the FFN transforms it.', { pro: 'Two linear layers with GELU or ReLU in between; the intermediate dimension is often four times the hidden size.', revision: ['Position-wise MLP', 'Adds non-linear capacity'], code: 'import math\ndef gelu(x):\n    return 0.5 * x * (1 + math.tanh(math.sqrt(2/math.pi) * (x + 0.044715*x**3)))\nprint(round(gelu(1.0), 3))' }),
    t('Residual connections and layer normalisation', 'Residuals give gradients a short path and preserve information. Layer normalisation stabilises activations across features. Together they make deep stacks trainable; removing either usually causes instability or slow convergence.', { pro: 'Residuals address degradation and gradient flow; layer norm normalises per example across features, unlike batch norm.', revision: ['Residuals preserve signal', 'Layer norm stabilises'], code: 'x = [1.0, 2.0, 3.0]\nmean = sum(x) / len(x)\nvar = sum((v - mean) ** 2 for v in x) / len(x)\nprint([round((v - mean) / (var ** 0.5 + 1e-5), 3) for v in x])' }),
    t('Encoder-only, decoder-only and encoder-decoder', 'Encoder-only models such as BERT are strong for classification, extraction and retrieval. Decoder-only models such as GPT generate text autoregressively. Encoder-decoder models such as T5 handle translation and summarisation.', { simple: 'BERT encoder classification ke liye, GPT decoder generation ke liye, T5 encoder-decoder translation ke liye.', realWorld: 'A semantic search product uses an encoder; a chat product uses a decoder.', revision: ['Match the family to the task', 'Architecture shapes the objective'], code: 'tasks = {"classify": "encoder", "generate": "decoder", "translate": "encoder-decoder"}\nprint(tasks)' }),
    t('Training objectives and scale', 'Transformers are pretrained with masked language modelling, causal language modelling or span corruption, then adapted to a task. Scale improves capability but also cost, latency and energy. A smaller model with good data often wins in production.', { pro: 'Pretraining learns general representations; fine-tuning or prompting adapts them.', revision: ['Pretraining objective shapes behaviour', 'Scale is not the only lever'] }),
    t('Limitations of transformers', 'Transformers are data-hungry, expensive at long context, opaque and prone to hallucination when generating. They can memorise and reproduce bias and have no built-in factual database. Production design needs retrieval, constraints, evaluation and human fallback.', { realWorld: 'A summariser can invent a policy detail; retrieval plus citation checks reduce the risk.', revision: ['Fluency is not factuality', 'Design constraints around the model'] }),
  ],
  interview: [
    q('Why is the transformer more parallelisable than an RNN?', 'Attention computes all positions at once, while an RNN must process each step sequentially because the hidden state depends on the previous step.'),
    q('What does causal masking prevent?', 'It prevents a position from attending to future tokens during training, so the next-token objective cannot cheat by seeing the answer.'),
    q('Why are residual connections important in a deep transformer?', 'They provide a direct gradient path and preserve the input signal, making deep stacks trainable. A block learns a small adjustment rather than a full replacement.'),
    q('When would you choose an encoder-only model?', 'For classification, token tagging, extraction or embedding-based retrieval, where the whole input is available and the output is a label, span or vector.'),
    q('What are the main production costs of a transformer?', 'Inference memory and compute, latency, long-context quadratic attention, storage, and the evaluation and guardrail work needed for reliability.'),
  ],
  coding: [
    c('Apply a causal mask', 'Print the score matrix with future positions replaced by None.', 'scores = [[1, 2], [3, 4]]\nprint([[v if j <= i else None for j, v in enumerate(row)] for i, row in enumerate(scores)])'),
    c('Layer normalisation', 'Print the layer-normalised vector rounded to three decimals.', 'x = [1.0, 2.0, 3.0]\nm = sum(x)/len(x)\nv = sum((a-m)**2 for a in x)/len(x)\nprint([round((a-m)/(v**0.5+1e-5), 3) for a in x])'),
    c('Residual add', 'Print the element-wise sum of the input and the sublayer output.', 'x, sub = [1.0, 2.0], [0.5, -0.5]\nprint([a+b for a, b in zip(x, sub)])'),
    c('Feed-forward projection', 'Print the ReLU output of Wx plus b for the supplied values.', 'x = [1.0, 2.0]\nW = [[1.0, 0.0], [0.0, -1.0]]\nb = [0.5, 0.5]\nprint([max(0, sum(w*v for w, v in zip(row, x)) + bias) for row, bias in zip(W, b)])'),
    c('Count attention entries', 'Print the number of attention score entries for a batch of 2 sequences of length 8.', 'batch, n = 2, 8\nprint(batch * n * n)'),
  ],
  logic: [
    l('Why can a decoder not attend to future tokens during training?', 'The objective predicts the next token from previous tokens. If future tokens were visible, the model could copy the answer and learn nothing for generation.'),
    l('Why does removing residual connections make a deep transformer harder to train?', 'Gradients and activations must pass through every sublayer without a shortcut, increasing the chance of vanishing or exploding signals.'),
    l('Why is a 100-layer transformer not automatically better than a 12-layer one?', 'More layers add capacity but also optimisation difficulty, latency and data requirements. Useful depth depends on the task and training recipe.'),
  ],
  debug: [
    d('The causal mask uses the wrong comparison', 'scores = [[1, 2], [3, 4]]\nprint([[v if j >= i else None for j, v in enumerate(row)] for i, row in enumerate(scores)])', 'scores = [[1, 2], [3, 4]]\nprint([[v if j <= i else None for j, v in enumerate(row)] for i, row in enumerate(scores)])'),
    d('Layer norm divides by the raw variance', 'x = [1.0, 1.0]\nm = sum(x)/len(x)\nv = sum((a-m)**2 for a in x)/len(x)\nprint([(a-m)/v**0.5 for a in x])', 'x = [1.0, 1.0]\nm = sum(x)/len(x)\nv = sum((a-m)**2 for a in x)/len(x)\nprint([(a-m)/(v**0.5+1e-5) for a in x])'),
  ],
  practice: [
    p('Residual output', 'Print the residual sum of [0.5, 1.0] and [0.5, -1.0].', 'print([a+b for a, b in zip([0.5, 1.0], [0.5, -1.0])])'),
    p('Causal visible positions', 'Print the number of visible positions per row for a length-4 causal mask.', 'n = 4\nprint([i+1 for i in range(n)])'),
    p('Feed-forward dimension', 'Print the intermediate size for hidden size 768 and expansion factor 4.', 'print(768 * 4)'),
  ],
  mini: { title: 'Transformer block trace', brief: 'Trace one vector through a simplified block: attention, residual, norm, feed-forward, residual. Print the intermediate values and annotate where a causal mask would change the result.', steps: ['Define a two-token input.', 'Compute attention weights.', 'Apply residual and norm.', 'Apply the FFN and annotate the mask effect.'] },
  lab: { title: 'Project Lab: architecture choice memo', brief: 'Choose encoder-only, decoder-only or encoder-decoder for ticket routing, document QA and email drafting. Justify each with latency, data and output constraints.', milestones: ['Describe each product output.', 'Map the output to a family.', 'Compare cost and data needs.', 'Name one risk and fallback per choice.'] },
  defense: [
    { q: 'Why did you choose this transformer family?', answer: 'The output contract decides it: a label or span uses an encoder, generated text uses a decoder, and a source-to-target transformation uses an encoder-decoder. I then check latency, data and quality against a smaller baseline.', steps: ['Name the output', 'Map the family', 'Show the measured trade-off'] },
    { q: 'How would you reduce transformer latency?', answer: 'Measure sequence length, batch size, model size and decoding first. Then consider a smaller or distilled model, quantisation, caching, shorter contexts or a non-transformer baseline, validating quality after each change.', steps: ['Measure the bottleneck', 'Try the cheapest lever', 'Re-evaluate quality'] },
  ],
  checkpoint: [
    m('What replaces recurrence in a transformer?', ['Attention', 'Dropout', 'A database'], 'Attention', 'Self-attention mixes token information.'),
    m('What does a causal mask hide?', ['Past tokens', 'Future tokens', 'The vocabulary'], 'Future tokens', 'It prevents peeking during generation training.'),
    m('What does a residual connection do?', ['Removes the input', 'Preserves a direct signal path', 'Adds labels'], 'Preserves a direct signal path', 'It helps gradients and information flow.'),
    m('Which family is best for classification?', ['Encoder-only', 'Decoder-only', 'Encoder-decoder only'], 'Encoder-only', 'An encoder produces a contextual representation for a label.'),
    m('Which family generates text autoregressively?', ['Encoder-only', 'Decoder-only', 'A CNN'], 'Decoder-only', 'Causal language models generate token by token.'),
    m('What is a key production risk of a transformer?', ['It cannot process text', 'Cost and hallucination without guardrails', 'It has no parameters'], 'Cost and hallucination without guardrails', 'Fluency is not factuality.'),
  ],
};
