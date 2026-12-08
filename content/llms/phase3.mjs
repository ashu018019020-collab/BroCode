import { t, q, c, d, m } from './_shared.mjs';

/** Level 3 — using, prompting, serving, fine-tuning and aligning real models. */
export default [
  {
    id: 'llm11',
    no: 11,
    phase: 'Level 3 · Working with Real LLMs',
    phaseNo: 3,
    title: 'Hugging Face and Open-Source LLMs',
    level: 'intermediate',
    hours: 14,
    goal: 'Find a model, read its card, load the right tokenizer, format a chat template and run inference with sane generation settings.',
    brief: 'The Hub, Transformers, tokenizers, pipelines, model cards, chat templates, generation parameters, licensing and model selection.',
    topics: [
      t('The Hub, model cards and repositories', 'The Hugging Face Hub hosts model weights, tokenizers and configuration files under a repository id such as org/name. A model card documents training data, intended use, licence, languages and limitations. Read the card before the weights: a benchmark score without its evaluation setup is marketing.', {
        code: `model_id = "meta-llama/Llama-3.2-1B-Instruct"
org, name = model_id.split("/")
print(org, name)`,
        output: 'meta-llama Llama-3.2-1B-Instruct',
        realWorld: 'Two models with the same parameter count can differ in licence, context length, languages and safety tuning. The card is part of the engineering decision.',
        mistakes: ['Downloading a model without checking its licence', 'Ignoring the tokenizer files and using a default tokenizer'],
        revision: ['Repository id = org/name', 'Read the card first', 'Licence and context length are requirements'],
      }),
      t('Transformers, tokenizers and pipelines', 'The Transformers library loads a configuration, weights and tokenizer for an architecture. A pipeline wraps tokenization, model call and decoding for common tasks. For production, call the tokenizer and model explicitly so you control batching, device placement, dtype and stopping criteria.', {
        syntax: `from transformers import AutoTokenizer, AutoModelForCausalLM

tokenizer = AutoTokenizer.from_pretrained(model_id)
model = AutoModelForCausalLM.from_pretrained(model_id, device_map="auto")
inputs = tokenizer(prompt, return_tensors="pt").to(model.device)
output = model.generate(**inputs, max_new_tokens=128, do_sample=False)`,
        pro: 'Loading in float16 or bfloat16 halves weight memory versus float32. device_map="auto" spreads layers across available GPUs; it is a convenience, not a serving plan.',
        mistakes: ['Calling generate without a max token limit', 'Mixing a base model’s tokenizer with an instruction-tuned checkpoint'],
        revision: ['Load tokenizer and model together', 'Control dtype and device', 'Always cap output length'],
      }),
      t('Generation parameters', 'Temperature reshapes the distribution, top-k keeps the k most likely tokens, top-p keeps the smallest set whose cumulative probability reaches p, and repetition penalties discourage loops. Greedy decoding is deterministic but can be dull; sampling adds diversity but can wander. Tune on your own prompts.', {
        code: `probs = [("a", 0.5), ("b", 0.3), ("c", 0.15), ("d", 0.05)]
keep, total = [], 0.0
for token, p in probs:
    if total >= 0.8:
        break
    keep.append(token)
    total += p
print(keep, round(total, 2))`,
        output: `['a', 'b'] 0.8`,
        mistakes: ['Combining several sampling controls without a baseline', 'Assuming a low temperature guarantees factual accuracy'],
        revision: ['Top-p keeps a probability mass', 'Top-k keeps a count', 'Measure quality per task'],
      }),
      t('Chat templates and special tokens', 'Instruction-tuned models expect a specific conversation format with role markers and generation prompts. The tokenizer’s chat template applies it. Using the wrong template can degrade quality even though the model loads and generates text.', {
        code: `messages = [{"role": "system", "content": "Be brief."}, {"role": "user", "content": "What is RAG?"}]
prompt = "".join(f"<|{m['role']}|>{m['content']}" for m in messages)
print(prompt)`,
        output: '<|system|>Be brief.<|user|>What is RAG?',
        syntax: `prompt = tokenizer.apply_chat_template(
    messages,
    tokenize=False,
    add_generation_prompt=True,
)`,
        mistakes: ['Hand-writing a template that differs from the model card', 'Forgetting add_generation_prompt for an instruct model'],
        revision: ['Use the tokenizer’s template', 'Role markers are part of the contract'],
      }),
      t('Model selection, memory and licensing', 'Choose by task quality, context length, language coverage, licence, latency and memory. Weight memory is roughly parameters × bytes per parameter: fp16 is 2 bytes, int8 is 1, 4-bit is about 0.5. Add KV cache and activation memory before deciding a GPU fits.', {
        code: `params = 8_000_000_000
print(params * 2 / 1e9)
print(params * 2 / 1e9 + 4)`,
        output: `16.0
20.0`,
        realWorld: 'An 8B model at fp16 needs about 16 GB just for weights, so a 24 GB GPU can host it with a small KV cache; a 4-bit build fits far more comfortably.',
        mistakes: ['Sizing a GPU from parameter count alone', 'Assuming an open licence allows commercial deployment'],
        revision: ['Weights = params × bytes', 'Add KV cache and overhead', 'Licence is a hard constraint'],
      }),
    ],
    interview: [
      q('What does a model card tell you that a benchmark table does not?', 'Intended use, training-data provenance, languages, licence, known limitations and evaluation conditions. A benchmark number without those is not a deployment decision.'),
      q('Why can a wrong chat template hurt quality?', 'The model was trained with specific role markers and a generation prompt. A different format is out-of-distribution input, so the model may continue text instead of following the instruction.'),
      q('How do you estimate whether a model fits on a GPU?', 'Weights from parameters × bytes per parameter, plus KV cache, activations and framework overhead. Quantisation reduces weight memory but not the KV cache proportionally.'),
      q('When is an open model the better choice over a hosted API?', 'When data cannot leave your infrastructure, volume makes per-token pricing expensive, you need to fine-tune or control the exact version, or offline operation is required. Hosting adds operations and GPU-cost risk.'),
    ],
    coding: [
      c('Top-p filter',
        'Keep tokens until the cumulative probability reaches 0.8 and print the kept tokens and total.',
        `probs = [("a", 0.5), ("b", 0.3), ("c", 0.15), ("d", 0.05)]
keep, total = [], 0.0
# TODO: build the nucleus set and print it
`,
        `probs = [("a", 0.5), ("b", 0.3), ("c", 0.15), ("d", 0.05)]
keep, total = [], 0.0
for token, p in probs:
    if total >= 0.8:
        break
    keep.append(token)
    total += p
print(keep, round(total, 2))`,
        `['a', 'b'] 0.8`,
        'Stop before adding a token once the mass already reaches p.'),
      c('Render a chat prompt',
        'Render the messages as <|role|>content concatenated, and print the string.',
        `messages = [{"role": "user", "content": "hi"}]
# TODO: print the rendered prompt
`,
        `messages = [{"role": "user", "content": "hi"}]
print("".join(f"<|{m['role']}|>{m['content']}" for m in messages))`,
        '<|user|>hi',
        'An f-string per message, joined with an empty separator.'),
    ],
    logic: [
      q('A model has 13B parameters at 4-bit. What is the approximate weight memory?', 'About 6.5 GB (13 × 0.5 bytes), before KV cache and overhead.'),
      q('Why does top-p 0.9 sometimes keep only one token?', 'If the first token alone has probability ≥ 0.9, the nucleus is already complete.'),
      q('A chat model answers with a continuation of the transcript instead of an answer. What is a likely cause?', 'The generation prompt or role markers are missing, so the model is completing the transcript rather than taking the assistant turn.'),
    ],
    debug: [
      d('The unbounded generation',
        `tokens = []
for _ in range(10_000):
    tokens.append("x")
print(len(tokens))`,
        'Generation without a stop condition produces a fixed but far too large output; a real call must cap max_new_tokens and stop at an end token.',
        `tokens = []
for _ in range(8):
    tokens.append("x")
print(len(tokens))`),
      d('The mixed tokenizer',
        `model_vocab = 32000
tokenizer_vocab = 50000
print(model_vocab == tokenizer_vocab)`,
        'The tokenizer and model vocabularies differ, so ids index unrelated embeddings.',
        `model_vocab = 32000
tokenizer_vocab = 32000
print(model_vocab == tokenizer_vocab)`),
      d('The template without a generation prompt',
        `messages = [{"role": "user", "content": "Name a planet."}]
prompt = "".join(m["content"] for m in messages)
print(prompt)`,
        'The role markers and assistant generation prompt are missing, so the model may continue the user text.',
        `messages = [{"role": "user", "content": "Name a planet."}]
prompt = "".join(f"<|{m['role']}|>{m['content']}" for m in messages) + "<|assistant|>"
print(prompt)`),
    ],
    practice: [
      { title: 'Weight memory at int8', task: 'For 7B parameters at 1 byte each, print GB.', solution: `print(7_000_000_000 / 1e9)`, expected: '7.0' },
      { title: 'Top-k set size', task: 'For four probabilities, print how many tokens top-k=2 keeps.', solution: `print(min(2, 4))`, expected: '2' },
      { title: 'Cumulative mass', task: 'Print the sum of the three largest probabilities from [0.5, 0.3, 0.15, 0.05].', solution: `print(round(sum(sorted([0.5, 0.3, 0.15, 0.05], reverse=True)[:3]), 2))`, expected: '0.95' },
    ],
    mini: {
      title: 'Model selection matrix',
      brief: 'Compare three open models on licence, context length, parameter count and estimated fp16 memory, then recommend one for a support assistant.',
      steps: ['Create a table with the four facts per model.', 'Compute weight memory for each.', 'Mark which licences allow commercial use.', 'Write a recommendation with the decisive constraint.'],
    },
    lab: {
      title: 'Local inference milestone',
      brief: 'Load a small open model, apply its chat template and generate an answer with a fixed seed and a token cap.',
      milestones: ['Verify the tokenizer and model ids match.', 'Render the template with add_generation_prompt.', 'Generate with do_sample=False and max_new_tokens.', 'Print the prompt length, output length and the answer.'],
    },
    defense: [
      q('How would you justify hosting an open model instead of calling an API?', 'Show the data-residency requirement or the volume-based cost curve, then include GPU, operations, scaling and on-call cost. Compare quality on your evaluation set, not on public benchmarks.'),
      q('What would you check before trusting a community fine-tune?', 'Base model, training data and method, licence, evaluation evidence, chat template, safety behaviour, and whether the reported scores can be reproduced on your own prompts.'),
    ],
    checkpoint: [
      m('What is a chat template for?', ['Matching the role and turn format the model was trained on', 'Compressing the model', 'Translating the prompt'], 'Matching the role and turn format the model was trained on', 'Format is part of the model contract.'),
      m('Top-p keeps…', ['The smallest set of tokens reaching cumulative probability p', 'Exactly p tokens', 'Tokens below probability p'], 'The smallest set of tokens reaching cumulative probability p', 'It is a probability-mass cutoff.'),
      m('fp16 weight memory is roughly…', ['2 bytes per parameter', '4 bytes per parameter', '0.5 bytes per parameter'], '2 bytes per parameter', 'Half precision stores 16 bits per weight.'),
      m('A model card is…', ['Documentation of intended use, data, licence and limits', 'A benchmark leaderboard', 'A tokenizer file'], 'Documentation of intended use, data, licence and limits', 'It is part of model selection.'),
    ],
  },
  {
    id: 'llm12',
    no: 12,
    phase: 'Level 3 · Working with Real LLMs',
    phaseNo: 3,
    title: 'Prompt Engineering',
    level: 'beginner',
    hours: 12,
    goal: 'Write prompts with clear roles, constraints and examples, produce validated structured output, and test prompts instead of guessing.',
    brief: 'Prompt anatomy, roles, zero/one/few-shot, chain-of-thought, role prompting, context injection, JSON output, templates and failure testing.',
    topics: [
      t('Prompt anatomy and roles', 'A chat prompt has a system instruction, user turns and prior assistant turns. The system message sets durable behaviour and constraints; the user message carries the task; assistant messages carry history or a desired format. Clear instructions beat clever phrasing.', {
        code: `messages = [
    {"role": "system", "content": "Answer in one sentence."},
    {"role": "user", "content": "What is an embedding?"},
]
print([m["role"] for m in messages])`,
        output: `['system', 'user']`,
        realWorld: 'Moving a constraint from the user turn into the system message makes it apply to every turn of a conversation.',
        mistakes: ['Putting secrets or credentials in a prompt', 'Writing a system prompt that contradicts the user request'],
        revision: ['System = policy', 'User = task', 'Assistant = history or format'],
      }),
      t('Zero-shot, one-shot and few-shot prompting', 'Zero-shot gives instructions only. One-shot adds a single example; few-shot adds several. Examples are the cheapest way to communicate format, tone and edge-case handling, but they consume context and can bias the model toward their content.', {
        code: `examples = [
    ("2 + 2", "4"),
    ("3 * 5", "15"),
]
prompt = "\\n".join(f"Q: {q}\\nA: {a}" for q, a in examples)
prompt += "\\nQ: 7 - 1\\nA:"
print(prompt.splitlines()[-1])`,
        output: 'A:',
        mistakes: ['Using inconsistent example formats', 'Adding so many examples that the real task is crowded out'],
        revision: ['Examples teach format', 'Keep them consistent', 'Watch the token budget'],
      }),
      t('Chain-of-thought and role prompting', 'Asking for intermediate reasoning can improve multi-step tasks, but exposing the reasoning is not proof of correctness. Role prompting ("you are a careful reviewer") changes style and priorities; it does not add knowledge. Use reasoning prompts for problems that need steps, and verify the final answer independently.', {
        code: `response = "Step 1: parse. Step 2: compute. Answer: 42"
answer = response.rsplit("Answer:", 1)[1].strip()
print(answer)`,
        output: '42',
        pro: 'For production, prefer an answer-only field plus a separate verification step over parsing a long free-form rationale. Reasoning traces can be plausible and wrong.',
        mistakes: ['Trusting a chain-of-thought as an audit trail', 'Using role prompting to compensate for missing context'],
        revision: ['Reasoning can help accuracy', 'The answer still needs verification', 'Roles shape style, not facts'],
      }),
      t('Structured output and JSON prompting', 'Ask for a schema explicitly, provide an example, and validate the result. A schema plus a validator is stronger than "reply in JSON". Where the API supports structured outputs or tool schemas, use them instead of parsing prose.', {
        code: `import json

raw = '{"sentiment": "positive", "confidence": 0.9}'
data = json.loads(raw)
print(data["sentiment"], data["confidence"])`,
        output: 'positive 0.9',
        syntax: `{
  "type": "object",
  "properties": {
    "sentiment": {"enum": ["positive", "neutral", "negative"]},
    "confidence": {"type": "number"}
  },
  "required": ["sentiment", "confidence"]
}`,
        mistakes: ['Parsing JSON with string splitting', 'Assuming the model never adds prose around the object'],
        revision: ['Define the schema', 'Validate every response', 'Structured APIs beat prose parsing'],
      }),
      t('Prompt testing and common failures', 'Prompts drift like code. Keep a small evaluation set of real inputs, expected properties and edge cases; run it on every prompt change and every model change. Common failures are missing context, contradictory instructions, unbounded output and an ambiguous definition of done.', {
        code: `required = {"question", "context"}
template = "Question: {question}\\nContext: {context}"
missing = [k for k in required if "{" + k + "}" not in template]
print(missing)`,
        output: '[]',
        realWorld: 'A support prompt that works on ten hand-picked questions can still fail on refunds, legal language or a missing order id. Test the failure cases deliberately.',
        mistakes: ['Changing a prompt without re-running the evaluation set', 'Judging quality from one impressive example'],
        revision: ['Prompts are code', 'Test real edge cases', 'Validate output shape'],
      }),
    ],
    interview: [
      q('What is the difference between a system prompt and a user prompt?', 'The system prompt sets durable behaviour and constraints for the interaction; the user prompt carries the specific request. Providers apply different priority and safety handling to each role.'),
      q('Why can few-shot examples hurt?', 'They consume context, can bias the model toward their exact content or format, and may teach accidental patterns such as always answering with a number.'),
      q('How do you make structured output reliable?', 'Specify a schema, use a provider structured-output mode where available, validate and repair or reject invalid results, and keep a test set of awkward inputs.'),
      q('Is chain-of-thought output a reliable explanation of the model’s computation?', 'No. It is generated text that may or may not reflect the internal computation. Treat it as a useful scratchpad, then verify the result independently.'),
    ],
    coding: [
      c('Parse a JSON answer',
        'Parse the JSON string and print the value of the "answer" key.',
        `import json

raw = '{"answer": 42, "unit": "tokens"}'
# TODO: parse and print the answer
`,
        `import json

raw = '{"answer": 42, "unit": "tokens"}'
print(json.loads(raw)["answer"])`,
        '42',
        'json.loads returns a dictionary.'),
      c('Build a few-shot prompt',
        'Join the examples into Q/A lines and print the number of lines.',
        `examples = [("1+1", "2"), ("2+2", "4")]
# TODO: print the line count
`,
        `examples = [("1+1", "2"), ("2+2", "4")]
lines = [f"Q: {q}\\nA: {a}" for q, a in examples]
print(len("\\n".join(lines).splitlines()))`,
        '4',
        'Each example renders two lines.'),
    ],
    logic: [
      q('A prompt says both "answer in one sentence" and "list five examples". What will likely happen?', 'The model will satisfy one constraint and weaken the other. Contradictory instructions produce unstable output; make the priority explicit.'),
      q('Why is an example with a wrong answer more dangerous than no example?', 'Models imitate patterns, including incorrect ones. A wrong exemplar teaches the wrong mapping and can be copied confidently.'),
      q('Why does adding "think step by step" not fix a missing document?', 'The model still lacks the facts. Reasoning can organise what is present, but it cannot retrieve absent knowledge reliably.'),
    ],
    debug: [
      d('The JSON prompt with no schema',
        `raw = "The answer is probably 42"
print(raw["answer"])`,
        'The response is prose, not a dictionary, so indexing fails.',
        `import json

raw = '{"answer": 42}'
print(json.loads(raw)["answer"])`),
      d('The contradictory instruction',
        `system = "Be extremely detailed and answer in one word."
print(system)`,
        'The instruction contradicts itself, so output length is unpredictable.',
        `system = "Answer in one word. If the question needs detail, ask one clarifying question first."
print(system)`),
      d('The template with a missing field',
        `template = "Question: {question}\\nContext: {context}"
print(template.format(question="What is RAG?"))`,
        'A KeyError is raised because context is required and absent.',
        `template = "Question: {question}\\nContext: {context}"
print(template.format(question="What is RAG?", context="Retrieved passages go here."))`),
    ],
    practice: [
      { title: 'Count prompt words', task: 'Print the number of words in the prompt "Answer only from the context".', solution: `print(len("Answer only from the context".split()))`, expected: '5' },
      { title: 'Validate enum', task: 'Print whether "neutral" is in the allowed labels.', solution: `print("neutral" in ["positive", "neutral", "negative"])`, expected: 'True' },
      { title: 'Extract a field', task: 'Parse {"score": 7} and print the score.', solution: `import json
print(json.loads('{"score": 7}')["score"])`, expected: '7' },
    ],
    mini: {
      title: 'Prompt template with validation',
      brief: 'Build a prompt builder that requires a question and context, rejects empty fields and returns a rendered template.',
      steps: ['Define the required fields.', 'Raise a clear error when a field is missing or blank.', 'Render the template with role markers.', 'Test one valid and one invalid request.'],
    },
    lab: {
      title: 'Prompt evaluation milestone',
      brief: 'Create ten test inputs with expected properties and compare two prompt versions on them.',
      milestones: ['Write the ten cases, including three adversarial ones.', 'Define automatic checks for format and required content.', 'Run both prompts and record pass rates.', 'Choose a winner and document the failure modes.'],
    },
    defense: [
      q('How do you decide that a prompt is production-ready?', 'It passes a representative evaluation set, fails safely on missing or adversarial input, has bounded output and cost, and is versioned with the model it was tested against.'),
      q('Why not ask the model to "be accurate" instead of adding retrieval?', 'Accuracy is not an enforceable instruction. Retrieval supplies checkable evidence; instructions only shape behaviour. Use both, and validate the answer against the source.'),
    ],
    checkpoint: [
      m('Few-shot prompting means…', ['Providing a few worked examples', 'Training the model on a few rows', 'Using a few tokens'], 'Providing a few worked examples', 'The examples are in the prompt.'),
      m('The strongest way to get JSON is…', ['A schema plus validation', 'Saying please', 'Asking for markdown'], 'A schema plus validation', 'Validation catches malformed output.'),
      m('Chain-of-thought output…', ['Can help accuracy but is not proof', 'Is a verified audit log', 'Replaces retrieval'], 'Can help accuracy but is not proof', 'It is generated text, not a computation trace.'),
      m('A prompt test set should include…', ['Real inputs and edge cases', 'Only easy examples', 'Only the system prompt'], 'Real inputs and edge cases', 'Edge cases reveal the failures that matter.'),
    ],
  },
  {
    id: 'llm13',
    no: 13,
    phase: 'Level 3 · Working with Real LLMs',
    phaseNo: 3,
    title: 'LLM APIs and Application Development',
    level: 'intermediate',
    hours: 16,
    goal: 'Call a chat API safely, stream output, handle rate limits, estimate cost and keep provider details behind one interface.',
    brief: 'Request and response shapes, API keys, messages, streaming, temperature and top-p, errors, retries, rate limits, cost and FastAPI integration.',
    topics: [
      t('The shape of a chat completion request', 'A chat request carries a model name, a list of role/content messages and generation parameters. The response carries one or more choices with a message and a finish reason, plus a usage record. Treat the response as data with optional fields, not as a guaranteed schema.', {
        code: `response = {"choices": [{"message": {"content": "Hello"}}], "usage": {"total_tokens": 12}}
print(response["choices"][0]["message"]["content"], response["usage"]["total_tokens"])`,
        output: 'Hello 12',
        mistakes: ['Assuming choices[0] always exists', 'Forgetting that content can be null when a tool call is returned'],
        revision: ['Messages in, choices out', 'Read finish_reason', 'Usage is the cost record'],
      }),
      t('API keys, secrets and provider abstraction', 'A key authenticates the application, not the user. It belongs on the server, in an environment variable or a secret manager, never in frontend code or a repository. Put provider-specific calls behind one internal interface so a model or vendor change touches one module.', {
        code: `config = {"api_key_env": "LLM_API_KEY", "timeout": 30}
print(config["api_key_env"], config["timeout"])`,
        output: 'LLM_API_KEY 30',
        pro: 'The browser should call your backend; the backend attaches the key. An anon key for a client database is not an LLM provider key and must not be confused with one.',
        mistakes: ['Embedding a key in a Vite variable and shipping it to the browser', 'Logging headers that contain the key'],
        revision: ['Keys live server-side', 'One provider interface', 'Never log secrets'],
      }),
      t('Streaming responses', 'Streaming sends tokens as they are generated, improving perceived latency without reducing total work. The server forwards server-sent events; the client appends chunks in order. You still need a final event, a stop condition and error handling mid-stream.', {
        code: `chunks = ["Hel", "lo", " world"]
print("".join(chunks))`,
        output: 'Hello world',
        realWorld: 'A chat UI that waits for the full answer feels broken at ten seconds; the same answer streamed feels responsive.',
        mistakes: ['Rendering chunks out of order', 'Losing the partial answer when the stream errors'],
        revision: ['Stream for perceived latency', 'Handle mid-stream errors', 'Keep a final completion event'],
      }),
      t('Temperature, top-p, max tokens and cost', 'Generation settings trade determinism, diversity, length and cost. Input and output tokens are usually priced separately, so cost is a function of prompt size, answer length and volume. Measure with the provider’s usage record rather than estimating characters.', {
        code: `input_tokens, output_tokens = 1200, 300
input_price, output_price = 0.5, 1.5
cost = (input_tokens * input_price + output_tokens * output_price) / 1_000_000
print(round(cost, 5))`,
        output: '0.00105',
        mistakes: ['Setting no max output tokens', 'Forgetting that conversation history is re-sent on every turn'],
        revision: ['Price input and output separately', 'Cap output length', 'History grows the bill'],
      }),
      t('Errors, rate limits and retries', 'Distinguish retryable failures (429, 500, timeouts) from permanent ones (400, invalid key, context overflow). Retry with exponential backoff and jitter, cap attempts, and respect a retry-after header. A retry must be safe: do not duplicate a side effect or charge the user twice.', {
        code: `attempts = 0
for status in [429, 500, 200]:
    attempts += 1
    if status == 200:
        break
print(attempts)`,
        output: '3',
        pro: 'A queue plus idempotency keys is the production answer for long-running or expensive calls; an unbounded retry loop turns a provider incident into your own outage.',
        mistakes: ['Retrying a 400 context-length error unchanged', 'Retrying without jitter and synchronising every client'],
        revision: ['Retry only retryable errors', 'Backoff with jitter', 'Bound attempts and record them'],
      }),
    ],
    interview: [
      q('Why should the LLM key never be in the frontend, even in a private repository?', 'Bundled frontend code is downloadable, and a "private" repository can be cloned, leaked or shared. Anyone with the key can spend the account’s quota; the key belongs behind a server.'),
      q('Which failures should not be retried?', 'Malformed requests, invalid authentication, unsupported models and context-length overflows. Retrying them wastes time and can repeat the same error.'),
      q('How does streaming change backend design?', 'The backend must proxy a long-lived response, handle client disconnects, propagate mid-stream errors and still record usage. A normal request/response timeout can cut the stream.'),
      q('How would you control cost for a chat product?', 'Cap output tokens, trim or summarise history, cache repeated answers, route easy requests to a cheaper model, batch where possible and monitor tokens per request and per user.'),
    ],
    coding: [
      c('Retry count',
        'Simulate statuses [429, 500, 200] and print how many attempts were needed.',
        `statuses = [429, 500, 200]
# TODO: print the number of attempts
`,
        `statuses = [429, 500, 200]
attempts = 0
for status in statuses:
    attempts += 1
    if status == 200:
        break
print(attempts)`,
        '3',
        'Break on the first success.'),
      c('Request cost',
        'For 1000 input tokens at 0.5 per million and 500 output tokens at 1.5 per million, print the cost.',
        `input_tokens, output_tokens = 1000, 500
# TODO: print the cost
`,
        `input_tokens, output_tokens = 1000, 500
print((input_tokens * 0.5 + output_tokens * 1.5) / 1_000_000)`,
        '0.00125',
        'Multiply each token count by its per-million price.'),
    ],
    logic: [
      q('A conversation re-sends the full history on every turn. What happens to input tokens as the chat grows?', 'They grow roughly quadratically with the number of turns if each answer is also kept, because every new turn pays for all previous text.'),
      q('A service retries every failed request three times. During an outage, what happens to load?', 'It roughly quadruples, which deepens the outage. Backoff, jitter, caps and circuit breaking are required.'),
      q('Why is perceived latency improved by streaming even when total time is unchanged?', 'The user sees the first useful token early and can start reading, so time-to-first-token dominates the experience.'),
    ],
    debug: [
      d('The key shipped to the browser',
        `config = {"apiKey": "sk-live-example", "model": "small"}
print(config)`,
        'The secret is in client code and will be bundled and exposed.',
        `config = {"apiKeyEnv": "LLM_API_KEY", "model": "small"}
print(config)`),
      d('The retry on a bad request',
        `for attempt in range(3):
    print("retry", attempt, "status", 400)`,
        'A 400 will never succeed unchanged; retrying wastes quota.',
        `for attempt in range(1):
    print("fail fast", attempt, "status", 400)`),
      d('The unbounded max tokens',
        `request = {"model": "small", "messages": [{"role": "user", "content": "hi"}]}
print(request)`,
        'No output cap means cost and latency are uncontrolled.',
        `request = {"model": "small", "messages": [{"role": "user", "content": "hi"}], "max_tokens": 256}
print(request)`),
    ],
    practice: [
      { title: 'Cost per thousand calls', task: 'If one call costs 0.002, print the cost for 1000 calls.', solution: `print(0.002 * 1000)`, expected: '2.0' },
      { title: 'Backoff sequence', task: 'Print the first three exponential backoff delays starting at 1 second.', solution: `print([2 ** i for i in range(3)])`, expected: '[1, 2, 4]' },
      { title: 'Valid status', task: 'Print whether 200 is a success status.', solution: `print(200 < 300)`, expected: 'True' },
    ],
    mini: {
      title: 'Provider-neutral chat client',
      brief: 'Define one send(messages, options) interface with two fake providers and a shared response type.',
      steps: ['Define request and response dictionaries.', 'Implement two providers with different raw shapes.', 'Normalise both to the shared response.', 'Test the same message through both.'],
    },
    lab: {
      title: 'FastAPI chat endpoint milestone',
      brief: 'Expose POST /chat that validates messages, calls a provider behind an interface, streams the answer and records usage.',
      milestones: ['Validate the request body and reject empty messages.', 'Call the provider with a timeout and a max token cap.', 'Stream chunks and send a final usage event.', 'Return typed errors and never expose the key.'],
    },
    defense: [
      q('How do you keep an LLM feature available when the provider has an outage?', 'Use a timeout plus bounded retries, a fallback model or provider behind the same interface, a circuit breaker, and a degraded experience that tells the user what happened. Queue non-urgent work instead of retrying synchronously.'),
      q('What would you log for an LLM request in production?', 'Model and version, token counts, latency, status, retry count, a request id and redacted metadata. Never log the raw key, and treat prompt content as sensitive data with a retention policy.'),
    ],
    checkpoint: [
      m('Where does the provider key belong?', ['Server-side secrets', 'Frontend bundle', 'Git repository'], 'Server-side secrets', 'Anything shipped to the browser is public.'),
      m('Which status is retryable?', ['429', '400', '401'], '429', 'Rate limits are temporary; malformed requests and bad keys are not.'),
      m('Streaming improves…', ['Time to first visible token', 'Total compute', 'The model’s accuracy'], 'Time to first visible token', 'The work is the same but feedback arrives earlier.'),
      m('Re-sending full chat history every turn…', ['Grows input tokens each turn', 'Reduces cost', 'Is required by every API'], 'Grows input tokens each turn', 'Every turn pays for all previous text.'),
    ],
  },
  {
    id: 'llm14',
    no: 14,
    phase: 'Level 3 · Working with Real LLMs',
    phaseNo: 3,
    title: 'Fine-Tuning LLMs',
    level: 'advanced',
    hours: 18,
    goal: 'Decide when fine-tuning is the right tool, prepare instruction data, train a LoRA adapter and evaluate it honestly.',
    brief: 'Pretraining versus fine-tuning, transfer learning, instruction datasets, supervised fine-tuning, LoRA, QLoRA, quantisation, overfitting and model saving.',
    topics: [
      t('When fine-tuning helps and when it does not', 'Fine-tuning changes behaviour: format, tone, task adherence and domain patterns. It is a poor way to add fresh facts, which retrieval handles better. Start with prompting and retrieval; fine-tune when the task is stable, the data is representative and prompt-only quality is insufficient.', {
        code: `base = 7_000_000_000
adapter = 4_000_000
print(round(adapter / base * 100, 3))`,
        output: '0.057',
        realWorld: 'A classifier that must return one of twelve labels is a good fine-tune. "Answer questions about this week’s inventory" is a retrieval problem.',
        mistakes: ['Fine-tuning to memorise changing facts', 'Using a tiny unrepresentative dataset'],
        revision: ['Fine-tune behaviour, retrieve facts', 'Start from the simplest method', 'Data quality dominates'],
      }),
      t('Instruction datasets and supervised fine-tuning', 'Supervised fine-tuning trains on prompt–response pairs, usually in the model’s chat template. The loss is next-token cross-entropy, often masked to the response tokens. Data must match the production distribution, including refusals and edge cases.', {
        code: `example = {"instruction": "Classify: refund request", "response": "billing"}
text = f"### Instruction:\\n{example['instruction']}\\n### Response:\\n{example['response']}"
print(text.splitlines()[-1])`,
        output: 'billing',
        syntax: `from trl import SFTTrainer

trainer = SFTTrainer(
    model=model,
    train_dataset=dataset,
    dataset_text_field="text",
    max_seq_length=1024,
)`,
        mistakes: ['Training on answers without the prompt format used at inference', 'Letting the model learn to repeat the dataset’s boilerplate'],
        revision: ['Match training and inference formats', 'Mask or focus on response tokens', 'Include refusals'],
      }),
      t('LoRA and parameter-efficient fine-tuning', 'LoRA freezes the base weights and learns two low-rank matrices A (r × d) and B (d × r) whose product is added to a weight update. With rank 8 on a 4096-wide projection, that is 65,536 parameters instead of 16.7 million. Adapters are small, swappable and cheap to store.', {
        code: `d, r = 4096, 8
print(2 * d * r)`,
        output: '65536',
        visual: 'W (d × d) frozen  +  B (d × r) @ A (r × d)  with r << d\nonly A and B receive gradients',
        mistakes: ['Applying LoRA to every layer without measuring quality', 'Merging an adapter into the base and losing the ability to swap it'],
        revision: ['Low-rank update', 'Base frozen', 'Adapters are small artifacts'],
      }),
      t('QLoRA, quantisation and memory', 'QLoRA loads the base model in 4-bit and trains LoRA adapters in higher precision, which makes a large model trainable on a single smaller GPU. Quantisation introduces small numerical error; the adapter compensates. Measure quality after quantisation rather than assuming it is free.', {
        code: `params = 7_000_000_000
bits = 4
print(params * bits / 8 / 1e9)`,
        output: '3.5',
        mistakes: ['Double-quantising and losing more quality than expected', 'Forgetting optimizer and activation memory in the budget'],
        revision: ['4-bit base, higher-precision adapters', 'Quantisation is a trade-off', 'Measure, do not assume'],
      }),
      t('Evaluating a fine-tune and avoiding overfitting', 'Evaluate on a held-out set drawn from the same distribution and on a small human-reviewed set of real requests. Watch validation loss, exact-match or task metrics, refusal behaviour and regressions on general prompts. A fine-tune that improves the target task while breaking instruction following is not ready.', {
        code: `before = [0.71, 0.69, 0.70]
after = [0.88, 0.86, 0.87]
print(round(sum(after) / len(after) - sum(before) / len(before), 2))`,
        output: '0.17',
        mistakes: ['Reporting training loss as quality', 'Skipping a general-capability regression check'],
        revision: ['Held-out data first', 'Measure regressions', 'Keep the base model for comparison'],
      }),
    ],
    interview: [
      q('What is the difference between fine-tuning and retrieval?', 'Fine-tuning changes weights to shape behaviour; retrieval supplies facts at request time. Facts that change frequently belong in retrieval, while stable formatting or classification behaviour suits fine-tuning.'),
      q('Why does LoRA reduce memory?', 'The base weights are frozen, so their gradients and optimizer state are not stored. Only the small low-rank adapter matrices are trained, which cuts optimizer memory dramatically.'),
      q('What data would you collect for a support fine-tune?', 'Real requests with the correct response, the exact chat format, labels for routing or refusal, hard negatives and edge cases, and a held-out split that reflects production traffic.'),
      q('How do you detect catastrophic forgetting after fine-tuning?', 'Run a general-capability evaluation and a set of unrelated prompts before and after. A drop in instruction following, safety behaviour or world knowledge is a regression even if the target metric improved.'),
    ],
    coding: [
      c('LoRA parameter count',
        'For d=1024 and rank r=4, print the adapter parameter count for one projection (2 × d × r).',
        `d, r = 1024, 4
# TODO: print the adapter parameter count
`,
        `d, r = 1024, 4
print(2 * d * r)`,
        '8192',
        'One low-rank matrix per direction.'),
      c('4-bit weight memory',
        'For 3B parameters at 4 bits, print the weight memory in GB.',
        `params = 3_000_000_000
bits = 4
# TODO: print the memory in GB
`,
        `params = 3_000_000_000
bits = 4
print(params * bits / 8 / 1e9)`,
        '1.5',
        'Bits divided by 8 gives bytes.'),
    ],
    logic: [
      q('A rank-8 LoRA is applied to a 4096×4096 matrix. Roughly what fraction of the full matrix parameters does the adapter have?', 'About 0.39%: 2 × 4096 × 8 = 65,536 versus 16,777,216 full parameters.'),
      q('Why can a fine-tune improve the target metric while making the product worse?', 'It may overfit the training distribution, become overconfident, refuse less safely or lose general instruction following. Evaluation must include regressions, not only the target metric.'),
      q('Why is a 4-bit base with fp16 adapters often better than 4-bit everything?', 'Adapter updates need enough precision to learn; keeping them in fp16 while the frozen base is quantised preserves training stability at low memory cost.'),
    ],
    debug: [
      d('The adapter trained without gradients',
        `import torch

linear = torch.nn.Linear(4, 4)
for p in linear.parameters():
    p.requires_grad = False
print(sum(p.requires_grad for p in linear.parameters()))`,
        'No parameter requires a gradient, so the optimizer has nothing to update.',
        `linear = [{"weight": 1.0, "requires_grad": False}]
for p in linear:
    p["requires_grad"] = False
adapter = [{"weight": 0.5, "requires_grad": True}]
print(sum(p["requires_grad"] for p in adapter))`),
      d('The format mismatch',
        `train_text = "question: hi\\nanswer: hello"
infer_text = "hi"
print(train_text.startswith(infer_text))`,
        'Inference uses a different prompt shape from training, so the model sees an unfamiliar format.',
        `template = "question: {q}\\nanswer:"
train_text = template.format(q="hi")
infer_text = template.format(q="hi")
print(train_text == infer_text)`),
      d('The evaluation on training rows',
        `train = [1, 2, 3]
val = [1, 2, 3]
print(val)`,
        'Validation on training rows measures memorisation, not generalisation.',
        `train = [1, 2, 3]
val = [4, 5, 6]
print(val)`),
    ],
    practice: [
      { title: 'Full matrix parameters', task: 'For a 4096×4096 weight matrix, print its parameter count.', solution: `print(4096 * 4096)`, expected: '16777216' },
      { title: 'Adapter ratio', task: 'For 65,536 adapter parameters and 16,777,216 full parameters, print the percentage rounded to two decimals.', solution: `print(round(65536 / 16777216 * 100, 2))`, expected: '0.39' },
      { title: 'Quantised size', task: 'For 13B parameters at 8 bits, print GB.', solution: `print(13_000_000_000 / 1e9)`, expected: '13.0' },
    ],
    mini: {
      title: 'Instruction dataset builder',
      brief: 'Convert a small table of questions and answers into chat-formatted training records and validate them.',
      steps: ['Define the system prompt and the output schema.', 'Render each row through the same template used at inference.', 'Reject rows with an empty answer or a missing field.', 'Print the record count and one rendered example.'],
    },
    lab: {
      title: 'LoRA fine-tune milestone',
      brief: 'Fine-tune a small open model with LoRA on a 200-example instruction set and compare it with the base model.',
      milestones: ['Prepare and split the dataset.', 'Train with a fixed seed and a small rank.', 'Evaluate on held-out prompts with a task metric and a general-prompt regression check.', 'Save the adapter and document the exact base model revision.'],
    },
    defense: [
      q('A team wants to fine-tune to add this quarter’s product prices. What is your recommendation?', 'Retrieve the prices from a source of truth instead. Fine-tuning would bake in stale values, require retraining for every change and still risk hallucination. Fine-tune the response format or routing behaviour if needed.'),
      q('How would you present fine-tuning results to a non-ML stakeholder?', 'Show the baseline and the fine-tune on the same held-out cases, with the task metric, a few concrete examples, the failure cases and the cost of serving. Avoid a single averaged score with no denominator.'),
    ],
    checkpoint: [
      m('Fine-tuning is best for…', ['Stable behaviour and format', 'Changing facts', 'Reducing the context window'], 'Stable behaviour and format', 'Facts belong in retrieval.'),
      m('LoRA trains…', ['Two small low-rank matrices', 'Every base weight', 'The tokenizer'], 'Two small low-rank matrices', 'The base model stays frozen.'),
      m('QLoRA combines…', ['A quantised base with higher-precision adapters', 'Two tokenizers', 'Two learning rates for the same weights'], 'A quantised base with higher-precision adapters', 'It cuts base memory while keeping training stable.'),
      m('A fine-tune should be evaluated on…', ['Held-out task data and general-capability regressions', 'Training loss only', 'One cherry-picked example'], 'Held-out task data and general-capability regressions', 'Both target quality and collateral damage matter.'),
    ],
  },
  {
    id: 'llm15',
    no: 15,
    phase: 'Level 3 · Working with Real LLMs',
    phaseNo: 3,
    title: 'LLM Alignment and Optimization',
    level: 'advanced',
    hours: 18,
    goal: 'Explain instruction tuning, preference optimisation and the inference optimisations that make a model cheap enough to serve.',
    brief: 'Instruction tuning, human feedback, reward models, RLHF, PPO, DPO, alignment data, quantisation, distillation, latency and memory.',
    topics: [
      t('Instruction tuning', 'Instruction tuning is supervised fine-tuning on demonstrations of following instructions. It teaches the model to treat a request as a task rather than as text to continue. Data mixture, refusal examples and multilingual coverage determine how well the behaviour generalises.', {
        code: `record = {"instruction": "Summarise in one line", "response": "A short summary."}
print(f"### Instruction\\n{record['instruction']}\\n### Response\\n{record['response']}")`,
        output: `### Instruction
Summarise in one line
### Response
A short summary.`,
        mistakes: ['Training only on easy instructions', 'Mixing formats across the dataset'],
        revision: ['SFT teaches instruction following', 'Refusals are part of behaviour', 'Consistency beats volume'],
      }),
      t('Human feedback and reward models', 'RLHF collects human preferences between pairs of outputs, trains a reward model to predict the preferred one, then optimises the policy against that reward with a constraint that keeps it close to the original model. The reward model is a learned proxy, so it can be gamed.', {
        code: `chosen, rejected = 0.8, 0.3
print(round(chosen - rejected, 2))`,
        output: '0.5',
        pro: 'Reward hacking is the central risk: the policy finds inputs that score highly without being better. KL regularisation, preference-data audits and human review of high-stakes outputs mitigate it.',
        mistakes: ['Assuming a higher reward always means a better answer', 'Ignoring annotator disagreement'],
        revision: ['Preferences train a reward model', 'The policy optimises the proxy', 'Reward hacking is real'],
      }),
      t('PPO and DPO conceptually', 'PPO is an online policy-gradient method: generate, score with the reward model, update with a clipped objective and a KL penalty. DPO removes the separate reward model and optimises a closed-form preference loss directly on chosen/rejected pairs, which is simpler and more stable but still depends on the data.', {
        code: `import math

def sigmoid(x):
    return 1 / (1 + math.exp(-x))

margin = 0.8
print(round(-math.log(sigmoid(margin)), 3))`,
        output: '0.371',
        visual: 'RLHF: policy → samples → reward model → PPO update (KL to reference)\nDPO:  policy → chosen/rejected log-prob margin → direct loss',
        mistakes: ['Comparing DPO and PPO without matching data and compute', 'Forgetting the reference model in the DPO objective'],
        revision: ['PPO is online RL', 'DPO is a direct preference loss', 'Both need good preference data'],
      }),
      t('Quantisation, distillation and inference optimisation', 'Quantisation stores weights in fewer bits, cutting memory and often increasing throughput. Distillation trains a smaller student to match a larger teacher’s outputs or distribution. Batching, KV-cache management, speculative decoding and better kernels reduce latency without changing the model.', {
        code: `values = [0.1234, 1.5678]
scale = max(abs(v) for v in values) / 127
q = [round(v / scale) for v in values]
print([round(x * scale, 3) for x in q])`,
        output: '[0.123, 1.568]',
        realWorld: 'An int8 build can halve weight memory with a small quality loss; a distilled student can be several times cheaper, but both must be evaluated on the real task.',
        mistakes: ['Quantising without measuring quality', 'Distilling with a teacher that is wrong on the target distribution'],
        revision: ['Quantisation trades precision for cost', 'Distillation transfers behaviour', 'Measure quality and latency together'],
      }),
      t('Latency, throughput and memory budgets', 'Latency is time per request; throughput is requests per second. Batching raises throughput but can raise per-request latency. The KV cache grows with batch × sequence length × layers × heads × head dimension, so long conversations are memory-bound even when weights fit.', {
        code: `batch, seq, layers, heads, head_dim = 8, 2048, 32, 32, 128
bytes_per_value = 2
kv = batch * seq * layers * heads * head_dim * 2 * bytes_per_value / 1e9
print(round(kv, 1))`,
        output: '8.6',
        mistakes: ['Sizing only for weights and ignoring the KV cache', 'Maximising batch size and destroying tail latency'],
        revision: ['Latency and throughput trade off', 'KV cache scales with sequence length', 'Measure p95, not just the mean'],
      }),
    ],
    interview: [
      q('What is the difference between RLHF and DPO?', 'RLHF trains a reward model on preferences and optimises the policy against it, usually with PPO. DPO skips the explicit reward model and optimises a preference loss directly on chosen and rejected pairs.'),
      q('Why does RLHF include a KL penalty to the reference model?', 'It keeps the policy from drifting far enough to exploit the reward model or lose fluency and safety behaviour. The reward is a proxy, so unconstrained optimisation is risky.'),
      q('When would you distil instead of quantise?', 'Quantisation keeps the same architecture and cuts precision; distillation changes the model to a smaller one. Distil when you need a structurally cheaper model or a different latency target, and you can afford teacher-generated data and evaluation.'),
      q('What dominates inference memory for long conversations?', 'The KV cache, which grows with batch size, sequence length, layer count and head dimension. It can exceed the weight memory at long contexts or large batches.'),
    ],
    coding: [
      c('DPO-style loss',
        'For a preference margin of 1.0, print -log(sigmoid(margin)) rounded to three decimals.',
        `import math

margin = 1.0
# TODO: print the loss
`,
        `import math

margin = 1.0
loss = -math.log(1 / (1 + math.exp(-margin)))
print(round(loss, 3))`,
        '0.313',
        'sigmoid(1) is about 0.731; its negative log is 0.313.'),
      c('Int8 quantisation error',
        'Quantise [0.5, -0.25] to int8 with a scale of 0.5/127, dequantise and print the values rounded to four decimals.',
        `values = [0.5, -0.25]
scale = 0.5 / 127
# TODO: print the dequantised values
`,
        `values = [0.5, -0.25]
scale = 0.5 / 127
q = [round(v / scale) for v in values]
print([round(x * scale, 4) for x in q])`,
        '[0.5, -0.252]',
        'Round to the nearest integer code, then multiply back by the scale.'),
    ],
    logic: [
      q('A DPO preference margin is negative. What does that mean?', 'The rejected response is more likely than the chosen one under the current policy, so the loss is large and the update pushes the margin positive.'),
      q('A model is quantised to 4-bit and accuracy drops on arithmetic. What would you check?', 'Whether the drop is real on a held-out set, which layers are sensitive, whether the adapter or output head needs higher precision, and whether a different quantisation scheme recovers quality.'),
      q('Why can a larger batch reduce throughput per user?', 'It increases per-request latency and memory pressure, and tail latency grows. Throughput may improve while the user experience worsens.'),
    ],
    debug: [
      d('The reward-model proxy gamed',
        `rewards = [0.9, 0.95, 0.99]
print(max(rewards))`,
        'Taking the maximum reward without checking the actual response rewards a proxy that may be gamed.',
        `responses = [("helpful", 0.9), ("flattering", 0.95), ("correct", 0.8)]
best = max(responses, key=lambda r: r[1] if r[0] != "flattering" else -1)
print(best[0])`),
      d('The quantised model with no baseline',
        `accuracy = 0.71
print(accuracy)`,
        'A single number without the full-precision baseline cannot show whether quantisation cost quality.',
        `full_accuracy = 0.72
quant_accuracy = 0.71
print(full_accuracy, quant_accuracy, round(full_accuracy - quant_accuracy, 2))`),
      d('The KV cache that ignores batch size',
        `seq, layers = 2048, 32
print(seq * layers)`,
        'This omits batch, heads, head dimension and bytes per value, so it massively underestimates memory.',
        `batch, seq, layers, heads, head_dim, bytes_per_value = 8, 2048, 32, 32, 128, 2
print(batch * seq * layers * heads * head_dim * 2 * bytes_per_value / 1e9)`),
    ],
    practice: [
      { title: 'Sigmoid of a margin', task: 'Print sigmoid(0) rounded to two decimals.', solution: `import math
print(round(1 / (1 + math.exp(0)), 2))`, expected: '0.5' },
      { title: 'Quantisation scale', task: 'For a maximum absolute value of 2.54 and 127 levels, print the scale rounded to five decimals.', solution: `print(round(2.54 / 127, 5))`, expected: '0.02' },
      { title: 'KV cache per token', task: 'For 32 layers, 32 heads, head dim 128 and fp16, print bytes per token.', solution: `print(32 * 32 * 128 * 2 * 2)`, expected: '524288' },
    ],
    mini: {
      title: 'Preference data audit',
      brief: 'Review a small chosen/rejected dataset for label quality, contradiction and coverage, then report whether it is trainable.',
      steps: ['Define the criteria for a valid pair.', 'Check for duplicates, identical pairs and empty text.', 'Measure label balance across topics.', 'Write a go/no-go recommendation with the counts.'],
    },
    lab: {
      title: 'Serving-budget milestone',
      brief: 'Produce a memory and latency budget for serving a 7B model at 4-bit with a 4K context and a target p95.',
      milestones: ['Compute weight memory.', 'Compute KV cache for the target batch and context.', 'Estimate throughput from a measured token rate.', 'Identify the first bottleneck and one mitigation.'],
    },
    defense: [
      q('How do you know an aligned model is actually safer rather than just more agreeable?', 'Use independent red-team evaluations, refusal and over-refusal tests, jailbreak suites, and human review on high-stakes categories. Agreeableness can hide compliance; safety requires adversarial measurement.'),
      q('A product wants the cheapest possible model. How do you respond?', 'Compare quality on the real task, then cost per successful task rather than cost per token. Quantisation, distillation, caching and routing can reduce cost, but a cheap model that fails more often can cost more overall.'),
    ],
    checkpoint: [
      m('Instruction tuning is…', ['Supervised fine-tuning on instruction–response data', 'A reward model', 'A tokenizer change'], 'Supervised fine-tuning on instruction–response data', 'It teaches the model to follow requests.'),
      m('DPO differs from RLHF by…', ['Removing the explicit reward model', 'Removing preference data', 'Removing the policy'], 'Removing the explicit reward model', 'It optimises a direct preference loss.'),
      m('Quantisation primarily reduces…', ['Weight memory', 'The vocabulary', 'The context window'], 'Weight memory', 'Fewer bits per weight.'),
      m('KV cache size grows with…', ['Batch and sequence length', 'The number of users only', 'The tokenizer size'], 'Batch and sequence length', 'Every cached layer and head stores keys and values per token.'),
    ],
  },
];
