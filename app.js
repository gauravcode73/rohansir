// --- Audio Asset URLs ---
const SOUND_ASSETS = {
  ambient: 'https://hashgraphvc.com/sounds/mp3/Music_Ambient_Loop.mp3',
  intro: 'https://hashgraphvc.com/sounds/mp3/sfx_intro.mp3',
  hover: 'https://hashgraphvc.com/sounds/mp3/sfx_UI_hover.mp3',
  click: 'https://hashgraphvc.com/sounds/mp3/sfx_UI_click.mp3'
};

// Global States
let isSoundMuted = true;
let isLoaded = false;
let currentSection = 0;
let isScrolling = false;
const totalSections = 5;

// Audio Objects Cache
const audioCache = {};

// Preload audio files
function preloadAudio() {
  for (const [key, url] of Object.entries(SOUND_ASSETS)) {
    const audio = new Audio();
    audio.src = url;
    audio.crossOrigin = 'anonymous';
    if (key === 'ambient') {
      audio.loop = true;
    }
    audioCache[key] = audio;
  }
}

// Play Sound Helper
function playSound(key) {
  if (isSoundMuted && key !== 'intro' && key !== 'ambient') return;
  const sound = audioCache[key];
  if (sound) {
    if (key === 'ambient') {
      if (isSoundMuted) {
        sound.pause();
      } else {
        sound.volume = 0.4;
        sound.play().catch(e => console.log('Audio play blocked:', e));
      }
    } else {
      sound.currentTime = 0;
      sound.volume = key === 'intro' ? 0.6 : 0.25;
      sound.play().catch(e => console.log('SFX play blocked:', e));
    }
  }
}

// Sound Toggle logic
const soundToggleBtn = document.getElementById('sound-toggle');
soundToggleBtn.addEventListener('click', () => {
  isSoundMuted = !isSoundMuted;
  if (isSoundMuted) {
    soundToggleBtn.classList.remove('sound-on');
    playSound('ambient'); // Pauses it in helper
  } else {
    soundToggleBtn.classList.add('sound-on');
    playSound('ambient'); // Plays it in helper
  }
  playSound('click');
});

// Hook SFX to buttons and interactive elements
function initAudioHooks() {
  const hoverElements = document.querySelectorAll('.btn, .nav-prev-next__btn, a, .sound-toggle, .home-hero__btn');
  hoverElements.forEach(el => {
    el.addEventListener('mouseenter', () => {
      if (!isSoundMuted) playSound('hover');
    });
    el.addEventListener('click', () => {
      if (!isSoundMuted) playSound('click');
    });
  });
}

// --- Loader Screen ---
function runLoader() {
  const progressBar = document.getElementById('loader-progress');
  const enterBtn = document.getElementById('enter-btn');
  const loaderText = document.getElementById('splash-loader');
  const splashScreen = document.getElementById('splash-screen');
  
  preloadAudio();
  
  let progress = 0;
  const interval = setInterval(() => {
    progress += Math.floor(Math.random() * 8) + 4;
    if (progress >= 100) {
      progress = 100;
      clearInterval(interval);
      
      // Load 3D WebGL assets before revealing enter
      preloadWebGLAssets().then(() => {
        loaderText.style.display = 'none';
        enterBtn.style.display = 'inline-flex';
        splashScreen.classList.add('loaded');
      });
    }
    progressBar.style.width = progress + '%';
  }, 100);

  // ENTER click action
  enterBtn.addEventListener('click', () => {
    isSoundMuted = false;
    soundToggleBtn.classList.add('sound-on');
    
    // Play Intro sound and start Ambient Loop
    playSound('intro');
    
    setTimeout(() => {
      splashScreen.classList.add('fade-out');
      playSound('ambient');
      initAudioHooks();
      
      // Let logo type letters animate in sequence
      const logoLetters = document.querySelectorAll('.logo-type__char');
      logoLetters.forEach((letter, i) => {
        setTimeout(() => {
          letter.style.opacity = '1';
          letter.style.transform = 'translateY(0)';
        }, i * 35);
      });
      
      document.querySelector('.home-hero').classList.add('active');
    }, 800);
  });
}

// --- Dynamic WebGL Assets Loader ---
const textureCache = {};
const teamData = [];

// Parse team data from DOM attributes
document.querySelectorAll('.home-team-member').forEach(member => {
  teamData.push({
    index: parseInt(member.getAttribute('data-index')),
    portrait: member.getAttribute('data-portrait'),
    depth: member.getAttribute('data-depth'),
    name: member.querySelector('.home-team-member__name').textContent,
    position: member.querySelector('.home-team-member__position').textContent
  });
});

function preloadWebGLAssets() {
  const loader = new THREE.TextureLoader();
  loader.crossOrigin = 'anonymous';
  
  const promises = [];
  teamData.forEach(member => {
    // Load portraits
    const p1 = new Promise((resolve) => {
      loader.load(member.portrait, (tex) => {
        textureCache[`portrait_${member.index}`] = tex;
        resolve();
      }, undefined, (err) => {
        console.warn('Failed to load portrait texture:', member.portrait, err);
        resolve(); // Resolve anyway to avoid blocking the loader!
      });
    });
    
    // Load depth maps
    const p2 = new Promise((resolve) => {
      loader.load(member.depth, (tex) => {
        textureCache[`depth_${member.index}`] = tex;
        resolve();
      }, undefined, (err) => {
        console.warn('Failed to load depth texture:', member.depth, err);
        resolve(); // Resolve anyway to avoid blocking the loader!
      });
    });
    
    promises.push(p1, p2);
  });
  
  return Promise.all(promises);
}

// --- Three.js Background Particle Wave Scene ---
const bgCanvas = document.getElementById('ambient-canvas');
let bgScene, bgCamera, bgRenderer, particleSystem;
const particleCount = 2200;
let bgParticles = [];
let bgTime = 0;
let bgSpeedMultiplier = 1.0;

let bgMouseX = 0, bgMouseY = 0;

function initBgParticles() {
  bgScene = new THREE.Scene();
  bgCamera = new THREE.PerspectiveCamera(60, window.innerWidth / window.innerHeight, 1, 1000);
  bgCamera.position.z = 250;
  
  bgRenderer = new THREE.WebGLRenderer({ canvas: bgCanvas, alpha: true, antialias: true });
  bgRenderer.setSize(window.innerWidth, window.innerHeight);
  bgRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

  // Geometry
  const geometry = new THREE.BufferGeometry();
  const positions = new Float32Array(particleCount * 3);
  const colors = new Float32Array(particleCount * 3);
  
  bgParticles = [];
  
  // Arrange in grid / wavy layout
  const color1 = new THREE.Color('#9bb8e1');
  const color2 = new THREE.Color('#2c4e73');
  
  for (let i = 0; i < particleCount; i++) {
    // Spatial grid distribution with random noise offsets
    const u = i / particleCount;
    const x = (Math.random() - 0.5) * 800;
    const y = (Math.random() - 0.5) * 600;
    const z = (Math.random() - 0.5) * 100;
    
    positions[i * 3] = x;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = z;
    
    // Gradient particle colors
    const mixedColor = color1.clone().lerp(color2, Math.random());
    colors[i * 3] = mixedColor.r;
    colors[i * 3 + 1] = mixedColor.g;
    colors[i * 3 + 2] = mixedColor.b;
    
    bgParticles.push({
      baseX: x,
      baseY: y,
      baseZ: z,
      angle: Math.random() * Math.PI * 2,
      speed: 0.005 + Math.random() * 0.01
    });
  }
  
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  
  // Custom glowing texture map
  const pMap = createParticleTexture();
  const material = new THREE.PointsMaterial({
    size: 2.2,
    map: pMap,
    vertexColors: true,
    transparent: true,
    opacity: 0.75,
    blending: THREE.AdditiveBlending,
    depthWrite: false
  });
  
  particleSystem = new THREE.Points(geometry, material);
  bgScene.add(particleSystem);
}

// Generate procedurally a soft radial dot texture for WebGL particles
function createParticleTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = 16;
  const ctx = canvas.getContext('2d');
  
  const grad = ctx.createRadialGradient(8, 8, 0, 8, 8, 8);
  grad.addColorStop(0, 'rgba(255, 255, 255, 1)');
  grad.addColorStop(1, 'rgba(255, 255, 255, 0)');
  
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 16);
  
  const texture = new THREE.CanvasTexture(canvas);
  return texture;
}

// Update particle animation positions in WebGL
function updateBgParticles() {
  if (!particleSystem) return;
  
  bgTime += 0.015;
  
  // Smoothly decay scroll speed multiplier
  if (bgSpeedMultiplier > 1.0) {
    bgSpeedMultiplier -= 0.05;
    if (bgSpeedMultiplier < 1.0) bgSpeedMultiplier = 1.0;
  }
  
  const positions = particleSystem.geometry.attributes.position.array;
  const targetCamY = -currentSection * 60;
  
  // Eased camera navigation through section depths
  bgCamera.position.y += (targetCamY - bgCamera.position.y) * 0.06 * bgSpeedMultiplier;
  bgCamera.rotation.y = (bgMouseX * 0.0001);
  bgCamera.rotation.x = (bgMouseY * 0.0001);
  
  for (let i = 0; i < particleCount; i++) {
    const p = bgParticles[i];
    
    // Wave math
    p.angle += p.speed * bgSpeedMultiplier;
    const waveX = Math.sin(p.angle) * 12;
    const waveY = Math.cos(p.angle * 0.8) * 8;
    
    // Base position
    let targetX = p.baseX + waveX;
    let targetY = p.baseY + waveY;
    let targetZ = p.baseZ;
    
    // Interactive mouse displacement ripple
    const dx = (bgMouseX - window.innerWidth / 2) - positions[i * 3];
    const dy = (window.innerHeight / 2 - bgMouseY) - (positions[i * 3 + 1] + bgCamera.position.y);
    const dist = Math.sqrt(dx * dx + dy * dy);
    
    if (dist < 150) {
      const force = (150 - dist) / 150;
      targetX -= (dx / dist) * force * 40;
      targetY -= (dy / dist) * force * 40;
    }
    
    // Lerp positions
    positions[i * 3] += (targetX - positions[i * 3]) * 0.05;
    positions[i * 3 + 1] += (targetY - positions[i * 3 + 1]) * 0.05;
    positions[i * 3 + 2] += (targetZ - positions[i * 3 + 2]) * 0.05;
  }
  
  particleSystem.geometry.attributes.position.needsUpdate = true;
}

// Track general coordinates for mouse move
window.addEventListener('mousemove', (e) => {
  bgMouseX = e.clientX;
  bgMouseY = e.clientY;
});

// --- Team WebGL Volumetric Displacement shader ---
let teamScene, teamCamera, teamRenderer, teamMaterial, teamPlane;
let teamMouseX = 0, teamMouseY = 0;
let teamCurrentMouseX = 0, teamCurrentMouseY = 0;
let useImageFallback = false;

let isTransitioning = false;
let transitionProgress = 0.0;

const vertexShaderCode = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = vec4(position, 1.0);
  }
`;

const fragmentShaderCode = `
  varying vec2 vUv;
  uniform sampler2D uTexture;
  uniform sampler2D uDepthMap;
  uniform sampler2D uNextTexture;
  uniform sampler2D uNextDepthMap;
  uniform vec2 uMouse;
  uniform float uTransition;

  void main() {
    // Current displacement logic
    float depthVal = texture2D(uDepthMap, vUv).r;
    vec2 displacedUv = vUv + uMouse * depthVal * 0.06;
    vec4 colorCurr = texture2D(uTexture, displacedUv);

    // Next displacement logic
    float depthValNext = texture2D(uNextDepthMap, vUv).r;
    vec2 displacedUvNext = vUv + uMouse * depthValNext * 0.06;
    vec4 colorNext = texture2D(uNextTexture, displacedUvNext);

    // Cross-fade mix
    gl_FragColor = mix(colorCurr, colorNext, uTransition);
  }
`;

function initTeamWebGL() {
  const container = document.getElementById('team-portrait-canvas-container');
  if (!container) return;

  const rect = container.getBoundingClientRect();
  
  // Check if first textures loaded successfully
  const initialTex = textureCache[`portrait_0`];
  const initialDepth = textureCache[`depth_0`];

  if (!initialTex || !initialDepth) {
    useImageFallback = true;
    console.warn("WebGL textures failed to load (likely CORS). Falling back to direct Image rendering.");
    const img = document.getElementById('team-portrait-fallback');
    if (img) {
      img.src = teamData[0].portrait;
      img.style.display = 'block';
    }
    return;
  }
  
  teamScene = new THREE.Scene();
  teamCamera = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  
  teamRenderer = new THREE.WebGLRenderer({ antialias: true });
  teamRenderer.setSize(rect.width, rect.height);
  teamRenderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  container.appendChild(teamRenderer.domElement);

  // Setup ShaderMaterial
  teamMaterial = new THREE.ShaderMaterial({
    vertexShader: vertexShaderCode,
    fragmentShader: fragmentShaderCode,
    uniforms: {
      uTexture: { value: initialTex },
      uDepthMap: { value: initialDepth },
      uNextTexture: { value: initialTex },
      uNextDepthMap: { value: initialDepth },
      uMouse: { value: new THREE.Vector2(0, 0) },
      uTransition: { value: 0.0 }
    },
    depthWrite: false,
    depthTest: false
  });

  const geometry = new THREE.PlaneGeometry(2, 2);
  teamPlane = new THREE.Mesh(geometry, teamMaterial);
  teamScene.add(teamPlane);

  // Volumetric portrait mouse move listener
  container.addEventListener('mousemove', (e) => {
    const cRect = container.getBoundingClientRect();
    const x = (e.clientX - cRect.left) / cRect.width;
    const y = (e.clientY - cRect.top) / cRect.height;
    
    // Normalize mapping from -1.0 to 1.0 (inverted y for coordinates)
    teamMouseX = (x - 0.5) * 2.0;
    teamMouseY = -(y - 0.5) * 2.0;
  });

  container.addEventListener('mouseleave', () => {
    teamMouseX = 0;
    teamMouseY = 0;
  });
}

function updateTeamWebGL() {
  if (!teamMaterial || !teamRenderer) return;

  // Smooth lerp coordinates interaction
  teamCurrentMouseX += (teamMouseX - teamCurrentMouseX) * 0.08;
  teamCurrentMouseY += (teamMouseY - teamCurrentMouseY) * 0.08;
  
  teamMaterial.uniforms.uMouse.value.set(teamCurrentMouseX, teamCurrentMouseY);

  // Animate Transition Slider
  if (isTransitioning) {
    transitionProgress += 0.04;
    if (transitionProgress >= 1.0) {
      transitionProgress = 1.0;
      isTransitioning = false;
      
      // Swap final textures
      teamMaterial.uniforms.uTexture.value = teamMaterial.uniforms.uNextTexture.value;
      teamMaterial.uniforms.uDepthMap.value = teamMaterial.uniforms.uNextDepthMap.value;
      teamMaterial.uniforms.uTransition.value = 0.0;
    } else {
      teamMaterial.uniforms.uTransition.value = transitionProgress;
    }
  }

  teamRenderer.render(teamScene, teamCamera);
}

// Switch member volumetric transition
function transitionToMember(index) {
  if (useImageFallback) {
    const img = document.getElementById('team-portrait-fallback');
    if (img) {
      img.style.opacity = 0;
      setTimeout(() => {
        img.src = teamData[index].portrait;
        img.style.opacity = 1;
      }, 250);
    }
    return;
  }

  if (!teamMaterial) return;
  
  const nextPortrait = textureCache[`portrait_${index}`];
  const nextDepth = textureCache[`depth_${index}`];
  
  if (nextPortrait && nextDepth) {
    teamMaterial.uniforms.uNextTexture.value = nextPortrait;
    teamMaterial.uniforms.uNextDepthMap.value = nextDepth;
    
    transitionProgress = 0.0;
    isTransitioning = true;
  }
}

// --- Scroll & Panels Snap Engine ---
const sections = document.querySelectorAll('.fixed-section');
const sectionTitleText = document.getElementById('section-title-text');
const sectionTitleId = document.getElementById('section-title-id');
const scrollProgress = document.getElementById('scrollbar-progress');

const sectionMetadata = [
  { id: '//00', name: 'Intro' },
  { id: '//01', name: 'Manifesto' },
  { id: '//02', name: 'Investors' },
  { id: '//03', name: 'Team' },
  { id: '//04', name: 'Contact' }
];

function navigateToSection(index) {
  if (index < 0 || index >= totalSections) return;
  
  bgSpeedMultiplier = 4.0;
  
  sections.forEach((sec, i) => {
    if (i === index) {
      sec.classList.add('active');
    } else {
      sec.classList.remove('active');
    }
  });

  currentSection = index;
  
  // Update sidebar metadata indicators
  sectionTitleId.textContent = sectionMetadata[index].id;
  sectionTitleText.textContent = sectionMetadata[index].name;
  
  // Update vertical scrollbar progress height
  if (scrollProgress) {
    scrollProgress.style.height = `${(index / (totalSections - 1)) * 100}%`;
  }
}

// Wheel Scrolljacking
window.addEventListener('wheel', (e) => {
  if (isScrolling || document.getElementById('splash-screen').className.indexOf('fade-out') === -1) return;
  
  if (Math.abs(e.deltaY) > 20) {
    isScrolling = true;
    if (e.deltaY > 0) {
      if (currentSection < totalSections - 1) {
        navigateToSection(currentSection + 1);
      }
    } else {
      if (currentSection > 0) {
        navigateToSection(currentSection - 1);
      }
    }
    
    setTimeout(() => {
      isScrolling = false;
    }, 1200);
  }
}, { passive: true });

// Keyboard Navigation
window.addEventListener('keydown', (e) => {
  if (isScrolling || document.getElementById('splash-screen').className.indexOf('fade-out') === -1) return;
  
  if (e.key === 'ArrowDown' || e.key === 'PageDown') {
    isScrolling = true;
    if (currentSection < totalSections - 1) navigateToSection(currentSection + 1);
    setTimeout(() => isScrolling = false, 1200);
  } else if (e.key === 'ArrowUp' || e.key === 'PageUp') {
    isScrolling = true;
    if (currentSection > 0) navigateToSection(currentSection - 1);
    setTimeout(() => isScrolling = false, 1200);
  }
});

// Swipe Touch Navigation
let touchStartY = 0;
window.addEventListener('touchstart', (e) => {
  touchStartY = e.touches[0].clientY;
}, { passive: true });

window.addEventListener('touchend', (e) => {
  if (isScrolling || document.getElementById('splash-screen').className.indexOf('fade-out') === -1) return;
  
  const touchEndY = e.changedTouches[0].clientY;
  const diffY = touchStartY - touchEndY;
  
  if (Math.abs(diffY) > 50) {
    isScrolling = true;
    if (diffY > 0) {
      if (currentSection < totalSections - 1) navigateToSection(currentSection + 1);
    } else {
      if (currentSection > 0) navigateToSection(currentSection - 1);
    }
    setTimeout(() => isScrolling = false, 1200);
  }
}, { passive: true });

// Scroll down hero button
const heroScrollBtn = document.getElementById('scroll-discover-btn');
if (heroScrollBtn) {
  heroScrollBtn.addEventListener('click', () => {
    navigateToSection(1);
  });
}

// --- Team Carousel navigation ---
const teamPrevBtn = document.getElementById('team-prev-btn');
const teamNextBtn = document.getElementById('team-next-btn');
const teamMembers = document.querySelectorAll('.home-team-member');
let activeMemberIndex = 0;

function showTeamMember(index) {
  teamMembers.forEach((member, i) => {
    if (i === index) {
      member.classList.add('active');
    } else {
      member.classList.remove('active');
    }
  });
  activeMemberIndex = index;
  
  // Transition the WebGL volumetric shader displacement
  transitionToMember(index);
}

if (teamPrevBtn && teamNextBtn && teamMembers.length > 0) {
  teamPrevBtn.addEventListener('click', () => {
    let index = activeMemberIndex - 1;
    if (index < 0) index = teamMembers.length - 1;
    showTeamMember(index);
  });

  teamNextBtn.addEventListener('click', () => {
    let index = activeMemberIndex + 1;
    if (index >= teamMembers.length) index = 0;
    showTeamMember(index);
  });
}

// --- Portfolio Carousel Navigation ---
const portPrevBtn = document.getElementById('port-prev-btn');
const portNextBtn = document.getElementById('port-next-btn');
const portfolioItems = document.querySelectorAll('.portfolio-item');
let activePortfolioIndex = 0;

function showPortfolioItem(index) {
  portfolioItems.forEach((item, i) => {
    if (i === index) {
      item.classList.add('active');
    } else {
      item.classList.remove('active');
    }
  });
  activePortfolioIndex = index;
}

if (portPrevBtn && portNextBtn && portfolioItems.length > 0) {
  portPrevBtn.addEventListener('click', () => {
    let index = activePortfolioIndex - 1;
    if (index < 0) index = portfolioItems.length - 1;
    showPortfolioItem(index);
  });
  
  portNextBtn.addEventListener('click', () => {
    let index = activePortfolioIndex + 1;
    if (index >= portfolioItems.length) index = 0;
    showPortfolioItem(index);
  });
}

// --- Unified Render Loop ---
function animate(time) {
  // Update Background WebGL
  updateBgParticles();
  if (bgRenderer && bgScene && bgCamera) {
    bgRenderer.render(bgScene, bgCamera);
  }

  // Update Team WebGL
  updateTeamWebGL();

  requestAnimationFrame(animate);
}

// Resize listener
window.addEventListener('resize', () => {
  if (bgRenderer && bgCamera) {
    bgCamera.aspect = window.innerWidth / window.innerHeight;
    bgCamera.updateProjectionMatrix();
    bgRenderer.setSize(window.innerWidth, window.innerHeight);
  }
  
  const container = document.getElementById('team-portrait-canvas-container');
  if (container && teamRenderer) {
    const rect = container.getBoundingClientRect();
    teamRenderer.setSize(rect.width, rect.height);
  }
});

// Initialize on DOM Load
document.addEventListener('DOMContentLoaded', () => {
  initBgParticles();
  initTeamWebGL();
  animate();
  runLoader();
});
