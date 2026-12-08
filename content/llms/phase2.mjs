import { t, q, c, d, m } from './_shared.mjs';

/** Level 2 — neural networks, attention, the transformer, GPT and the training lifecycle. */
export default [
  {
    id: 'llm06',
    no: 6,
    phase: 'Level 2 · Deep Learning and Transformers',
    phaseNo: 2,
    title: 'Neural Networks for Language Models',
    level: 'intermediate',
    hours: 16,
    goal: 'Trace a forward pass, choose an activation and loss, explain backpropagation, and recognise overfitting before it wastes a training run.',
    brief: 'Neurons, layers, activations, forward propagation, losses, backpropagation, optimizers, training curves and a first PyTorch model.',
    topics: [
      t('Neurons, layers and the forward pass', 'A neuron computes a weighted sum plus a bias and applies a non-linearity. Stacking neurons into layers lets the network compose features: the first layer sees tokens or pixels, later layers see combinations. A forward pass is just repeated matrix multiplication with an activation between layers.', {
        code: `import numpy as np

x = np.array([2.0, -1.0])
w = np.array([0.5, 0.5])
h = max(0.0, float(x @ w))
print(h)`,
        output: '0.5',
        visual: 'x (batch, in) → @ W1 + b1 → activation → @ W2 + b2 → logits',
        mistakes: ['Forgetting the non-linearity, which collapses the stack into one linear map', 'Mixing up the batch and feature axes'],
        revision: ['Neuron = weighted sum + bias + activation', 'Depth composes features'],
      }),
      t('Activation functions and why non-linearity matters', 'Sigmoid squashes to (0, 1), tanh to (−1, 1), and ReLU keeps positive values and zeros negatives. Without a non-linear activation, any stack of linear layers is equivalent to a single linear layer, so the network cannot learn curved decision boundaries.', {
        code: `import math

z = 0.0
print(round(1 / (1 + math.exp(-z)), 2))
print(round(math.tanh(z), 2))
print(max(0.0, z))`,
        output: `0.5
0.0
0.0`,
        mistakes: ['Using sigmoid in every deep layer and suffering vanishing gradients', 'Assuming ReLU is differentiable at zero in a way that matters numerically'],
        revision: ['Non-linearity gives capacity', 'ReLU is the cheap default', 'Sigmoid is for probabilities, not hidden depth'],
      }),
      t('Loss functions: MSE and cross-entropy', 'Regression uses mean squared error; classification and language modelling use cross-entropy. Cross-entropy compares the predicted distribution with the true next token and grows sharply when the model is confidently wrong, which produces a useful gradient.', {
        code: `import math

p = 0.8
print(round(-math.log(p), 3))`,
        output: '0.223',
        realWorld: 'A language model trained on billions of tokens is still minimising the average negative log-probability of the observed token.',
        mistakes: ['Using accuracy as a training loss', 'Applying softmax twice'],
        revision: ['MSE for regression', 'Cross-entropy for next-token prediction', 'Confident mistakes cost more'],
      }),
      t('Backpropagation and optimizers', 'Backpropagation applies the chain rule backwards through the graph, reusing intermediate values from the forward pass. The result is one gradient per parameter. SGD, Adam and AdamW differ in how they scale and smooth those gradients; AdamW is the usual transformer default because it decouples weight decay.', {
        code: `x, w, y = 2.0, 3.0, 10.0
pred = w * x
grad = 2 * (pred - y) * x
print(round(grad, 1))`,
        output: '-16.0',
        pro: 'For L = (wx − y)², dL/dw = 2(wx − y)·x. The term (wx − y) is the prediction error; multiplying by x routes the blame in proportion to the input.',
        mistakes: ['Forgetting to zero gradients between steps', 'Changing the loss without checking its gradient'],
        revision: ['Backprop = chain rule in reverse', 'Gradients accumulate unless cleared', 'AdamW is the transformer default'],
      }),
      t('Training curves, overfitting and validation', 'A model overfits when training loss keeps falling while validation loss rises. Early stopping, weight decay, dropout and more data reduce the gap. A validation split must be chosen before training and never used to report final quality.', {
        code: `train = [0.9, 0.92, 0.94]
val = [0.7, 0.72, 0.71]
print(round(train[-1] - val[-1], 2))`,
        output: '0.23',
        mistakes: ['Reporting the best validation epoch as the test score', 'Judging a run from one noisy batch'],
        revision: ['Watch the gap, not just the loss', 'The test set is used once'],
      }),
    ],
    interview: [
      q('What happens if you remove every activation function from a deep network?', 'The composition collapses to one affine transformation, so depth buys no extra representational power.'),
      q('Why does cross-entropy produce a stronger gradient than MSE for a confident wrong prediction?', 'Its gradient includes 1/p, so a small probability for the correct class produces a large correction, while MSE saturates when the sigmoid is saturated.'),
      q('What is the role of the optimizer state in Adam?', 'It stores running averages of gradients and squared gradients, which rescale each parameter’s step. That state must be checkpointed with the weights for exact resumption.'),
      q('How do you detect overfitting from training logs?', 'Validation loss stops improving or rises while training loss keeps falling; the gap widens across epochs. Confirm with a held-out test set after selecting the checkpoint.'),
    ],
    coding: [
      c('ReLU of a weighted sum',
        'Compute the ReLU of x @ w for x=[1, -3] and w=[2, 1] and print the result.',
        `import numpy as np

x = np.array([1.0, -3.0])
w = np.array([2.0, 1.0])
# TODO: print the ReLU output
`,
        `import numpy as np

x = np.array([1.0, -3.0])
w = np.array([2.0, 1.0])
print(max(0.0, float(x @ w)))`,
        '0.0',
        '1×2 + (−3)×1 = −1, and ReLU clamps it to zero.'),
      c('Mean squared error',
        'Print the MSE of predictions [1, 2] against targets [1, 4], rounded to two decimals.',
        `pred = [1.0, 2.0]
y = [1.0, 4.0]
# TODO: print the MSE
`,
        `pred = [1.0, 2.0]
y = [1.0, 4.0]
print(round(sum((p - t) ** 2 for p, t in zip(pred, y)) / len(y), 2))`,
        '2.0',
        'Errors are 0 and −2; squared errors average (0 + 4)/2.'),
    ],
    logic: [
      q('A two-layer network has no activation. How many effective weight matrices does it have?', 'One. The product of the two matrices is a single linear map.'),
      q('Training loss is 0.05 and validation loss is 0.9 after ten epochs. What is the likely diagnosis?', 'Severe overfitting. The model memorised the training set; regularisation, early stopping or more data is needed.'),
      q('Why clear gradients before each backward pass?', 'Frameworks accumulate gradients by default, so leftover values from the previous step would be added to the new ones.'),
    ],
    debug: [
      d('The missing non-linearity',
        `import numpy as np

x = np.array([1.0, 2.0])
W1 = np.eye(2)
W2 = np.eye(2)
print((x @ W1 @ W2).tolist())`,
        'Two linear layers with no activation are one linear map, so the network cannot learn a non-linear function.',
        `import numpy as np

x = np.array([1.0, 2.0])
W1 = np.eye(2)
W2 = np.eye(2)
h = np.maximum(0, x @ W1)
print((h @ W2).tolist())`),
      d('Gradients that never reset',
        `grad = 0
for error in [1, 1, 1]:
    grad += error
    print(grad)`,
        'The gradient keeps growing because it is never cleared between steps.',
        `for error in [1, 1, 1]:
    grad = error
    print(grad)`),
      d('The softmax applied to probabilities',
        `import numpy as np

p = np.array([0.7, 0.3])
print(np.exp(p) / np.exp(p).sum())`,
        'Softmax expects logits; applying it to probabilities flattens an already-normalised distribution and changes the meaning.',
        `import numpy as np

logits = np.array([2.0, 0.5])
p = np.exp(logits) / np.exp(logits).sum()
print(np.round(p, 3).tolist())`),
    ],
    practice: [
      { title: 'Sigmoid of zero', task: 'Print the sigmoid of 0 rounded to two decimals.', solution: `import math
print(round(1 / (1 + math.exp(0)), 2))`, expected: '0.5' },
      { title: 'Cross-entropy of certainty', task: 'Print the cross-entropy for correct-class probability 1.0, rounded to two decimals.', solution: `import math
print(abs(round(-math.log(1.0), 2)))`, expected: '0.0' },
      { title: 'Parameter count of a dense layer', task: 'For 128 inputs and 256 outputs, print the parameter count including bias.', solution: `print(128 * 256 + 256)`, expected: '33024' },
    ],
    mini: {
      title: 'A one-neuron classifier',
      brief: 'Train a single sigmoid neuron with gradient descent on a tiny two-feature OR problem and print its predictions.',
      steps: ['Initialise weights and bias to zero.', 'Compute predictions with the sigmoid.', 'Update with the average gradient for 1000 steps.', 'Print predictions rounded to two decimals and the final loss.'],
    },
    lab: {
      title: 'Training-loop milestone',
      brief: 'Implement a reusable training loop with train/validation losses, gradient clipping and best-checkpoint selection.',
      milestones: ['Write train_epoch and evaluate functions.', 'Record loss for both splits each epoch.', 'Clip gradients to a maximum norm.', 'Save the checkpoint with the lowest validation loss and print the epoch it came from.'],
    },
    defense: [
      q('Why not train a language model with mean squared error on token ids?', 'Token ids are categorical, not ordered numbers. MSE would treat token 10 as "between" 9 and 11 and would not produce a probability distribution. Cross-entropy over the vocabulary matches the task.'),
      q('How do you decide the number of hidden layers for a text classifier?', 'Start with a pretrained transformer and a small classification head, measure a baseline, and add capacity only if the validation curve shows underfitting. Depth is a cost, not a badge.'),
    ],
    checkpoint: [
      m('What does an activation function add?', ['Non-linearity', 'More parameters', 'A larger vocabulary'], 'Non-linearity', 'Without it, stacked linear layers collapse into one.'),
      m('Which loss matches next-token prediction?', ['Cross-entropy over the vocabulary', 'Mean squared error on ids', 'Accuracy'], 'Cross-entropy over the vocabulary', 'The target is a categorical distribution over tokens.'),
      m('Backpropagation computes…', ['Parameter gradients by the chain rule', 'The next token', 'The tokenizer vocabulary'], 'Parameter gradients by the chain rule', 'It walks backwards through the computation graph.'),
      m('Validation loss rising while training loss falls means…', ['Overfitting', 'Underfitting', 'The tokenizer is broken'], 'Overfitting', 'The model is fitting training-specific noise.'),
    ],
  },
  {
    id: 'llm07',
    no: 7,
    phase: 'Level 2 · Deep Learning and Transformers',
    phaseNo: 2,
    title: 'The Attention Mechanism',
    level: 'intermediate',
    hours: 16,
    goal: 'Implement scaled dot-product attention, explain queries, keys and values, apply a causal mask, and reason about multi-head cost.',
    brief: 'RNN limits, attention intuition, Q/K/V, scaled dot-product scores, softmax, masking, multi-head attention and cross-attention.',
    topics: [
      t('Why sequence models needed attention', 'An RNN compresses the whole past into one hidden state, so early tokens fade and training cannot parallelise across time. Attention lets every position read every other position directly. The cost is quadratic in sequence length, which is why long-context serving is expensive.', {
        code: `hidden = 0.0
for token in [1, 2, 3]:
    hidden = 0.5 * hidden + token
print(hidden)`,
        output: '4.25',
        realWorld: 'A 1000-token sequence needs 1,000,000 attention scores per head, while an RNN needs 1,000 sequential steps. Attention trades memory for parallelism and direct access.',
        mistakes: ['Assuming attention has no cost', 'Thinking an RNN and a transformer store the past identically'],
        revision: ['RNN: sequential, compressed state', 'Attention: direct pairwise access', 'Attention is O(n²)'],
      }),
      t('Queries, keys and values', 'Each token produces three learned projections: a query describing what it is looking for, a key describing what it offers, and a value carrying the content. A score is the dot product of a query with each key; softmax turns scores into weights; the output is the weighted sum of values.', {
        code: `import numpy as np

q = np.array([1.0, 0.0])
k = np.array([[1.0, 0.0], [0.0, 1.0]])
print((k @ q).tolist())`,
        output: '[1.0, 0.0]',
        visual: 'Q (n, d) · Kᵀ (d, n) → scores (n, n) → softmax → weights · V (n, d) → output (n, d)',
        mistakes: ['Confusing keys with values', 'Forgetting that Q, K and V are different learned projections'],
        revision: ['Query asks, key advertises, value carries content', 'Scores are dot products'],
      }),
      t('Scaled dot-product attention and masking', 'Dividing scores by the square root of the key dimension keeps their variance stable as dimension grows; without it, softmax saturates. A causal mask sets future positions to negative infinity before softmax so a decoder cannot read tokens it is supposed to predict.', {
        code: `import numpy as np

scores = np.array([[2.0, 1.0, 0.0]])
mask = np.array([[0.0, -1e9, -1e9]])
shifted = scores + mask - (scores + mask).max()
e = np.exp(shifted)
print(np.round(e / e.sum(), 3).tolist())`,
        output: '[[1.0, 0.0, 0.0]]',
        pro: 'The scale factor is sqrt(d_k). It keeps the dot products’ variance near 1 under the usual assumption of independent, unit-variance components, so softmax stays in a useful range.',
        mistakes: ['Masking after softmax', 'Forgetting the scale and getting a nearly one-hot distribution'],
        revision: ['Scale by sqrt(d_k)', 'Mask before softmax', 'Causal mask blocks the future'],
      }),
      t('Multi-head attention', 'One attention head can only express one mixing pattern. Multi-head attention runs several heads in parallel on lower-dimensional projections, then concatenates and projects the results. Each head can specialise: previous-token, syntactic agreement, coreference or punctuation.', {
        code: `import numpy as np

x = np.zeros((2, 6, 8))
heads = x.reshape(2, 6, 2, 4).transpose(0, 2, 1, 3)
print(heads.shape)`,
        output: '(2, 2, 6, 4)',
        visual: 'x (batch, seq, d_model) → split into h heads of d_head = d_model / h → attention per head → concat → output projection',
        mistakes: ['Using a head dimension that does not divide the model dimension', 'Forgetting the final output projection'],
        revision: ['Heads see different subspaces', 'Total width is usually preserved', 'Concat then project'],
      }),
      t('Cross-attention, cost and the long-context problem', 'Self-attention reads the same sequence; cross-attention lets a decoder query an encoder’s output, which is how translation and multimodal models connect two sequences. Score matrices grow with n², so long contexts need flash-attention-style kernels, sliding windows or retrieval.', {
        code: `n = 1000
print(n * n)
print(n * 4)`,
        output: `1000000
4000`,
        realWorld: 'Doubling the context length quadruples the attention score matrix. That is why a 128K window costs far more than four times a 32K window.',
        mistakes: ['Assuming a long context is free because the API accepts it', 'Ignoring memory per head when sizing a batch'],
        revision: ['Self-attention: one sequence', 'Cross-attention: two sequences', 'Quadratic cost drives long-context engineering'],
      }),
    ],
    interview: [
      q('Why divide attention scores by sqrt(d_k)?', 'The dot product of d_k independent unit-variance components has variance d_k. Without scaling, large scores push softmax into saturation and gradients vanish.'),
      q('What is the difference between self-attention and cross-attention?', 'Self-attention computes queries, keys and values from the same sequence; cross-attention computes queries from the decoder and keys and values from another sequence, such as an encoder output.'),
      q('Why use multiple heads instead of one wide head?', 'Several low-dimensional heads can learn different relations in parallel, and concatenating them gives the layer a richer set of mixing patterns for the same total width.'),
      q('Why is a causal mask required during GPT training?', 'The model is trained to predict the next token, so it must not see that token through attention. The mask enforces that each position only reads earlier positions.'),
    ],
    coding: [
      c('Attention scores for one query',
        'Compute the dot products of query [1, 2] with keys [[1, 0], [0, 1]] and print them as a list.',
        `import numpy as np

q = np.array([1.0, 2.0])
k = np.array([[1.0, 0.0], [0.0, 1.0]])
# TODO: print the scores
`,
        `import numpy as np

q = np.array([1.0, 2.0])
k = np.array([[1.0, 0.0], [0.0, 1.0]])
print((k @ q).tolist())`,
        '[1.0, 2.0]',
        'Each key row dots with the query.'),
      c('Causal mask',
        'Build a 3×3 causal mask as integers, with 1 where attention is blocked above the diagonal, and print it.',
        `import numpy as np

seq = 3
# TODO: print the mask
`,
        `import numpy as np

seq = 3
mask = np.triu(np.ones((seq, seq)), k=1)
print(mask.astype(int).tolist())`,
        '[[0, 1, 1], [0, 0, 1], [0, 0, 0]]',
        'np.triu keeps the upper triangle; k=1 excludes the diagonal.'),
    ],
    logic: [
      q('A sequence has 512 tokens and 8 heads. How many attention weights does one head produce?', '512 × 512 = 262,144 weights, before masking.'),
      q('Why does masking with -inf before softmax work?', 'exp(−inf) is zero, so blocked positions receive exactly zero weight and the remaining weights still sum to one.'),
      q('A model’s head dimension is 64 and the model width is 768. How many heads fit?', '12, because 768 / 64 = 12.'),
    ],
    debug: [
      d('The mask applied after softmax',
        `import numpy as np

scores = np.array([[1.0, 5.0]])
weights = np.exp(scores) / np.exp(scores).sum()
weights[0, 1] = 0
print(weights.sum())`,
        'Zeroing a weight after normalisation leaves the row summing to less than one, so the values are no longer a convex combination.',
        `import numpy as np

scores = np.array([[1.0, 5.0]])
scores[0, 1] = -1e9
weights = np.exp(scores - scores.max()) / np.exp(scores - scores.max()).sum()
print(np.round(weights, 3))`),
      d('The missing scale',
        `import numpy as np

q = np.ones(64)
k = np.ones((2, 64))
scores = k @ q
weights = np.exp(scores) / np.exp(scores).sum()
print(weights)`,
        'The unscaled score 64 saturates softmax into a near one-hot vector.',
        `import numpy as np

q = np.ones(64)
k = np.ones((2, 64))
scores = (k @ q) / np.sqrt(64)
weights = np.exp(scores - scores.max()) / np.exp(scores - scores.max()).sum()
print(np.round(weights, 3))`),
      d('The head split that loses tokens',
        `import numpy as np

x = np.zeros((2, 6, 8))
heads = x.reshape(2, 2, 4).transpose(0, 1, 2)
print(heads.shape)`,
        'The reshape drops the sequence dimension, so the head tensor no longer has six positions.',
        `import numpy as np

x = np.zeros((2, 6, 8))
heads = x.reshape(2, 6, 2, 4).transpose(0, 2, 1, 3)
print(heads.shape)`),
    ],
    practice: [
      { title: 'Scaled score', task: 'For a dot product of 32 and d_k=64, print the scaled score.', solution: `import math
print(32 / math.sqrt(64))`, expected: '4.0' },
      { title: 'Attention weight row sum', task: 'For weights [0.2, 0.3, 0.5], print their sum.', solution: `print(sum([0.2, 0.3, 0.5]))`, expected: '1.0' },
      { title: 'Heads per width', task: 'For model width 512 and head size 64, print the number of heads.', solution: `print(512 // 64)`, expected: '8' },
    ],
    mini: {
      title: 'Attention visualiser data',
      brief: 'Compute the attention weight matrix for a three-token sentence and print the strongest source token for each target.',
      steps: ['Define three small query and key vectors.', 'Compute scaled dot-product scores.', 'Apply softmax row by row.', 'Print each target index with its highest-weight source index.'],
    },
    lab: {
      title: 'Attention block milestone',
      brief: 'Implement single-head scaled dot-product attention with an optional causal mask and shape assertions.',
      milestones: ['Support a batch and a head dimension.', 'Apply the scale and optional mask before softmax.', 'Assert output shape equals value shape.', 'Print the weights for a four-token masked example.'],
    },
    defense: [
      q('Why does attention not replace the need for positional information?', 'Attention is permutation-equivariant: without positional encodings, shuffling the tokens permutes the outputs but does not change the mixing. Position must be injected separately.'),
      q('How would you reduce the cost of attention for a long-document product?', 'Retrieve and attend over fewer chunks, use a sliding window or sparse pattern, choose a kernel with better memory behaviour, and cap the context to what the task actually needs. Measure quality against the smaller context.'),
    ],
    checkpoint: [
      m('What does a query dot with?', ['Keys', 'Values only', 'The tokenizer vocabulary'], 'Keys', 'Scores measure query–key compatibility.'),
      m('Why scale by sqrt(d_k)?', ['To keep score variance stable', 'To make the model smaller', 'To remove the need for softmax'], 'To keep score variance stable', 'Large scores saturate softmax and weaken gradients.'),
      m('A causal mask prevents a token from attending to…', ['Future positions', 'Itself', 'The first token'], 'Future positions', 'A decoder may use itself and the past, never the future.'),
      m('Multi-head attention concatenates…', ['Several head outputs before a final projection', 'Several tokenizers', 'Several losses'], 'Several head outputs before a final projection', 'The projection mixes the heads back into the model width.'),
    ],
  },
  {
    id: 'llm08',
    no: 8,
    phase: 'Level 2 · Deep Learning and Transformers',
    phaseNo: 2,
    title: 'The Transformer Architecture',
    level: 'intermediate',
    hours: 18,
    goal: 'Walk through an encoder and a decoder block, implement positional encoding, residual connections, layer norm and a feed-forward network.',
    brief: 'Encoder, decoder, encoder–decoder, positional encoding, embeddings, multi-head attention, feed-forward layers, residuals, layer norm, causal masking and a simplified block.',
    topics: [
      t('Encoder, decoder and encoder–decoder', 'An encoder reads the whole input bidirectionally and produces contextual representations. A decoder generates one token at a time with a causal mask. An encoder–decoder model connects them with cross-attention, which suits translation and speech-to-text. GPT is decoder-only; BERT is encoder-only.', {
        code: `blocks = ["embed", "attention", "add+norm", "ffn", "add+norm"]
for i, name in enumerate(blocks, 1):
    print(i, name)`,
        output: `1 embed
2 attention
3 add+norm
4 ffn
5 add+norm`,
        visual: 'encoder:  tokens → [self-attention → FFN] × N → representations\ndecoder:  tokens → [masked self-attention → cross-attention → FFN] × N → next-token logits',
        mistakes: ['Using a causal mask in a bidirectional encoder', 'Assuming every transformer has an encoder'],
        revision: ['Encoder: bidirectional', 'Decoder: causal', 'Cross-attention links them'],
      }),
      t('Token embeddings and positional encoding', 'The embedding table maps ids to vectors. Attention has no inherent order, so positional information is added or injected through RoPE or relative biases. Sinusoidal encodings use frequencies that let the model compare relative positions.', {
        code: `import math

pos, dim = 1, 4
print([round(math.sin(pos / 10000 ** (2 * i / dim)), 3) for i in range(dim // 2)])
print([round(math.cos(pos / 10000 ** (2 * i / dim)), 3) for i in range(dim // 2)])`,
        output: `[0.841, 0.01]
[0.54, 1.0]`,
        pro: 'Sinusoidal encodings are fixed, not learned. Modern LLMs often use rotary position embeddings (RoPE), which rotate query and key vectors by an angle proportional to position so that dot products encode relative distance.',
        mistakes: ['Adding positional encodings after every layer when the design expects them once', 'Assuming a longer context works without retraining the position scheme'],
        revision: ['Embeddings carry identity', 'Positions carry order', 'RoPE is the modern default'],
      }),
      t('Residual connections and layer normalisation', 'A residual connection adds the block input to its output, giving gradients a short path back through deep stacks. Layer norm standardises each token’s features across the hidden dimension, stabilising scale. Pre-norm (normalise before the block) is the usual choice in large models.', {
        code: `import numpy as np

x = np.array([1.0, 2.0, 3.0])
norm = (x - x.mean()) / np.sqrt(x.var() + 1e-6)
print(np.round(norm, 3).tolist())`,
        output: '[-1.225, 0.0, 1.225]',
        mistakes: ['Normalising across the batch instead of per token', 'Removing residuals and finding training diverges at depth'],
        revision: ['Residuals carry gradients', 'Layer norm is per token', 'Pre-norm is the large-model default'],
      }),
      t('The feed-forward network', 'Each transformer block ends with a position-wise feed-forward network: expand to a wider hidden dimension, apply an activation such as GELU or SwiGLU, then project back. It holds most of the parameters and gives the model capacity to transform each representation independently.', {
        code: `import numpy as np

x = np.array([[1.0, 0.0]])
W1 = np.array([[1.0, 0.0], [0.0, 1.0]])
W2 = np.array([[1.0], [1.0]])
h = np.maximum(0, x @ W1)
print((h @ W2).tolist())`,
        output: '[[1.0]]',
        realWorld: 'In a 7B model, the feed-forward layers hold far more weights than attention; that is why parameter count and memory track the hidden width.',
        mistakes: ['Applying the FFN across positions instead of per position', 'Forgetting the expansion factor and shrinking capacity'],
        revision: ['FFN is per position', 'Expansion then projection', 'Most parameters live here'],
      }),
      t('Putting a block together', 'A pre-norm decoder block is: normalise, masked self-attention, add residual; normalise, feed-forward, add residual. Stacking N blocks gives depth. The final layer norm and an output projection to the vocabulary produce next-token logits.', {
        code: `import numpy as np

seq = 4
mask = np.triu(np.ones((seq, seq)), k=1)
print(mask.astype(int).tolist())`,
        output: `[[0, 1, 1, 1], [0, 0, 1, 1], [0, 0, 0, 1], [0, 0, 0, 0]]`,
        visual: 'x → norm → masked attention → +x → norm → FFN → +x → … → norm → logits',
        mistakes: ['Putting the residual add before the block output is computed', 'Sharing one norm for both sublayers when the design uses two'],
        revision: ['Two sublayers per block', 'Each has its own residual', 'Final norm before logits'],
      }),
    ],
    interview: [
      q('Why do transformers need positional encodings?', 'Self-attention is order-agnostic: it mixes tokens by content. Position must be injected so the model can distinguish "dog bites man" from "man bites dog".'),
      q('What does a residual connection solve?', 'It gives gradients and information an identity path around each sublayer, which makes very deep stacks trainable and preserves the input representation.'),
      q('Why is pre-norm more common than post-norm in large models?', 'Normalising before each sublayer keeps activations well scaled at initialisation and makes deep training more stable without a long learning-rate warm-up.'),
      q('What is the purpose of the feed-forward block?', 'It transforms each position independently with a wider hidden layer, adding non-linear capacity that attention alone does not provide.'),
    ],
    coding: [
      c('Layer norm of three values',
        'Normalise [1, 2, 3] with population variance and print the result rounded to three decimals.',
        `import numpy as np

x = np.array([1.0, 2.0, 3.0])
# TODO: print the normalised values
`,
        `import numpy as np

x = np.array([1.0, 2.0, 3.0])
print(np.round((x - x.mean()) / np.sqrt(x.var() + 1e-6), 3).tolist())`,
        '[-1.225, 0.0, 1.225]',
        'Subtract the mean and divide by the standard deviation.'),
      c('Residual add',
        'Add the block input [1, 2] to its output [0.5, -1] and print the result.',
        `import numpy as np

x = np.array([1.0, 2.0])
out = np.array([0.5, -1.0])
# TODO: print the residual sum
`,
        `import numpy as np

x = np.array([1.0, 2.0])
out = np.array([0.5, -1.0])
print((x + out).tolist())`,
        '[1.5, 1.0]',
        'A residual is element-wise addition.'),
    ],
    logic: [
      q('A transformer has 12 blocks, each with two residual sublayers. How many residual additions per forward pass?', '24, one after each sublayer.'),
      q('Why does removing positional information make a causal language model unable to count token positions reliably?', 'Without position signals the attention pattern depends only on content, so the model has no explicit cue for order or distance.'),
      q('Layer norm normalises across which axis for a (batch, seq, hidden) tensor?', 'The hidden axis, independently for every batch item and token.'),
    ],
    debug: [
      d('Normalising the wrong axis',
        `import numpy as np

x = np.array([[1.0, 2.0], [3.0, 4.0]])
print(np.round((x - x.mean(axis=0)) / x.std(axis=0), 2))`,
        'This normalises each feature across the batch, not each token across hidden features.',
        `import numpy as np

x = np.array([[1.0, 2.0], [3.0, 4.0]])
print(np.round((x - x.mean(axis=-1, keepdims=True)) / x.std(axis=-1, keepdims=True), 2))`),
      d('The residual that shrinks the signal',
        `import numpy as np

x = np.array([1.0, 2.0])
out = np.array([0.5, -1.0])
print((x - out).tolist())`,
        'Subtracting the sublayer output is not a residual connection and can cancel the signal.',
        `import numpy as np

x = np.array([1.0, 2.0])
out = np.array([0.5, -1.0])
print((x + out).tolist())`),
      d('Mask leaking the target',
        `import numpy as np

scores = np.ones((3, 3))
weights = np.exp(scores) / np.exp(scores).sum(axis=1, keepdims=True)
print(np.round(weights, 2))`,
        'No mask is applied, so every position reads every future position; training would leak the answer.',
        `import numpy as np

scores = np.ones((3, 3))
scores[np.triu_indices(3, k=1)] = -1e9
weights = np.exp(scores - scores.max(axis=1, keepdims=True))
weights = weights / weights.sum(axis=1, keepdims=True)
print(np.round(weights, 2))`),
    ],
    practice: [
      { title: 'FFN parameter count', task: 'For hidden 768 and expansion 4, print the two weight matrices’ parameter count without biases.', solution: `print(768 * 3072 * 2)`, expected: '4718592' },
      { title: 'Embedding table size', task: 'For vocabulary 50,000 and width 768, print the embedding parameter count.', solution: `print(50000 * 768)`, expected: '38400000' },
      { title: 'Position encoding shape', task: 'Print the shape of a positional encoding for 16 positions and width 8.', solution: `print((16, 8))`, expected: '(16, 8)' },
    ],
    mini: {
      title: 'A simplified transformer block',
      brief: 'Implement a decoder block in NumPy: layer norm, causal attention, residual, FFN, residual.',
      milestones: ['Implement layer norm over the last axis.', 'Implement masked attention for one head.', 'Add both residual connections.', 'Print the output shape and verify it matches the input shape.'],
    },
    lab: {
      title: 'Block stack milestone',
      brief: 'Stack two simplified blocks and trace how a token representation changes through the stack.',
      milestones: ['Build a reusable block function with parameters.', 'Stack two blocks on a three-token input.', 'Print the norm of the representation after each block.', 'Assert the final shape and explain why residuals keep the scale stable.'],
    },
    defense: [
      q('Why is GPT decoder-only rather than encoder–decoder?', 'A decoder-only model can be trained on plain next-token prediction over unlabelled text, which scales to enormous corpora, and it can still handle translation or summarisation as conditioned generation. Encoder–decoder architectures remain useful when the input and output are clearly different sequences.'),
      q('How does RoPE change attention compared with sinusoidal addition?', 'Instead of adding a position vector, RoPE rotates queries and keys by a position-dependent angle, so the dot product between them depends on relative position. That tends to extrapolate better and needs no learned position table.'),
    ],
    checkpoint: [
      m('An encoder attends…', ['Bidirectionally', 'Only to the future', 'Only to the first token'], 'Bidirectionally', 'It sees the whole input at once.'),
      m('What does a residual connection add?', ['The sublayer input to its output', 'The loss to the gradient', 'A second tokenizer'], 'The sublayer input to its output', 'It provides an identity path.'),
      m('Layer norm standardises across…', ['The hidden dimension per token', 'The batch', 'The vocabulary'], 'The hidden dimension per token', 'Each token is normalised independently.'),
      m('Which block holds most parameters?', ['The feed-forward network', 'Layer norm', 'The residual add'], 'The feed-forward network', 'Its expansion and projection matrices dominate the count.'),
    ],
  },
  {
    id: 'llm09',
    no: 9,
    phase: 'Level 2 · Deep Learning and Transformers',
    phaseNo: 2,
    title: 'GPT and Next-Token Prediction',
    level: 'intermediate',
    hours: 16,
    goal: 'Explain decoder-only pretraining, trace autoregressive generation, and connect parameter count and context length to real cost and behaviour.',
    brief: 'GPT architecture, autoregressive modelling, causal pretraining, datasets, parameters, context windows, inference and sampling.',
    topics: [
      t('What GPT is and how it differs from BERT', 'GPT is a decoder-only transformer trained with a causal language-modelling objective: predict the next token from the previous ones. BERT is an encoder trained with masked language modelling, which sees both sides. GPT is naturally generative; BERT is naturally an encoder for classification, retrieval and token labelling.', {
        code: `causal = [[1, 0], [1, 1]]
bidirectional = [[1, 1], [1, 1]]
print(causal)
print(bidirectional)`,
        output: `[[1, 0], [1, 1]]
[[1, 1], [1, 1]]`,
        pro: 'A causal mask makes the likelihood factorise left to right, which is what allows a single forward pass to supply a training signal at every position without leaking the answer.',
        mistakes: ['Fine-tuning GPT for classification without reading the right hidden position', 'Using a causal model as a bidirectional encoder'],
        revision: ['GPT = causal decoder', 'BERT = masked encoder', 'The mask defines the objective'],
      }),
      t('Autoregressive generation', 'Generation starts from a prompt, computes next-token probabilities, selects a token, appends it and repeats until a stop condition. Each step re-reads the growing sequence, though a KV cache avoids recomputing previous keys and values. The loop is why latency grows with output length.', {
        code: `vocab = {"the": 0, "cat": 1, "sat": 2}
next_token = {0: "cat", 1: "sat", 2: "the"}
sequence = ["the"]
for _ in range(2):
    sequence.append(next_token[vocab[sequence[-1]]])
print(" ".join(sequence))`,
        output: 'the cat sat',
        visual: 'prompt → logits → sample → append → logits → sample → … → stop token',
        mistakes: ['Forgetting the stop condition and generating forever', 'Assuming the model revises earlier tokens'],
        revision: ['One token per step', 'KV cache avoids recomputation', 'Output length drives latency'],
      }),
      t('Pretraining data and the next-token objective', 'Pretraining uses a very large, deduplicated corpus: web pages, books, code, papers and curated dialogue. Every document becomes a token stream, and the model is trained to raise the probability of each observed next token. Data quality and diversity shape the model’s abilities more than most architecture tweaks.', {
        code: `documents = ["a b c", "d e"]
tokens = sum(len(d.split()) for d in documents)
print(tokens)`,
        output: '5',
        realWorld: 'Deduplication reduces memorisation and wasted compute; a repeated document is seen many times and can be regurgitated verbatim.',
        mistakes: ['Counting documents instead of tokens', 'Ignoring licence and privacy constraints during collection'],
        revision: ['Tokens, not documents, are the unit', 'Deduplicate before training', 'Data quality is a capability decision'],
      }),
      t('Parameters, width, depth and context length', 'Parameters are the learned weights. For a dense transformer, most live in embeddings and feed-forward layers. Context length is a separate design choice, often extended after pretraining with continued training or a different position scheme. Bigger is not automatically better: a small model on clean, task-specific data can beat a large general model.', {
        code: `vocab = 50000
width = 768
print(vocab * width)`,
        output: '38400000',
        mistakes: ['Equating parameter count with quality', 'Assuming a context window can be extended for free'],
        revision: ['Parameters = learned weights', 'Most live in embeddings and FFN', 'Context is a separate capability'],
      }),
      t('Inference, sampling and stop conditions', 'At inference, the model produces logits for the next token. Greedy decoding takes the argmax; temperature, top-k and top-p change the distribution before sampling. Stop tokens, maximum length and repetition penalties are application controls, not model facts.', {
        code: `probs = {"a": 0.5, "b": 0.3, "c": 0.15, "d": 0.05}
top2 = sorted(probs, key=probs.get, reverse=True)[:2]
print(top2)`,
        output: `['a', 'b']`,
        realWorld: 'A code assistant usually wants low temperature; a brainstorming tool may want higher temperature and top-p. The right setting is measured, not copied.',
        mistakes: ['Setting temperature to 0 and also top-k to 1 without understanding the redundancy', 'Never setting a max token limit'],
        revision: ['Greedy is deterministic argmax', 'Sampling controls diversity', 'Always set a stop condition'],
      }),
    ],
    interview: [
      q('Why does GPT training need a causal mask rather than a padding mask?', 'The objective predicts each next token from its prefix. Without a causal mask, the model could attend to the token it is supposed to predict, making the loss trivially low.'),
      q('What is a KV cache and why does it matter?', 'Cached keys and values from previous steps avoid recomputing the whole prefix at every generated token. It trades memory for latency and is standard in serving.'),
      q('Why can a decoder-only model perform translation without an encoder?', 'The source text is placed in the prompt and the model generates the translation as a continuation. Pretraining taught cross-lingual patterns, so conditioning on the source is enough for many pairs.'),
      q('How do parameter count and context length affect serving cost?', 'Parameters determine weight memory and per-token compute; context length determines attention memory and compute, which grows quadratically. Both must be budgeted for throughput.'),
    ],
    coding: [
      c('Greedy next token',
        'Print the token with the highest probability from the given dictionary.',
        `probs = {"yes": 0.6, "no": 0.3, "maybe": 0.1}
# TODO: print the greedy choice
`,
        `probs = {"yes": 0.6, "no": 0.3, "maybe": 0.1}
print(max(probs, key=probs.get))`,
        'yes',
        'max with a key function returns the dictionary key.'),
      c('Parameter count of a projection',
        'For input width 768 and output width 768, print the parameter count without bias.',
        `# TODO: print the projection parameter count
`,
        `print(768 * 768)`,
        '589824',
        'A projection matrix has in × out weights.'),
    ],
    logic: [
      q('A model generates 300 tokens at 20 ms per token. What is the minimum generation time before network overhead?', '6 seconds. Latency scales roughly linearly with output tokens.'),
      q('Why does greedy decoding sometimes repeat a phrase?', 'The highest-probability continuation can loop when the repeated phrase is highly likely in context. Sampling, repetition penalties or a better prompt break the loop.'),
      q('A 7B model stores weights in fp16. Roughly how much memory do the weights need?', 'About 14 GB (7 billion × 2 bytes), before activations, KV cache and framework overhead.'),
    ],
    debug: [
      d('The generation loop with no stop',
        `sequence = ["a"]
while True:
    sequence.append("a")
print(sequence)`,
        'The loop never terminates and never produces output; a real generator needs a stop token or a maximum length.',
        `sequence = ["a"]
for _ in range(3):
    sequence.append("a")
print(sequence)`),
      d('The softmax over the wrong axis',
        `import numpy as np

logits = np.array([[1.0, 2.0], [3.0, 4.0]])
p = np.exp(logits) / np.exp(logits).sum()
print(np.round(p, 2))`,
        'The normalisation sums across the whole batch, so each row is not a distribution.',
        `import numpy as np

logits = np.array([[1.0, 2.0], [3.0, 4.0]])
p = np.exp(logits) / np.exp(logits).sum(axis=-1, keepdims=True)
print(np.round(p, 2))`),
      d('The prompt that gets truncated',
        `prompt = "system: be brief; user: explain RAG in detail"
print(prompt[-10:])`,
        'Keeping only the last ten characters destroys the instruction and leaves a useless fragment.',
        `prompt = "system: be brief; user: explain RAG in detail"
max_chars = 40
print(prompt[:max_chars])`),
    ],
    practice: [
      { title: 'Top-p threshold', task: 'For probabilities [0.5, 0.3, 0.2], print the smallest prefix whose cumulative probability reaches 0.8.', solution: `probs = [0.5, 0.3, 0.2]
total = 0
for i, p in enumerate(probs, 1):
    total += p
    if total >= 0.8:
        print(i)
        break`, expected: '2' },
      { title: 'Tokens per second', task: 'For 120 tokens in 6 seconds, print the throughput.', solution: `print(120 / 6)`, expected: '20.0' },
      { title: 'Vocabulary probability sum', task: 'Print the sum of [0.4, 0.35, 0.25] rounded to two decimals.', solution: `print(round(sum([0.4, 0.35, 0.25]), 2))`, expected: '1.0' },
    ],
    mini: {
      title: 'Bigram text generator',
      brief: 'Train a bigram model on a short corpus and generate a sentence by repeatedly sampling the next word.',
      steps: ['Build a dictionary from each word to its observed followers.', 'Start from a chosen word.', 'Sample or choose a follower for a fixed number of steps.', 'Print the generated sentence and the model’s vocabulary size.'],
    },
    lab: {
      title: 'Inference server simulation',
      brief: 'Simulate a request queue with a KV cache budget and report throughput and rejected requests.',
      milestones: ['Model each request as a prompt plus a generation length.', 'Enforce a maximum concurrent cache size.', 'Record latency and rejections for a fixed workload.', 'Print throughput and the busiest rejection reason.'],
    },
    defense: [
      q('Why not always use the largest available model?', 'Cost, latency, data-privacy constraints and task difficulty all matter. A smaller fine-tuned model may be cheaper, faster and more accurate on a narrow task, while a large model wins on breadth and reasoning.'),
      q('How would you explain "the model cannot revise earlier tokens" to a user?', 'Generation is append-only: each new token is conditioned on the prefix and cannot edit it. To change earlier text, the application must regenerate or rewrite the whole response.'),
    ],
    checkpoint: [
      m('GPT is trained to…', ['Predict the next token from the prefix', 'Fill masked tokens from both sides', 'Rank documents by TF-IDF'], 'Predict the next token from the prefix', 'The causal mask enforces the prefix-only objective.'),
      m('What does greedy decoding choose?', ['The highest-probability token', 'A random token', 'The longest token'], 'The highest-probability token', 'It takes the argmax at each step.'),
      m('A KV cache reduces…', ['Recomputation of previous keys and values', 'The vocabulary size', 'The context window'], 'Recomputation of previous keys and values', 'It stores them across generation steps.'),
      m('Which is NOT a sampling control?', ['Learning rate', 'Temperature', 'Top-p'], 'Learning rate', 'Learning rate belongs to training, not inference.'),
    ],
  },
  {
    id: 'llm10',
    no: 10,
    phase: 'Level 2 · Deep Learning and Transformers',
    phaseNo: 2,
    title: 'How Modern LLMs Are Trained',
    level: 'intermediate',
    hours: 18,
    goal: 'Describe the full training lifecycle from corpus to checkpoint, estimate memory, and explain scaling laws and their limits.',
    brief: 'Collection, cleaning, deduplication, tokenization, pretraining, distributed training, GPU memory, checkpoints, validation and scaling laws.',
    topics: [
      t('Data collection, cleaning and deduplication', 'Training starts with a corpus assembled from licensed and public sources. Cleaning removes boilerplate, navigation text and harmful content; deduplication removes exact and near-duplicate documents. Quality and diversity decisions here become model capabilities and failure modes.', {
        code: `lines = ["a", "b", "a", "c"]
unique = list(dict.fromkeys(lines))
print(unique)`,
        output: `['a', 'b', 'c']`,
        realWorld: 'A document repeated hundreds of times is effectively upweighted hundreds of times, which increases memorisation and wastes compute.',
        mistakes: ['Deduplicating only exact strings and missing near-duplicates', 'Ignoring language balance and later blaming the model'],
        revision: ['Data is a design decision', 'Deduplicate exact and near duplicates', 'Keep provenance for audits'],
      }),
      t('Tokenization pipelines and packing', 'Documents are tokenized with the model’s tokenizer and packed into fixed-length blocks so every training step sees full sequences. A boundary token or attention mask usually prevents one document from attending into the next. Packing improves utilisation but must preserve document boundaries.', {
        code: `tokens = list(range(10))
block = 4
blocks = [tokens[i:i + block] for i in range(0, len(tokens) - block + 1, block)]
print(blocks)`,
        output: '[[0, 1, 2, 3], [4, 5, 6, 7]]',
        mistakes: ['Letting packed documents attend across boundaries', 'Dropping the tail without recording it'],
        revision: ['Pack for utilisation', 'Respect document boundaries', 'The tokenizer must match the model'],
      }),
      t('Distributed training and GPU memory', 'Large training runs shard the model, the data or both across GPUs. Memory holds weights, gradients, optimizer state and activations. Mixed precision uses 16-bit compute with a 32-bit master copy; ZeRO/FSDP shard optimizer state; activation checkpointing trades compute for memory.', {
        code: `params = 7_000_000_000
bytes_per_param = 2
print(params * bytes_per_param / 1e9)`,
        output: '14.0',
        pro: 'Weights alone are not the budget: Adam keeps two additional states per parameter, and activations grow with batch size and sequence length. The full training footprint can be several times the weight size.',
        mistakes: ['Sizing a GPU from weight memory alone', 'Forgetting the KV cache during inference'],
        revision: ['Weights + gradients + optimizer state', 'Shard what does not fit', 'Activation memory grows with sequence length'],
      }),
      t('Scaling laws and compute budgets', 'Scaling laws describe how loss falls with model size, data size and compute under a fixed recipe. They guide allocation: for a compute budget, there is a roughly optimal balance between parameters and tokens. They are empirical fits, not guarantees, and they do not cover every downstream task.', {
        code: `params = 7_000_000_000
print(params * 20)`,
        output: '140000000000',
        realWorld: 'Chinchilla-style results suggested roughly 20 training tokens per parameter for compute-optimal training, which shifted effort from huge models to more data.',
        mistakes: ['Treating a scaling law as a product roadmap', 'Ignoring data quality while scaling quantity'],
        revision: ['Loss falls predictably with scale under a fixed recipe', 'Balance parameters and tokens', 'Downstream quality still needs evaluation'],
      }),
      t('Checkpoints, validation and training failures', 'A checkpoint captures weights, optimizer state, data position and configuration. Validation loss on held-out data detects divergence and overfitting; gradient norms and throughput detect instability. Most large runs fail operationally before they fail scientifically: a bad shard, a silent NaN, a data pipeline that stalls.', {
        code: `losses = [2.4, 2.1, 2.0]
print(round(sum(losses) / len(losses), 2))`,
        output: '2.17',
        mistakes: ['Saving weights without optimizer state and calling it resumable', 'Watching only the training loss'],
        revision: ['Checkpoint everything needed to resume', 'Watch validation and gradient norms', 'Treat data as a production system'],
      }),
    ],
    interview: [
      q('Why is deduplication important beyond saving compute?', 'Repeated documents are effectively upweighted, which increases memorisation and can distort the model’s sense of frequency. Deduplication also reduces the chance of verbatim regurgitation.'),
      q('What does mixed-precision training change?', 'It performs most math in 16-bit for speed and memory while keeping a 32-bit master copy of weights for stable updates, usually with loss scaling to avoid underflow.'),
      q('Why can a training run produce NaN loss?', 'Exploding gradients, an unstable learning rate, bad data, or numerical overflow in a loss. Gradient clipping, warm-up, finite checks per step and data validation are the usual defences.'),
      q('How would you decide how many tokens to train on?', 'Use a scaling-law estimate for the compute budget, then validate on held-out data and downstream tasks. Data quality and the intended context length can justify deviating from the compute-optimal ratio.'),
    ],
    coding: [
      c('Deduplicate documents',
        'Remove duplicates while preserving first-seen order and print the result.',
        `docs = ["a", "b", "a", "c", "b"]
# TODO: print the deduplicated list
`,
        `docs = ["a", "b", "a", "c", "b"]
print(list(dict.fromkeys(docs)))`,
        "['a', 'b', 'c']",
        'A dict preserves insertion order and rejects repeated keys.'),
      c('Pack token blocks',
        'Pack the list [1, 2, 3, 4, 5] into blocks of 2, dropping an incomplete tail, and print the blocks.',
        `tokens = [1, 2, 3, 4, 5]
block = 2
# TODO: print the packed blocks
`,
        `tokens = [1, 2, 3, 4, 5]
block = 2
print([tokens[i:i + block] for i in range(0, len(tokens) - block + 1, block)])`,
        '[[1, 2], [3, 4]]',
        'Stop before a block that would be shorter than the block size.'),
    ],
    logic: [
      q('A run uses 2 trillion tokens and a batch of 4 million tokens per step. How many steps are needed for one epoch?', '500,000 steps (2,000,000,000,000 / 4,000,000).'),
      q('Why can adding GPUs make a training run slower?', 'Communication overhead, smaller per-GPU batches, stragglers and inefficient sharding can outweigh the extra compute. Scaling efficiency must be measured.'),
      q('A checkpoint stores weights and optimizer state but not the data loader position. What happens on resume?', 'The run restarts data from the beginning of the shard or epoch, silently changing the sample distribution and repeating data.'),
    ],
    debug: [
      d('Packing without boundaries',
        `docs = [[1, 2], [3, 4]]
flat = [t for doc in docs for t in doc]
print(flat)`,
        'Flattening is not packing: the boundary between the two documents is lost, so a model would learn to continue document one with document two.',
        `docs = [[1, 2], [3, 4]]
packed = [(doc, i) for doc in docs for i in range(len(doc))]
print(packed)`),
      d('Loss that becomes NaN',
        `import math

loss = math.log(0.0)
print(loss)`,
        'log(0) is negative infinity and poisons the gradients.',
        `import math

p = max(1e-9, 0.0)
loss = -math.log(p)
print(round(loss, 2))`),
      d('Validation on the training shard',
        `train = [1, 2, 3]
val = [1, 2, 3]
print(val)`,
        'Validation on training rows measures memorisation, not generalisation.',
        `train = [1, 2, 3]
val = [4, 5, 6]
print(val)`),
    ],
    practice: [
      { title: 'Training tokens per step', task: 'For batch 32 and sequence length 2048, print tokens per step.', solution: `print(32 * 2048)`, expected: '65536' },
      { title: 'Optimizer state memory', task: 'For 1 billion parameters and 8 bytes of Adam state per parameter, print GB.', solution: `print(1_000_000_000 * 8 / 1e9)`, expected: '8.0' },
      { title: 'Checkpoint interval', task: 'For 1000 steps and a checkpoint every 250, print how many checkpoints are written.', solution: `print(1000 // 250)`, expected: '4' },
    ],
    mini: {
      title: 'A miniature pretraining run',
      brief: 'Train a character-level next-token model on a short text and report loss before and after training.',
      steps: ['Build a character vocabulary and encode the text.', 'Implement a bigram log-probability table.', 'Compute average negative log-likelihood before and after counting transitions.', 'Print both losses and a generated sample.'],
    },
    lab: {
      title: 'Training-plan milestone',
      brief: 'Write a one-page training plan with data sources, token budget, hardware, checkpoint policy and failure checks.',
      milestones: ['Estimate tokens and steps from the budget.', 'List memory components and the sharding strategy.', 'Define checkpoint contents and cadence.', 'Define the validation set and the stop criteria.'],
    },
    defense: [
      q('A vendor claims a model was trained on "the whole internet". How do you evaluate that claim?', 'Ask for token count, cutoff date, filtering and deduplication policy, licence handling and evaluation methodology. "The internet" is not a dataset definition, and raw size says nothing about quality or coverage.'),
      q('How would you respond to a training loss that plateaus early?', 'Check learning rate and schedule, data difficulty and diversity, capacity, and whether the model is underfitting or the data is saturated. Compare against a smaller baseline and inspect per-domain loss rather than one aggregate.'),
    ],
    checkpoint: [
      m('What is deduplication primarily for?', ['Removing repeated content that upweights documents', 'Increasing the context window', 'Compressing the tokenizer'], 'Removing repeated content that upweights documents', 'Duplicates waste compute and increase memorisation.'),
      m('Which is part of the training memory budget?', ['Optimizer state and activations', 'Only the weights', 'Only the tokenizer'], 'Optimizer state and activations', 'Adam states and activations often exceed the weights.'),
      m('Scaling laws relate loss to…', ['Model size, data and compute under a fixed recipe', 'The number of users', 'The tokenizer vocabulary only'], 'Model size, data and compute under a fixed recipe', 'They are empirical fits for a training setup.'),
      m('A resumable checkpoint should include…', ['Weights, optimizer state, data position and config', 'Only the weights', 'Only the loss value'], 'Weights, optimizer state, data position and config', 'Anything omitted changes the resumed run.'),
    ],
  },
];
