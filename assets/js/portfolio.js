/* Portfolio — interactions communes
   - dessin de la soufflante (emblème)
   - système orbital de l'accueil (survol, aperçu, ralentissement du rotor)
   - barre de navigation au défilement, apparitions douces */

(() => {
  const NS = "http://www.w3.org/2000/svg";
  const reduit = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ------------------------------------------------------------------
     Soufflante : aubes en lame (cimeterre), balayage marqué, pointe vive,
     largeur progressive (variante « b ») ou identique (« a »).
     Une seule couleur : tout est en currentColor.
     ------------------------------------------------------------------ */
  function polaire(r, a) { return [r * Math.cos(a), r * Math.sin(a)]; }

  function dessinerSoufflante(g, { R = 100, n = 13, variante = "b", avecCarter = true } = {}) {
    const r0 = R * 0.22;                // rayon du moyeu
    const balayage = 1.05;              // balayage total de la lame (rad)
    const wMin = 0.30, wMax = 0.46;     // épaisseur angulaire maximale (rad)
    const rotor = document.createElementNS(NS, "g");
    rotor.setAttribute("class", "rotor");

    for (let i = 0; i < n; i++) {
      const base = (i / n) * Math.PI * 2;
      const w = variante === "a" ? (wMin + wMax) / 2 : wMin + (wMax - wMin) * (i / (n - 1));
      const pts = 24, bord = [], fuite = [];
      for (let k = 0; k <= pts; k++) {
        const t = k / pts;
        const r = r0 * 0.92 + (R - r0 * 0.92) * t;
        const phi = base + balayage * Math.pow(t, 1.5);
        // profil de lame : s'élargit jusqu'à 35 % du rayon, puis s'effile en pointe vive
        const larg = t < 0.35 ? w * (0.55 + 0.45 * t / 0.35) : w * Math.pow((1 - t) / 0.65, 1.15);
        bord.push(polaire(r, phi));
        fuite.push(polaire(r, phi - larg));
      }
      let d = `M${bord[0][0].toFixed(2)},${bord[0][1].toFixed(2)}`;
      bord.slice(1).forEach(p => (d += ` L${p[0].toFixed(2)},${p[1].toFixed(2)}`));
      fuite.slice(0, -1).reverse().forEach(p => (d += ` L${p[0].toFixed(2)},${p[1].toFixed(2)}`));
      d += " Z";
      const p = document.createElementNS(NS, "path");
      p.setAttribute("d", d);
      p.setAttribute("class", "aube");
      rotor.appendChild(p);
    }
    const moyeu = document.createElementNS(NS, "circle");
    moyeu.setAttribute("r", r0); moyeu.setAttribute("class", "moyeu");
    rotor.appendChild(moyeu);
    const creux = document.createElementNS(NS, "circle");
    creux.setAttribute("r", r0 * 0.16); creux.setAttribute("class", "moyeu-creux");
    rotor.appendChild(creux);

    if (avecCarter) {
      const c1 = document.createElementNS(NS, "circle");
      c1.setAttribute("r", R + 5); c1.setAttribute("class", "carter");
      const c2 = document.createElementNS(NS, "circle");
      c2.setAttribute("r", R + 15); c2.setAttribute("class", "carter-2");
      g.appendChild(c2); g.appendChild(c1);
    }
    g.appendChild(rotor);
    return rotor;
  }

  // Dégradé commun des aubes
  function definirDegrade(svg) {
    let defs = svg.querySelector("defs");
    if (!defs) { defs = document.createElementNS(NS, "defs"); svg.prepend(defs); }
    if (svg.querySelector("#grad-aube")) return;
    defs.insertAdjacentHTML("beforeend",
      `<linearGradient id="grad-aube" x1="0" y1="0" x2="1" y2="1">
         <stop offset="0" stop-color="#FFFFFF"/>
         <stop offset=".55" stop-color="#DCE8F5"/>
         <stop offset="1" stop-color="#9DB4CF"/>
       </linearGradient>`);
  }

  const variante = new URLSearchParams(location.search).get("fan") === "a" ? "a" : "b";
  document.querySelectorAll("[data-soufflante]").forEach(g => {
    const svg = g.ownerSVGElement;
    definirDegrade(svg);
    dessinerSoufflante(g, {
      R: +g.dataset.r || 100,
      n: +g.dataset.n || 13,
      variante,
      avecCarter: g.dataset.carter !== "non",
    });
  });

  /* ------------------------------------------------------------------
     Transition « verrouillage du gyroscope » : au clic sur un projet, les
     anneaux cessent de tourner et s'alignent à plat (ellipses concentriques,
     comme les orbites) ; seul l'anneau du projet reste, puis il s'ouvre en
     fenêtre elliptique, couleur papier, sur la page claire du projet.
     ------------------------------------------------------------------ */
  const couleurVar = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim() || v;
  // Ouverture d'une fenêtre elliptique (cx, cy, rx, ry) jusqu'à couvrir l'écran, puis navigation
  function ouvrirEllipse(href, cx, cy, rx, ry) {
    if (reduit) { location.href = href; return; }
    const coins = [[0, 0], [innerWidth, 0], [0, innerHeight], [innerWidth, innerHeight]];
    const s = Math.max(...coins.map(([x, y]) => Math.hypot((x - cx) / rx, (y - cy) / ry))) * 1.03;
    const p = document.createElement("div");
    p.className = "portail";
    p.style.clipPath = `ellipse(${rx}px ${ry}px at ${cx}px ${cy}px)`;
    document.body.appendChild(p);
    document.body.classList.add("en-depart");
    try { sessionStorage.setItem("entree-anneau", "1"); } catch (e) {}
    p.getBoundingClientRect();
    requestAnimationFrame(() => {
      p.classList.add("est-ouvert");
      p.style.clipPath = `ellipse(${rx * s}px ${ry * s}px at ${cx}px ${cy}px)`;
      setTimeout(() => (location.href = href), 700);
    });
  }
  // Depuis une carte : ouverture circulaire depuis le cercle de la carte
  function entrerAnneau(href, couleur, rect) {
    if (reduit || !rect) { location.href = href; return; }
    const r = Math.min(rect.width, rect.height) / 2;
    ouvrirEllipse(href, rect.left + rect.width / 2, rect.top + rect.height / 2, r, r);
  }
  // Arrivée sur une page après une ouverture : fondu depuis le papier
  try {
    if (sessionStorage.getItem("entree-anneau") && !reduit) {
      sessionStorage.removeItem("entree-anneau");
      const v = document.createElement("div");
      v.className = "voile-sortie";
      document.body.appendChild(v);
      v.addEventListener("animationend", () => v.remove());
    }
  } catch (e) {}
  // Retour arrière (cache) : retirer un éventuel portail resté affiché
  addEventListener("pageshow", e => {
    if (!e.persisted) return;
    document.querySelectorAll(".portail").forEach(n => n.remove());
    document.body.classList.remove("en-depart");
  });

  /* ------------------------------------------------------------------
     Système orbital : survol d'un satellite
     ------------------------------------------------------------------ */
  const systeme = document.querySelector(".systeme");
  if (systeme) {
    const bulle = systeme.querySelector(".apercu-flottant");
    // Variation progressive de la vitesse d'une animation (montée / descente en régime)
    const rampe = (anim, cible, duree = 450) => {
      if (!anim) return;
      cancelAnimationFrame(anim._rampe || 0);
      const depart = anim.playbackRate, t0 = performance.now();
      const pas = now => {
        const k = Math.min(1, (now - t0) / duree), e = 1 - Math.pow(1 - k, 3);
        anim.playbackRate = depart + (cible - depart) * e;
        if (k < 1) anim._rampe = requestAnimationFrame(pas);
      };
      anim._rampe = requestAnimationFrame(pas);
    };
    const ANNEAU = { "o-iut": ".g1", "o-ensam": ".g2", "o-toi": ".g3" };
    // vitesse : 1 au repos ; actif = orbite survolée (son anneau s'emballe, les autres ralentissent)
    const regler = (vitesse, actif) => {
      const gyro = systeme.querySelector(".gyro");
      if (!gyro || reduit) return;
      gyro.querySelectorAll(".g").forEach(g => {
        const cible = actif ? (g.matches(ANNEAU[actif]) ? 6 : 0.3) : vitesse;
        g.getAnimations().forEach(a => rampe(a, cible));
      });
    };

    const POSE = { ".g1": "rotateZ(0deg) rotateX(68deg)", ".g2": "rotateX(0deg)", ".g3": "rotateY(0deg)", ".rotor": "rotateZ(0deg)" };
    const verrouiller = (orbite, href) => {
      const gyro = systeme.querySelector(".gyro");
      if (reduit || !gyro || !ANNEAU[orbite]) { location.href = href; return; }
      gyro.setAttribute("data-actif", orbite);
      systeme.classList.add("verrou");
      Object.entries(POSE).forEach(([sel, pose]) => {
        const g = gyro.querySelector(sel);
        if (!g) return;
        const m = getComputedStyle(g).transform;          // pose instantanée de l'anneau
        g.style.animation = "none";
        g.style.transform = m === "none" ? "" : m;
        g.getBoundingClientRect();
        g.style.transition = "transform .55s cubic-bezier(.3, 0, .12, 1)";
        g.style.transform = pose;
      });
      setTimeout(() => {
        const a = gyro.querySelector(`${ANNEAU[orbite]} > .anneau`).getBoundingClientRect();
        ouvrirEllipse(href, a.left + a.width / 2, a.top + a.height / 2, a.width / 2, a.height / 2);
      }, 600);
    };
    addEventListener("pageshow", e => {
      if (!e.persisted) return;
      systeme.classList.remove("verrou");
      const gyro = systeme.querySelector(".gyro");
      gyro && gyro.removeAttribute("data-actif");
      gyro && gyro.querySelectorAll(".g").forEach(g => { g.style.animation = g.style.transform = g.style.transition = ""; });
    });

    systeme.querySelectorAll(".satellite").forEach(sat => {
      const orbite = systeme.querySelector(`#${sat.dataset.orbite}`);
      const gyro = systeme.querySelector(".gyro");
      const montrer = () => {
        orbite && orbite.classList.add("est-active");
        gyro && gyro.setAttribute("data-actif", sat.dataset.orbite);
        regler(1, sat.dataset.orbite);
        if (!bulle) return;
        bulle.style.setProperty("--oc", getComputedStyle(sat).getPropertyValue("--oc"));
        bulle.innerHTML = `<div class="eti">${sat.dataset.eti}</div><h3>${sat.dataset.titre}</h3><p>${sat.dataset.resume}</p>`;
        const b = systeme.getBoundingClientRect();
        const s = sat.getBoundingClientRect();
        let x = s.left - b.left + s.width / 2 + 24;
        let y = s.top - b.top - 20;
        if (x + 270 > b.width) x = s.left - b.left - 290;
        bulle.style.left = `${Math.max(0, x)}px`;
        bulle.style.top = `${Math.max(0, y)}px`;
        bulle.classList.add("est-visible");
      };
      const cacher = () => {
        if (systeme.classList.contains("verrou")) return;   // transition en cours
        orbite && orbite.classList.remove("est-active");
        gyro && gyro.removeAttribute("data-actif");
        regler(1);
        bulle && bulle.classList.remove("est-visible");
      };
      sat.addEventListener("mouseenter", montrer);
      sat.addEventListener("focus", montrer);
      sat.addEventListener("mouseleave", cacher);
      sat.addEventListener("blur", cacher);
      // clic : « mise en régime » du rotor puis navigation
      sat.addEventListener("click", e => {
        const lien = sat.dataset.lien;
        if (!lien) return;
        e.preventDefault();
        regler(8);
        const g = systeme.querySelector(".gyro");
        const facteur = { "o-iut": 1, "o-ensam": 0.8, "o-toi": 0.62 }[sat.dataset.orbite] || 1;
        let rect = g ? g.getBoundingClientRect() : null;
        if (rect) {
          const w = rect.width * facteur, h = rect.height * facteur;
          rect = { left: rect.left + (rect.width - w) / 2, top: rect.top + (rect.height - h) / 2, width: w, height: h };
        }
        const couleur = couleurVar({ "o-iut": "--iut", "o-ensam": "--ensam", "o-toi": "--ambre" }[sat.dataset.orbite]);
        // les liens internes (#contact, #competences) défilent simplement
        if (lien.startsWith("#")) { regler(1); document.querySelector(lien)?.scrollIntoView({ behavior: "smooth" }); return; }
        verrouiller(sat.dataset.orbite, lien);
      });
      sat.addEventListener("keydown", e => { if (e.key === "Enter") sat.dispatchEvent(new Event("click")); });
    });
  }


  /* Cartes projet : même entrée dans l'anneau, depuis le cercle de la carte */
  document.querySelectorAll("a.carte[href]").forEach(c => {
    c.addEventListener("click", e => {
      if (e.ctrlKey || e.metaKey || e.shiftKey) return;
      e.preventDefault();
      const cercle = c.querySelector(".carte__visuel") || c;
      entrerAnneau(c.getAttribute("href"), getComputedStyle(c).getPropertyValue("--oc").trim(), cercle.getBoundingClientRect());
    });
  });
  /* ------------------------------------------------------------------
     Barre au défilement + apparitions
     ------------------------------------------------------------------ */
  const barre = document.querySelector(".barre");
  const majBarre = () => barre && barre.classList.toggle("est-defilee", scrollY > 24);
  addEventListener("scroll", majBarre, { passive: true }); majBarre();

  const io = "IntersectionObserver" in window
    ? new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("est-visible"); io.unobserve(e.target); } }), { threshold: .15 })
    : null;
  document.querySelectorAll(".revele").forEach(el => (io ? io.observe(el) : el.classList.add("est-visible")));
})();
