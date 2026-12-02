import { t, q, c, d, m } from './_shared.mjs';

/** Phase 3 — the two framework modules. Code Bro runs the NumPy examples; framework code is for Colab. */
export default [
  {
    id: 'dl11',
    no: 11,
    phase: 'Phase 3 · PyTorch professional',
    phaseNo: 3,
    title: 'PyTorch from Beginner to Advanced',
    level: 'intermediate',
    hours: 26,
    goal: 'Write a complete PyTorch training loop with tensors, autograd, nn.Module, DataLoader, checkpoints and mixed precision.',
    brief: 'Tensors, devices, autograd, modules, losses, optimizers, DataLoader, training loops, checkpoints, AMP and profiling.',
    topics: [
      t('Tensors, shapes and devices', 'A torch.Tensor is an n-dimensional array with an optional gradient history. Every tensor lives on a device, usually CPU or cuda:0, and an operation requires both operands on the same device. Shapes follow the same rules as NumPy, with an extra leading batch dimension.', {
        simple: 'PyTorch tensor NumPy array jaisa hai, bas ye GPU par chal sakta hai aur gradients track kar sakta hai. Dono tensors same device par hone chahiye.',
        pro: 'A tensor carries storage, shape, stride, dtype, device and an autograd metadata node. `.to(device)` moves storage; `.view` changes shape without copying when the layout allows it.',
        code: 'import numpy as np\n\n# The same shape discipline PyTorch requires.\nx = np.zeros((8, 3, 32, 32))\nprint(x.shape)\nprint(x.reshape(8, -1).shape)',
        output: '(8, 3, 32, 32)\n(8, 3072)',
        torch: 'import torch\n\ndevice = "cuda" if torch.cuda.is_available() else "cpu"\nx = torch.randn(8, 3, 32, 32, device=device)\nprint(x.shape, x.device)\nflat = x.view(8, -1)\nprint(flat.shape)',
        mistakes: ['Mixing a CPU model with a CUDA batch', 'Using view after a transpose without contiguous()'],
        revision: ['Batch dimension first', 'Move model and data to the same device', 'view needs a compatible layout'],
      }),
      t('Autograd and nn.Module', 'PyTorch records operations on tensors with requires_grad=True and builds a graph. Calling backward() populates .grad for every leaf parameter. An nn.Module groups parameters and defines forward(); the framework handles registration, device moves and serialization.', {
        pro: 'The graph is freed after backward by default. `torch.no_grad()` disables recording for evaluation. `model.parameters()` yields leaves, which is what the optimizer updates.',
        code: 'w = 3.0\nx = 2.0\ny = 5.0\npred = w * x\nloss = (pred - y) ** 2\ngrad = 2 * (pred - y) * x\nprint(round(grad, 2))',
        output: '4.0',
        torch: 'import torch\nfrom torch import nn\n\nclass MLP(nn.Module):\n    def __init__(self, n_in, n_hidden, n_out):\n        super().__init__()\n        self.net = nn.Sequential(\n            nn.Linear(n_in, n_hidden), nn.ReLU(),\n            nn.Linear(n_hidden, n_out),\n        )\n    def forward(self, x):\n        return self.net(x)\n\nmodel = MLP(10, 32, 3)\nlogits = model(torch.randn(4, 10))\nprint(logits.shape)',
        realWorld: 'A custom Module is how a paper\'s architecture becomes reusable code; the forward method is the only thing you usually write.',
        revision: ['requires_grad builds the graph', 'backward fills .grad', 'no_grad for evaluation'],
      }),
      t('Dataset, DataLoader and a complete training loop', 'A Dataset returns one sample; a DataLoader batches, shuffles and optionally loads in parallel workers. The loop is zero_grad, forward, loss, backward, step. Evaluation switches to model.eval() and torch.no_grad(), then back to train().', {
        pro: 'The order matters: zero the gradients before backward, or the new gradients add to the old ones. `optimizer.step()` updates parameters; `scheduler.step()` usually runs once per epoch.',
        code: 'import numpy as np\n\nX = np.array([[1.0], [2.0], [3.0], [4.0]])\ny = np.array([[3.0], [5.0], [7.0], [9.0]])\nw, b = 0.0, 0.0\nfor epoch in range(200):\n    pred = X * w + b\n    err = pred - y\n    w -= 0.01 * float((err * X).mean())\n    b -= 0.01 * float(err.mean())\nprint(round(w, 2), round(b, 2))',
        output: '2.07 0.79',
        torch: 'from torch.utils.data import Dataset, DataLoader\n\nclass Rows(Dataset):\n    def __init__(self, xs, ys):\n        self.xs, self.ys = xs, ys\n    def __len__(self):\n        return len(self.xs)\n    def __getitem__(self, i):\n        return self.xs[i], self.ys[i]\n\nloader = DataLoader(Rows(xs, ys), batch_size=32, shuffle=True, num_workers=2)\nfor xb, yb in loader:\n    optimizer.zero_grad()\n    loss = loss_fn(model(xb), yb)\n    loss.backward()\n    optimizer.step()',
        visual: 'for epoch:\n  model.train()\n  for xb, yb in loader: zero_grad → forward → loss → backward → step\n  model.eval(); with torch.no_grad(): validate\n  scheduler.step()',
        mistakes: ['Calling backward without zeroing gradients', 'Forgetting model.eval() before validation', 'Shuffling the validation loader'],
        revision: ['zero_grad → forward → loss → backward → step', 'eval + no_grad for validation', 'One scheduler step per epoch'],
      }),
      t('Checkpoints, AMP, accumulation and profiling', 'A checkpoint should save model state, optimizer state, scheduler state and the epoch, so training can resume exactly. Mixed precision uses float16 or bfloat16 for most operations and float32 for the loss, roughly halving memory and speeding up supported GPUs. Gradient accumulation simulates a larger batch without the memory cost.', {
        pro: 'Use torch.autocast for the forward pass and a GradScaler for float16. With accumulation, divide the loss by the number of accumulation steps so the effective gradient matches a larger batch. Profile before optimising: data loading is often the bottleneck, not the GPU.',
        code: 'import numpy as np\n\nmicro_batch, accumulation = 8, 4\neffective = micro_batch * accumulation\nprint(effective)\nloss = 2.0\nscaled = loss / accumulation\nprint(round(scaled, 2))',
        output: '32\n0.5',
        torch: 'import torch\n\nscaler = torch.amp.GradScaler("cuda")\nfor step, (xb, yb) in enumerate(loader):\n    with torch.autocast("cuda", dtype=torch.float16):\n        loss = loss_fn(model(xb), yb) / accum_steps\n    scaler.scale(loss).backward()\n    if (step + 1) % accum_steps == 0:\n        scaler.step(optimizer)\n        scaler.update()\n        optimizer.zero_grad(set_to_none=True)\n\ntorch.save({\n    "model": model.state_dict(),\n    "optimizer": optimizer.state_dict(),\n    "epoch": epoch,\n}, "checkpoint.pt")',
        realWorld: 'A 7B-parameter model does not fit on one consumer GPU in float32; mixed precision and accumulation are what make fine-tuning feasible.',
        mistakes: ['Saving only the model weights and losing the optimizer state', 'Forgetting to unscale before clipping with AMP'],
        revision: ['Checkpoint model + optimizer + epoch', 'AMP needs a scaler for float16', 'Scale the loss by 1/accumulation'],
      }),
      t('Custom layers, hooks, profiling and distributed training', 'A custom layer subclasses nn.Module and registers its parameters. Forward hooks inspect activations; backward hooks inspect gradients. The profiler shows which kernels dominate. DistributedDataParallel replicates the model and averages gradients across processes, while DataParallel is the simpler single-process option.', {
        pro: 'DDP is the production default: one process per GPU, DistributedSampler for the shard, and gradients all-reduced during backward. Effective batch size is per-process batch × world size × accumulation.',
        realWorld: 'Profiling usually finds the dataloader or an unnecessary host-to-device copy before it finds a slow matrix multiply.',
        revision: ['Hooks for inspection, not production logic', 'Profile before optimising', 'DDP scales across processes'],
      }),
    ],
    interview: [
      q('Why does PyTorch require optimizer.zero_grad()?', 'backward() accumulates gradients into .grad. Without zeroing, each step adds the new gradient to all previous ones, so the effective update is wrong and grows over time.'),
      q('What is the difference between model.train() and model.eval()?', 'It toggles behaviour such as dropout and batch-norm running statistics. train() enables dropout and updates batch-norm statistics; eval() disables dropout and uses the stored statistics. It does not enable or disable autograd by itself.'),
    ],
    coding: [
      c('Count parameters in a dense layer', 'For a Linear layer with 128 inputs and 64 outputs, print the number of weights and biases.', 'n_in, n_out = 128, 64\n# TODO: print weights and biases\n', 'n_in, n_out = 128, 64\nprint(n_in * n_out)\nprint(n_out)', '8192\n64', 'Weights are in×out; there is one bias per output.'),
      c('Effective batch size', 'With micro-batch 16 and 4 accumulation steps, print the effective batch size.', 'micro, accum = 16, 4\n# TODO: print the effective batch size\n', 'micro, accum = 16, 4\nprint(micro * accum)', '64', 'Accumulation multiplies the per-step batch.'),
    ],
    logic: [
      q('A model is on CUDA but the batch is on CPU. What error do you expect?', 'A device mismatch such as "Expected all tensors to be on the same device". Move the batch to the model\'s device before the forward pass.'),
      q('Why divide the loss by the accumulation steps?', 'Each micro-batch contributes a gradient; summing them would make the effective gradient accumulation-times too large. Dividing keeps the average gradient comparable to one large batch.'),
    ],
    debug: [
      d('Gradients accumulate across steps', 'grad = 0.0\nfor step in range(3):\n    grad += 2.0\n    w = 1.0 - 0.1 * grad\n    print(step, w)', 'The update grows every step because the gradient is never reset', 'for step in range(3):\n    grad = 0.0\n    grad += 2.0\n    w = 1.0 - 0.1 * grad\n    print(step, w)'),
      d('Validation with dropout active', 'import numpy as np\n\nx = np.ones((1, 4))\nmask = np.array([[1, 0, 1, 0]], dtype=float)\n# prediction path uses dropout\nprint(x * mask / 0.5)', 'The prediction changes between runs and is systematically noisy', 'import numpy as np\n\nx = np.ones((1, 4))\n# model.eval(): dropout is the identity\nprint(x)'),
    ],
    practice: [
      { title: 'Linear output shape', task: 'For input (8, 20) and Linear(20, 5), print the output shape.', solution: 'batch, n_in, n_out = 8, 20, 5\nprint((batch, n_out))', expected: '(8, 5)' },
      { title: 'Gradient step count', task: 'With 1000 samples, batch size 50, and 3 epochs, print the number of optimizer steps.', solution: 'samples, batch, epochs = 1000, 50, 3\nprint((samples // batch) * epochs)', expected: '60' },
    ],
    mini: {
      title: 'Fashion-MNIST classifier',
      brief: 'Build a small PyTorch MLP for Fashion-MNIST, train for a few epochs and report validation accuracy.',
      steps: ['Load Fashion-MNIST with torchvision transforms.', 'Build a two-layer MLP and choose cross-entropy.', 'Train with Adam and evaluate each epoch.', 'Save the best checkpoint by validation accuracy.'],
    },
    lab: {
      title: 'Training-loop milestone',
      brief: 'Implement a resumable PyTorch training loop with checkpointing and early stopping.',
      milestones: ['Write train_one_epoch and evaluate functions.', 'Save model, optimizer and epoch after each improvement.', 'Reload and verify the next epoch continues.', 'Add gradient clipping and a learning-rate scheduler.'],
    },
    defense: [
      q('How would you debug a PyTorch model whose loss does not decrease?', 'Check the data pipeline first (labels, shapes, normalization), then the learning rate, then whether gradients are nonzero, then the loss/activation pairing. Overfit a single batch as a sanity check: a correct model should reach near-zero loss on ten examples.'),
      q('When would you use gradient accumulation instead of a larger batch?', 'When the desired batch does not fit in GPU memory. Accumulation averages gradients over several micro-batches, trading extra forward passes for lower peak memory.'),
    ],
    checkpoint: [
      m('What does model.eval() change?', ['Dropout and batch-norm behaviour', 'The model architecture', 'The optimizer learning rate'], 'Dropout and batch-norm behaviour', 'It switches layers to inference behaviour.'),
      m('What does optimizer.zero_grad() do?', ['Clears accumulated gradients', 'Resets the weights', 'Deletes the optimizer'], 'Clears accumulated gradients', 'PyTorch accumulates gradients by default.'),
      m('What does autocast do?', ['Runs eligible operations in lower precision', 'Compresses the dataset', 'Freezes the backbone'], 'Runs eligible operations in lower precision', 'Mixed precision speeds up supported hardware and reduces memory.'),
      m('Which file should a checkpoint contain to resume training?', ['Model, optimizer and epoch state', 'Only the loss value', 'Only the dataset'], 'Model, optimizer and epoch state', 'The optimizer state and position are needed for an exact resume.'),
    ],
  },
  {
    id: 'dl12',
    no: 12,
    phase: 'Phase 3 · PyTorch professional',
    phaseNo: 3,
    title: 'TensorFlow and Keras',
    level: 'intermediate',
    hours: 14,
    goal: 'Build, train and evaluate a Keras model, use tf.data and callbacks, and explain the trade-offs against PyTorch.',
    brief: 'TensorFlow graphs and eager execution, Keras Sequential/Functional/subclassing, compile/fit, callbacks, tf.data and deployment.',
    topics: [
      t('TensorFlow, graphs and eager execution', 'TensorFlow represents computation as tensors and operations. Eager execution runs operations immediately, which makes debugging feel like normal Python; tf.function compiles a Python function into a graph for performance and deployment. Variables are mutable tensors that hold model parameters.', {
        simple: 'TensorFlow me sab kuch tensor aur operation hai. Eager mode me code turant chalta hai, tf.function usko optimized graph me badal deta hai.',
        pro: 'A tf.function traces Python control flow into graph operations. Tensor shapes can be dynamic; use tf.TensorSpec to describe the input signature and avoid retracing on every call.',
        code: 'import numpy as np\n\nx = np.array([[1.0, 2.0], [3.0, 4.0]])\nprint(x.shape, x.dtype)',
        output: '(2, 2) float64',
        framework: 'import tensorflow as tf\n\nx = tf.constant([[1.0, 2.0], [3.0, 4.0]])\nprint(x.shape, x.dtype)\n\n@tf.function\ndef square(x):\n    return x * x\n\nprint(square(x))',
        mistakes: ['Using a tf.function with Python side effects that should run every call', 'Creating variables inside a traced function'],
        revision: ['Eager for debugging, graph for speed', 'tf.function traces a signature'],
      }),
      t('Keras APIs: Sequential, Functional and subclassing', 'Sequential is a linear stack of layers. Functional connects layers as a graph with explicit inputs and outputs, which supports branches and shared layers. Subclassing gives full Python control inside call(). Choose the simplest API that expresses the architecture.', {
        pro: 'Functional models are inspectable graphs, which helps with visualization and conversion. Subclassed models are harder to serialize automatically; provide get_config or save weights explicitly.',
        code: 'layers = [4, 8, 3]\nparams = sum((layers[i] + 1) * layers[i + 1] for i in range(len(layers) - 1))\nprint(params)',
        output: '67',
        framework: 'import tensorflow as tf\n\nmodel = tf.keras.Sequential([\n    tf.keras.layers.Input(shape=(10,)),\n    tf.keras.layers.Dense(32, activation="relu"),\n    tf.keras.layers.Dropout(0.2),\n    tf.keras.layers.Dense(3, activation="softmax"),\n])\nmodel.summary()',
        realWorld: 'A Functional model is the usual choice for a multi-input recommender with separate user and item branches.',
        revision: ['Sequential for a straight stack', 'Functional for branches', 'Subclassing for custom behaviour'],
      }),
      t('compile, fit, evaluate and callbacks', 'compile attaches an optimizer, loss and metrics. fit runs the training loop, batches the data and returns a history object. Callbacks add behaviour without editing the loop: early stopping, checkpointing, learning-rate reduction and TensorBoard logging.', {
        pro: 'Keras losses expect the label format the loss documents: sparse_categorical_crossentropy for integer labels, categorical_crossentropy for one-hot. Metrics are reported per batch and averaged, which can differ from a global metric on imbalanced data.',
        code: 'import numpy as np\n\nlogits = np.array([[2.0, 1.0, 0.1]])\ne = np.exp(logits - logits.max(axis=1, keepdims=True))\nprint(np.round(e / e.sum(axis=1, keepdims=True), 3).tolist())',
        output: '[[0.659, 0.242, 0.099]]',
        framework: 'model.compile(\n    optimizer=tf.keras.optimizers.Adam(1e-3),\n    loss="sparse_categorical_crossentropy",\n    metrics=["accuracy"],\n)\ncallbacks = [\n    tf.keras.callbacks.EarlyStopping(patience=3, restore_best_weights=True),\n    tf.keras.callbacks.ModelCheckpoint("best.keras", save_best_only=True),\n]\nhistory = model.fit(x_train, y_train, validation_split=0.2, epochs=20, batch_size=32, callbacks=callbacks)',
        mistakes: ['Using categorical_crossentropy with integer labels', 'Evaluating on the training set and calling it validation'],
        revision: ['compile defines the training contract', 'fit returns history', 'Callbacks keep the loop clean'],
      }),
      t('tf.data and input pipelines', 'tf.data builds a input pipeline: from_tensor_slices, shuffle, map, batch and prefetch. Mapping runs preprocessing per element; num_parallel_calls overlaps it with training. Prefetch overlaps the next batch with the current step, which is often the simplest large speedup.', {
        pro: 'Cache small datasets in memory, prefetch always, and keep expensive preprocessing in the graph or a vectorized NumPy op. AUTOTUNE lets TensorFlow choose the parallelism.',
        framework: 'ds = tf.data.Dataset.from_tensor_slices((x_train, y_train))\nds = (ds.shuffle(10000)\n        .map(preprocess, num_parallel_calls=tf.data.AUTOTUNE)\n        .batch(64)\n        .prefetch(tf.data.AUTOTUNE))\nmodel.fit(ds, epochs=10)',
        realWorld: 'A training job that is GPU-idle between steps usually has an input pipeline that cannot keep up.',
        revision: ['shuffle → map → batch → prefetch', 'Cache small data', 'AUTOTUNE the parallelism'],
      }),
      t('Saving, transfer learning and deployment', 'Keras saves a full model or just weights; the .keras format is the current default. Transfer learning loads a pretrained backbone, freezes it, trains a new head, then optionally fine-tunes at a low learning rate. Deployment options include TensorFlow Serving, TFLite for mobile and ONNX for portability.', {
        pro: 'Freeze batch-norm layers during the first fine-tuning phase; a tiny learning rate prevents destroying pretrained features. SavedModel is the serving format; TFLite converts and quantizes for edge devices.',
        framework: 'base = tf.keras.applications.MobileNetV2(include_top=False, weights="imagenet", input_shape=(224, 224, 3))\nbase.trainable = False\n\nmodel = tf.keras.Sequential([\n    base,\n    tf.keras.layers.GlobalAveragePooling2D(),\n    tf.keras.layers.Dense(1, activation="sigmoid"),\n])\nmodel.compile(optimizer="adam", loss="binary_crossentropy", metrics=["accuracy"])',
        realWorld: 'Most small vision projects are a frozen pretrained backbone plus a small head, not a network trained from scratch.',
        revision: ['Save .keras or weights', 'Freeze, train head, then fine-tune', 'TFLite for edge, Serving for a service'],
      }),
    ],
    interview: [
      q('What is the difference between PyTorch and TensorFlow/Keras?', 'PyTorch is define-by-run and Pythonic: the graph is built as the forward pass executes, which makes debugging direct. TensorFlow uses eager execution plus tf.function graphs and a mature deployment stack; Keras offers a high-level API for standard workflows. The concepts transfer; the debugging style and ecosystem differ.'),
      q('Why use tf.data instead of passing NumPy arrays to fit?', 'tf.data can stream data that does not fit in memory, parallelize preprocessing, shuffle efficiently and prefetch batches. It keeps the accelerator busy instead of waiting on Python.'),
    ],
    coding: [
      c('Count dense parameters', 'For a 3-layer stack [4, 8, 3], print the total number of dense parameters including biases.', 'layers = [4, 8, 3]\n# TODO: print total parameters\n', 'layers = [4, 8, 3]\nparams = sum((layers[i] + 1) * layers[i + 1] for i in range(len(layers) - 1))\nprint(params)', '67', 'Each layer has in×out weights plus out biases.'),
      c('Batches per epoch', 'With 1000 samples and batch size 32, print the number of full batches and the remainder.', 'n, batch = 1000, 32\n# TODO: print full batches and remainder\n', 'n, batch = 1000, 32\nprint(n // batch, n % batch)', '31 8', 'Integer division gives full batches; modulo gives the last short batch.'),
    ],
    logic: [
      q('Why does prefetch improve throughput?', 'It prepares the next batch while the accelerator computes on the current one, overlapping data loading with training instead of serializing them.'),
      q('What happens if you fine-tune a frozen backbone with a large learning rate?', 'The pretrained features are overwritten quickly, and the model can lose the generalisation it started with. Use a small learning rate and unfreeze gradually.'),
    ],
    debug: [
      d('Integer labels with the wrong loss', 'y = [0, 1, 2]\nloss = "categorical_crossentropy"\nprint(loss)', 'Categorical cross-entropy expects one-hot targets; integer labels need sparse_categorical_crossentropy', 'y = [0, 1, 2]\nloss = "sparse_categorical_crossentropy"\nprint(loss)'),
      d('Shuffling the test set', 'test = list(range(10))\nshuffled = list(reversed(test))\nprint(shuffled)', 'The evaluation order is changed for no reason, which breaks time-aware analysis', 'test = list(range(10))\nprint(test)'),
    ],
    practice: [
      { title: 'Parameter count', task: 'For layers [10, 5, 2], print the dense parameter count including biases.', solution: 'layers = [10, 5, 2]\nprint((10 + 1) * 5 + (5 + 1) * 2)', expected: '67' },
      { title: 'Output probabilities', task: 'Apply softmax to [0, 0, 0] and print the rounded list.', solution: 'import numpy as np\nz = np.zeros(3)\ne = np.exp(z)\nprint(np.round(e / e.sum(), 3).tolist())', expected: '[0.333, 0.333, 0.333]' },
    ],
    mini: {
      title: 'Keras classifier',
      brief: 'Build a Sequential Keras model for a tabular binary classification task and train it with early stopping.',
      steps: ['Normalize the features and split the data.', 'Compile with Adam and binary cross-entropy.', 'Fit with EarlyStopping and ModelCheckpoint.', 'Report validation accuracy and the best epoch.'],
    },
    lab: {
      title: 'Framework parity milestone',
      brief: 'Recreate one PyTorch model in Keras and compare parameter counts, training time and validation accuracy.',
      milestones: ['Write the same architecture in both frameworks.', 'Verify the parameter counts match.', 'Train both on the same split and seed.', 'Write a short trade-off note.'],
    },
    defense: [
      q('How would you choose between TensorFlow and PyTorch for a new project?', 'Consider the team\'s existing stack, deployment target and library ecosystem. PyTorch is common in research and Hugging Face; TensorFlow has strong serving and mobile tooling. The model math is the same, so the decision is mostly operational.'),
      q('What is the purpose of a callback?', 'It hooks into training at defined points (epoch end, batch end) to stop early, save checkpoints, adjust the learning rate or log metrics without modifying the training loop.'),
    ],
    checkpoint: [
      m('Which Keras loss works with integer class labels?', ['sparse_categorical_crossentropy', 'categorical_crossentropy', 'binary_crossentropy'], 'sparse_categorical_crossentropy', 'The sparse variant accepts integer targets directly.'),
      m('What does tf.data prefetch do?', ['Prepares the next batch while the current one trains', 'Shuffles the labels', 'Compresses the model'], 'Prepares the next batch while the current one trains', 'It overlaps input work with accelerator work.'),
      m('What does model.compile define?', ['Optimizer, loss and metrics', 'The architecture', 'The dataset'], 'Optimizer, loss and metrics', 'It configures the training process.'),
      m('What is a frozen backbone?', ['A pretrained model whose weights are not updated', 'A model with no input layer', 'A model trained from scratch'], 'A pretrained model whose weights are not updated', 'Freezing preserves pretrained features while a new head learns.'),
    ],
  },
];
