import { q, c, d } from './_shared.mjs';

/** Authored bank expansion for dl01–dl13: two additional interview, coding, logic and debug items. */
export const expansionA = {
  dl01: {
    interview: [
      q('Why can a deep network approximate a non-linear function when one neuron cannot?', 'A single neuron computes one weighted sum followed by one activation, so its decision boundary is limited. Hidden layers compose many such units; each layer transforms the previous representation, and the composition can approximate complicated non-linear functions.'),
      q('What is the difference between a parameter and a hyperparameter?', 'A parameter is learned from data, such as a weight or bias. A hyperparameter is chosen before training, such as the learning rate, layer count, batch size or dropout rate.'),
    ],
    coding: [
      c('Perceptron step output', 'For x=[2, -1], w=[0.5, 1.5] and b=-0.5, print the pre-activation and the step output (1 if z >= 0 else 0).', 'import numpy as np\n\nx = np.array([2.0, -1.0])\nw = np.array([0.5, 1.5])\nb = -0.5\n# TODO: print z and the step output\n', 'import numpy as np\n\nx = np.array([2.0, -1.0])\nw = np.array([0.5, 1.5])\nb = -0.5\nz = float(x @ w + b)\nprint(z, 1 if z >= 0 else 0)', '-1.0 0', 'Compute x·w first, then add the bias.'),
      c('Sigmoid of two', 'Print 1 / (1 + e^-2) rounded to 4 decimals.', 'import math\n\n# TODO: print the sigmoid of 2\n', 'import math\n\nprint(round(1 / (1 + math.exp(-2)), 4))', '0.8808', 'Use math.exp for e^-2.'),
    ],
    logic: [
      q('Why is a network with no activation functions equivalent to a linear model?', 'Every layer is then an affine transformation, and a composition of affine transformations is another affine transformation. The extra depth adds no expressive power until a non-linearity breaks that composition.'),
      q('Why does a larger network not guarantee better test accuracy?', 'Capacity can fit noise in the training set. Without enough data, regularisation and a representative validation split, the larger model can overfit and generalise worse than a smaller one.'),
    ],
    debug: [
      d('The bias is ignored', 'import numpy as np\n\nx = np.array([0.0, 0.0])\nw = np.array([1.0, 1.0])\nb = 1.0\nz = float(x @ w)\nprint(z)', 'The neuron fires as if the bias were zero, so the threshold is wrong', 'import numpy as np\n\nx = np.array([0.0, 0.0])\nw = np.array([1.0, 1.0])\nb = 1.0\nz = float(x @ w + b)\nprint(z)'),
      d('A Python list meets a NumPy weight vector', 'import numpy as np\n\nx = [1.0, 2.0]\nw = np.array([0.5, 0.5])\nprint(x @ w)', 'TypeError because the left operand is a plain list', 'import numpy as np\n\nx = np.array([1.0, 2.0])\nw = np.array([0.5, 0.5])\nprint(x @ w)'),
    ],
  },
  dl02: {
    interview: [
      q('Why use a generator for batching instead of building every batch in memory?', 'A generator yields one batch at a time, so memory stays proportional to the batch rather than the full dataset. It also composes with shuffling and preprocessing without materialising every transformed example.'),
      q('What does the `if __name__ == "__main__"` guard do?', 'It runs the block only when the file is executed as a script, not when it is imported as a module. That keeps a library import free of side effects such as starting training or reading files.'),
    ],
    coding: [
      c('Number of batches', 'For 103 samples and batch size 16, print the number of batches using ceiling division.', 'import math\n\nsamples, batch = 103, 16\n# TODO: print the batch count\n', 'import math\n\nsamples, batch = 103, 16\nprint(math.ceil(samples / batch))', '7', 'The last batch may be smaller than the batch size.'),
      c('Safe list lookup', 'Write get(xs, i) that returns xs[i], or None when the index is out of range. Print get([10, 20], 1) and get([10, 20], 5).', 'def get(xs, i):\n    # TODO: return the item or None\n    return None\n\nprint(get([10, 20], 1), get([10, 20], 5))', 'def get(xs, i):\n    return xs[i] if 0 <= i < len(xs) else None\n\nprint(get([10, 20], 1), get([10, 20], 5))', '20 None', 'Check both bounds before indexing.'),
    ],
    logic: [
      q('Why does a mutable default argument cause surprising shared state?', 'The default list or dictionary is created once when the function is defined, not on each call. Mutating it therefore changes the object used by every later call.'),
      q('Why is an explicit preprocessing function easier to trust than copy-pasted notebook cells?', 'A function has one tested implementation that training, validation and serving can share. Copy-pasted cells drift, and a preprocessing difference between training and serving silently changes the model input.'),
    ],
    debug: [
      d('The batch loop skips records', 'data = list(range(10))\nsize = 3\nfor start in range(0, len(data), size + 1):\n    print(data[start:start + size])', 'The stride is larger than the batch, so records are skipped', 'data = list(range(10))\nsize = 3\nfor start in range(0, len(data), size):\n    print(data[start:start + size])'),
      d('A bare except hides every bug', 'def parse(text):\n    try:\n        return int(text)\n    except:\n        return None\n\nprint(parse("x"))', 'The bare handler also swallows programming errors, not only bad input', 'def parse(text):\n    try:\n        return int(text)\n    except ValueError:\n        return None\n\nprint(parse("x"))'),
    ],
  },
  dl03: {
    interview: [
      q('Why does broadcasting not copy the input arrays?', 'Broadcasting describes how NumPy treats size-one dimensions during the operation; it computes the result without materialising repeated copies of the smaller operand. The output may still allocate its own memory.'),
      q('When does `@` differ from `np.dot` for arrays with more than two dimensions?', 'For 1-D and 2-D arrays they agree on the usual matrix product. For stacks of matrices, `@` follows matrix-multiplication semantics over the last two dimensions, while `np.dot` contracts different axes; explicit `np.matmul` is the clearer choice for batched matrices.'),
    ],
    coding: [
      c('Broadcast a bias row', 'Add b=[10, 20, 30] to X=[[1, 2, 3], [4, 5, 6]] and print the result shape.', 'import numpy as np\n\nX = np.array([[1.0, 2.0, 3.0], [4.0, 5.0, 6.0]])\nb = np.array([10.0, 20.0, 30.0])\n# TODO: print the broadcast result shape\n', 'import numpy as np\n\nX = np.array([[1.0, 2.0, 3.0], [4.0, 5.0, 6.0]])\nb = np.array([10.0, 20.0, 30.0])\nprint((X + b).shape)', '(2, 3)', 'The bias has one row and is reused for both rows.'),
      c('Row-wise softmax', 'Apply softmax to each row of [[0, 0], [1, 1]] and print the rounded result.', 'import numpy as np\n\nx = np.array([[0.0, 0.0], [1.0, 1.0]])\n# TODO: print row-wise softmax\n', 'import numpy as np\n\nx = np.array([[0.0, 0.0], [1.0, 1.0]])\ne = np.exp(x)\nprint(np.round(e / e.sum(axis=1, keepdims=True), 3).tolist())', '[[0.5, 0.5], [0.5, 0.5]]', 'Normalise along axis 1, keeping the dimensions.'),
    ],
    logic: [
      q('What is the shape of a (3,) array plus a (3, 1) array?', 'The result is (3, 3). The first operand is treated as (1, 3), and both dimensions broadcast against the other operand.'),
      q('Why does `np.mean` on an integer array return a float?', 'The mean is not generally an integer, so NumPy promotes the result to a floating dtype instead of truncating the division.'),
    ],
    debug: [
      d('Feature means use the wrong axis', 'import numpy as np\n\nX = np.array([[1.0, 2.0], [3.0, 4.0]])\nmeans = X.mean(axis=1, keepdims=True)\nprint((X - means).tolist())', 'Each row is centred, but the feature columns still have different scales', 'import numpy as np\n\nX = np.array([[1.0, 2.0], [3.0, 4.0]])\nmeans = X.mean(axis=0, keepdims=True)\nprint((X - means).tolist())'),
      d('Matrix shapes do not multiply', 'import numpy as np\n\nA = np.ones((2, 3))\nB = np.ones((2, 3))\nprint(A @ B)', 'ValueError: the inner dimensions 3 and 2 do not align', 'import numpy as np\n\nA = np.ones((2, 3))\nB = np.ones((2, 3))\nprint((A @ B.T).shape)'),
    ],
  },
  dl04: {
    interview: [
      q('Why must an imputer or scaler be fitted on the training split only?', 'Fitting on validation or test data lets their distribution influence the transform, which is leakage. The test score then overstates performance because the model has effectively seen those rows.'),
      q('When is the median a better fill value than the mean?', 'When the column is skewed or contains outliers, the mean is pulled toward the extremes. The median stays near the centre of the ordinary values.'),
    ],
    coding: [
      c('Count missing values', 'Print the number of missing values in the Series [1, None, 3].', 'import pandas as pd\n\ns = pd.Series([1.0, None, 3.0])\n# TODO: print the missing count\n', 'import pandas as pd\n\ns = pd.Series([1.0, None, 3.0])\nprint(int(s.isna().sum()))', '1', 'isna() marks each missing position.'),
      c('One-hot width', 'For categories ["a", "b", "c"], print the number of one-hot columns.', 'import pandas as pd\n\ndf = pd.DataFrame({"city": ["a", "b", "c"]})\n# TODO: print the one-hot width\n', 'import pandas as pd\n\ndf = pd.DataFrame({"city": ["a", "b", "c"]})\nprint(pd.get_dummies(df["city"]).shape[1])', '3', 'One column is created per distinct category.'),
    ],
    logic: [
      q('Why can dropping every row with a missing value bias a dataset?', 'Missingness is often related to the target or to a subgroup. Removing those rows changes the population the model sees, so the remaining data may no longer represent deployment.'),
      q('Why does a random train/test split leak on time-series data?', 'Random splitting puts future rows in training and past rows in test, so the model can learn from information that would not exist at prediction time. Split by time instead.'),
    ],
    debug: [
      d('The test median leaks into training', 'import pandas as pd\n\ntrain = pd.Series([1.0, None, 3.0])\ntest = pd.Series([100.0, None])\nfill = pd.concat([train, test]).median()\nprint(train.fillna(fill).tolist())', 'The fill value was computed with test data, so the training transform has seen the test distribution', 'import pandas as pd\n\ntrain = pd.Series([1.0, None, 3.0])\ntest = pd.Series([100.0, None])\nfill = train.median()\nprint(train.fillna(fill).tolist())'),
      d('Duplicates inflate the row count', 'import pandas as pd\n\ndf = pd.DataFrame({"id": [1, 1, 2], "y": [0, 0, 1]})\nprint(len(df))', 'A duplicated id is counted twice and can land in both splits', 'import pandas as pd\n\ndf = pd.DataFrame({"id": [1, 1, 2], "y": [0, 0, 1]})\nprint(len(df.drop_duplicates()))'),
    ],
  },
  dl05: {
    interview: [
      q('Why is cross-entropy usually preferred over MSE for classification?', 'Cross-entropy is the negative log-likelihood of the correct class under a categorical distribution. With a softmax output it gives a strong, well-shaped gradient when the prediction is confidently wrong, while MSE on probabilities tends to produce weak gradients there.'),
      q('What does the chain rule let backpropagation do?', 'It expresses the derivative of the loss with respect to an early parameter as a product of local derivatives along the computational path. Each layer only needs its own local derivative, and the chain composes them.'),
    ],
    coding: [
      c('Chain rule at a point', 'For y = (3x + 1)^2 at x = 2, print dy/dx.', 'x = 2.0\n# TODO: print the derivative\n', 'x = 2.0\nprint(2 * (3 * x + 1) * 3)', '42.0', 'Differentiate the outer square, then multiply by the inner derivative.'),
      c('Entropy at even odds', 'For p=[0.5, 0.5], print the entropy rounded to 3 decimals.', 'import numpy as np\n\np = np.array([0.5, 0.5])\n# TODO: print entropy\n', 'import numpy as np\n\np = np.array([0.5, 0.5])\nprint(round(float(-(p * np.log(p)).sum()), 3))', '0.693', 'Entropy uses the natural logarithm in this formula.'),
    ],
    logic: [
      q('Why is the gradient perpendicular to a level curve?', 'Along a level curve the function does not change, so the directional derivative is zero. The gradient is the direction of greatest increase, and the only direction with zero first-order change is perpendicular to it.'),
      q('Why can a learning rate that is too large make the loss diverge?', 'A step overshoots the minimum and lands where the gradient is even larger, so the next step is larger again. The updates amplify instead of contracting.'),
    ],
    debug: [
      d('The sigmoid derivative is incomplete', 'import math\n\ndef sigmoid(x):\n    return 1 / (1 + math.exp(-x))\n\nx = 0.5\nprint(sigmoid(x))', 'The value is the sigmoid itself, not its derivative; the missing factor is (1 - s)', 'import math\n\ndef sigmoid(x):\n    return 1 / (1 + math.exp(-x))\n\nx = 0.5\ns = sigmoid(x)\nprint(s * (1 - s))'),
      d('Taking the log of zero', 'import math\n\np = 0.0\nprint(math.log(p))', 'ValueError: log(0) is undefined and a model can produce a zero probability', 'import math\n\np = 0.0\nprint(math.log(max(p, 1e-9)))'),
    ],
  },
  dl06: {
    interview: [
      q('Why is accuracy misleading on an imbalanced dataset?', 'A majority-class predictor can score high accuracy while never detecting the minority class. The metric hides which errors are being made, so precision, recall, F1 or a cost-weighted measure is needed.'),
      q('What counts as data leakage, and why does it invalidate a score?', 'Leakage is information in training that will not be available at prediction time, or that encodes the target. Fitting a scaler on the full dataset before splitting, or using a post-outcome field as a feature, are common examples.'),
    ],
    coding: [
      c('Precision from counts', 'For TP=8 and FP=2, print precision rounded to 2 decimals.', 'tp, fp = 8, 2\n# TODO: print precision\n', 'tp, fp = 8, 2\nprint(round(tp / (tp + fp), 2))', '0.8', 'Precision is TP / (TP + FP).'),
      c('F1 from precision and recall', 'For precision=0.8 and recall=0.5, print F1 rounded to 3 decimals.', 'precision, recall = 0.8, 0.5\n# TODO: print F1\n', 'precision, recall = 0.8, 0.5\nprint(round(2 * precision * recall / (precision + recall), 3))', '0.615', 'F1 is the harmonic mean of precision and recall.'),
    ],
    logic: [
      q('Why keep a test set that is untouched until the very end?', 'Every look at test performance can influence model or threshold choices. A frozen test set gives one unbiased estimate of how the final procedure generalises.'),
      q('Why can a decision tree overfit more easily than logistic regression?', 'An unconstrained tree can keep splitting until it isolates individual training rows, memorising noise. Logistic regression has a much smaller, smoother hypothesis space unless it is heavily engineered.'),
    ],
    debug: [
      d('The scaler is fitted before splitting', 'import numpy as np\n\nX = np.array([[1.0], [2.0], [3.0], [100.0]])\nscaled = (X - X.mean()) / X.std()\nprint(scaled[:2].round(3).tolist())', 'The scaler saw every row, including the future test rows, so the evaluation leaks', 'import numpy as np\n\nX_train = np.array([[1.0], [2.0]])\nX_test = np.array([[3.0], [100.0]])\nscaled = (X_test - X_train.mean()) / X_train.std()\nprint(scaled.round(3).tolist())'),
      d('The baseline is not a baseline', 'labels = [0] * 90 + [1] * 10\npred = [0] * 100\nprint(sum(a == b for a, b in zip(labels, pred)) / len(labels))', 'The score is the majority-class rate, not evidence that the model learned the minority class', 'labels = [0] * 90 + [1] * 10\npred = [0] * 100\ntp = sum(1 for a, b in zip(labels, pred) if a == 1 and b == 1)\nprint("recall", tp / sum(labels))'),
    ],
  },
  dl07: {
    interview: [
      q('Why is ReLU popular even though it is not differentiable at zero?', 'It is differentiable everywhere except one point, and frameworks use a defined subgradient there. Its gradient is cheap, it does not saturate for positive inputs, and it produces sparse activations.'),
      q('What does the bias allow a neuron to do?', 'It shifts the activation threshold independently of the input. Without a bias, every neuron is forced to pass through the origin in its pre-activation.'),
    ],
    coding: [
      c('Apply ReLU', 'Apply ReLU to [-2, 0, 3] and print the list.', 'import numpy as np\n\nx = np.array([-2.0, 0.0, 3.0])\n# TODO: print ReLU(x)\n', 'import numpy as np\n\nx = np.array([-2.0, 0.0, 3.0])\nprint(np.maximum(0, x).tolist())', '[0.0, 0.0, 3.0]', 'ReLU keeps the positive part.'),
      c('Two-layer parameter count', 'For layers 4 -> 5 -> 2, print the number of weights and biases.', 'layers = [4, 5, 2]\n# TODO: print the parameter count\n', 'layers = [4, 5, 2]\nprint((4 + 1) * 5 + (5 + 1) * 2)', '37', 'Each layer has weights plus one bias per output unit.'),
    ],
    logic: [
      q('Why does a two-layer network with only linear activations collapse to one linear layer?', 'The composition of two affine maps is still affine: W2(W1x + b1) + b2 = (W2W1)x + (W2b1 + b2). The hidden representation adds no new functions.'),
      q('Why does a hidden layer usually need more units than the number of output classes?', 'The hidden layer must build an intermediate representation rich enough to separate the classes. The output layer only turns that representation into class scores.'),
    ],
    debug: [
      d('ReLU is applied to the weights', 'import numpy as np\n\nx = np.array([1.0, -1.0])\nW = np.array([[1.0, 0.0], [0.0, 1.0]])\nb = np.zeros(2)\nh = np.maximum(0, W) @ x + b\nprint(h.tolist())', 'The activation is applied before the linear layer instead of after it', 'import numpy as np\n\nx = np.array([1.0, -1.0])\nW = np.array([[1.0, 0.0], [0.0, 1.0]])\nb = np.zeros(2)\nh = np.maximum(0, W @ x + b)\nprint(h.tolist())'),
      d('Softmax overflows on large logits', 'import numpy as np\n\nlogits = np.array([1000.0, 1001.0])\ne = np.exp(logits)\nprint(e / e.sum())', 'exp(1000) overflows, producing inf and nan', 'import numpy as np\n\nlogits = np.array([1000.0, 1001.0])\ne = np.exp(logits - logits.max())\nprint(np.round(e / e.sum(), 3).tolist())'),
    ],
  },
  dl08: {
    interview: [
      q('Why do frameworks offer binary cross-entropy with logits instead of sigmoid followed by BCE?', 'The fused version applies the log-sum-exp trick internally, so it stays numerically stable when a logit is very large or small. A separate sigmoid can saturate and lose the gradient.'),
      q('What does batch size change besides training speed?', 'It changes the gradient noise, the number of updates per epoch, and often the generalisation behaviour. Very small batches are noisy; very large batches need learning-rate and schedule adjustments.'),
    ],
    coding: [
      c('Mean absolute error', 'For y=[1, 2, 3] and pred=[1, 1, 3], print MAE rounded to 3 decimals.', 'import numpy as np\n\ny = np.array([1.0, 2.0, 3.0])\npred = np.array([1.0, 1.0, 3.0])\n# TODO: print MAE\n', 'import numpy as np\n\ny = np.array([1.0, 2.0, 3.0])\npred = np.array([1.0, 1.0, 3.0])\nprint(round(float(np.abs(y - pred).mean()), 3))', '0.333', 'Absolute error per row, then average.'),
      c('Binary cross-entropy', 'For y=1 and p=0.8, print BCE rounded to 3 decimals.', 'import math\n\ny, p = 1.0, 0.8\n# TODO: print BCE\n', 'import math\n\ny, p = 1.0, 0.8\nprint(round(-(y * math.log(p) + (1 - y) * math.log(1 - p)), 3))', '0.223', 'The second term vanishes when y is 1.'),
    ],
    logic: [
      q('Why is accuracy a poor training loss for a classifier?', 'Accuracy is piecewise constant, so its gradient is zero almost everywhere. A small change in a logit usually does not change the predicted class, giving the optimiser no useful direction.'),
      q('Why can training loss fall while validation loss rises?', 'The model is fitting training-specific noise while its predictions on unseen rows get worse. That gap is the signature of overfitting.'),
    ],
    debug: [
      d('Softmax is applied twice', 'import numpy as np\n\nlogits = np.array([2.0, 1.0])\nprobs = np.exp(logits) / np.exp(logits).sum()\nloss = -np.log(probs[0] + 1e-9)\nprint(loss)', 'The value is a valid number, but the model is being penalised through an extra probability transform instead of from logits', 'import numpy as np\n\nlogits = np.array([2.0, 1.0])\nshifted = logits - logits.max()\nlog_probs = shifted - np.log(np.exp(shifted).sum())\nprint(round(float(-log_probs[0]), 3))'),
      d('The batch loss is summed, not averaged', 'losses = [1.0, 3.0]\nprint(sum(losses))', 'The reported loss grows with batch size, so the learning rate effectively changes', 'losses = [1.0, 3.0]\nprint(sum(losses) / len(losses))'),
    ],
  },
  dl09: {
    interview: [
      q('Why must gradients be zeroed before the backward pass in PyTorch?', 'PyTorch accumulates gradients into `.grad`. Without zeroing, the next backward pass adds to the previous batch\'s gradients, so the update uses a mixture of batches.'),
      q('What does momentum accumulate, and why does that help?', 'It accumulates an exponentially decaying average of past gradients. That smooths noisy mini-batch directions and carries the update through small local flat regions.'),
    ],
    coding: [
      c('MSE gradient at a point', 'For pred=1 and target=3, print dMSE/dpred for one example.', 'pred, target = 1.0, 3.0\n# TODO: print 2 * (pred - target)\n', 'pred, target = 1.0, 3.0\nprint(2 * (pred - target))', '-4.0', 'The derivative of (pred - target)^2 is 2(pred - target).'),
      c('One SGD update', 'For w=1, grad=2 and lr=0.1, print the updated w.', 'w, grad, lr = 1.0, 2.0, 0.1\n# TODO: print the SGD update\n', 'w, grad, lr = 1.0, 2.0, 0.1\nprint(round(w - lr * grad, 2))', '0.8', 'Gradient descent subtracts lr times the gradient.'),
    ],
    logic: [
      q('Why does a vanishing gradient make early layers learn slowly?', 'The gradient reaching an early layer is a product of many local derivatives. If those factors are mostly below one, the product shrinks exponentially with depth, so the early weights receive almost no update.'),
      q('Why does Adam need bias correction in its first steps?', 'The moving averages start at zero, so early estimates are biased toward zero. Dividing by 1 - beta^t corrects that initialisation and prevents artificially tiny updates.'),
    ],
    debug: [
      d('The gradient is never cleared', 'grad = 0.0\nfor batch_grad in (1.0, 2.0):\n    grad += batch_grad\n    print(grad)', 'Each printed value includes every earlier batch, so the update is not the current batch gradient', 'for batch_grad in (1.0, 2.0):\n    grad = batch_grad\n    print(grad)'),
      d('Gradient ascent instead of descent', 'w, grad, lr = 1.0, 2.0, 0.1\nw = w + lr * grad\nprint(w)', 'The parameter moves uphill, increasing the loss', 'w, grad, lr = 1.0, 2.0, 0.1\nw = w - lr * grad\nprint(w)'),
    ],
  },
  dl10: {
    interview: [
      q('Why does batch normalisation behave differently in training and evaluation?', 'Training uses the current batch statistics and updates running estimates. Evaluation uses the stored running statistics so a prediction does not depend on which other rows happen to share the batch.'),
      q('Why does dropout scale activations during training?', 'Scaling the surviving activations by 1/(1-p) keeps their expected value unchanged, so evaluation can use the full network without a mismatch in activation magnitude.'),
    ],
    coding: [
      c('He initialisation scale', 'For fan_in=16, print sqrt(2 / fan_in) rounded to 4 decimals.', 'import math\n\nfan_in = 16\n# TODO: print the He scale\n', 'import math\n\nfan_in = 16\nprint(round(math.sqrt(2 / fan_in), 4))', '0.3536', 'He initialisation uses 2 / fan_in inside the square root.'),
      c('Dropout scaling factor', 'For keep probability 0.5, print the training-time scaling factor 1 / keep.', 'keep = 0.5\n# TODO: print the scaling factor\n', 'keep = 0.5\nprint(1 / keep)', '2.0', 'Surviving activations are divided by the keep probability.'),
    ],
    logic: [
      q('Why can batch normalisation be unreliable with a batch size of one?', 'The batch mean and variance are estimated from a single row, so the normalised output carries almost no across-example information and the running statistics are noisy. Layer or group normalisation avoid that dependency.'),
      q('Why does early stopping need a validation metric rather than training loss?', 'Training loss usually keeps improving as the model memorises. Validation measures generalisation; stopping on training loss would stop too late or never.'),
    ],
    debug: [
      d('Dropout is left on during evaluation', 'training = False\ndropout_active = True\nprint(training, dropout_active)', 'Evaluation is stochastic, so the same input can produce different predictions', 'training = False\ndropout_active = False\nprint(training, dropout_active)'),
      d('Weight decay is applied to the bias', 'weights = [2.0]\nbiases = [2.0]\ndecay = 0.1\nprint([w * (1 - decay) for w in weights + biases])', 'The bias is shrunk even though it is not a weight that should be regularised', 'weights = [2.0]\nbiases = [2.0]\ndecay = 0.1\nprint([w * (1 - decay) for w in weights], biases)'),
    ],
  },
  dl11: {
    interview: [
      q('What does `optimizer.zero_grad()` prevent in a PyTorch loop?', 'It clears the gradients accumulated from the previous iteration. Without it, `.backward()` adds the new gradients to old ones and the optimizer steps in the wrong direction.'),
      q('Why wrap inference in `torch.no_grad()`?', 'It stops autograd from building a graph for operations that will never be differentiated, which saves memory and time. It also prevents accidental gradient accumulation during evaluation.'),
    ],
    coding: [
      c('Number of tensor elements', 'For a tensor of shape (2, 3, 4), print the number of elements.', 'shape = (2, 3, 4)\n# TODO: print the element count\n', 'shape = (2, 3, 4)\nprint(2 * 3 * 4)', '24', 'Multiply every dimension.'),
      c('Linear layer parameters', 'For in_features=8, out_features=4 and bias=True, print the parameter count.', 'in_features, out_features = 8, 4\n# TODO: print the parameter count\n', 'in_features, out_features = 8, 4\nprint(in_features * out_features + out_features)', '36', 'The weight matrix is 8x4 and there are 4 biases.'),
    ],
    logic: [
      q('Why must a custom `nn.Module` call `super().__init__()`?', 'The base initialiser sets up the module\'s internal registration machinery. Without it, assigning layers may not register parameters, buffers or submodules correctly.'),
      q('Why should a validation DataLoader not shuffle?', 'Evaluation should be reproducible and independent of row order. Shuffling validation data can make metrics and error inspection harder to compare across runs.'),
    ],
    debug: [
      d('The optimizer never steps', 'for epoch in range(1):\n    loss = 2.0\n    loss = loss - 0.1 * 1.0\n    print(loss)', 'The loss value is printed but the parameters are never updated by an optimizer step', 'w = 1.0\nfor epoch in range(1):\n    grad = 1.0\n    w = w - 0.1 * grad\nprint(w)'),
      d('The model and batch are on different devices', 'model_device = "cpu"\nbatch_device = "cuda"\nprint(model_device, batch_device)', 'RuntimeError: the input and weights are on different devices', 'model_device = "cuda"\nbatch_device = "cuda"\nprint(model_device, batch_device)'),
    ],
  },
  dl12: {
    interview: [
      q('When would you choose the Functional API over Keras Sequential?', 'When the model has multiple inputs or outputs, shared layers, skip connections or a non-linear topology. Sequential is only a straight stack of layers.'),
      q('Why is `tf.data` preferred for large input pipelines?', 'It streams and prefetches batches, supports parallel map operations, shuffling and caching, and avoids loading the full dataset into Python memory.'),
    ],
    coding: [
      c('Dense output width', 'For a Dense layer with 3 units, print the output feature count for one example.', 'units = 3\n# TODO: print the output width\n', 'units = 3\nprint(units)', '3', 'A Dense layer with 3 units returns 3 features per example.'),
      c('Steps per epoch', 'For 1000 samples and batch size 32, print the number of steps using ceiling division.', 'import math\n\nsamples, batch = 1000, 32\n# TODO: print steps per epoch\n', 'import math\n\nsamples, batch = 1000, 32\nprint(math.ceil(samples / batch))', '32', 'The final partial batch still needs a step.'),
    ],
    logic: [
      q('Why does `model.fit` need a validation split or validation data?', 'Training loss alone cannot tell whether the model generalises. Validation data exposes overfitting and gives callbacks such as early stopping a signal to act on.'),
      q('Why can eager execution be slower than a compiled graph?', 'Eager mode dispatches each operation immediately from Python, which adds overhead. A graph can fuse and optimise operations and reduce per-step interpreter work.'),
    ],
    debug: [
      d('Serving skips the training normalisation', 'train_mean, train_std = 0.5, 0.25\nraw = 1.0\nserved = raw\nprint(served)', 'The served value is on a different scale from every training example', 'train_mean, train_std = 0.5, 0.25\nraw = 1.0\nserved = (raw - train_mean) / train_std\nprint(served)'),
      d('Early stopping has no patience', 'epochs = [0.9, 0.8, 0.81, 0.79]\nbest = min(epochs)\nprint(best)', 'The best epoch is chosen after looking at every epoch, so there is no early stopping at all', 'epochs = [0.9, 0.8, 0.81, 0.79]\npatience = 1\nbest = epochs[0]\nwait = 0\nfor value in epochs[1:]:\n    if value < best:\n        best, wait = value, 0\n    else:\n        wait += 1\n        if wait >= patience:\n            break\nprint(best)'),
    ],
  },
  dl13: {
    interview: [
      q('Why normalise with the dataset mean and standard deviation instead of only dividing by 255?', 'Dividing by 255 maps pixels to [0, 1], but channels can still have different centres and spreads. Mean/std normalisation makes each channel comparable and often improves optimisation.'),
      q('Why split images by patient, scene or capture group rather than randomly?', 'Images from the same patient or scene are highly correlated. A random split can put near-duplicates in both train and test, inflating the score; a group split tests generalisation to unseen groups.'),
    ],
    coding: [
      c('Image tensor elements', 'For a 224x224 RGB image, print the number of scalar values.', 'h, w, c = 224, 224, 3\n# TODO: print the element count\n', 'h, w, c = 224, 224, 3\nprint(h * w * c)', '150528', 'Multiply height, width and channels.'),
      c('CHW to HWC', 'For an array of shape (3, 4, 5), print the shape after converting channels-first to channels-last.', 'import numpy as np\n\nx = np.zeros((3, 4, 5))\n# TODO: print the HWC shape\n', 'import numpy as np\n\nx = np.zeros((3, 4, 5))\nprint(np.transpose(x, (1, 2, 0)).shape)', '(4, 5, 3)', 'Move the channel axis to the end.'),
    ],
    logic: [
      q('Why can resizing an image without preserving aspect ratio hurt a model?', 'It distorts the shapes and spatial relationships the model learned. A stretched object can look different from every training example, especially for fine-grained classes.'),
      q('Why should augmentation be applied to training images but not validation images?', 'Augmentation is a training regulariser that teaches invariance. Applying random transforms at validation makes the metric noisy and no longer measures performance on the real input distribution.'),
    ],
    debug: [
      d('Channels are swapped', 'import numpy as np\n\nimage = np.array([[[255, 0, 0]]], dtype=np.uint8)\nprint(image[0, 0].tolist())', 'The array is being treated as RGB while the source is BGR, so red and blue are reversed', 'import numpy as np\n\nimage = np.array([[[255, 0, 0]]], dtype=np.uint8)\nrgb = image[..., ::-1]\nprint(rgb[0, 0].tolist())'),
      d('Normalising uint8 pixels overflows', 'import numpy as np\n\npixels = np.array([200, 100], dtype=np.uint8)\nprint(((pixels - 128) / 64).tolist())', 'The subtraction wraps around inside uint8 before the division', 'import numpy as np\n\npixels = np.array([200, 100], dtype=np.uint8)\nprint(((pixels.astype(np.float32) - 128) / 64).tolist())'),
    ],
  },
};
