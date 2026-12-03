import { q, c, d } from './_shared.mjs';

/** Authored bank expansion for dl14–dl26: two additional interview, coding, logic and debug items. */
export const expansionB = {
  dl14: {
    interview: [
      q('Why does a 3x3 convolution with padding 1 keep the spatial size unchanged?', 'A 3x3 kernel removes one pixel from each side, while padding 1 adds one pixel to each side. The two effects cancel when stride is 1.'),
      q('Why are CNNs more parameter-efficient than fully connected layers on images?', 'A kernel shares the same weights at every spatial position, so the parameter count depends on kernel size and channels rather than image area. A dense layer would need a separate weight for every pixel.'),
    ],
    coding: [
      c('Strided convolution output height', 'For H=28, K=5, P=2 and S=2, print the output height.', 'H, K, P, S = 28, 5, 2, 2\n# TODO: print the output height\n', 'H, K, P, S = 28, 5, 2, 2\nprint((H + 2 * P - K) // S + 1)', '14', 'Use floor((H + 2P - K) / S) + 1.'),
      c('Pooling output size', 'For an 8x8 feature map with a 2x2 pool and stride 2, print the output height.', 'H, K, S = 8, 2, 2\n# TODO: print the pooled height\n', 'H, K, S = 8, 2, 2\nprint((H - K) // S + 1)', '4', 'A non-overlapping pool halves each spatial dimension.'),
    ],
    logic: [
      q('Why does stacking convolution layers increase the receptive field?', 'Each later layer sees a neighbourhood of the previous feature map, and each of those positions already summarises a neighbourhood. The effective window grows with depth even when every kernel is small.'),
      q('How can a 1x1 convolution change the channel count without changing spatial size?', 'It mixes information across channels at each pixel independently. The spatial grid is untouched, but the output channel dimension is whatever number of filters is chosen.'),
    ],
    debug: [
      d('A channels-first tensor is treated as channels-last', 'import numpy as np\n\nx = np.zeros((3, 8, 8))\nprint(x.shape)', 'The model expects (8, 8, 3) but receives (3, 8, 8), so the channel and height axes are confused', 'import numpy as np\n\nx = np.zeros((3, 8, 8))\nprint(np.transpose(x, (1, 2, 0)).shape)'),
      d('The classifier receives a 4-D tensor', 'import numpy as np\n\nfeatures = np.zeros((1, 3, 4, 4))\nprint(features.shape)', 'The linear layer expects a flat feature vector, not batch, channel, height and width', 'import numpy as np\n\nfeatures = np.zeros((1, 3, 4, 4))\nprint(features.reshape(1, -1).shape)'),
    ],
  },
  dl15: {
    interview: [
      q('When would you freeze a pretrained backbone and train only the head?', 'When the new dataset is small or similar to the pretraining data. Freezing avoids overfitting the backbone and reduces training cost; later layers can be unfrozen for a gentle fine-tune.'),
      q('Why is mAP used for object detection instead of plain accuracy?', 'Detection has to decide whether an object exists, where it is and which class it has. mAP combines precision and recall across confidence thresholds and IoU levels, which accuracy over boxes does not capture.'),
    ],
    coding: [
      c('Intersection over union', 'For boxes [0,0,2,2] and [1,1,3,3], print IoU rounded to 4 decimals.', 'a = [0, 0, 2, 2]\nb = [1, 1, 3, 3]\n# TODO: print IoU\n', 'a = [0, 0, 2, 2]\nb = [1, 1, 3, 3]\ninter = 1.0\nunion = 4.0 + 4.0 - inter\nprint(round(inter / union, 4))', '0.1429', 'The overlap is 1x1 and each box has area 4.'),
      c('Detection precision', 'For 5 true positives and 5 false positives, print precision.', 'tp, fp = 5, 5\n# TODO: print precision\n', 'tp, fp = 5, 5\nprint(tp / (tp + fp))', '0.5', 'Precision is TP / (TP + FP).'),
    ],
    logic: [
      q('Why does non-maximum suppression need to run per class?', 'Two boxes for different classes can overlap heavily, such as a person and the bicycle they are riding. Global suppression would discard a valid detection from the other class.'),
      q('Why can a segmentation model have high pixel accuracy but poor masks?', 'A dominant background class can make accuracy high while small objects are missed. IoU or Dice per class exposes that failure because it measures overlap rather than raw pixel count.'),
    ],
    debug: [
      d('IoU divides by the wrong area', 'inter = 1.0\narea_a, area_b = 4.0, 4.0\nprint(inter / area_a)', 'The denominator is only one box, so the score can exceed the true IoU', 'inter = 1.0\narea_a, area_b = 4.0, 4.0\nprint(inter / (area_a + area_b - inter))'),
      d('A frozen backbone is still in the optimizer', 'frozen = True\nin_optimizer = True\nprint(frozen, in_optimizer)', 'The optimizer holds parameters that should not change, wasting memory and risking accidental updates', 'frozen = True\nin_optimizer = False\nprint(frozen, in_optimizer)'),
    ],
  },
  dl16: {
    interview: [
      q('Why does an RNN share the same weights at every time step?', 'Sharing lets one cell process sequences of any length and learns a transition that is independent of absolute position. It also keeps the parameter count fixed as the sequence grows.'),
      q('How does the LSTM forget gate help with long sequences?', 'It learns how much of the previous cell state to keep, so the network can preserve useful information across many steps and discard what is no longer relevant instead of overwriting everything.'),
    ],
    coding: [
      c('RNN state norm', 'For hidden state [3, 4], print its L2 norm.', 'import math\n\nh = [3.0, 4.0]\n# TODO: print the norm\n', 'import math\n\nh = [3.0, 4.0]\nprint(math.sqrt(sum(v * v for v in h)))', '5.0', 'The norm is the square root of the sum of squares.'),
      c('Sequence output shape', 'For batch=2, time=5 and hidden=8, print the output shape of a sequence model.', 'batch, time, hidden = 2, 5, 8\n# TODO: print the shape\n', 'batch, time, hidden = 2, 5, 8\nprint((batch, time, hidden))', '(2, 5, 8)', 'Keep batch, time and hidden dimensions in that order.'),
    ],
    logic: [
      q('Why does backpropagation through time suffer from vanishing gradients?', 'The gradient is a product of the recurrent Jacobian at every step. Repeated multiplication by matrices with small singular values shrinks the signal exponentially with sequence length.'),
      q('Why is a bidirectional RNN unsuitable for real-time next-token prediction?', 'The backward direction needs the future tokens of the sequence. At generation time those tokens do not exist yet, so only the forward direction is available.'),
    ],
    debug: [
      d('Hidden state carries gradients across batches', 'hidden = 0.0\nfor batch in range(2):\n    hidden = hidden + 1.0\n    print(hidden)', 'The state is carried over, but nothing detaches it, so the graph grows across independent batches', 'for batch in range(2):\n    hidden = 0.0 + 1.0\n    print(hidden)'),
      d('The sequence axis is in the wrong place', 'import numpy as np\n\nx = np.zeros((2, 5, 8))\nprint(x.shape)', 'The model expects (time, batch, features) but receives (batch, time, features)', 'import numpy as np\n\nx = np.zeros((2, 5, 8))\nprint(np.transpose(x, (1, 0, 2)).shape)'),
    ],
  },
  dl17: {
    interview: [
      q('Why does TF-IDF downweight words that appear in many documents?', 'A term that appears everywhere, such as "the", carries little information for distinguishing documents. The inverse document frequency reduces its weight relative to rare, discriminative terms.'),
      q('What is the difference between stemming and lemmatisation?', 'Stemming chops affixes with simple rules and may produce non-words. Lemmatisation uses vocabulary and morphology to return a valid base form, usually at higher cost.'),
    ],
    coding: [
      c('Vocabulary size', 'For tokens ["a", "b", "a", "c"], print the number of unique tokens.', 'tokens = ["a", "b", "a", "c"]\n# TODO: print the vocabulary size\n', 'tokens = ["a", "b", "a", "c"]\nprint(len(set(tokens)))', '3', 'Convert the tokens to a set before counting.'),
      c('Cosine score of two vectors', 'For vectors [1, 0] and [1, 1], print cosine similarity rounded to 3 decimals.', 'import numpy as np\n\na = np.array([1.0, 0.0])\nb = np.array([1.0, 1.0])\n# TODO: print cosine similarity\n', 'import numpy as np\n\na = np.array([1.0, 0.0])\nb = np.array([1.0, 1.0])\nprint(round(float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b))), 3))', '0.707', 'Divide the dot product by both vector norms.'),
    ],
    logic: [
      q('Why does bag-of-words lose word order?', 'It counts occurrences and ignores positions, so "dog bites man" and "man bites dog" produce the same features. Order-sensitive tasks need n-grams or sequence models.'),
      q('Why can token accuracy be misleading for named entity recognition?', 'Most tokens are outside any entity, so a model that predicts "O" everywhere can score high accuracy. Entity-level precision and recall expose the missed entities.'),
    ],
    debug: [
      d('Training and inference tokenisation differ', 'train_tokens = ["Deep", "Learning"]\nserve_tokens = ["deep", "learning"]\nprint(train_tokens == serve_tokens)', 'The serving vocabulary sees different token strings, so many tokens become unknown', 'def tokenize(text):\n    return text.lower().split()\n\nprint(tokenize("Deep Learning") == tokenize("deep learning"))'),
      d('Padding appears on different sides', 'train_ids = [0, 0, 5, 6]\nserve_ids = [5, 6, 0, 0]\nprint(train_ids == serve_ids)', 'The model learned position-dependent patterns, but inference shifts every real token', 'def pad(ids):\n    return [0, 0] + ids\n\nprint(pad([5, 6]) == pad([5, 6]))'),
    ],
  },
  dl18: {
    interview: [
      q('Why scale attention scores by 1 over sqrt(d_k)?', 'Dot products of independent random vectors grow in variance with the key dimension. Without scaling, large scores push softmax into a saturated region with tiny gradients; dividing by sqrt(d) keeps the variance stable.'),
      q('Why does a decoder need a causal mask?', 'During training the whole target sequence is available at once. The mask prevents a position from attending to later positions, so the model cannot cheat by reading the token it is supposed to predict.'),
    ],
    coding: [
      c('Attention scale factor', 'For key dimension 64, print the attention scaling factor 1/sqrt(d).', 'import math\n\nd = 64\n# TODO: print the scale\n', 'import math\n\nd = 64\nprint(1 / math.sqrt(d))', '0.125', 'The factor is 1 over the square root of the head dimension.'),
      c('Per-head dimension', 'For d_model=512 and 8 attention heads, print each head dimension.', 'd_model, heads = 512, 8\n# TODO: print the head dimension\n', 'd_model, heads = 512, 8\nprint(d_model // heads)', '64', 'The model width is split evenly across heads.'),
    ],
    logic: [
      q('Why is self-attention permutation-invariant without positional encoding?', 'Attention compares every token with every other token and aggregates them; it has no inherent notion of order. Shuffling the inputs shuffles the outputs without changing the relationships, so position must be injected separately.'),
      q('Why does multi-head attention cost roughly the same as one full-width head?', 'Each head uses a slice of the model width, so the total projection and attention work is divided across heads. The main cost is comparable; multiple heads add representational variety rather than proportionally more width.'),
    ],
    debug: [
      d('The mask is applied after softmax', 'import numpy as np\n\nscores = np.array([1.0, 2.0, 3.0])\nmask = np.array([True, True, False])\nprobs = np.exp(scores) / np.exp(scores).sum()\nprint(probs.tolist())', 'The masked position still receives probability mass, because it was only removed after normalisation', 'import numpy as np\n\nscores = np.array([1.0, 2.0, 3.0])\nmask = np.array([True, True, False])\nmasked = np.where(mask, scores, -np.inf)\ne = np.exp(masked - masked.max())\nprint((e / e.sum()).tolist())'),
      d('The decoder can see the future', 'import numpy as np\n\ntokens = np.array([1.0, 2.0, 3.0])\nprint(tokens.tolist())', 'Every position attends to every other position, so training can read future targets', 'import numpy as np\n\ntokens = np.array([1.0, 2.0, 3.0])\nmask = np.tril(np.ones((3, 3), dtype=bool))\nprint(mask.astype(int).tolist())'),
    ],
  },
  dl19: {
    interview: [
      q('What does AutoTokenizer guarantee when loading a checkpoint?', 'It loads the tokenizer configuration and vocabulary associated with that checkpoint, so token ids match the pretrained embedding matrix. It does not guarantee the text preprocessing is appropriate for your language or domain.'),
      q('Why use LoRA instead of full fine-tuning?', 'LoRA freezes the base weights and trains small low-rank adapters. That cuts trainable parameters and optimizer memory, allows many task adapters to share one base model, and reduces catastrophic forgetting.'),
    ],
    coding: [
      c('LoRA trainable percentage', 'For 1,000,000 trainable parameters out of 100,000,000 total, print the percentage.', 'trainable, total = 1_000_000, 100_000_000\n# TODO: print the percentage\n', 'trainable, total = 1_000_000, 100_000_000\nprint(trainable / total * 100)', '1.0', 'Divide trainable by total and multiply by 100.'),
      c('Batch token count', 'For 4 sequences of 128 tokens, print the total token count.', 'batch, length = 4, 128\n# TODO: print the total\n', 'batch, length = 4, 128\nprint(batch * length)', '512', 'Multiply batch size by sequence length.'),
    ],
    logic: [
      q('Why must the tokenizer match the pretrained model?', 'The model\'s embedding matrix maps integer ids to vectors. A different tokenizer produces different ids for the same text, so the model reads unrelated embeddings.'),
      q('Why can a model with a strong benchmark score fail in production?', 'The benchmark may not match the production distribution, labels, language or latency constraints. Contamination, spurious shortcuts and different preprocessing can also inflate the benchmark result.'),
    ],
    debug: [
      d('Long inputs are never truncated', 'max_length = 8\ntokens = list(range(12))\nprint(len(tokens), max_length)', 'The sequence exceeds the model maximum and the batch cannot be stacked to a fixed length', 'max_length = 8\ntokens = list(range(12))[:max_length]\nprint(len(tokens), max_length)'),
      d('Causal LM labels are not shifted', 'labels = [1, 2, 3]\ninputs = [1, 2, 3]\nprint(inputs, labels)', 'The model is trained to copy the current token instead of predicting the next one', 'inputs = [1, 2, 3]\nlabels = inputs[1:] + [-100]\nprint(inputs, labels)'),
    ],
  },
  dl20: {
    interview: [
      q('Why does the KL term in a VAE objective matter?', 'It pulls the encoded distribution toward the prior, which keeps the latent space smooth and sampleable. Without it, the encoder can memorise each input as a narrow, disconnected region.'),
      q('Why is GAN training unstable?', 'The generator and discriminator are optimised against each other, so their objectives keep shifting. The balance is delicate: a too-strong discriminator gives weak generator gradients, while a too-weak one gives no useful signal.'),
    ],
    coding: [
      c('Autoencoder reconstruction error', 'For target [1, 0] and reconstruction [0.8, 0.2], print MSE rounded to 3 decimals.', 'import numpy as np\n\ntarget = np.array([1.0, 0.0])\nrecon = np.array([0.8, 0.2])\n# TODO: print MSE\n', 'import numpy as np\n\ntarget = np.array([1.0, 0.0])\nrecon = np.array([0.8, 0.2])\nprint(round(float(((target - recon) ** 2).mean()), 3))', '0.04', 'Square each error, then average.'),
      c('Generator parameter count', 'For layers 16 -> 32 -> 3 with biases, print the parameter count.', 'layers = [16, 32, 3]\n# TODO: print the parameter count\n', 'layers = [16, 32, 3]\nprint((16 + 1) * 32 + (32 + 1) * 3)', '643', 'Each layer has weights plus a bias per output unit.'),
    ],
    logic: [
      q('Why can a GAN generator ignore part of its noise vector?', 'If the discriminator does not reward variation along a latent direction, the generator has no incentive to use it. The mapping collapses, and different noise samples produce similar outputs.'),
      q('Why are VAE reconstructions often blurry?', 'The decoder averages over plausible outputs under a pixel-wise likelihood, and the KL term smooths the latent space. Both effects favour safe averages over sharp detail.'),
    ],
    debug: [
      d('The discriminator labels are reversed', 'real_label = 0\nfake_label = 1\nprint(real_label, fake_label)', 'The discriminator is taught that real data is fake, so the generator receives the wrong signal', 'real_label = 1\nfake_label = 0\nprint(real_label, fake_label)'),
      d('The VAE samples without reparameterisation', 'mu, logvar = 0.0, 0.0\nz = mu\nprint(z)', 'Sampling is disconnected from the encoder parameters, so the gradient cannot flow through z', 'import random\n\nmu, logvar = 0.0, 0.0\neps = random.gauss(0, 1)\nz = mu + eps * (logvar / 2) ** 0.5\nprint(round(z, 3))'),
    ],
  },
  dl21: {
    interview: [
      q('Why can x_t be sampled directly from x_0 without iterating every diffusion step?', 'The forward process is a Markov chain of Gaussian additions, and the composition of those Gaussians is another Gaussian. A closed-form alpha-bar therefore gives the distribution of x_t in one step.'),
      q('Why is predicting the added noise equivalent to denoising?', 'Given x_t and the predicted noise, you can subtract the scaled noise to estimate the clean x_0. The network learns the noise direction, and the sampler turns that estimate back into a denoised step.'),
    ],
    coding: [
      c('Cumulative signal coefficient', 'For betas [0.1, 0.2], print alpha-bar after both steps rounded to 3 decimals.', 'betas = [0.1, 0.2]\n# TODO: print (1 - b1) * (1 - b2)\n', 'betas = [0.1, 0.2]\nprint(round((1 - betas[0]) * (1 - betas[1]), 3))', '0.72', 'Multiply the keep factors, not the betas.'),
      c('Classifier-free guidance blend', 'For unconditional noise 0.1, conditional noise 0.7 and guidance 3, print the guided prediction rounded to 2 decimals.', 'uncond, cond, scale = 0.1, 0.7, 3.0\n# TODO: print uncond + scale * (cond - uncond)\n', 'uncond, cond, scale = 0.1, 0.7, 3.0\nprint(round(uncond + scale * (cond - uncond), 2))', '1.9', 'Guidance extrapolates from the unconditional prediction toward the conditional one.'),
    ],
    logic: [
      q('Why does diffusion sampling need many steps?', 'Each reverse step only removes a small amount of noise. The model approximates the reverse of a fine-grained chain, so fewer, larger steps introduce discretisation error and degrade the sample.'),
      q('Why does latent diffusion reduce compute compared with pixel diffusion?', 'The diffusion process runs in a compressed latent space with far fewer spatial elements. The heavy denoiser operates on latents, and a decoder reconstructs pixels only at the end.'),
    ],
    debug: [
      d('The noise schedule runs backwards', 'import numpy as np\n\nbetas = np.array([0.1, 0.2, 0.4])\nalpha_bar = np.cumprod(1 - betas)\nprint(alpha_bar.tolist())', 'The signal is being removed in increasing steps instead of a monotonic forward schedule; the sampler receives the wrong variance', 'import numpy as np\n\nbetas = np.array([0.1, 0.2, 0.4])\nalpha_bar = np.cumprod(1 - betas)\nprint((1 - alpha_bar).tolist())'),
      d('Text conditioning is dropped at inference', 'prompt = "a red fox"\nconditioning = None\nprint(prompt, conditioning)', 'The denoiser receives no text embedding, so the prompt cannot influence the sample', 'prompt = "a red fox"\nconditioning = "text embedding"\nprint(prompt, conditioning)'),
    ],
  },
  dl22: {
    interview: [
      q('What is the difference between self-supervised pretraining and fine-tuning?', 'Pretraining learns a general representation from a proxy task without manual labels. Fine-tuning adapts that representation to a labelled downstream task, often with a smaller learning rate.'),
      q('Why does a graph neural network often normalise the adjacency matrix?', 'Without normalisation, high-degree nodes accumulate much larger sums and dominate the representation. Degree normalisation keeps message magnitudes comparable across nodes.'),
    ],
    coding: [
      c('Triplet margin loss', 'For d_pos=0.1, d_neg=0.6 and margin=0.3, print the loss rounded to 2 decimals.', 'd_pos, d_neg, margin = 0.1, 0.6, 0.3\n# TODO: print max(0, d_pos - d_neg + margin)\n', 'd_pos, d_neg, margin = 0.1, 0.6, 0.3\nprint(round(max(0.0, d_pos - d_neg + margin), 2))', '0.0', 'The positive is already closer than the negative by more than the margin.'),
      c('Bootstrapped Q-learning target', 'For reward=1, gamma=0.9 and max next Q=2, print the target rounded to 2 decimals.', 'reward, gamma, max_q = 1.0, 0.9, 2.0\n# TODO: print reward + gamma * max_q\n', 'reward, gamma, max_q = 1.0, 0.9, 2.0\nprint(round(reward + gamma * max_q, 2))', '2.8', 'The target combines the immediate reward and the discounted bootstrap value.'),
    ],
    logic: [
      q('Why does contrastive learning need negative pairs?', 'The objective pulls an anchor toward its positive and pushes it away from negatives. Without negatives, collapsing every input to the same representation would satisfy the objective.'),
      q('Why must a graph dataset be split by nodes, edges or time rather than randomly?', 'Connected nodes and edges share information, so a random split can put the same structure or near-duplicate neighbourhoods in both train and test. The evaluation then measures memorisation, not generalisation.'),
    ],
    debug: [
      d('The positive pair is mismatched', 'anchor = "cat"\npositive = "dog"\nprint(anchor, positive)', 'The contrastive loss pulls the anchor toward an unrelated example, teaching the wrong invariance', 'anchor = "cat"\npositive = "cat photo"\nprint(anchor, positive)'),
      d('The DQN target uses the online network', 'q_online = 3.0\nq_target = 3.0\nprint(q_online, q_target)', 'Bootstrapping from the network being updated makes the target move with every step and destabilises training', 'q_online = 3.0\nq_target = 2.0\nprint(q_online, q_target)'),
    ],
  },
  dl23: {
    interview: [
      q('Why does mixed precision usually keep a master copy of the weights in FP32?', 'FP16 has limited precision, so small gradient updates can round to zero. Keeping an FP32 master copy preserves those updates while the forward and backward matmuls run in half precision.'),
      q('Why does quantisation reduce memory but not always latency?', 'Smaller weights use less storage and bandwidth, but some hardware lacks fast low-precision kernels or must dequantise on the fly. Kernel launch overhead and memory layout can erase the theoretical gain.'),
    ],
    coding: [
      c('FP16 weight memory', 'For 2 billion parameters at 2 bytes each, print the size in gigabytes (1e9 bytes per GB).', 'params = 2_000_000_000\nbytes_per_param = 2\n# TODO: print GB\n', 'params = 2_000_000_000\nbytes_per_param = 2\nprint(params * bytes_per_param / 1e9)', '4.0', 'Multiply parameters by bytes, then divide by 1e9.'),
      c('Gradient accumulation steps', 'For a target batch of 256 and a micro-batch of 32, print the number of accumulation steps.', 'target, micro = 256, 32\n# TODO: print the steps\n', 'target, micro = 256, 32\nprint(target // micro)', '8', 'Accumulate enough micro-batches to reach the target batch.'),
    ],
    logic: [
      q('Why does gradient checkpointing increase compute?', 'It discards intermediate activations during the forward pass and recomputes them during backward. That saves memory at the cost of extra forward computation.'),
      q('Why can pruning fail to speed up a dense model?', 'Removing individual weights often leaves a sparse pattern that dense hardware cannot exploit. Without structured sparsity or a sparse kernel, the same dense operations still run.'),
    ],
    debug: [
      d('The loss is computed in FP16', 'loss = 1e-8\nscaled = loss\nprint(scaled)', 'A tiny loss underflows in FP16, so the gradient becomes zero', 'loss = 1e-8\nscale = 1024\nscaled = loss * scale\nprint(scaled)'),
      d('Throughput is measured without warm-up', 'times = [0.5, 0.2, 0.2]\nprint(sum(times) / len(times))', 'The first run includes compilation and cache warm-up, so the average understates steady-state throughput', 'times = [0.5, 0.2, 0.2]\nwarm = times[1:]\nprint(sum(warm) / len(warm))'),
    ],
  },
  dl24: {
    interview: [
      q('Why should preprocessing be versioned together with the model?', 'A model expects the exact input transform it was trained with. If serving uses a different resize, scaler or tokenizer, predictions silently drift even though the weights are unchanged.'),
      q('Why is p99 latency more useful than average latency for a service?', 'Averages hide slow tail requests, which are often the ones users notice and which can exhaust connection pools. p99 exposes the worst realistic experience.'),
    ],
    coding: [
      c('Batch throughput', 'For batch size 8 and latency 20 ms, print requests per second.', 'batch, latency_ms = 8, 20\n# TODO: print requests per second\n', 'batch, latency_ms = 8, 20\nprint(batch / (latency_ms / 1000))', '400.0', 'Convert milliseconds to seconds before dividing.'),
      c('Request failure percentage', 'For 5 errors out of 250 requests, print the error rate as a percentage.', 'errors, requests = 5, 250\n# TODO: print the percentage\n', 'errors, requests = 5, 250\nprint(errors / requests * 100)', '2.0', 'Divide errors by total requests and multiply by 100.'),
    ],
    logic: [
      q('Why load the model once at service startup instead of per request?', 'Loading weights and warming kernels is expensive. Reusing one process-level model removes that cost from the request path and keeps latency predictable.'),
      q('Why is an HTTP 200 health check insufficient?', 'A process can return 200 while its model failed to load, its dependency is unavailable or it is serving stale weights. Readiness should exercise the actual prediction path or a meaningful dependency check.'),
    ],
    debug: [
      d('Training and serving resize differently', 'train_size = 224\nserve_size = 256\nprint(train_size, serve_size)', 'The model receives a different spatial scale at inference, shifting every feature distribution', 'train_size = 224\nserve_size = 224\nprint(train_size, serve_size)'),
      d('The endpoint trusts any input shape', 'payload = {"pixels": []}\nprint(payload)', 'An empty or malformed tensor reaches the model and raises a 500 instead of a clear 422', 'payload = {"pixels": []}\nvalid = len(payload["pixels"]) == 224 * 224 * 3\nprint(valid)'),
    ],
  },
  dl25: {
    interview: [
      q('What belongs in a reproducible experiment run?', 'The code revision, data version, hyperparameters, random seeds, environment or container image, metrics and the resulting artifact. Without those, a score cannot be reproduced or compared.'),
      q('How do data drift and concept drift differ?', 'Data drift means the input distribution changed while the input-to-output relationship stayed similar. Concept drift means that relationship itself changed, so the same input now maps to a different target.'),
    ],
    coding: [
      c('Prediction drift gap', 'For training mean 0.5 and live mean 0.62, print the absolute gap rounded to 2 decimals.', 'train_mean, live_mean = 0.5, 0.62\n# TODO: print the gap\n', 'train_mean, live_mean = 0.5, 0.62\nprint(round(abs(live_mean - train_mean), 2))', '0.12', 'Use the absolute difference.'),
      c('Model artifact tag', 'For name "resnet" and version 21, print "resnet-21".', 'name, version = "resnet", 21\n# TODO: print the tag\n', 'name, version = "resnet", 21\nprint(f"{name}-{version}")', 'resnet-21', 'Use an f-string with a hyphen.'),
    ],
    logic: [
      q('Why is a drift alert not a command to retrain immediately?', 'Drift may be harmless, a logging change or a temporary seasonal shift. Retraining on unvalidated new data can make the model worse; the alert should trigger investigation first.'),
      q('Why keep old model artifacts after a deployment?', 'They enable rollback, incident comparison and reproduction of past predictions. A new model can fail in ways that only the previous artifact can quickly resolve.'),
    ],
    debug: [
      d('Test rows appear in training', 'train_ids = {1, 2, 3}\ntest_ids = {2, 4}\nprint(train_ids & test_ids)', 'Row 2 is in both splits, so the test score includes memorised data', 'train_ids = {1, 2, 3}\ntest_ids = {4, 5}\nprint(train_ids & test_ids)'),
      d('Predictions have no model version', 'log = {"input_id": 7, "pred": 1}\nprint(log)', 'An incident cannot be traced back to the exact artifact that served the prediction', 'log = {"input_id": 7, "pred": 1, "model_version": "resnet-21"}\nprint(log["model_version"])'),
    ],
  },
  dl26: {
    interview: [
      q('Why is removing protected attributes not enough to make a model fair?', 'Other features can encode the protected attribute through correlations, geography or history. The model can still discriminate through proxies even when the protected column is absent.'),
      q('What is a model card and who is it for?', 'A short document describing intended use, training data, evaluation results, limitations and ethical considerations. It helps downstream users, reviewers and operators decide whether the model is appropriate.'),
    ],
    coding: [
      c('Demographic parity gap', 'For selection rates 0.7 and 0.5, print the absolute gap.', 'rate_a, rate_b = 0.7, 0.5\n# TODO: print the gap\n', 'rate_a, rate_b = 0.7, 0.5\nprint(round(abs(rate_a - rate_b), 2))', '0.2', 'Demographic parity compares selection rates.'),
      c('Redact email addresses', 'Replace the email in "write to sam@example.com" with [redacted]. Print the result.', 'import re\n\ntext = "write to sam@example.com"\n# TODO: print the redacted text\n', 'import re\n\ntext = "write to sam@example.com"\nprint(re.sub(r"[\\w.+-]+@[\\w.-]+", "[redacted]", text))', 'write to [redacted]', 'Match the local part, @, and domain.'),
    ],
    logic: [
      q('Why can equal overall accuracy hide unfairness?', 'A model can be accurate on the majority group and much worse on a smaller group while the pooled number stays high. Metrics must be broken down by subgroup.'),
      q('Why is a saliency map not proof that a model is trustworthy?', 'Saliency shows sensitivity to input perturbations, not causal reasoning or correctness. It can be noisy, unstable and misleading, so it should support an explanation rather than certify the model.'),
    ],
    debug: [
      d('PII is written to logs', 'log = {"email": "sam@example.com", "pred": 1}\nprint(log)', 'Personal data is now retained in an unsecured log stream', 'log = {"user_id": "u-42", "pred": 1}\nprint(log)'),
      d('Only aggregate accuracy is reported', 'a = {"accuracy": 0.95}\nb = {"accuracy": 0.55}\nprint((a["accuracy"] + b["accuracy"]) / 2)', 'The average hides a subgroup with much worse performance', 'a = {"accuracy": 0.95}\nb = {"accuracy": 0.55}\nprint({"group_a": a["accuracy"], "group_b": b["accuracy"]})'),
    ],
  },
};
