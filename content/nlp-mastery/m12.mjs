import { t, q, c, l, d, p, m } from './_shared.mjs';

export default {
  id: 'nlp12', no: 12, phase: 'Phase 3 · Deep Learning & Transformers', phaseNo: 3,
  title: 'Attention Mechanism', level: 'advanced', hours: 12,
  goal: 'Compute scaled dot-product attention and explain how multi-head self-attention builds context.',
  brief: 'Seq2seq bottlenecks, queries/keys/values, scaled dot-product attention, self-attention, multi-head attention and positional encoding.',
  topics: [
    t('Why attention exists', 'A seq2seq model compresses the source into one fixed vector, a bottleneck for long inputs. Attention lets the decoder look back at all encoder states and weight the relevant ones at each step. The weights are learned, not hand-coded.', { simple: 'Attention decoder ko source ke saare parts dekhne deta hai aur zaroori part par focus karta hai.', realWorld: 'Translating a long sentence no longer depends on one compressed vector.', revision: ['Attention removes the fixed-vector bottleneck', 'Weights are learned'], code: 'scores = [0.1, 0.7, 0.2]\nvalues = [1.0, 5.0, 2.0]\nprint(round(sum(s*v for s, v in zip(scores, values)), 2))' }),
    t('Encoder, decoder and context', 'The encoder produces a sequence of states; the decoder produces outputs one step at a time. At each step a context vector is a weighted sum of encoder states. The weights come from comparing the decoder state with each encoder state.', { pro: 'The context vector c_t = sum(alpha_ti * h_i) is recomputed per decoding step.', revision: ['Context is a weighted sum', 'Recomputed per step'], code: 'states = [[1, 0], [0, 1]]\nweights = [0.8, 0.2]\ncontext = [sum(w*s[i] for w, s in zip(weights, states)) for i in range(2)]\nprint(context)' }),
    t('Query, key and value', 'Attention compares a query with keys to produce scores, then uses the scores to weight values. In self-attention all three come from the same sequence through learned projections. The separation lets the model ask different questions of the same representation.', { simple: 'Query sawaal hai, key match karne ke liye, value wo information jo weighted sum me jaati hai.', revision: ['Q asks, K matches, V carries content', 'Projections are learned'], code: 'q, k, v = [1, 0], [1, 0], [10, 0]\nscore = sum(a*b for a, b in zip(q, k))\nprint(score * v[0])' }),
    t('Scaled dot-product attention', 'Scores are dot products of queries and keys, divided by the square root of the key dimension, then softmaxed. The result weights the values. Without scaling, large dimensions push softmax into saturated regions with tiny gradients.', { pro: 'Attention(Q,K,V) = softmax(QK^T / sqrt(d_k)) V; the scale controls logit variance.', realWorld: 'Every transformer layer uses this operation, scaled across heads and sequence length.', revision: ['Dot-product scores', 'Scale by sqrt(d_k)', 'Softmax then weighted sum'], code: 'import math\nq, keys = [1.0, 0.5], [[1.0, 0.0], [0.0, 1.0]]\nscores = [sum(a*b for a, b in zip(q, k)) / math.sqrt(2) for k in keys]\nweights = [math.exp(s) / sum(math.exp(x) for x in scores) for s in scores]\nprint([round(w, 3) for w in weights])' }),
    t('Self-attention', 'Self-attention lets each token attend to every other token in the same sequence, so the representation of a word can depend on its context. It has no recurrence, so it parallelises across positions, but cost grows quadratically with length.', { simple: 'Self-attention me har token baaki tokens ko dekhta hai, isliye context se meaning clear hota hai.', realWorld: 'A pronoun can attend to the noun it refers to.', revision: ['Tokens attend to tokens', 'Parallelisable but quadratic'], code: 'tokens = ["bank", "loan"]\nprint([(i, j) for i in range(len(tokens)) for j in range(len(tokens))])' }),
    t('Multi-head attention', 'Multiple heads run attention with different learned projections, then concatenate and project the results. Different heads can capture local syntax, long-distance coreference or positional patterns. Head specialisation is empirical, not guaranteed.', { pro: 'Each head has its own Q/K/V projection; outputs are concatenated and linearly mixed.', revision: ['Parallel heads with different projections', 'Concatenate and project'], code: 'heads = [[0.1, 0.9], [0.7, 0.3]]\nprint([sum(head) / len(head) for head in heads])\nprint(sum(sum(head) for head in heads))' }),
    t('Positional encoding', 'Attention alone is permutation-invariant: it does not know token order. Positional encodings add order information using fixed sinusoids, learned vectors or relative schemes. Without them, a reordered sentence looks like the same set of token relationships.', { simple: 'Attention ko word order nahi pata; positional encoding se order ki information add hoti hai.', revision: ['Attention is order-blind', 'Positions inject order'], code: 'import math\nfor pos in range(3):\n    print(pos, round(math.sin(pos), 3), round(math.cos(pos), 3))' }),
    t('Attention weights are not explanations', 'Attention weights show where a head allocated probability mass, not why a prediction was made. Multiple heads, residual paths and later layers interact. Use attention maps as an investigative aid, not as proof of reasoning or fairness.', { realWorld: 'A high attention weight on a word does not mean removing that word changes the output.', revision: ['Weights are one signal', 'Do not claim causal explanation'] }),
  ],
  interview: [
    q('Why divide attention scores by the square root of the key dimension?', 'The dot product grows with dimension, pushing softmax into a saturated range with tiny gradients. Scaling keeps variance roughly constant and training stable.'),
    q('What is the difference between self-attention and cross-attention?', 'Self-attention takes queries, keys and values from the same sequence. Cross-attention takes queries from the decoder and keys/values from the encoder.'),
    q('Why does self-attention need positional information?', 'The operation treats the sequence as a set. Without position signals, permuting tokens changes order but the attention relationships stay the same.'),
    q('What is the cost of self-attention in sequence length?', 'The score matrix is n by n, so time and memory grow quadratically. Long-context models use sparse, sliding-window or approximate attention.'),
    q('Can attention weights be used as explanations?', 'They are suggestive but not causal. Heads mix, residuals bypass attention, and weights do not show the counterfactual. Use ablation for causal claims.'),
  ],
  coding: [
    c('Dot-product score', 'Print the dot product of the query and key.', 'q, k = [1, 2], [3, 4]\nprint(sum(a*b for a, b in zip(q, k)))'),
    c('Scaled scores', 'Print each score divided by the square root of the key dimension.', 'import math\nq = [1.0, 2.0]\nkeys = [[1.0, 0.0], [0.0, 1.0]]\nprint([round(sum(a*b for a, b in zip(q, k)) / math.sqrt(2), 3) for k in keys])'),
    c('Softmax weights', 'Print the softmax of the supplied scores rounded to three decimals.', 'import math\nscores = [1.0, 2.0, 0.0]\ntotal = sum(math.exp(s) for s in scores)\nprint([round(math.exp(s)/total, 3) for s in scores])'),
    c('Context vector', 'Print the weighted sum of the values using the supplied attention weights.', 'weights = [0.2, 0.8]\nvalues = [[1.0, 0.0], [0.0, 2.0]]\nprint([round(sum(w*v[i] for w, v in zip(weights, values)), 2) for i in range(2)])'),
    c('Positional sine values', 'Print the sine positional encoding for positions 0 to 3.', 'import math\nprint([round(math.sin(pos), 3) for pos in range(4)])'),
  ],
  logic: [
    l('Why is attention permutation-invariant without positional encoding?', 'The score and weighted-sum operations only compare token vectors. Permuting the input permutes the outputs without changing the set of relationships, so order must be added explicitly.'),
    l('Why does a longer sequence cost more than linearly?', 'Each token attends to every other token, producing an n by n score matrix. Doubling the length roughly quadruples attention compute and memory.'),
    l('Why does one high attention weight not prove a token caused the prediction?', 'Other heads and residual paths also contribute, and the weight is a soft allocation. Removing the token and measuring the output is a stronger test.'),
  ],
  debug: [
    d('Attention weights do not sum to one', 'import math\nscores = [1.0, 2.0]\nprint([math.exp(s) for s in scores])', 'import math\nscores = [1.0, 2.0]\ntotal = sum(math.exp(s) for s in scores)\nprint([math.exp(s)/total for s in scores])'),
    d('The scale uses the query dimension', 'import math\nq, keys = [1.0, 2.0], [[1.0, 0.0]]\nprint([sum(a*b for a, b in zip(q, k)) / math.sqrt(len(q)) for k in keys])', 'import math\nq, keys = [1.0, 2.0], [[1.0, 0.0]]\nprint([sum(a*b for a, b in zip(q, k)) / math.sqrt(len(keys[0])) for k in keys])'),
  ],
  practice: [
    p('Weighted value sum', 'Print the weighted sum of [2, 4] with weights [0.25, 0.75].', 'print(sum(w*v for w, v in zip([0.25, 0.75], [2, 4])))'),
    p('Score matrix size', 'Print the number of score entries for a sequence of length 6.', 'n = 6\nprint(n * n)'),
    p('Normalise weights', 'Print weights [2, 1, 1] normalised to sum to one.', 'w = [2, 1, 1]\nprint([round(x/sum(w), 3) for x in w])'),
  ],
  mini: { title: 'Attention by hand', brief: 'Compute scaled dot-product attention for three tokens with two-dimensional Q, K and V. Print scores, weights and context vectors, then explain which token each one attended to.', steps: ['Define Q, K and V.', 'Compute and scale the scores.', 'Apply softmax per row.', 'Multiply by V and interpret the result.'] },
  lab: { title: 'Project Lab: attention inspection', brief: 'Design a notebook experiment that visualises attention heads for a pretrained model on ambiguous sentences. Record what each head attends to and one reason the visualisation is not a causal explanation.', milestones: ['Choose the model and sentences.', 'Extract attention tensors.', 'Render a heatmap per head.', 'Write the limitations note.'] },
  defense: [
    { q: 'Why does your model use multi-head attention?', answer: 'Different heads learn different projections and can capture different relations in parallel. I would justify the head count empirically, because more heads add cost and are not guaranteed to specialise.', steps: ['Name the mechanism', 'Show the measured benefit', 'Name the cost'] },
    { q: 'How would you explain an attention map to a non-technical stakeholder?', answer: 'It shows where one part of the model allocated focus, not why the answer is correct. I would pair it with an ablation or a controlled example before making a causal claim.', steps: ['Describe the signal', 'State the limit', 'Offer a stronger test'] },
  ],
  checkpoint: [
    m('What does the query compare against?', ['Values', 'Keys', 'Labels'], 'Keys', 'Scores are query-key similarities.'),
    m('Why scale dot products?', ['To make them negative', 'To stabilise softmax gradients', 'To remove positions'], 'To stabilise softmax gradients', 'Large logits saturate softmax.'),
    m('What does self-attention let a token do?', ['Ignore other tokens', 'Attend to other tokens in the same sequence', 'Change the vocabulary'], 'Attend to other tokens in the same sequence', 'Context comes from the sequence.'),
    m('Why add positional encoding?', ['Attention is order-blind', 'To increase vocabulary', 'To remove bias'], 'Attention is order-blind', 'Positions inject order.'),
    m('What is the cost in sequence length?', ['Linear', 'Quadratic', 'Constant'], 'Quadratic', 'The score matrix is n by n.'),
    m('Are attention weights a causal explanation?', ['Yes, always', 'No, they are suggestive only', 'Only in BERT'], 'No, they are suggestive only', 'They show allocation, not causation.'),
  ],
};
