import { t, q, c, l, d, p, m } from './_shared.mjs';

export default {
  id: 'nlp15', no: 15, phase: 'Phase 3 · Deep Learning & Transformers', phaseNo: 3,
  title: 'BERT and Pretrained Language Models', level: 'advanced', hours: 13,
  goal: 'Fine-tune an encoder for a downstream task and explain the pretraining objectives behind BERT.',
  brief: 'Bidirectional context, masked language modelling, NSP, WordPiece, fine-tuning, DistilBERT/RoBERTa/ALBERT and transfer learning.',
  topics: [
    t('Bidirectional context', 'BERT reads the whole input at once, so each token representation uses both left and right context. That makes it strong for classification, tagging and retrieval. It is not a native text generator.', { simple: 'BERT sentence ko dono directions se dekhta hai, isliye understanding tasks me strong hai, generation me nahi.', realWorld: 'BERT can disambiguate a word from its surrounding context before producing a label.', revision: ['Bidirectional encoder', 'Understanding, not generation'], code: 'left, token, right = "river", "bank", "erosion"\nprint(left, token, right)' }),
    t('Masked language modelling', 'During pretraining BERT randomly masks input tokens and learns to predict them from the remaining context. This forces bidirectional understanding. The [MASK] token is a pretraining artefact and is not normally present at inference.', { pro: 'MLM optimises a cloze objective over masked positions; the corruption procedure and masking rate affect what is learned.', realWorld: 'Fill-in-the-blank pretraining teaches the model to use surrounding words for meaning.', revision: ['Predict masked tokens', 'Uses both directions', '[MASK] is not an input at inference'], code: 'tokens = ["the", "bank", "was", "closed"]\nmasked = tokens.copy()\nmasked[1] = "[MASK]"\nprint(masked)' }),
    t('Next Sentence Prediction and its history', 'Original BERT also trained next-sentence prediction to learn sentence relationships. Later work found it less important than MLM, and RoBERTa removed it. Know the history because interviews still ask what BERT was trained on.', { realWorld: 'A sentence-pair task such as entailment benefits from cross-sentence training, but modern recipes use other objectives.', revision: ['NSP was in the original BERT', 'Later models dropped it'] }),
    t('BERT tokenizer', 'BERT uses WordPiece with a ## prefix for continuation pieces, plus [CLS], [SEP], [PAD], [UNK] and [MASK]. [CLS] is used as the aggregate representation for classification and [SEP] separates sentence pairs. The tokenizer must match the checkpoint.', { simple: 'BERT WordPiece use karta hai; [CLS] classification ke liye aur [SEP] sentence alag karne ke liye hota hai.', mistakes: ['Using a different tokenizer', 'Assuming [CLS] is meaningful for every checkpoint'], revision: ['WordPiece with ## pieces', '[CLS] aggregates for classification'], code: 'pieces = ["un", "##believ", "##able"]\nprint("".join(p.replace("##", "") for p in pieces))\nprint(["[CLS]"] + pieces + ["[SEP]"])' }),
    t('Fine-tuning for a downstream task', 'Fine-tuning adds a task head to the pretrained encoder and trains on labelled data with a small learning rate. Classification uses the [CLS] representation; token tagging uses each token representation. The encoder and head are saved together.', { simple: 'Fine-tuning me pretrained encoder ke upar task head lagta hai aur labelled data par chhote learning rate se train hota hai.', realWorld: 'A support classifier can be fine-tuned from multilingual BERT with a few thousand labelled tickets.', revision: ['Add a task head', 'Use a small learning rate'], code: 'import math\nlogits = [1.2, -0.4]\nprobs = [math.exp(z)/sum(math.exp(v) for v in logits) for z in logits]\nprint([round(p, 3) for p in probs])' }),
    t('DistilBERT, RoBERTa and ALBERT', 'DistilBERT is a smaller distilled model with faster inference. RoBERTa changes pretraining with more data, dynamic masking and no NSP. ALBERT reduces parameters through factorisation and sharing. The names describe trade-offs, not a ranking.', { simple: 'DistilBERT chhota aur fast, RoBERTa zyada data se better, ALBERT compact; task ke hisaab se choose karo.', revision: ['Distilled vs pretraining changes', 'Measure the trade-off'] }),
    t('Transfer learning strategy', 'Fine-tuning all weights is strong but expensive; freezing the encoder and training a head is cheaper but less adaptive. Layer-wise learning rates, gradual unfreezing and adapter methods offer middle ground. Choose with validation evidence.', { pro: 'Full fine-tuning adapts representations; feature extraction and adapters reduce memory and catastrophic forgetting.', realWorld: 'A small team may train a classifier head on frozen embeddings before investing in full fine-tuning.', revision: ['Freeze vs full fine-tune', 'Adapters trade capacity for cost'] }),
    t('Evaluating a fine-tuned encoder', 'Use task-appropriate metrics, a deployment-shaped split and slices for domain, language, negation and length. Compare with a TF-IDF baseline and a zero-shot alternative. Check calibration and latency; a high F1 on a leaked split is not evidence.', { realWorld: 'A fine-tuned model can beat a baseline overall but lose on short messages or Hindi tickets; slices expose it.', revision: ['Use a deployment-shaped split', 'Compare with a baseline', 'Report slices and latency'] }),
  ],
  interview: [
    q('Why is BERT not used as a native text generator?', 'It is trained with masked language modelling over an encoder, not causal next-token prediction. It can encode or score text inside a generation pipeline, but autoregressive generation belongs to decoder models.'),
    q('What is the role of [CLS]?', 'It is a special token prepended to the input whose final hidden state is used as an aggregate sequence representation in the original BERT classification recipe.'),
    q('Why did later models drop next-sentence prediction?', 'RoBERTa and other experiments found NSP was not necessary for strong downstream performance; more data and a better MLM recipe mattered more.'),
    q('What is the difference between feature extraction and fine-tuning?', 'Feature extraction freezes the encoder and trains a head on its outputs. Fine-tuning updates some or all encoder weights, adapting more but costing more and risking overfitting.'),
    q('How would you fine-tune BERT on 5,000 labelled tickets?', 'Use a deployment-shaped split, the checkpoint tokenizer, a classification head with a small learning rate, early stopping and class weighting if needed. Compare with TF-IDF, report slices and calibrate.'),
  ],
  coding: [
    c('Mask one token', 'Print the token list with the second token replaced by [MASK].', 'tokens = ["the", "bank", "closed"]\ntokens[1] = "[MASK]"\nprint(tokens)'),
    c('Join WordPiece pieces', 'Print the reconstructed word from WordPiece pieces.', 'pieces = ["un", "##believ", "##able"]\nprint("".join(p.replace("##", "") for p in pieces))'),
    c('Add special tokens', 'Print the token sequence with [CLS] at the start and [SEP] at the end.', 'tokens = ["hello", "world"]\nprint(["[CLS]"] + tokens + ["[SEP]"])'),
    c('Softmax over two logits', 'Print the positive-class probability rounded to three decimals.', 'import math\nlogits = [0.5, 1.5]\np = math.exp(logits[1]) / sum(math.exp(z) for z in logits)\nprint(round(p, 3))'),
    c('Freeze encoder parameters', 'Print the number of trainable parameters when the encoder has 1000 and the head has 20.', 'encoder, head = 1000, 20\nprint(head)'),
  ],
  logic: [
    l('Why does [MASK] not normally appear at inference?', 'It exists to create pretraining corruption. At inference the input is real text; inserting [MASK] changes the distribution and is only for deliberate fill-in-the-blank experiments.'),
    l('Why can full fine-tuning hurt on a tiny dataset?', 'Updating all weights on few examples can overfit and destroy useful pretrained representations. A frozen encoder, adapters or stronger regularisation may generalise better.'),
    l('Why is a high score on a random split not enough for BERT?', 'Near-duplicate tickets or the same customer can appear in both splits, so the model may memorise artefacts. A grouped or temporal split plus slice evaluation is needed.'),
  ],
  debug: [
    d('Classification uses the wrong token', 'hidden = {"[CLS]": [0.2, 0.8], "bank": [0.9, 0.1]}\nprint(hidden["bank"])', 'hidden = {"[CLS]": [0.2, 0.8], "bank": [0.9, 0.1]}\nprint(hidden["[CLS]"])'),
    d('The [SEP] token is missing', 'tokens = ["[CLS]", "hello", "world"]\nprint(tokens)', 'tokens = ["[CLS]", "hello", "world", "[SEP]"]\nprint(tokens)'),
  ],
  practice: [
    p('WordPiece count', 'Print how many pieces are continuation pieces.', 'pieces = ["un", "##believ", "##able"]\nprint(sum(p.startswith("##") for p in pieces))'),
    p('Positive probability', 'Print the sigmoid of 0.0.', 'import math\nprint(round(1/(1+math.exp(0)), 3))'),
    p('Trainable share', 'Print the share of trainable parameters as a percentage.', 'total, trainable = 110_000_000, 20_000\nprint(round(trainable / total * 100, 3))'),
  ],
  mini: { title: 'BERT fine-tuning plan', brief: 'Write a fine-tuning plan for a three-class ticket classifier using a pretrained encoder. Include tokenizer, max length, split, class weights, learning rate, early stopping and evaluation slices.', steps: ['Choose and justify the checkpoint.', 'Define input length and batching.', 'Set training and early-stopping rules.', 'List metrics and slices.'] },
  lab: { title: 'Project Lab: fine-tune and defend', brief: 'Run a fine-tuning experiment in Colab or locally, then write a model card with data, split, hyperparameters, metrics by slice, limitations, licence and a baseline comparison.', milestones: ['Prepare and split the data.', 'Fine-tune with early stopping.', 'Evaluate on held-out slices.', 'Write the model card with real results.'] },
  defense: [
    { q: 'Why BERT rather than a TF-IDF baseline?', answer: 'Only if it beats the baseline on the same deployment-shaped split and the gain survives critical slices. I would also show latency and cost, because a small gain may not justify the model.', steps: ['Baseline score', 'BERT score and slices', 'Cost delta'] },
    { q: 'How do you know your fine-tuned model is not overfitting?', answer: 'I track validation loss and per-class metrics across epochs, use early stopping, and compare train versus validation behaviour. A large gap or a held-out slice drop is the warning.', steps: ['Validation curves', 'Early stopping', 'Slice comparison'] },
  ],
  checkpoint: [
    m('What does BERT MLM predict?', ['The next token', 'Masked tokens', 'The sentence label'], 'Masked tokens', 'It fills in corrupted positions.'),
    m('Why is BERT bidirectional?', ['It reads left and right context', 'It only reads left context', 'It has no attention'], 'It reads left and right context', 'The encoder sees the whole input.'),
    m('What is [CLS] used for?', ['Separating sentences', 'An aggregate representation for classification', 'Padding'], 'An aggregate representation for classification', 'Its final state is pooled.'),
    m('Which model is a distilled BERT?', ['RoBERTa', 'DistilBERT', 'ALBERT'], 'DistilBERT', 'DistilBERT is smaller and faster.'),
    m('What does full fine-tuning update?', ['Only the head', 'Encoder and head', 'Only the tokenizer'], 'Encoder and head', 'All or most weights are trained.'),
    m('What split should you use for tickets?', ['Random rows', 'Grouped or temporal', 'Training rows again'], 'Grouped or temporal', 'It prevents duplicate-entity leakage.'),
  ],
};
