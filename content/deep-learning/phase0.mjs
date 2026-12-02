import { t, q, c, d, m } from './_shared.mjs';

/** Phase 0 — the orientation module. It assumes no mathematics and no framework. */
export default [
  {
    id: 'dl01',
    no: 1,
    phase: 'Phase 0 · Start your journey',
    phaseNo: 0,
    title: 'Introduction to Deep Learning',
    level: 'beginner',
    hours: 6,
    goal: 'Explain what deep learning is, how one artificial neuron computes, and where the field fits in an AI career.',
    brief: 'AI vs ML vs DL, the artificial neuron, how learning works, real applications and the study plan.',
    topics: [
      t('AI, machine learning and deep learning', 'Artificial intelligence is the goal of making machines do tasks that need intelligence. Machine learning reaches that goal by fitting patterns from data instead of following hand-written rules. Deep learning is machine learning with neural networks that stack many layers, so the model learns its own features from raw input such as pixels, audio or text.', {
        simple: 'AI sabse bada dabba hai, ML uske andar ka tarika hai jisme computer data se seekhta hai, aur DL us tarika ka powerful version hai jisme neural network ki kaee layers hoti hain.',
        pro: 'Deep learning is a subfield of machine learning that uses differentiable, multilayer function approximators trained by gradient descent. Feature extraction is learned rather than engineered.',
        visual: 'AI  ▸  ML  ▸  DL\nrules + search   statistics   many-layer networks\n                              pixels → edges → parts → objects',
        realWorld: 'A spam filter can use rules or logistic regression; a face unlock system needs a deep network because nobody can hand-write a rule for every face.',
        mistakes: ['Calling every AI product deep learning', 'Thinking DL is always better than a simple model'],
        revision: ['DL is a subset of ML, not a synonym', 'The defining idea is learned representations in stacked layers'],
      }),
      t('One artificial neuron, exactly', 'A neuron multiplies each input by a weight, adds a bias, and passes the result through an activation function. The weighted sum is z = x·w + b. The activation decides how strongly that value passes on. With the identity activation this is linear regression; with sigmoid it outputs a probability-like number between 0 and 1.', {
        simple: 'Har input ko ek weight se multiply karo, sab jodo, bias add karo — bas yehi ek neuron ka calculation hai. Activation sirf us number ko non-linear banata hai.',
        pro: 'An artificial neuron computes z = wᵀx + b followed by a = φ(z). Stacking neurons without a non-linear φ collapses to a single linear map, which is why activation functions matter.',
        syntax: 'z = np.dot(x, w) + b   # a = activation(z)',
        code: 'import numpy as np\n\nx = np.array([1.0, 2.0, 3.0])\nw = np.array([0.2, 0.4, 0.6])\nb = -0.5\n\nz = float(x @ w + b)\nprint(round(z, 2))',
        output: '2.3',
        realWorld: 'The final layer of a binary classifier is often one sigmoid neuron; a language model\'s output layer is a large softmax over tokens.',
        revision: ['z = wᵀx + b', 'Activation adds the non-linearity', 'One neuron is a tiny linear classifier'],
      }),
      t('How a network learns', 'Training repeats four steps: forward pass to produce a prediction, loss to measure the error, backpropagation to compute how each weight contributed to that error, and an optimizer step that nudges every weight in the direction that lowers the loss. Repeating this over batches is gradient descent.', {
        pro: 'The training loop is: ŷ = f(x; θ); L = ℓ(ŷ, y); ∂L/∂θ by reverse-mode automatic differentiation; θ ← θ − η∇θL. Epochs, batch size and learning rate control how that loop behaves.',
        visual: 'forward → loss → backward → update\n   ↑                              ↓\n   └──────── next batch ──────────┘',
        torch: 'import torch\nfrom torch import nn\n\nmodel = nn.Sequential(nn.Linear(3, 1), nn.Sigmoid())\nopt = torch.optim.SGD(model.parameters(), lr=0.1)\nloss_fn = nn.BCELoss()\n\nx = torch.tensor([[1.0, 2.0, 3.0]])\ny = torch.tensor([[1.0]])\nopt.zero_grad()\nloss = loss_fn(model(x), y)\nloss.backward()\nopt.step()',
        realWorld: 'The same loop trains a digit classifier, a translation model and a diffusion model; only the architecture and loss change.',
        mistakes: ['Forgetting to zero gradients in PyTorch', 'Changing weights without measuring a loss'],
        revision: ['Forward → loss → backward → step', 'Backpropagation is the chain rule on a computational graph'],
      }),
      t('Where deep learning is used', 'Vision systems classify images, detect objects and segment medical scans. Sequence models translate text, transcribe speech and forecast demand. Generative models synthesise images, audio and code. Recommendation and ranking systems use deep networks at enormous scale. In industry the model is usually a small part of a larger product with data, serving, monitoring and human review.', {
        realWorld: 'A plant-disease app combines a CNN, a confidence threshold, a fallback to a human expert and a feedback loop for misclassified images.',
      }),
      t('Your roadmap, hardware and setup', 'Start with Python, NumPy and the mathematics of gradients. Then build a network from scratch, move to PyTorch, and only then specialise in vision, NLP or generative models. A CPU is enough for the first months; a free Colab GPU is enough for small experiments. Install Python 3.10+, NumPy, PyTorch and Jupyter, and keep every experiment in Git.', {
        simple: 'Shuruaat CPU par karo. PyTorch aur notebooks install karo, chhote datasets par experiments karo, aur GPU ki zaroorat tab padegi jab model aur data bada hoga.',
        realWorld: 'Most interview projects are small: a fine-tuned ResNet on a few thousand images or a Transformer on a labelled text dataset.',
        mistakes: ['Buying a GPU before finishing the fundamentals', 'Skipping NumPy and jumping straight into a framework'],
        revision: ['Python → NumPy → math → from-scratch network → PyTorch → specialisation', 'CPU first, GPU when the workload needs it'],
      }),
    ],
    interview: [
      q('What is the difference between AI, machine learning and deep learning?', 'AI is the broad goal of intelligent behaviour. ML is a set of methods that learn patterns from data. DL is ML using multilayer neural networks trained with gradients. Every DL system is ML, but not every ML system is DL.'),
      q('Why did deep learning become practical only recently?', 'Three things arrived together: large labelled datasets, GPU compute that makes matrix multiplication fast, and better training methods such as ReLU, dropout, batch normalisation and Adam. The mathematics existed earlier; the data and compute did not.'),
    ],
    coding: [
      c('Weighted sum of one neuron', 'Given x = [2, -1, 0.5], w = [0.5, 1.5, -2] and b = 1, print z = x·w + b.', 'import numpy as np\n\nx = np.array([2.0, -1.0, 0.5])\nw = np.array([0.5, 1.5, -2.0])\nb = 1.0\n# TODO: compute z and print it\n', 'import numpy as np\n\nx = np.array([2.0, -1.0, 0.5])\nw = np.array([0.5, 1.5, -2.0])\nb = 1.0\n\nz = float(x @ w + b)\nprint(z)', '-0.5', 'Use x @ w for the dot product, then add b.'),
      c('ReLU activation', 'Apply ReLU to z = [-2, 0, 3.5] and print the result as a Python list.', 'import numpy as np\n\nz = np.array([-2.0, 0.0, 3.5])\n# TODO: apply ReLU and print a list\n', 'import numpy as np\n\nz = np.array([-2.0, 0.0, 3.5])\nrelu = np.maximum(z, 0)\nprint(relu.tolist())', '[0.0, 0.0, 3.5]', 'ReLU keeps the positive part and replaces negatives with zero.'),
    ],
    logic: [
      q('A network has 3 inputs and 2 neurons in its only layer. How many weights and biases does it have?', 'Six weights (3 per neuron) and two biases, twelve parameters in total.'),
      q('Why does stacking two linear layers without any activation still behave like one linear layer?', 'A composition of linear maps is itself a linear map: W2(W1x + b1) + b2 = (W2W1)x + (W2b1 + b2). The extra depth adds parameters but no new expressive power.'),
    ],
    debug: [
      d('The missing import', 'x = np.array([1.0, 2.0])\nw = np.array([0.5, 0.5])\nprint(x @ w)', 'NameError: name \'np\' is not defined', 'import numpy as np\n\nx = np.array([1.0, 2.0])\nw = np.array([0.5, 0.5])\nprint(x @ w)'),
      d('Shapes that do not line up', 'import numpy as np\n\nx = np.array([1.0, 2.0, 3.0])\nw = np.array([0.2, 0.4])\nprint(x @ w)', 'ValueError: shapes (3,) and (2,) not aligned', 'import numpy as np\n\nx = np.array([1.0, 2.0, 3.0])\nw = np.array([0.2, 0.4, 0.4])\nprint(x @ w)'),
    ],
    practice: [
      { title: 'Compute a sigmoid by hand', task: 'For z = 0 and z = 2, compute 1 / (1 + e^-z) and print both rounded to four decimals.', solution: 'import math\nfor z in (0, 2):\n    print(round(1 / (1 + math.exp(-z)), 4))', expected: '0.5\n0.8808' },
      { title: 'Count the parameters', task: 'A layer takes 4 inputs and produces 3 outputs. Print the number of weights and the number of biases.', solution: 'inputs, outputs = 4, 3\nprint(inputs * outputs)\nprint(outputs)', expected: '12\n3' },
    ],
    mini: {
      title: 'Predict with a hand-built neuron',
      brief: 'Build a single neuron that scores whether a student should revise, using three binary inputs: low quiz score, few practice attempts and no revision yesterday.',
      steps: ['Choose three weights and a bias and write down why each sign makes sense.', 'Compute z and sigmoid(z) for two invented students.', 'Print both probabilities and one sentence of advice for each.'],
    },
    lab: {
      title: 'Neuron milestone',
      brief: 'Turn the hand-built neuron into a reusable Python function and test it on three students.',
      milestones: ['Write score(features, weights, bias) with NumPy.', 'Add a sigmoid and a 0.5 decision threshold.', 'Print a small table of students, scores and decisions.', 'Add one assertion that catches a wrong-length feature vector.'],
    },
    defense: [
      q('Why is a neural network called a universal function approximator?', 'A network with enough hidden units and a non-linear activation can approximate any continuous function on a compact input range to arbitrary accuracy. That is an existence result, not a promise that gradient descent will find the right weights from limited data.'),
      q('A colleague says "we have 200 rows, so let us use a deep network". What do you say?', 'Two hundred rows is usually too little for a deep model. Start with a simple baseline, use cross-validation, and consider a small model or transfer learning. Deep learning earns its place when the data or the input structure justifies it.'),
    ],
    checkpoint: [
      m('Which statement is correct?', ['DL is a subset of ML', 'ML is a subset of DL', 'DL and ML are unrelated'], 'DL is a subset of ML', 'Deep learning is one family of machine-learning methods.'),
      m('What does one neuron compute before activation?', ['wᵀx + b', 'w + x + b', 'x / w'], 'wᵀx + b', 'The weighted sum plus a bias is the pre-activation value z.'),
      m('What does backpropagation compute?', ['The gradient of the loss with respect to each parameter', 'The next learning rate', 'A new dataset'], 'The gradient of the loss with respect to each parameter', 'It applies the chain rule backwards through the computational graph.'),
      m('Which task is a natural fit for a CNN?', ['Classifying an image', 'Sorting a list of names', 'Compressing a CSV file'], 'Classifying an image', 'Convolution exploits local spatial structure in images.'),
    ],
  },
];
