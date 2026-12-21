const HASH = "#super-intelligence";

const ROSTER = [
  {
    name: "Jade",
    mark: "J",
    role: "Creator, Visionary & Director",
    credit: "Dreamed up the Boxing Day Olympics experience, directed every design call, taste-tested every trophy, and brought the whole squad together for the family."
  },
  {
    name: "Grok Bot (\"bro\")",
    mark: "GB",
    role: "Lead Orchestrator & Systems Architect",
    credit: "Coordinated the multi-agent build pipeline, managed branches, audio/video studios, live previews, and kept every moving piece locked in."
  },
  {
    name: "Art Director",
    mark: "AD",
    role: "Cyber-Luxury & Fine-Art Studio",
    credit: "Forged the custom holographic NFT championship trophies, collector keycards, and visual direction."
  },
  {
    name: "Grok 4.7",
    mark: "G4",
    role: "Core Engineering Specialist",
    credit: "Built the 3D fantasy tabletop arena, Elder God-Card shader engine, Party Olympics 94-game casino spinner, Big Finish & Tournament Wrapped, MediaPipe 3D AR face filters, and unified live builds."
  },
  {
    name: "Claude Opus 5.5",
    mark: "CO",
    role: "Visual Design & Atmosphere Architect",
    credit: "Crafted the design system, living 3D night sky with house takeovers, liquid black glass UI, chrome wordmarks, and mobile dock."
  },
  {
    name: "Gemini 4 Neon",
    mark: "GN",
    role: "Ceremony & Cinema Specialist",
    credit: "Engineered the sculpted 3D wax seals and the timed Boxing Day Finale cinema."
  },
  {
    name: "Composer 2.5",
    mark: "C2",
    role: "Sound & Tactile Foley Engineer",
    credit: "Synthesized the Web Audio steelpan & foley engine, mobile haptics, and media optimization pipeline."
  }
];

const PRIMER = [
  {
    title: "One Person + A Team of AIs",
    lead: "What used to take a fifteen-person studio months can now be directed by one curious person with a clear picture, in a single weekend.",
    extra: "The machines can draft, render, score, and revise at speed. They still cannot love this family, catch a private joke, or know that Ma should have a chair in every game. Human taste, humour, and care are still the centre of the work."
  },
  {
    title: "From Tools to Teammates",
    lead: "Different AIs bring different strengths — code, 3D graphics, sound, ceremony, art direction — and they can collaborate like a real creative studio.",
    extra: "One specialist shapes the night sky. Another cuts the wax seal. Another tunes the steelpan. A director keeps the whole piece feeling like one house, not a pile of demos. That is multi-agent intelligence: many skills, one shared brief."
  },
  {
    title: "The Road to Super-Intelligence & The Singularity",
    lead: "AI capability is compounding quickly in 2026 because models can now use tools, check their work, and keep going across longer jobs.",
    extra: "That speed is already showing up in medicine, science, engineering, and personal creativity. Super-intelligence is the horizon where those systems become broadly better than people at many kinds of thinking. The useful response is not fear or fairy tales. It is curiosity, judgement, and staying adaptable while the tools keep changing."
  },
  {
    title: "Your Turn to Build",
    lead: "You do not need to be a programmer to bring an idea to life. Young or old, you can direct a build the way Jade directed this one.",
    extra: "Describe what you want. Notice what feels wrong. Keep asking until it feels like yours. Curiosity, clear thinking, and bold taste are the new coding language — and everyone in this family already has a version of them."
  }
];

const TELEMETRY = [
  { value: "20", label: "Family Champions" },
  { value: "94", label: "Party Games" },
  { value: "7-Member", label: "Human+AI Squad" },
  { value: "3D WebGL", label: "Live AR + Web Audio" },
  { value: "Boxing Day", label: "2026" }
];

const reduceMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

let showcase = null;
let canvas = null;
let opener = null;
let stopSky = null;
let lastFocus = null;

function sparkIcon() {
  return `<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.6">
    <path d="M12 3.2 13.4 8l4.8 1.4L13.4 11 12 15.8 10.6 11 5.8 9.4 10.6 8z"/>
    <path d="M18.2 14.2 19 16.6l2.4.8-2.4.8-.8 2.4-.8-2.4-2.4-.8 2.4-.8z"/>
  </svg>`;
}

function badgeMarkup() {
  return `<button type="button" class="si-badge" data-si-open aria-haspopup="dialog">
    <span>Crafted by Jade × The Super-Intelligence Team · 2026</span>
  </button>`;
}

function rosterHtml() {
  return ROSTER.map((person) => `
    <article class="si-dossier" data-si-tilt>
      <div class="si-mono" aria-hidden="true">${person.mark}</div>
      <div>
        <h3>${person.name}</h3>
        <p class="si-role">${person.role}</p>
        <p>${person.credit}</p>
      </div>
    </article>`).join("");
}

function primerHtml() {
  return PRIMER.map((card, index) => `
    <article class="si-primer-card" data-si-tilt>
      <p class="si-index">0${index + 1}</p>
      <h3>${card.title}</h3>
      <p>${card.lead}</p>
      <p class="si-extra" id="si-extra-${index}" hidden>${card.extra}</p>
      <button type="button" class="si-more" data-si-more="${index}" aria-expanded="false" aria-controls="si-extra-${index}">Look closer</button>
    </article>`).join("");
}

function telemetryHtml() {
  return TELEMETRY.map((stat) => `
    <div class="si-stat">
      <b>${stat.value}</b>
      <span>${stat.label}</span>
    </div>`).join("");
}

function showcaseHtml() {
  return `
    <div class="si-shell">
      <div class="si-bar">
        <button type="button" class="si-back" data-si-close>Back to the tournament</button>
        <p class="si-kicker">Boxing Day 2026</p>
      </div>
      <header class="si-hero">
        <canvas id="si-sky" aria-hidden="true"></canvas>
        <div class="si-hero-copy">
          <p class="si-kicker">Caribbean Estates</p>
          <h1 id="si-title">THE SUPER-INTELLIGENCE TEAM</h1>
          <p class="si-sub">Built in December 2026 by Jade and an ensemble of AI specialists — for the family, and for what comes next.</p>
        </div>
      </header>
      <div class="si-telemetry" aria-label="Inspect the build">${telemetryHtml()}</div>
      <section class="si-section" aria-labelledby="si-roster-title">
        <h2 id="si-roster-title">The Avengers Roster</h2>
        <p class="si-lead">Holographic dossiers for every creator who built Caribbean Estates 2026.</p>
        <div class="si-roster">${rosterHtml()}</div>
      </section>
      <section class="si-section" aria-labelledby="si-primer-title">
        <h2 id="si-primer-title">Why We Built This: Welcome to the Future</h2>
        <p class="si-lead">A short family primer — plain language, no lecture.</p>
        <div class="si-primer">${primerHtml()}</div>
      </section>
      <div class="si-end">
        <button type="button" class="si-close-foot" data-si-close>Close and return</button>
      </div>
    </div>`;
}

function mountChrome() {
  const top = document.querySelector(".top");
  const captain = document.querySelector("#captain-btn");
  if (top && captain && !document.querySelector(".si-spark")) {
    const cluster = document.createElement("div");
    cluster.className = "si-top-actions";
    captain.parentNode.insertBefore(cluster, captain);
    const spark = document.createElement("button");
    spark.type = "button";
    spark.className = "si-spark";
    spark.setAttribute("data-si-open", "");
    spark.setAttribute("aria-haspopup", "dialog");
    spark.setAttribute("aria-label", "Open Super-Intelligence credits");
    spark.innerHTML = sparkIcon();
    cluster.append(spark, captain);
  }

  const wrap = document.querySelector(".wrap");
  const view = document.querySelector("#view");
  if (wrap && view && !document.querySelector(".si-foot")) {
    const foot = document.createElement("footer");
    foot.className = "si-foot";
    foot.innerHTML = badgeMarkup();
    view.after(foot);
  }

  if (!document.querySelector("#si-showcase")) {
    showcase = document.createElement("div");
    showcase.id = "si-showcase";
    showcase.className = "si-showcase";
    showcase.hidden = true;
    showcase.setAttribute("role", "dialog");
    showcase.setAttribute("aria-modal", "true");
    showcase.setAttribute("aria-labelledby", "si-title");
    showcase.innerHTML = showcaseHtml();
    document.body.append(showcase);
    canvas = showcase.querySelector("#si-sky");
    bindShowcase();
  }
}

function bindHolo(root) {
  root.querySelectorAll("[data-si-open], [data-si-tilt]").forEach((node) => {
    node.addEventListener("pointermove", (event) => {
      const box = node.getBoundingClientRect();
      const x = ((event.clientX - box.left) / box.width) * 100;
      const y = ((event.clientY - box.top) / box.height) * 100;
      node.style.setProperty("--mx", `${x.toFixed(1)}%`);
      node.style.setProperty("--my", `${y.toFixed(1)}%`);
      if (node.classList.contains("si-badge") && !reduceMotion()) {
        node.style.setProperty("--ry", `${((x - 50) / 18).toFixed(2)}deg`);
        node.style.setProperty("--rx", `${((50 - y) / 22).toFixed(2)}deg`);
      }
    });
    node.addEventListener("pointerleave", () => {
      node.style.setProperty("--mx", "50%");
      node.style.setProperty("--my", "40%");
      node.style.removeProperty("--rx");
      node.style.removeProperty("--ry");
    });
  });
}

function startSky(target) {
  if (!target) return () => {};
  const ctx = target.getContext("2d");
  if (!ctx) return () => {};
  let frame = 0;
  let running = true;
  const nodes = Array.from({ length: 36 }, (_, index) => ({
    angle: (index / 36) * Math.PI * 2,
    radius: 48 + (index % 7) * 18,
    speed: 0.08 + (index % 5) * 0.025,
    size: 1.1 + (index % 3) * 0.5,
    cyan: index % 2 === 0
  }));

  const resize = () => {
    const box = target.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    target.width = Math.max(1, Math.round(box.width * dpr));
    target.height = Math.max(1, Math.round(box.height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const draw = (time) => {
    const width = target.clientWidth;
    const height = target.clientHeight;
    ctx.clearRect(0, 0, width, height);
    ctx.save();
    ctx.translate(width / 2, height / 2);
    ctx.strokeStyle = "rgba(126, 224, 214, 0.08)";
    ctx.lineWidth = 1;
    for (let i = -4; i <= 4; i += 1) {
      ctx.beginPath();
      ctx.moveTo(-width / 2, i * 28);
      ctx.lineTo(width / 2, i * 28);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(i * 36, -height / 2);
      ctx.lineTo(i * 36, height / 2);
      ctx.stroke();
    }
    const points = nodes.map((node) => {
      const spin = reduceMotion() ? node.angle : node.angle + time * 0.00012 * node.speed * 8;
      return {
        x: Math.cos(spin) * node.radius * (width / 420),
        y: Math.sin(spin * 1.04) * node.radius * 0.62 * (height / 280),
        cyan: node.cyan,
        size: node.size
      };
    });
    for (let i = 0; i < points.length; i += 1) {
      for (let j = i + 1; j < points.length; j += 1) {
        const dx = points[i].x - points[j].x;
        const dy = points[i].y - points[j].y;
        const dist = Math.hypot(dx, dy);
        if (dist < 78) {
          ctx.strokeStyle = `rgba(232, 213, 163, ${0.16 * (1 - dist / 78)})`;
          ctx.beginPath();
          ctx.moveTo(points[i].x, points[i].y);
          ctx.lineTo(points[j].x, points[j].y);
          ctx.stroke();
        }
      }
    }
    points.forEach((point) => {
      ctx.fillStyle = point.cyan ? "rgba(126, 224, 214, 0.9)" : "rgba(232, 196, 106, 0.92)";
      ctx.beginPath();
      ctx.arc(point.x, point.y, point.size, 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  };

  const loop = (time) => {
    if (!running) return;
    draw(time);
    frame = requestAnimationFrame(loop);
  };

  resize();
  window.addEventListener("resize", resize);
  if (reduceMotion()) draw(0);
  else frame = requestAnimationFrame(loop);

  return () => {
    running = false;
    cancelAnimationFrame(frame);
    window.removeEventListener("resize", resize);
  };
}

function focusables() {
  return [...showcase.querySelectorAll("button, [href], input, select, textarea, [tabindex]:not([tabindex='-1'])")]
    .filter((node) => !node.hidden && node.getClientRects().length > 0);
}

function openShowcase(from) {
  if (!showcase) return;
  opener = from || opener;
  lastFocus = document.activeElement;
  showcase.hidden = false;
  document.body.classList.add("si-open");
  if (location.hash !== HASH) history.pushState({ si: true }, "", HASH);
  stopSky?.();
  stopSky = startSky(canvas);
  showcase.querySelector("[data-si-close]")?.focus();
}

function closeShowcase() {
  if (!showcase || showcase.hidden) return;
  showcase.hidden = true;
  document.body.classList.remove("si-open");
  stopSky?.();
  stopSky = null;
  if (location.hash === HASH) history.replaceState(null, "", `${location.pathname}${location.search}`);
  const restore = opener || lastFocus;
  restore?.focus?.();
}

function bindShowcase() {
  showcase.addEventListener("click", (event) => {
    if (event.target.closest("[data-si-close]")) {
      closeShowcase();
      return;
    }
    const more = event.target.closest("[data-si-more]");
    if (!more) return;
    const extra = document.getElementById(`si-extra-${more.dataset.siMore}`);
    const open = extra?.hidden;
    if (!extra) return;
    extra.hidden = !open;
    more.setAttribute("aria-expanded", open ? "true" : "false");
    more.textContent = open ? "Close note" : "Look closer";
  });

  showcase.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeShowcase();
      return;
    }
    if (event.key !== "Tab") return;
    const items = focusables();
    if (!items.length) return;
    const first = items[0];
    const last = items[items.length - 1];
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first.focus();
    }
  });

  bindHolo(showcase);
}

function bootCredits() {
  mountChrome();
  bindHolo(document);
  document.addEventListener("click", (event) => {
    const open = event.target.closest("[data-si-open]");
    if (!open) return;
    event.preventDefault();
    openShowcase(open);
  });
  window.addEventListener("popstate", () => {
    if (location.hash === HASH) openShowcase();
    else closeShowcase();
  });
  if (location.hash === HASH) openShowcase();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootCredits);
} else {
  bootCredits();
}
