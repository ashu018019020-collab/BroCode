import { t, q, c, d, m } from './_shared.mjs';

/** Phase 8 — production, operations and responsible engineering. */
export default [
  {
    id: 'dl24',
    no: 24,
    phase: 'Phase 8 · Production and job readiness',
    phaseNo: 8,
    title: 'Deep Learning Deployment',
    level: 'professional',
    hours: 16,
    goal: 'Package a trained model behind a validated API, containerize it and measure latency and throughput honestly.',
    brief: 'Artifacts, inference pipelines, FastAPI, input validation, Docker, logging, error handling, batching and cloud GPU basics.',
    topics: [
      t('Model artifacts and the inference pipeline', 'A model artifact is the weights plus the configuration needed to rebuild the architecture and preprocess inputs. An inference pipeline must reproduce training preprocessing exactly: same image size, channel order, normalization and tokenizer. A versioned artifact and a documented input schema prevent silent drift.', {
        simple: 'Model file ke saath preprocessing ka contract bhi save karo — image size, normalization, tokenizer. Train aur serve me same pipeline hona chahiye, warna prediction galat aayega.',
        pro: 'Serialize a preprocessing spec with the weights, not just the state dict. At load time, assert the model input shape and the preprocessing version. A model without its preprocessing is not reproducible.',
        code: 'import numpy as np\n\nraw = np.array([0, 255], dtype=np.float32)\nscaled = raw / 255.0\nprint(scaled.tolist())\n\nlogits = np.array([1.0, 2.0, 3.0])\ne = np.exp(logits - logits.max())\nprint(np.round(e / e.sum(), 3).tolist())',
        output: '[0.0, 1.0]\n[0.09, 0.245, 0.665]',
        mistakes: ['Shipping weights without the tokenizer or normalization constants', 'Loading a model on every request'],
        revision: ['Artifact = weights + config + preprocessing', 'Version the contract', 'Load once, reuse'],
      }),
      t('A FastAPI prediction service', 'FastAPI gives typed request models, automatic validation and OpenAPI docs. The endpoint should validate the input, run the model without blocking the event loop, and return a stable response schema. Handle the model-not-loaded case with a clear 503 rather than a stack trace.', {
        pro: 'A synchronous model call blocks the event loop; run it in a thread pool or a separate worker for real traffic. Load the model at startup, keep it read-only, and cap request size and concurrency.',
        framework: 'from fastapi import FastAPI, HTTPException\nfrom pydantic import BaseModel, conlist\n\napp = FastAPI()\nmodel = load_model("model.pt")\n\nclass PredictRequest(BaseModel):\n    features: conlist(float, min_length=4, max_length=4)\n\n@app.post("/predict")\ndef predict(body: PredictRequest):\n    if model is None:\n        raise HTTPException(status_code=503, detail="model not loaded")\n    score = model.predict([body.features])[0]\n    return {"score": float(score), "model_version": "1.0.0"}',
        realWorld: 'A model endpoint is a product surface: it needs a schema, error contract, logs and a version, not just a function that returns a number.',
        mistakes: ['Accepting an arbitrary JSON body and crashing on the first missing field', 'Returning a NumPy float that is not JSON serializable'],
        revision: ['Validate at the boundary', 'Load once', 'Return a versioned schema'],
      }),
      t('Docker, dependencies and environment variables', 'A Docker image pins the OS, Python, CUDA and package versions. Keep the model and secrets out of the image: mount or download the model, and inject secrets through environment variables or a secret manager. A health endpoint should check that the model is actually loaded.', {
        pro: 'Use a multi-stage build, pin base images by digest, run as a non-root user and keep the image small. A GPU image needs the matching CUDA runtime; the host driver is separate.',
        framework: 'FROM python:3.11-slim\nWORKDIR /app\nCOPY requirements.txt .\nRUN pip install --no-cache-dir -r requirements.txt\nCOPY app ./app\nRUN useradd -m appuser\nUSER appuser\nEXPOSE 8000\nCMD ["uvicorn", "app.main:app", "--host", "0.0.0.0", "--port", "8000"]',
        realWorld: 'A container that works on a laptop but not on the GPU node is usually a CUDA or driver mismatch, not a Python bug.',
        mistakes: ['Baking an API key into the image', 'Using latest tags in production'],
        revision: ['Pin versions', 'No secrets in the image', 'Health check the model, not just the process'],
      }),
      t('Latency, throughput and production operations', 'Latency is the time for one request; throughput is how many requests a system completes per unit time. Batching raises throughput and can raise latency. Report p50, p95 and p99, warm up the model, and separate queue time from inference time. Log inputs (without PII), outputs, model version and latency for every request.', {
        code: 'import numpy as np\n\nlatency = np.array([40, 42, 45, 50, 200])\nprint(round(float(np.percentile(latency, 95)), 1))',
        output: '170.0',
        realWorld: 'A p95 of 164 ms with a p50 of 45 ms means one in twenty users waits much longer; the mean hides that.',
        mistakes: ['Reporting only the mean latency', 'Scaling the model before checking the queue and dataloader'],
        revision: ['p95/p99 over mean', 'Warm up', 'Log version and latency'],
      }),
    ],
    interview: [
      q('What would you include in a model API contract?', 'The input schema and limits, output schema, model version, error codes, latency objective, authentication and rate limits. The contract is what lets a client integrate without reading the model code.'),
      q('Why is a health check that only returns 200 insufficient?', 'The process can be alive while the model failed to load or the GPU is unavailable. The check should verify the model is loaded and optionally run a tiny inference.'),
    ],
    coding: [
      c('Validate a feature vector', 'Accept only a 4-element list; print "ok" for [1,2,3,4] and "bad" for [1,2].', 'def check(x):\n    # TODO: return ok or bad\n    return "bad"\n\nprint(check([1, 2, 3, 4]))\nprint(check([1, 2]))', 'def check(x):\n    return "ok" if len(x) == 4 else "bad"\n\nprint(check([1, 2, 3, 4]))\nprint(check([1, 2]))', 'ok\nbad', 'Validate length at the boundary.'),
      c('p95 latency', 'For [40, 42, 45, 50, 200], print the 95th percentile rounded to 1 decimal.', 'import numpy as np\n\nlatency = np.array([40, 42, 45, 50, 200])\n# TODO: print p95\n', 'import numpy as np\n\nlatency = np.array([40, 42, 45, 50, 200])\nprint(round(float(np.percentile(latency, 95)), 1))', '170.0', 'Use numpy percentile, not the maximum.'),
    ],
    logic: [
      q('Why does batching increase throughput but also latency?', 'A batch amortises fixed overhead across more items, so more work completes per second. But the first item waits for the rest of the batch, so its latency rises.'),
      q('Why keep the model out of the Docker image?', 'The image becomes huge, every model update requires a rebuild, and the same image cannot serve multiple model versions. Mount or fetch the artifact and version it separately.'),
    ],
    debug: [
      d('Train and serve preprocessing disagree', 'train_size = 224\nserve_size = 256\nprint(train_size == serve_size)', 'The model sees a different input distribution and the accuracy drops silently', 'train_size = 224\nserve_size = 224\nprint(train_size == serve_size)'),
      d('No input validation', 'def predict(features):\n    return sum(features) / len(features)\n\nprint(predict([]))', 'ZeroDivisionError on an empty request', 'def predict(features):\n    if not features:\n        raise ValueError("features must not be empty")\n    return sum(features) / len(features)\n\ntry:\n    predict([])\nexcept ValueError as error:\n    print(error)'),
    ],
    practice: [
      { title: 'JSON-safe output', task: 'Convert a NumPy float 0.5 to a JSON-safe Python float and print its type name.', solution: 'import numpy as np\nvalue = float(np.float32(0.5))\nprint(type(value).__name__)', expected: 'float' },
      { title: 'Error rate', task: 'For 3 errors out of 200 requests, print the error rate as a percentage rounded to 1 decimal.', solution: 'print(round(3 / 200 * 100, 1))', expected: '1.5' },
    ],
    mini: {
      title: 'Sentiment API',
      brief: 'Package a text classifier behind FastAPI with validation, a model version and a health check.',
      steps: ['Save the model and tokenizer with a version.', 'Define a typed request and response schema.', 'Add /health and /predict endpoints.', 'Test valid, invalid and oversized inputs.'],
    },
    lab: {
      title: 'Deployment milestone',
      brief: 'Containerize the API, run it locally and measure p50/p95 latency with a load test.',
      milestones: ['Write a pinned Dockerfile and run the container.', 'Exercise the endpoint with valid and invalid payloads.', 'Measure latency at concurrency 1 and 10.', 'Record the numbers and one bottleneck.'],
    },
    defense: [
      q('How would you roll out a new model version safely?', 'Shadow the new model on live traffic without affecting responses, compare offline and online metrics, then canary a small percentage and keep a rollback. Never replace the model without a versioned comparison.'),
      q('What belongs in the logs of a prediction request?', 'Model version, latency, a non-sensitive request id, the prediction and confidence, and a hash or redacted form of the input. Never log raw PII or secrets.'),
    ],
    checkpoint: [
      m('What must travel with the model weights?', ['The preprocessing and configuration', 'Only the accuracy score', 'The training dataset'], 'The preprocessing and configuration', 'Without them the model cannot reproduce its training inputs.'),
      m('Why is p95 more useful than the mean?', ['It exposes slow tail requests', 'It is always smaller', 'It replaces throughput'], 'It exposes slow tail requests', 'The mean hides the users who wait much longer.'),
      m('What should a health check verify?', ['That the model is loaded and can infer', 'Only that the process is running', 'The training accuracy'], 'That the model is loaded and can infer', 'A live process can still have a broken model.'),
      m('Why keep secrets out of the image?', ['Anyone with the image can read them', 'They slow down inference', 'They change the model shape'], 'Anyone with the image can read them', 'Images are copied and cached widely.'),
    ],
  },
  {
    id: 'dl25',
    no: 25,
    phase: 'Phase 8 · Production and job readiness',
    phaseNo: 8,
    title: 'MLOps for Deep Learning Engineers',
    level: 'professional',
    hours: 16,
    goal: 'Track experiments, version data and models, automate a training pipeline and monitor drift in production.',
    brief: 'Experiment tracking, MLflow, data/model versioning, registries, CI/CD, monitoring, drift and retraining.',
    topics: [
      t('Reproducible experiments and tracking', 'An experiment record should include the code revision, data version, hyperparameters, seed, metrics, artifacts and environment. MLflow or Weights & Biases makes this automatic; a spreadsheet does not survive a team.', {
        simple: 'Har experiment ka record rakho: code version, data, hyperparameters, seed, metrics aur model artifact. Warna "best model" dobara banana possible nahi hoga.',
        pro: 'Reproducibility is a property of the whole pipeline, not just the training script. Pin the data snapshot, container image, random seed and hardware assumptions.',
        framework: 'import mlflow\n\nmlflow.set_experiment("defect-classifier")\nwith mlflow.start_run():\n    mlflow.log_params({"lr": 3e-4, "batch_size": 64, "epochs": 10})\n    mlflow.log_metric("val_f1", 0.91)\n    mlflow.pytorch.log_model(model, "model")',
        realWorld: 'When a production metric drops, the first question is "which model and data produced this?" A registry answers it; a notebook on someone\'s laptop does not.',
        mistakes: ['Logging only the final metric and not the config', 'Overwriting a run instead of starting a new one'],
        revision: ['Log code, data, config, seed, metrics', 'Artifacts live with the run', 'One run per experiment'],
      }),
      t('Data and model versioning, registries', 'Data versioning snapshots the training set so a model can be retrained exactly. A model registry stores versions, stages (staging, production) and metadata, and controls which artifact is served. Semantic versions plus an immutable artifact id are clearer than a filename like model_final_v2.', {
        pro: 'A registry entry should reference the training run, data snapshot and evaluation report. Promotion should be an explicit, auditable transition, not a file copy.',
        code: 'version = "1.4.2"\nmajor, minor, patch = (int(part) for part in version.split("."))\nprint(major, minor, patch)',
        output: '1 4 2',
        realWorld: 'A rollback needs the previous artifact to still exist and be identifiable; deleting old models makes rollback impossible.',
        revision: ['Version data and models', 'Promote explicitly', 'Keep old artifacts for rollback'],
      }),
      t('CI/CD for a model pipeline', 'Continuous integration runs tests, linting and a small training smoke test on every change. Continuous delivery builds the image, evaluates the model against a baseline and deploys only if the gate passes. A model pipeline is software plus data, so both need tests.', {
        pro: 'Gate on a metric threshold and a data validation check, not just a successful exit code. Keep the evaluation set versioned and hidden from training. A failed evaluation should block the deploy automatically.',
        framework: '# .github/workflows/train.yml (conceptual)\n# 1. checkout + install\n# 2. run unit tests and a 1-epoch smoke train\n# 3. evaluate on the frozen validation set\n# 4. fail if val_f1 < baseline - tolerance\n# 5. build and push the image, then deploy',
        realWorld: 'A data schema change can break a model without changing a line of Python; the pipeline must validate the input distribution too.',
        revision: ['Test code and data', 'Gate on a metric', 'Keep evaluation frozen'],
      }),
      t('Monitoring, drift and retraining', 'Production monitoring tracks input distributions, prediction distributions, latency, errors and the business metric. Data drift is a change in inputs; concept drift is a change in the input–output relationship. Population stability index (PSI) or a simple mean shift can flag a feature whose distribution moved.', {
        code: 'import numpy as np\n\nexpected = np.array([0.5, 0.3, 0.2])\nactual = np.array([0.4, 0.4, 0.2])\npsi = np.sum((actual - expected) * np.log(actual / expected))\nprint(round(float(psi), 4))',
        output: '0.0511',
        pro: 'A drift alert is a prompt to investigate, not an automatic retrain. Retraining on drifted data without labels can make things worse; close the loop with delayed labels or human review.',
        realWorld: 'A fraud model drifts as attackers adapt; a demand model drifts with seasonality. The monitoring window and retraining cadence differ by problem.',
        mistakes: ['Monitoring only uptime and latency', 'Retraining on unlabelled production data without validation'],
        revision: ['Data drift ≠ concept drift', 'Alert, investigate, then retrain', 'Validate before promotion'],
      }),
    ],
    interview: [
      q('What is the difference between data drift and concept drift?', 'Data drift is a change in the input distribution. Concept drift is a change in the relationship between inputs and the target, so the same input now implies a different label. Both can degrade a model, but they need different responses.'),
      q('What would you put in a model registry entry?', 'The artifact, version, training run id, data snapshot, evaluation metrics, intended use, owner, stage and creation date. The entry should be enough to reproduce and audit the deployment.'),
    ],
    coding: [
      c('Flag drift', 'For PSI 0.25, print "review" if it is above 0.2, else "ok".', 'psi = 0.25\n# TODO: print the decision\n', 'psi = 0.25\nprint("review" if psi > 0.2 else "ok")', 'review', 'A common rule of thumb is >0.2 needs review.'),
      c('Version parts', 'Print the major, minor and patch of "2.3.1" on one line.', 'version = "2.3.1"\n# TODO: print the three parts\n', 'version = "2.3.1"\nmajor, minor, patch = (int(p) for p in version.split("."))\nprint(major, minor, patch)', '2 3 1', 'Split on dots and convert to integers.'),
    ],
    logic: [
      q('Why is a model with a stable accuracy metric still risky after a data change?', 'The aggregate can hide a subgroup or region that got much worse while another improved. Segment the metrics and monitor the input distribution.'),
      q('Why keep the evaluation set out of the training pipeline?', 'If the evaluation data influences training or model selection repeatedly, the score becomes optimistic. A frozen, versioned evaluation set keeps the comparison honest.'),
    ],
    debug: [
      d('Test data inside the training pipeline', 'train = [1, 2, 3]\ntest = [4, 5]\nall_data = train + test\nprint(all_data)', 'The test rows are now part of training, so the final score is leaked', 'train = [1, 2, 3]\ntest = [4, 5]\nprint(train)\nprint(test)'),
      d('A model with no version in the response', 'response = {"prediction": 0.8}\nprint(response)', 'No one can tell which model produced the prediction', 'response = {"prediction": 0.8, "model_version": "1.4.2"}\nprint(response)'),
    ],
    practice: [
      { title: 'Drift threshold', task: 'For PSI 0.1, print "ok" if below 0.2, else "review".', solution: 'psi = 0.1\nprint("ok" if psi < 0.2 else "review")', expected: 'ok' },
      { title: 'Run id', task: 'Print a run label made from model name and version: "resnet-2.0".', solution: 'name, version = "resnet", "2.0"\nprint(f"{name}-{version}")', expected: 'resnet-2.0' },
    ],
    mini: {
      title: 'Experiment tracker',
      brief: 'Run three hyperparameter configurations, log them with MLflow and select the best by validation F1.',
      steps: ['Log parameters, metrics and the model artifact.', 'Run at least three configurations.', 'Compare runs in the MLflow UI.', 'Register the winner with its evaluation report.'],
    },
    lab: {
      title: 'Monitoring milestone',
      brief: 'Build a drift report for a production feature and a retraining trigger.',
      milestones: ['Compare training and recent feature distributions.', 'Compute PSI or a mean shift for each feature.', 'Flag the features above the threshold.', 'Write the investigation and retraining decision.'],
    },
    defense: [
      q('How would you design a retraining policy?', 'Start with a schedule and a drift/performance trigger, require a labelled evaluation before promotion, and keep the previous model for rollback. The policy should name who approves and what evidence is required.'),
      q('What is the first thing you check when production accuracy drops?', 'Whether the inputs changed (schema, missing fields, distribution), whether the labels or logging changed, and whether a model version was deployed. Compare the current window with the training distribution before retraining.'),
    ],
    checkpoint: [
      m('What does an experiment tracker record?', ['Code, config, data, metrics and artifacts', 'Only the final accuracy', 'The user interface'], 'Code, config, data, metrics and artifacts', 'A run must be reproducible and comparable.'),
      m('What is concept drift?', ['The input–target relationship changes', 'The input distribution changes only', 'The server restarts'], 'The input–target relationship changes', 'The same input can imply a different label.'),
      m('Why keep old model artifacts?', ['Rollback and audit', 'To make the registry larger', 'To retrain faster'], 'Rollback and audit', 'A bad deployment needs a known-good previous version.'),
      m('What should gate a model deployment?', ['A frozen evaluation against a baseline', 'A successful container build only', 'The number of commits'], 'A frozen evaluation against a baseline', 'A build can succeed while the model is worse.'),
    ],
  },
  {
    id: 'dl26',
    no: 26,
    phase: 'Phase 8 · Production and job readiness',
    phaseNo: 8,
    title: 'Responsible and Secure Deep Learning',
    level: 'professional',
    hours: 10,
    goal: 'Measure bias, protect privacy, document limitations and build human review into a deep-learning system.',
    brief: 'Dataset and model bias, fairness metrics, privacy, PII, security, explainability, model cards and AI safety.',
    topics: [
      t('Bias, fairness and dataset provenance', 'A model learns the biases in its data and labels. Fairness has multiple definitions: demographic parity compares selection rates, equal opportunity compares true-positive rates, and calibration compares predicted probabilities. They can conflict, so the product and legal context must choose one explicitly.', {
        simple: 'Model data ki bias seekh leta hai. Fairness ke alag-alag definitions hain — selection rate, true-positive rate, calibration — aur sab ek saath satisfy karna possible nahi hota. Pehle decide karo kaunsa metric product ke liye matter karta hai.',
        pro: 'Demographic parity requires equal positive rates across groups; equalized odds requires equal TPR and FPR. A model can satisfy one and violate another, so an unstated fairness metric is not a policy.',
        code: 'rate_a = 0.5\nrate_b = 0.3\ndiff = abs(rate_a - rate_b)\nratio = rate_b / rate_a\nprint(round(diff, 2), round(ratio, 2))',
        output: '0.2 0.6',
        realWorld: 'A hiring model trained on historical decisions can reproduce past exclusion even if the protected attribute is removed, because proxies remain in the features.',
        mistakes: ['Removing the protected attribute and declaring the model fair', 'Reporting one aggregate metric without subgroup breakdowns'],
        revision: ['Bias enters through data and labels', 'Fairness definitions conflict', 'Report subgroup metrics'],
      }),
      t('Privacy, PII and data handling', 'Personal data must be minimized, protected and deleted when no longer needed. PII includes names, emails, phone numbers, addresses and identifiers. Logs, prompts, model inputs and training sets are all potential leak surfaces. Redact before logging, encrypt at rest and in transit, and restrict access by role.', {
        code: 'import re\n\ntext = "contact me at a@example.com"\nredacted = re.sub(r"[\\w.+-]+@[\\w-]+\\.[\\w.]+", "[email]", text)\nprint(redacted)',
        output: 'contact me at [email]',
        pro: 'A model can memorise training examples and repeat them, especially large language models. Data minimisation, access control, retention limits and output filtering reduce the risk; they do not make it zero.',
        realWorld: 'A support assistant that logs full customer messages creates a second copy of PII outside the CRM, with different retention and access controls.',
        mistakes: ['Logging raw prompts and completions by default', 'Using production data in a demo without consent'],
        revision: ['Minimize and redact', 'Logs are a data store', 'Access follows least privilege'],
      }),
      t('Explainability and model documentation', 'A model card documents intended use, training data, evaluation, limitations, ethical considerations and maintenance. Explainability tools show which features or regions influenced a prediction, but they are approximations. Documentation and human review are often more reliable than a saliency map.', {
        pro: 'For high-stakes decisions, provide the evidence a reviewer needs: the input, the model version, the score, the threshold, the relevant features and an appeal path. Counterfactual explanations ("what would need to change") are often more actionable than feature attributions.',
        realWorld: 'A loan denial needs a reason code and an appeal process, not just a probability.',
        revision: ['Model cards document limits', 'Explanations are evidence, not proof', 'High-stakes decisions need review'],
      }),
      t('Security, AI safety and human oversight', 'Deep-learning systems face data poisoning, adversarial inputs, model extraction, prompt injection and supply-chain attacks through pretrained weights. Defences include input validation, sandboxed tool execution, least privilege, output filtering, monitoring and a human approval step for consequential actions.', {
        pro: 'Treat a model as untrusted code and its inputs as untrusted data. Never let a model call a privileged tool without a policy check. Log the tool call, the arguments and the approval, and make the action reversible where possible.',
        realWorld: 'An agent with database credentials and no approval step can delete production data from a malicious document; the model is not the only failure surface.',
        mistakes: ['Giving an agent unrestricted tool access', 'Trusting model output as validated data'],
        revision: ['Validate inputs and outputs', 'Least privilege', 'Human approval for consequential actions'],
      }),
    ],
    interview: [
      q('Why is removing a protected attribute not enough to make a model fair?', 'Other features can act as proxies: postcode, school, language or device. The model can reconstruct the group and reproduce the disparity even without the explicit attribute.'),
      q('What would you include in a model card?', 'Intended use and out-of-scope use, training data and labelling, evaluation metrics with subgroup breakdowns, limitations, ethical and privacy considerations, model version and maintenance plan.'),
    ],
    coding: [
      c('Demographic parity difference', 'For selection rates 0.6 and 0.4, print the absolute difference rounded to 2 decimals.', 'rate_a, rate_b = 0.6, 0.4\n# TODO: print the difference\n', 'rate_a, rate_b = 0.6, 0.4\nprint(round(abs(rate_a - rate_b), 2))', '0.2', 'Parity difference is the absolute gap between selection rates.'),
      c('Redact an email', 'Replace an email address in "mail me at a@b.com" with [email] and print it.', 'import re\n\ntext = "mail me at a@b.com"\n# TODO: redact the email\n', 'import re\n\ntext = "mail me at a@b.com"\nprint(re.sub(r"[\\w.+-]+@[\\w-]+\\.[\\w.]+", "[email]", text))', 'mail me at [email]', 'A simple email regex is enough for a log redactor.'),
    ],
    logic: [
      q('A model has equal accuracy for two groups but different recall. Is it fair?', 'Not necessarily. Equal accuracy can hide a higher false-negative rate for one group. Whether that is unfair depends on the chosen fairness definition and the cost of a missed positive.'),
      q('Why is a saliency map not a proof of causation?', 'It shows sensitivity to input perturbations, not the causal reason for the prediction. Correlated features can receive credit, and the map can change with small input changes.'),
    ],
    debug: [
      d('PII in a log line', 'user = {"email": "a@b.com"}\nprint(f"user={user}")', 'The full email is written to logs, creating a second copy of personal data', 'user = {"email": "a@b.com"}\nprint(f"user_email_present={bool(user.get(\"email\"))}")'),
      d('Aggregate accuracy hides a subgroup', 'group_a = [0.9, 0.9]\ngroup_b = [0.2, 0.2]\nprint(sum(group_a + group_b) / 4)', 'The average looks acceptable while one group is failing', 'group_a = [0.9, 0.9]\ngroup_b = [0.2, 0.2]\nfor name, scores in (("a", group_a), ("b", group_b)):\n    print(name, sum(scores) / len(scores))'),
    ],
    practice: [
      { title: 'Disparate impact ratio', task: 'For rates 0.6 and 0.3, print the ratio of the lower to the higher, rounded to 2 decimals.', solution: 'print(round(0.3 / 0.6, 2))', expected: '0.5' },
      { title: 'Redact a phone number', task: 'Replace 10 consecutive digits in "call 1234567890" with [phone] and print it.', solution: 'import re\nprint(re.sub(r"\\d{10}", "[phone]", "call 1234567890"))', expected: 'call [phone]' },
    ],
    mini: {
      title: 'Fairness audit',
      brief: 'Audit a binary classifier for selection rate, true-positive rate and calibration across two groups.',
      steps: ['Compute the confusion matrix per group.', 'Report selection rate, TPR and FPR.', 'Compare the gaps with a stated threshold.', 'Write a recommendation and an appeal path.'],
    },
    lab: {
      title: 'Responsible deployment milestone',
      brief: 'Write a model card and a threat model for the capstone model.',
      milestones: ['Document intended and out-of-scope use.', 'List the data, labelling and privacy risks.', 'Add subgroup metrics and known failure modes.', 'Define the human review and rollback plan.'],
    },
    defense: [
      q('How would you respond to a regulator asking why a model denied a loan?', 'Provide the model version, the input features, the score and threshold, the reason codes or counterfactual explanation, the validation evidence and the appeal path. Do not present a saliency map as a legal explanation.'),
      q('What is the first security control you add to an agent with tools?', 'Least privilege and an explicit approval step for consequential actions, plus input/output validation and a complete audit log. No agent should hold credentials broader than the task requires.'),
    ],
    checkpoint: [
      m('What is demographic parity?', ['Equal selection rates across groups', 'Equal model size', 'Equal training time'], 'Equal selection rates across groups', 'It compares positive rates, not accuracy.'),
      m('Why can removing a protected attribute fail?', ['Other features can be proxies for the group', 'The attribute is never useful', 'The model becomes smaller'], 'Other features can be proxies for the group', 'Postcode or language can encode group membership.'),
      m('What should a model card include?', ['Intended use, data, metrics, limits and maintenance', 'Only the accuracy', 'The source code only'], 'Intended use, data, metrics, limits and maintenance', 'It is the documentation a reviewer needs.'),
      m('What is the safest default for an agent tool call?', ['Validate, restrict privilege and require approval when consequential', 'Allow every tool', 'Hide the tool call from logs'], 'Validate, restrict privilege and require approval when consequential', 'The model output is untrusted input to the tool.'),
    ],
  },
];
