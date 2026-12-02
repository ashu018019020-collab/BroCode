import { t, q, c, d, m } from './_shared.mjs';

/** Phase 7 — advanced topics and the engineering that makes models affordable. */
export default [
  {
    id: 'dl22',
    no: 22,
    phase: 'Phase 7 · Advanced specialization',
    phaseNo: 7,
    title: 'Advanced Deep Learning Topics',
    level: 'advanced',
    hours: 18,
    goal: 'Recognise self-supervised, multimodal, graph and reinforcement-learning setups and know when each applies.',
    brief: 'Contrastive learning, metric learning, multimodal models, GNNs, deep RL, interpretability and research reproduction.',
    topics: [
      t('Self-supervised and contrastive learning', 'Self-supervised learning creates a training signal from the data itself: predict a masked token, solve a jigsaw, or pull two augmented views of the same image together. Contrastive learning treats the other views as positives and the rest of the batch as negatives.', {
        simple: 'Self-supervised me label ki zaroorat nahi hoti — data se hi task ban jata hai, jaise same image ke do views ko paas laana aur dusri images ko door karna.',
        pro: 'InfoNCE maximises the similarity of a positive pair relative to negatives in a temperature-scaled softmax. A large batch or a memory queue provides enough negatives; the temperature controls how sharply the model separates them.',
        code: 'import numpy as np\n\nX = np.array([[1.0, 0.0], [0.0, 1.0], [-1.0, 0.0]])\nS = X @ X.T\nprint(S.astype(int).tolist())',
        output: '[[1, 0, -1], [0, 1, 0], [-1, 0, 1]]',
        realWorld: 'CLIP, SimCLR and MoCo learn representations without labels, which is why they transfer well to downstream tasks with little data.',
        mistakes: ['Creating positives that are actually different classes', 'Using a temperature so low that training becomes unstable'],
        revision: ['Self-supervision invents the label', 'Contrastive: positives close, negatives far', 'Temperature matters'],
      }),
      t('Metric learning and triplet loss', 'Metric learning learns an embedding where distance reflects similarity. A triplet has an anchor, a positive of the same class and a negative of another; the loss pushes the positive closer than the negative by a margin. It is the basis of face recognition and retrieval.', {
        code: 'import numpy as np\n\na = np.array([1.0, 0.0])\np = np.array([0.9, 0.1])\nn = np.array([0.0, 1.0])\nd_pos = np.linalg.norm(a - p)\nd_neg = np.linalg.norm(a - n)\nloss = max(0.0, d_pos - d_neg + 0.2)\nprint(round(float(d_pos), 3), round(float(d_neg), 3), round(float(loss), 3))',
        output: '0.141 1.414 0.0',
        pro: 'Hard negative mining is essential: easy negatives produce zero loss and no learning. Triplet loss is often combined with a classification loss or replaced by ArcFace-style angular margins.',
        realWorld: 'A face-unlock model is an embedding model; the threshold is calibrated separately from the training loss.',
        revision: ['Triplet = anchor, positive, negative', 'Margin prevents collapse', 'Mine hard negatives'],
      }),
      t('Multimodal and vision-language models', 'A multimodal model maps images and text into a shared embedding space. CLIP trains an image encoder and a text encoder with a contrastive objective over matched pairs, so a zero-shot classifier can compare an image with candidate captions.', {
        code: 'import numpy as np\n\nimage = np.array([1.0, 0.0])\ntext = np.array([0.8, 0.2])\ncos = image @ text / (np.linalg.norm(image) * np.linalg.norm(text))\nprint(round(float(cos), 3))',
        output: '0.97',
        pro: 'Zero-shot classification compares an image embedding with encoded prompts such as "a photo of a {class}". Prompt wording and class balance affect accuracy, so evaluate the actual prompt set.',
        realWorld: 'Image search, content moderation and captioning all use shared image–text representations.',
        mistakes: ['Assuming zero-shot is unbiased across classes', 'Comparing unnormalized embeddings'],
        revision: ['Shared embedding space', 'CLIP-style contrastive training', 'Zero-shot depends on prompts'],
      }),
      t('Graph neural networks and message passing', 'A graph has nodes, edges and features. A GNN updates each node by aggregating messages from its neighbours, then combining them with its own state. Stacking layers expands the neighbourhood a node can see. Attention can weight neighbours instead of averaging them.', {
        code: 'import numpy as np\n\nA = np.array([[0, 1, 1], [1, 0, 0], [1, 0, 0]], dtype=float)\nH = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])\nagg = A @ H\nprint(agg.tolist())',
        output: '[[1.0, 2.0], [1.0, 0.0], [1.0, 0.0]]',
        pro: 'Normalise the adjacency (D⁻¹A or D^-1/2 A D^-1/2) so high-degree nodes do not dominate. Over-smoothing limits depth: after many layers, node representations become indistinguishable.',
        realWorld: 'Fraud rings, molecules, recommendation graphs and knowledge graphs are natural GNN problems.',
        revision: ['Message passing aggregates neighbours', 'Normalise the adjacency', 'Depth causes over-smoothing'],
      }),
      t('Deep reinforcement learning and interpretability', 'An RL agent observes a state, takes an action, receives a reward and updates a policy. A Deep Q-Network predicts action values with a neural network and uses a target network plus replay memory for stability. Interpretability tools such as saliency, SHAP and attention maps help explain a model, but none is a proof of correctness.', {
        code: 'reward, gamma, max_next_q = 1.0, 0.9, 2.0\ntarget = reward + gamma * max_next_q\nprint(target)',
        output: '2.8',
        pro: 'The DQN target is r + γ max_a′ Q_target(s′, a′). A separate target network prevents the moving target from destabilising training; replay breaks correlation between consecutive samples.',
        realWorld: 'RL is used in games, robotics, recommendation and control; most business problems are better framed as supervised learning or bandits.',
        revision: ['RL = state, action, reward, policy', 'DQN uses replay + target network', 'Interpretability is evidence, not proof'],
      }),
    ],
    interview: [
      q('What is the difference between supervised and self-supervised learning?', 'Supervised learning uses human-provided labels. Self-supervised learning derives a supervisory signal from the data itself, such as predicting a masked token or matching two augmented views, and often pretrains a representation for later fine-tuning.'),
      q('Why is a target network used in DQN?', 'The bootstrapped target depends on the same network being updated, which makes training chase a moving target. A periodically copied target network stabilises the regression.'),
    ],
    coding: [
      c('Triplet loss', 'For distances d_pos=0.2, d_neg=0.5 and margin=0.3, print the triplet loss.', 'd_pos, d_neg, margin = 0.2, 0.5, 0.3\n# TODO: print the loss\n', 'd_pos, d_neg, margin = 0.2, 0.5, 0.3\nprint(max(0.0, d_pos - d_neg + margin))', '0.0', 'The positive is already farther than the negative by less than the margin? Compute 0.2 − 0.5 + 0.3 = 0.'),
      c('Graph aggregation', 'For adjacency [[0,1],[1,0]] and features [[1,2],[3,4]], print the neighbour sum for each node.', 'import numpy as np\n\nA = np.array([[0, 1], [1, 0]], dtype=float)\nH = np.array([[1.0, 2.0], [3.0, 4.0]])\n# TODO: print A @ H\n', 'import numpy as np\n\nA = np.array([[0, 1], [1, 0]], dtype=float)\nH = np.array([[1.0, 2.0], [3.0, 4.0]])\nprint((A @ H).tolist())', '[[3.0, 4.0], [1.0, 2.0]]', 'Each node receives the other node\'s features.'),
    ],
    logic: [
      q('Why does a contrastive batch need negatives?', 'Without negatives, the model can map every input to the same vector and satisfy the positive objective. Negatives force it to preserve distinctions.'),
      q('Why does a deep GNN eventually lose performance?', 'Repeated neighbourhood aggregation over-smooths node features until all nodes in a connected component look alike. Residual connections, jumping knowledge or fewer layers help.'),
    ],
    debug: [
      d('A positive pair from different classes', 'pairs = [("cat", "cat"), ("cat", "dog")]\nprint(pairs)', 'The second pair teaches the model that a cat and a dog are the same, which corrupts the embedding', 'pairs = [("cat", "cat"), ("cat", "tiger")]\nprint(pairs)'),
      d('An unnormalised adjacency explodes', 'import numpy as np\n\nA = np.array([[0, 5], [5, 0]], dtype=float)\nH = np.ones((2, 2))\nprint((A @ H).sum())', 'The scale grows with degree and destabilises deep layers', 'import numpy as np\n\nA = np.array([[0, 5], [5, 0]], dtype=float)\nd = A.sum(axis=1, keepdims=True)\nA_norm = A / d\nH = np.ones((2, 2))\nprint((A_norm @ H).sum())'),
    ],
    practice: [
      { title: 'DQN target', task: 'For reward=2, gamma=0.5 and max next Q=4, print the target.', solution: 'print(2 + 0.5 * 4)', expected: '4.0' },
      { title: 'Cosine match', task: 'For [1,0] and [0,1], print cosine similarity.', solution: 'import numpy as np\na = np.array([1.0, 0.0])\nb = np.array([0.0, 1.0])\nprint(round(float(a @ b / (np.linalg.norm(a) * np.linalg.norm(b))), 3))', expected: '0.0' },
    ],
    mini: {
      title: 'Contrastive retrieval',
      brief: 'Train or simulate an embedding space and evaluate top-1 retrieval on a small labelled set.',
      steps: ['Create pairs of augmented views.', 'Train a small encoder with an InfoNCE-style loss.', 'Compute a similarity matrix for the validation set.', 'Report top-1 and top-5 retrieval accuracy.'],
    },
    lab: {
      title: 'Graph milestone',
      brief: 'Implement one message-passing layer and a node-classification head on a small citation graph.',
      milestones: ['Build the normalized adjacency matrix.', 'Implement the aggregation and linear transform.', 'Train a two-layer GCN on a train split.', 'Report accuracy on the held-out nodes.'],
    },
    defense: [
      q('How would you decide between a GNN and a tabular model for fraud detection?', 'If the fraud depends on relationships (shared devices, accounts, merchants), a GNN can use that structure. If the signal is in each row, a gradient-boosted tree is simpler and stronger. Compare both on a time-based split.'),
      q('What makes an explanation of a deep model trustworthy?', 'Agreement across methods, stability under small input changes, and validation against known behaviour. An attention map or saliency map alone is a hint, not a causal explanation.'),
    ],
    checkpoint: [
      m('What does contrastive learning pull together?', ['Different views of the same example', 'Random unrelated examples', 'The model weights'], 'Different views of the same example', 'Positive pairs are augmented views of the same instance.'),
      m('What does a triplet loss use?', ['Anchor, positive and negative', 'Only positives', 'Two labels and a box'], 'Anchor, positive and negative', 'The margin separates the positive from the negative.'),
      m('What does a GNN aggregate?', ['Neighbour features', 'Only the node itself', 'The learning rate'], 'Neighbour features', 'Message passing combines neighbours with the node state.'),
      m('What stabilises DQN training?', ['Replay memory and a target network', 'A larger learning rate', 'Removing rewards'], 'Replay memory and a target network', 'They reduce correlation and the moving-target problem.'),
    ],
  },
  {
    id: 'dl23',
    no: 23,
    phase: 'Phase 7 · Advanced specialization',
    phaseNo: 7,
    title: 'Deep Learning Optimization and Performance',
    level: 'professional',
    hours: 16,
    goal: 'Measure memory, latency and throughput, then reduce them with mixed precision, quantization, pruning and distillation.',
    brief: 'GPU memory, AMP, gradient checkpointing, profiling, quantization, pruning, distillation, ONNX and inference batching.',
    topics: [
      t('GPU memory and mixed precision', 'GPU memory holds weights, gradients, optimizer states and activations. Adam adds two states per parameter, so training memory is several times the model size. FP16/BF16 halve weight and activation memory and use faster tensor cores, while FP32 remains for the loss and master weights.', {
        simple: 'Model ke weights ke alawa gradients, optimizer states aur activations bhi memory lete hain. Mixed precision se memory kam aur speed zyada hoti hai, par loss FP32 me rakho.',
        pro: 'A rough training estimate is parameters × bytes × (1 weight + 1 gradient + optimizer states) plus activations. BF16 has the same exponent range as FP32 and is often more stable than FP16.',
        code: 'params = 7_000_000_000\nfor bytes_per_param in (2, 1, 0.5):\n    print(round(params * bytes_per_param / 1e9, 1))',
        output: '14.0\n7.0\n3.5',
        framework: 'from torch.cuda.amp import autocast, GradScaler\n\nscaler = GradScaler()\nwith autocast():\n    loss = loss_fn(model(xb), yb)\nscaler.scale(loss).backward()\nscaler.step(optimizer)\nscaler.update()',
        realWorld: 'A 7B model in FP16 needs about 14 GB just for weights; training with Adam needs far more, which is why QLoRA and sharding exist.',
        mistakes: ['Computing the loss in FP16 and losing precision', 'Forgetting to unscale before clipping'],
        revision: ['Weights + gradients + optimizer + activations', 'BF16 for stability, FP16 with a scaler', 'Loss in FP32'],
      }),
      t('Activation memory, checkpointing and accumulation', 'Activations saved for backpropagation dominate memory at long sequence lengths. Gradient checkpointing recomputes them during the backward pass instead of storing them, trading compute for memory. Gradient accumulation increases the effective batch without increasing peak activation memory.', {
        code: 'layers = 24\nprint(round(layers ** 0.5, 2))',
        output: '4.9',
        pro: 'Checkpointing every √L layers gives a good memory/compute trade-off; recomputation adds roughly one extra forward pass. Accumulation must scale the loss by 1/steps.',
        realWorld: 'Long-context fine-tuning usually needs checkpointing; a 32k-token sequence can otherwise exhaust a 40 GB GPU.',
        revision: ['Activations are the hidden cost', 'Checkpointing trades compute for memory', 'Accumulation trades time for batch size'],
      }),
      t('Quantization, pruning and distillation', 'Quantization stores weights and sometimes activations in lower precision, such as int8 or 4-bit. Pruning removes weights, channels or heads. Distillation trains a small student to match a large teacher\'s outputs, often combining hard labels with a soft distribution.', {
        code: 'import numpy as np\n\nalpha = 0.7\nce = 2.0\nkl = 1.0\nloss = alpha * ce + (1 - alpha) * kl\nprint(round(loss, 2))',
        output: '1.7',
        pro: 'Post-training quantization is cheap but can hurt accuracy; quantization-aware training recovers it. Structured pruning removes whole channels and actually speeds up dense hardware; unstructured sparsity needs hardware support.',
        realWorld: 'A mobile image model is often a distilled, quantized MobileNet; a server model may be int8 with a small accuracy drop.',
        mistakes: ['Quantizing without a calibration set', 'Pruning and reporting speedup on hardware that does not exploit sparsity'],
        revision: ['Quantization reduces bytes', 'Structured pruning reduces compute', 'Distillation transfers behaviour'],
      }),
      t('Profiling, ONNX and inference economics', 'Profile before optimising: measure data loading, forward time, backward time and host-device copies. Export to ONNX for portability and graph optimisations. Batching improves throughput but increases latency; the right batch size depends on the service-level objective.', {
        code: 'batch, latency_ms = 32, 50\nprint(round(batch / (latency_ms / 1000), 1))',
        output: '640.0',
        pro: 'Throughput = batch / latency for a saturated pipeline. Tail latency (p95/p99) matters more than the mean for user-facing services. Warm up the model before measuring; the first call includes compilation and allocation.',
        realWorld: 'A real-time detector needs low p99 latency; an overnight batch job optimises throughput and cost per item.',
        mistakes: ['Reporting a speedup without a baseline or warm-up', 'Optimising the model when the dataloader is the bottleneck'],
        revision: ['Measure before optimising', 'Warm up before timing', 'Batch size trades latency for throughput'],
      }),
    ],
    interview: [
      q('Why does training need much more memory than inference?', 'Training stores gradients, optimizer states and activations for backpropagation; inference only needs the weights and the current activations. Adam alone keeps two extra values per parameter.'),
      q('What is the difference between quantization and pruning?', 'Quantization reduces the number of bits per value; pruning removes values or structures. They are complementary and are often combined before deployment.'),
    ],
    coding: [
      c('Weight memory', 'For 3 billion parameters at 2 bytes each, print the size in GB.', 'params = 3_000_000_000\nbytes_per = 2\n# TODO: print GB\n', 'params = 3_000_000_000\nbytes_per = 2\nprint(params * bytes_per / 1e9)', '6.0', 'Bytes divided by 1e9 gives GB.'),
      c('Throughput', 'For batch 16 and latency 40 ms, print requests per second.', 'batch, latency_ms = 16, 40\n# TODO: print throughput\n', 'batch, latency_ms = 16, 40\nprint(batch / (latency_ms / 1000))', '400.0', 'Convert milliseconds to seconds, then divide.'),
    ],
    logic: [
      q('A model uses 24 GB of weights but the GPU has 24 GB. Why can it still fail?', 'The weights alone fill the memory; there is no room for activations, the CUDA context, the input batch or the output. Leave headroom and measure actual peak usage.'),
      q('Why can int8 quantization hurt a LayerNorm-heavy model?', 'Normalization is sensitive to small numerical differences, and per-tensor scaling can lose precision in a wide dynamic range. Per-channel scales and keeping sensitive layers in higher precision help.'),
    ],
    debug: [
      d('Measuring before warm-up', 'import time\nstart = time.time()\nmodel(x)\nprint(time.time() - start)', 'The first call includes allocation and compilation, so the timing is not representative', 'import time\n\ndef model(x):\n    return x * x\n\nx = 1\nmodel(x)\nstart = time.time()\nfor _ in range(10):\n    model(x)\nprint((time.time() - start) / 10)'),
      d('A speedup with no baseline', 'print("new model is faster")', 'There is no measured baseline, so the claim cannot be checked', 'baseline = 100.0\nnew = 60.0\nprint(round((baseline - new) / baseline * 100, 1), "%")'),
    ],
    practice: [
      { title: 'Int8 size', task: 'For 1.5B parameters at 1 byte each, print the size in GB.', solution: 'print(1_500_000_000 / 1e9)', expected: '1.5' },
      { title: 'Speedup', task: 'For baseline 200 ms and optimized 50 ms, print the speedup factor.', solution: 'print(200 / 50)', expected: '4.0' },
    ],
    mini: {
      title: 'Optimize an image classifier',
      brief: 'Take a pretrained classifier and produce a faster version with quantization and ONNX, measuring accuracy and latency.',
      steps: ['Measure baseline accuracy and p95 latency.', 'Export to ONNX and verify outputs match.', 'Apply dynamic or static quantization.', 'Report the accuracy/latency trade-off.'],
    },
    lab: {
      title: 'Performance milestone',
      brief: 'Profile a training step, identify the bottleneck and reduce peak memory without changing the model.',
      milestones: ['Profile data loading, forward, backward and optimizer time.', 'Enable mixed precision and measure the change.', 'Add gradient checkpointing or accumulation.', 'Report peak memory and throughput before and after.'],
    },
    defense: [
      q('How would you decide between a smaller model and a quantized larger model?', 'Measure both on the target hardware for accuracy, latency and memory. A quantized larger model may retain more accuracy but have worse latency; the service-level objective decides.'),
      q('What would you monitor in production besides latency?', 'Error rate, input distribution drift, output confidence, GPU memory and utilization, batch queue time and cost per request. Latency alone hides quality regressions.'),
    ],
    checkpoint: [
      m('What does mixed precision use for most operations?', ['FP16 or BF16', 'Only FP64', 'Integer math only'], 'FP16 or BF16', 'Lower precision accelerates supported hardware and reduces memory.'),
      m('What does gradient checkpointing trade?', ['Compute for memory', 'Accuracy for speed', 'Data for labels'], 'Compute for memory', 'It recomputes activations during the backward pass.'),
      m('Which pruning actually speeds up dense hardware?', ['Structured pruning', 'Unstructured sparsity only', 'Random weight removal'], 'Structured pruning', 'Removing whole channels reduces the matrix dimensions.'),
      m('Why warm up before timing inference?', ['The first call includes compilation and allocation', 'The model is cold', 'To increase the batch size'], 'The first call includes compilation and allocation', 'Warm-up makes repeated measurements representative.'),
    ],
  },
];
