import { t, q, c, d, m } from './_shared.mjs';

/** Phase 6 — generative models: compress, sample, denoise. */
export default [
  {
    id: 'dl20',
    no: 20,
    phase: 'Phase 6 · Generative deep learning',
    phaseNo: 6,
    title: 'Autoencoders and Generative Models',
    level: 'advanced',
    hours: 20,
    goal: 'Build an autoencoder, explain the VAE objective and train a small GAN without collapsing.',
    brief: 'Latent space, undercomplete/denoising/sparse autoencoders, VAEs, reparameterization, GANs, mode collapse and DCGAN.',
    topics: [
      t('Autoencoders and the latent space', 'An autoencoder learns an encoder f that compresses the input into a latent code z and a decoder g that reconstructs it. Training minimises reconstruction error. The bottleneck forces the model to keep the information that matters and discard noise.', {
        simple: 'Autoencoder input ko chhote latent code me compress karta hai aur phir reconstruct karta hai. Bottleneck ki wajah se model sirf important information rakhta hai.',
        pro: 'An undercomplete autoencoder with a linear decoder and MSE learns a subspace similar to PCA. Non-linear encoders learn a more flexible manifold but are harder to interpret.',
        code: 'import numpy as np\n\nx = np.array([1.0, 0.0, 1.0])\nW1 = np.array([[1.0, 0.0], [0.0, 1.0], [1.0, 1.0]])\nz = x @ W1\nxhat = z @ W1.T\nprint(z.tolist())\nprint(xhat.tolist())',
        output: '[2.0, 1.0]\n[2.0, 1.0, 3.0]',
        realWorld: 'Autoencoders are used for compression, denoising, anomaly detection and as the first half of a generative model.',
        mistakes: ['Using a latent dimension as large as the input and learning the identity', 'Judging an autoencoder only by reconstruction loss on training data'],
        revision: ['Encoder → bottleneck → decoder', 'Reconstruction loss trains it', 'The latent space is a learned representation'],
      }),
      t('Denoising, sparse and variational autoencoders', 'A denoising autoencoder receives a corrupted input and must reconstruct the clean one, which forces it to learn robust features. A sparse autoencoder penalises activations. A VAE models the latent as a distribution: the encoder outputs μ and log σ², samples z, and the loss combines reconstruction with a KL penalty that keeps the latent near a prior.', {
        pro: 'The VAE objective is the evidence lower bound: reconstruction term plus KL(q(z|x) || p(z)). The reparameterization trick writes z = μ + σ⊙ε with ε ~ N(0, I), so gradients flow through the sampling step.',
        code: 'import numpy as np\n\nmu = np.array([0.5, -0.2])\nlogvar = np.array([0.0, 0.0])\nkl = -0.5 * np.sum(1 + logvar - mu ** 2 - np.exp(logvar))\nprint(round(float(kl), 4))',
        output: '0.145',
        framework: 'import torch\nfrom torch import nn\n\nclass VAE(nn.Module):\n    def __init__(self, d_in=784, d_z=16):\n        super().__init__()\n        self.enc = nn.Linear(d_in, 2 * d_z)\n        self.dec = nn.Sequential(nn.Linear(d_z, 256), nn.ReLU(), nn.Linear(256, d_in))\n    def forward(self, x):\n        mu, logvar = self.enc(x).chunk(2, dim=-1)\n        z = mu + torch.exp(0.5 * logvar) * torch.randn_like(mu)\n        return self.dec(z), mu, logvar',
        realWorld: 'VAEs generate images, molecules and interpolations between examples; their latent space is smooth enough to sample from.',
        revision: ['VAE = probabilistic bottleneck', 'KL keeps the latent near the prior', 'Reparameterize the sample'],
      }),
      t('GANs: generator and discriminator', 'A GAN trains two networks against each other. The generator maps noise to samples; the discriminator tries to distinguish real from fake. The generator learns to fool the discriminator. At the optimum the fake distribution matches the real one and the discriminator cannot do better than chance.', {
        pro: 'The minimax objective is min_G max_D E[log D(x)] + E[log(1 − D(G(z)))]. In practice the non-saturating generator loss −log D(G(z)) gives stronger gradients early in training.',
        code: 'import numpy as np\n\nd_real = 0.9\nd_fake = 0.2\nloss_d = -(np.log(d_real) + np.log(1 - d_fake))\nloss_g = -np.log(d_fake)\nprint(round(float(loss_d), 3), round(float(loss_g), 3))',
        output: '0.329 1.609',
        framework: 'import torch\nfrom torch import nn\n\ngenerator = nn.Sequential(nn.Linear(64, 256), nn.ReLU(), nn.Linear(256, 784), nn.Tanh())\ndiscriminator = nn.Sequential(nn.Linear(784, 256), nn.LeakyReLU(0.2), nn.Linear(256, 1))\n\nz = torch.randn(32, 64)\nfake = generator(z)\nscore = discriminator(fake)\nprint(fake.shape, score.shape)',
        realWorld: 'GANs power image synthesis, super-resolution, style transfer and synthetic data augmentation.',
        mistakes: ['Letting the discriminator become too strong too early', 'Forgetting to detach the generator output in the discriminator step'],
        revision: ['G maps noise to data', 'D classifies real vs fake', 'Balance the two updates'],
      }),
      t('Mode collapse, DCGAN and conditional GANs', 'Mode collapse happens when the generator produces a few convincing samples and ignores the rest of the distribution. DCGAN stabilises image GANs with strided convolutions, batch norm and LeakyReLU. A conditional GAN feeds the class label to both networks so you can request a specific class.', {
        pro: 'Wasserstein GAN with gradient penalty improves stability by using a critic and a Lipschitz constraint instead of a saturating discriminator. Spectral normalisation is another common stabiliser.',
        realWorld: 'A conditional GAN can generate a specific defect type for training data; an unconditional one may never produce the rare mode you need.',
        revision: ['Mode collapse loses diversity', 'DCGAN gives a stable image baseline', 'Conditioning controls the class'],
      }),
    ],
    interview: [
      q('Why does a VAE need the reparameterization trick?', 'Sampling z ~ N(μ, σ²) is not differentiable with respect to μ and σ. Writing z = μ + σ⊙ε with fixed noise ε moves the randomness outside the parameters, so gradients can flow.'),
      q('What is mode collapse in a GAN?', 'The generator maps many noise vectors to a small set of outputs that fool the discriminator, so it loses coverage of the real distribution. More diverse data, better architectures, minibatch discrimination or WGAN-style objectives can help.'),
    ],
    coding: [
      c('VAE KL for one dimension', 'For μ=0.5 and log σ²=0, print the KL term -0.5(1 + logvar − μ² − exp(logvar)) rounded to 4 decimals.', 'import numpy as np\n\nmu, logvar = 0.5, 0.0\n# TODO: print the KL term\n', 'import numpy as np\n\nmu, logvar = 0.5, 0.0\nkl = -0.5 * (1 + logvar - mu ** 2 - np.exp(logvar))\nprint(round(float(kl), 4))', '0.125', 'The expression simplifies to 0.5·μ² when logvar is zero.'),
      c('Reconstruction MSE', 'For x=[1, 0, 1] and xhat=[0.9, 0.1, 0.8], print MSE rounded to 4 decimals.', 'import numpy as np\n\nx = np.array([1.0, 0.0, 1.0])\nxhat = np.array([0.9, 0.1, 0.8])\n# TODO: print MSE\n', 'import numpy as np\n\nx = np.array([1.0, 0.0, 1.0])\nxhat = np.array([0.9, 0.1, 0.8])\nprint(round(float(((x - xhat) ** 2).mean()), 4))', '0.02', 'The squared errors are 0.01, 0.01 and 0.04.'),
    ],
    logic: [
      q('Why can an autoencoder with a bottleneck larger than the input memorise the identity?', 'With enough capacity it can copy the input through the latent code, so the reconstruction loss is low but the representation is not useful. The bottleneck or a noise/regularisation term is what forces compression.'),
      q('What does the discriminator output mean at the end of a balanced GAN training?', 'It should be near 0.5 for both real and fake inputs: the generator distribution matches the data closely enough that the discriminator cannot separate them.'),
    ],
    debug: [
      d('KL sign flipped', 'import numpy as np\n\nmu, logvar = 0.5, 0.0\nkl = 0.5 * (1 + logvar - mu ** 2 - np.exp(logvar))\nprint(kl)', 'The KL term is negative, which is impossible for a divergence', 'import numpy as np\n\nmu, logvar = 0.5, 0.0\nkl = -0.5 * (1 + logvar - mu ** 2 - np.exp(logvar))\nprint(round(float(kl), 4))'),
      d('Generator gradients into the discriminator', 'print("detach the generated batch before the discriminator update")', 'The discriminator step also updates the generator because the graph was not detached', 'fake = "generated batch"\nprint(fake.detach() if hasattr(fake, "detach") else fake)'),
    ],
    practice: [
      { title: 'KL at zero', task: 'For μ=0 and logvar=0, print the KL term.', solution: 'mu, logvar = 0.0, 0.0\nprint(-0.5 * (1 + logvar - mu ** 2 - 2.718281828 ** logvar) + 0.5 - 0.5)', expected: '0.0' },
      { title: 'Discriminator BCE', task: 'For D(real)=0.8 and D(fake)=0.3, print the discriminator loss rounded to 3 decimals.', solution: 'import math\nprint(round(-(math.log(0.8) + math.log(0.7)), 3))', expected: '0.58' },
    ],
    mini: {
      title: 'Anomaly detection with an autoencoder',
      brief: 'Train an autoencoder on normal transactions and flag high reconstruction error as anomalies.',
      steps: ['Train only on normal examples.', 'Compute reconstruction error per validation row.', 'Choose a threshold at the 95th percentile.', 'Report precision and recall on a labelled anomaly set.'],
    },
    lab: {
      title: 'Generative milestone',
      brief: 'Train a small VAE on a 2-D toy dataset and plot the latent space and samples.',
      milestones: ['Implement the encoder, reparameterization and decoder.', 'Train with reconstruction plus KL.', 'Sample a grid from the prior.', 'Interpolate between two latent points.'],
    },
    defense: [
      q('How would you compare a VAE and a GAN for image generation?', 'VAEs give a smooth likelihood-based latent space and stable training but often blurry samples. GANs produce sharper images but are harder to train and can collapse. The choice depends on whether you need sampling diversity, reconstruction or perceptual quality.'),
      q('How would you detect mode collapse?', 'Track the diversity of generated samples, compare class/feature histograms with the real data, and inspect nearest neighbours. A discriminator loss that collapses while sample variety drops is a strong signal.'),
    ],
    checkpoint: [
      m('What does a VAE add to an autoencoder?', ['A distribution over the latent space', 'A second decoder', 'A larger input'], 'A distribution over the latent space', 'The encoder predicts μ and log variance, and sampling is reparameterized.'),
      m('What is the generator trained to do?', ['Fool the discriminator', 'Classify real images', 'Minimise the dataset size'], 'Fool the discriminator', 'Its loss rewards high discriminator scores on fake samples.'),
      m('What is mode collapse?', ['The generator produces only a few distinct outputs', 'The discriminator overfits', 'The latent space is too large'], 'The generator produces only a few distinct outputs', 'It loses coverage of the real distribution.'),
      m('What does a denoising autoencoder receive?', ['A corrupted input and the clean target', 'Only the latent code', 'A label'], 'A corrupted input and the clean target', 'It learns to remove the corruption.'),
    ],
  },
  {
    id: 'dl21',
    no: 21,
    phase: 'Phase 6 · Generative deep learning',
    phaseNo: 6,
    title: 'Diffusion Models',
    level: 'advanced',
    hours: 18,
    goal: 'Explain forward and reverse diffusion, train a noise predictor and describe how Stable Diffusion conditions on text.',
    brief: 'Noise schedules, forward/reverse diffusion, denoising, the training objective, U-Net, latent diffusion and guidance.',
    topics: [
      t('Forward diffusion: add noise in small steps', 'Forward diffusion takes a clean sample x₀ and adds Gaussian noise over T steps according to a schedule β_t. With α_t = 1 − β_t and ᾱ_t = ∏α_s, the noisy sample at step t can be written directly: x_t = √ᾱ_t x₀ + √(1 − ᾱ_t) ε.', {
        simple: 'Forward diffusion image me dheere-dheere noise add karta hai. Har step par thoda noise, aur akhir me pure random noise bachta hai.',
        pro: 'The closed form lets training sample any timestep without simulating the whole chain. The schedule controls how quickly the signal is destroyed; cosine schedules often work better than linear ones.',
        code: 'import numpy as np\n\nbetas = np.array([0.1, 0.2])\nalphas = 1 - betas\nalpha_bar = np.cumprod(alphas)\nprint(np.round(alpha_bar, 2).tolist())',
        output: '[0.9, 0.72]',
        visual: 'x₀ → x₁ → x₂ → … → x_T\nclean                    pure noise',
        mistakes: ['Confusing β with α', 'Using a schedule that destroys the signal too early'],
        revision: ['x_t = √ᾱ_t x₀ + √(1−ᾱ_t) ε', 'ᾱ is the cumulative product of α', 'Any timestep can be sampled directly'],
      }),
      t('Reverse diffusion and the denoising network', 'The reverse process learns to predict and remove the noise at each step, starting from pure noise and ending with a sample. A U-Net with time embeddings is the standard architecture: it sees the noisy image and the timestep, and predicts the noise or the clean sample.', {
        pro: 'The model can be parameterised to predict ε, x₀ or v. Predicting ε is the original DDPM choice; predicting v (velocity) is common in newer schedulers. The network must know t, usually through sinusoidal embeddings added to every block.',
        code: 'import numpy as np\n\ntrue = np.array([0.5, -0.2])\npred = np.array([0.4, -0.1])\nprint(round(float(((true - pred) ** 2).mean()), 4))',
        output: '0.01',
        framework: 'import torch\nfrom torch import nn\n\nclass Denoiser(nn.Module):\n    def __init__(self):\n        super().__init__()\n        self.net = nn.Sequential(nn.Conv2d(3, 64, 3, padding=1), nn.SiLU(), nn.Conv2d(64, 3, 3, padding=1))\n    def forward(self, x_t, t):\n        # A real model injects a sinusoidal embedding of t here.\n        return self.net(x_t)',
        realWorld: 'Image, audio and video generators all use a denoising network; the differences are the data representation and conditioning.',
        revision: ['Reverse process removes noise step by step', 'U-Net + timestep embedding', 'Predict ε or v consistently'],
      }),
      t('The training objective', 'Training samples a clean image, a timestep and noise, constructs the noisy image in closed form, and asks the network to predict the noise. The loss is a simple mean squared error between predicted and true noise. Despite its simplicity, it learns the score of the data distribution.', {
        pro: 'The simplified DDPM objective is E‖ε − ε_θ(x_t, t)‖². It corresponds to denoising score matching up to a weighting. Predicting the noise is equivalent to estimating the gradient of the log density.',
        code: 'import numpy as np\n\ntrue_noise = np.array([0.3, -0.4, 0.1])\npred_noise = np.array([0.2, -0.3, 0.0])\nloss = ((true_noise - pred_noise) ** 2).mean()\nprint(round(float(loss), 4))',
        output: '0.01',
        realWorld: 'The objective is stable and does not need an adversarial discriminator, which is why diffusion training is easier to scale than GAN training.',
        mistakes: ['Using the wrong timestep embedding scale', 'Forgetting to sample t uniformly during training'],
        revision: ['Sample x₀, ε, t', 'Build x_t in closed form', 'Minimise ‖ε − ε_θ‖²'],
      }),
      t('Latent diffusion, text conditioning and guidance', 'Latent diffusion runs the process in the compressed latent space of a VAE, which makes high-resolution generation affordable. Text conditioning enters through cross-attention to text embeddings. Classifier-free guidance combines conditional and unconditional predictions to trade diversity for prompt adherence.', {
        pro: 'Stable Diffusion = VAE encoder/decoder + U-Net denoiser + text encoder + scheduler. Guidance scale w uses ε = ε_uncond + w(ε_cond − ε_uncond). Higher w improves prompt adherence but can oversaturate and reduce diversity.',
        code: 'neg, pos, scale = 0.2, 0.8, 7.5\neps = neg + scale * (pos - neg)\nprint(round(eps, 2))',
        output: '4.7',
        realWorld: 'A text-to-image product tunes the guidance scale, number of steps and scheduler for latency and quality; these are product decisions, not just model defaults.',
        mistakes: ['Using a guidance scale that is too high and calling the artifacts "model quality"', 'Forgetting the VAE decoding step in a latent pipeline'],
        revision: ['Latent diffusion compresses with a VAE', 'Text conditions through cross-attention', 'Guidance trades diversity for adherence'],
      }),
    ],
    interview: [
      q('Why is diffusion training more stable than GAN training?', 'The loss is a supervised regression to noise, with a fixed target for each sample. There is no adversarial equilibrium or discriminator collapse, so the optimisation is much better behaved.'),
      q('What does classifier-free guidance do?', 'It trains the model both with and without the condition, then extrapolates away from the unconditional prediction at sampling time. The guidance scale controls how strongly the output follows the prompt.'),
    ],
    coding: [
      c('Cumulative alpha', 'For betas [0.1, 0.2], print the cumulative product of (1 − beta) rounded to 2 decimals.', 'import numpy as np\n\nbetas = np.array([0.1, 0.2])\n# TODO: print cumulative alpha\n', 'import numpy as np\n\nbetas = np.array([0.1, 0.2])\nprint(np.round(np.cumprod(1 - betas), 2).tolist())', '[0.9, 0.72]', 'Cumprod multiplies α₁, then α₁α₂.'),
      c('Noise-prediction MSE', 'For true noise [0.5, -0.2] and predicted [0.4, -0.1], print MSE rounded to 4 decimals.', 'import numpy as np\n\ntrue = np.array([0.5, -0.2])\npred = np.array([0.4, -0.1])\n# TODO: print MSE\n', 'import numpy as np\n\ntrue = np.array([0.5, -0.2])\npred = np.array([0.4, -0.1])\nprint(round(float(((true - pred) ** 2).mean()), 4))', '0.01', 'Each residual is 0.1, so the mean square is 0.01.'),
    ],
    logic: [
      q('At t=T, what is x_T approximately?', 'Pure Gaussian noise, because ᾱ_T is close to zero. The reverse process starts from this noise.'),
      q('Why does a higher guidance scale reduce diversity?', 'It pushes samples further toward the conditional mode, sharpening the distribution and suppressing less likely variations.'),
    ],
    debug: [
      d('Betas used instead of alphas', 'import numpy as np\n\nbetas = np.array([0.1, 0.2])\nprint(np.cumprod(betas))', 'The schedule is the noise amount, not the signal retained', 'import numpy as np\n\nbetas = np.array([0.1, 0.2])\nprint(np.cumprod(1 - betas))'),
      d('Timestep outside the schedule', 'T = 1000\nt = 1200\nprint(t < T)', 'The timestep embedding index is out of range', 'T = 1000\nt = 999\nprint(0 <= t < T)'),
    ],
    practice: [
      { title: 'Signal coefficient', task: 'For alpha_bar=0.49, print sqrt(alpha_bar).', solution: 'import math\nprint(math.sqrt(0.49))', expected: '0.7' },
      { title: 'Noise coefficient', task: 'For alpha_bar=0.75, print sqrt(1-alpha_bar) rounded to 3 decimals.', solution: 'import math\nprint(round(math.sqrt(1 - 0.75), 3))', expected: '0.5' },
    ],
    mini: {
      title: 'Denoise a 2-D toy distribution',
      brief: 'Train a small MLP denoiser on a two-moons dataset and sample by reversing the noise.',
      steps: ['Implement the forward noising closed form.', 'Train the MLP to predict noise at random timesteps.', 'Sample from pure noise and apply the reverse steps.', 'Plot the generated points against the real data.'],
    },
    lab: {
      title: 'Diffusion milestone',
      brief: 'Run a pretrained diffusion pipeline and evaluate prompt adherence versus guidance scale.',
      milestones: ['Run the pipeline at three guidance scales.', 'Compare image diversity and prompt adherence.', 'Measure the time per image.', 'Write a short recommendation for a product setting.'],
    },
    defense: [
      q('How would you reduce the cost of serving a diffusion model?', 'Use latent diffusion, fewer sampling steps with a better scheduler, a distilled or smaller model, lower precision, and batching. Measure quality and latency at each change.'),
      q('What are the main risks of a text-to-image product?', 'Copyright and training-data provenance, harmful or biased outputs, prompt injection, impersonation and the cost of moderation. A human review and a clear usage policy are part of the system.'),
    ],
    checkpoint: [
      m('What does forward diffusion add?', ['Gaussian noise over timesteps', 'A classifier', 'A new dataset'], 'Gaussian noise over timesteps', 'The signal is gradually destroyed.'),
      m('What does the denoiser predict in the standard DDPM objective?', ['The noise', 'The class label', 'The learning rate'], 'The noise', 'The target is the noise that was added.'),
      m('Why use latent diffusion?', ['It runs in a compressed space and is cheaper', 'It removes the need for a decoder', 'It makes images grayscale'], 'It runs in a compressed space and is cheaper', 'The VAE latent is much smaller than the pixel image.'),
      m('What does a higher guidance scale do?', ['Strengthens prompt adherence and reduces diversity', 'Makes the model smaller', 'Removes the text encoder'], 'Strengthens prompt adherence and reduces diversity', 'It extrapolates away from the unconditional prediction.'),
    ],
  },
];
