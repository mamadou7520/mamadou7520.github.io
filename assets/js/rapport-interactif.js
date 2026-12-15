/* Rapport de projet — éléments interactifs
   1. courbes force–déplacement : lecture des valeurs au survol
   2. « Rejouer l'essai » : la courbe d'essai se trace en direct (rupture, fissure)
   3. calculateur de flèche (V finale)
   4. bascule avant / après (photos) */
(function () {
  var NS = 'http://www.w3.org/2000/svg';
  var ROUGE_ESSAI = '#C8102E';

  function nombre(t) { return parseFloat(String(t).replace(/\s| | /g, '').replace(',', '.')); }
  function fr(v, d) { return v.toFixed(d).replace('.', ','); }

  /* ---------- lecture des axes d'un graphe à partir de ses graduations ---------- */
  function axes(svg) {
    var tics = Array.prototype.slice.call(svg.querySelectorAll('text.g-tic'));
    var bas = tics.filter(function (t) { return t.getAttribute('text-anchor') === 'middle'; });
    var gauche = tics.filter(function (t) { return t.getAttribute('text-anchor') === 'end'; });
    if (bas.length < 2 || gauche.length < 2) return null;
    var x0 = +bas[0].getAttribute('x'), v0 = nombre(bas[0].textContent);
    var x1 = +bas[bas.length - 1].getAttribute('x'), v1 = nombre(bas[bas.length - 1].textContent);
    var y0 = +gauche[0].getAttribute('y') - 4, w0 = nombre(gauche[0].textContent);
    var y1 = +gauche[gauche.length - 1].getAttribute('y') - 4, w1 = nombre(gauche[gauche.length - 1].textContent);
    return {
      versX: function (px) { return v0 + (px - x0) * (v1 - v0) / (x1 - x0); },
      versY: function (py) { return w0 + (py - y0) * (w1 - w0) / (y1 - y0); },
      pxX: function (x) { return x0 + (x - v0) * (x1 - x0) / (v1 - v0); },
      pyY: function (y) { return y0 + (y - w0) * (y1 - y0) / (w1 - w0); },
      gauche: Math.min(x0, x1), droite: Math.max(x0, x1), haut: Math.min(y0, y1), bas: Math.max(y0, y1)
    };
  }

  function points(poly) {
    return poly.getAttribute('points').trim().split(/\s+/).map(function (p) {
      var c = p.split(','); return [+c[0], +c[1]];
    });
  }

  function series(svg) {
    var legendes = Array.prototype.slice.call(svg.querySelectorAll('text.g-leg')).map(function (t) {
      var l = t.previousElementSibling;
      return l && l.tagName === 'line' ? { stroke: l.getAttribute('stroke'), dash: l.getAttribute('stroke-dasharray') || '', nom: t.textContent } : null;
    }).filter(Boolean);
    return Array.prototype.slice.call(svg.querySelectorAll('polyline')).map(function (p) {
      var st = p.getAttribute('stroke'), da = p.getAttribute('stroke-dasharray') || '';
      var leg = legendes.filter(function (l) { return l.stroke === st && l.dash === da; })[0];
      return { el: p, couleur: st, nom: leg ? leg.nom : '', pts: points(p) };
    });
  }

  function coordSvg(svg, e) {
    var pt = svg.createSVGPoint(); pt.x = e.clientX; pt.y = e.clientY;
    return pt.matrixTransform(svg.getScreenCTM().inverse());
  }

  /* ---------- 1. survol ---------- */
  function indice(texte, cls) {
    var s = document.createElement('span');
    s.className = 'rp-indice' + (cls ? ' ' + cls : '');
    s.innerHTML = '<svg class="rp-indice__ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-.5V4a1.5 1.5 0 0 1 3 0v6m0-4.5a1.5 1.5 0 0 1 3 0V12m0-3.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.2a6 6 0 0 1-4.9-2.5L4.6 14a1.6 1.6 0 0 1 2.5-2l1.9 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg><b>Manipuler</b><span>' + texte + '</span>';
    return s;
  }

  function survol(svg, fig) {
    var ax = axes(svg); if (!ax) return;
    var ss = series(svg);
    var bulle = document.createElement('div'); bulle.className = 'rp-bulle'; fig.appendChild(bulle);
    var guide = document.createElementNS(NS, 'line'); guide.setAttribute('class', 'rp-guide'); svg.appendChild(guide);
    var marques = ss.map(function (s) {
      var c = document.createElementNS(NS, 'circle'); c.setAttribute('r', 5); c.setAttribute('class', 'rp-marque');
      c.setAttribute('stroke', s.couleur); svg.appendChild(c); return c;
    });
    function cacher() { bulle.style.opacity = 0; guide.style.opacity = 0; marques.forEach(function (m) { m.style.opacity = 0; }); }
    cacher();
    svg.addEventListener('mouseleave', cacher);
    svg.addEventListener('mousemove', function (e) {
      if (svg.classList.contains('rp-rejeu')) return cacher();
      var p = coordSvg(svg, e);
      if (p.x < ax.gauche || p.x > ax.droite + 4 || p.y < ax.haut - 4 || p.y > ax.bas) return cacher();
      var lignes = [];
      ss.forEach(function (s, i) {
        var best = null, d = Infinity;
        s.pts.forEach(function (q) { var dd = Math.hypot(q[0] - p.x, (q[1] - p.y) * 0.6); if (dd < d) { d = dd; best = q; } });
        if (best && d < 55 && s.nom) {
          marques[i].setAttribute('cx', best[0]); marques[i].setAttribute('cy', best[1]); marques[i].style.opacity = 1;
          lignes.push('<span style="--c:' + s.couleur + '">' + s.nom + '</span><b>' + fr(ax.versY(best[1]), 0) + ' N · ' + fr(ax.versX(best[0]), 1) + ' mm</b>');
        } else marques[i].style.opacity = 0;
      });
      guide.setAttribute('x1', p.x); guide.setAttribute('x2', p.x); guide.setAttribute('y1', ax.haut); guide.setAttribute('y2', ax.bas);
      guide.style.opacity = 1;
      if (!lignes.length) { bulle.style.opacity = 0; return; }
      bulle.innerHTML = lignes.join('');
      var r = fig.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
      bulle.style.left = Math.min(x + 16, r.width - bulle.offsetWidth - 8) + 'px';
      bulle.style.top = Math.max(y - bulle.offsetHeight - 12, 6) + 'px';
      bulle.style.opacity = 1;
    });
  }

  /* ---------- 2. rejouer l'essai ---------- */
  function rejeu(svg, fig) {
    var ax = axes(svg); if (!ax) return;
    var essai = series(svg).filter(function (s) { return s.couleur === ROUGE_ESSAI; })[0];
    if (!essai) return;
    var complet = essai.pts, n = complet.length;
    var bouton = document.createElement('button');
    bouton.type = 'button'; bouton.className = 'rp-rejouer'; bouton.innerHTML = '▶ Rejouer l’essai';
    fig.appendChild(bouton);
    var compteur = document.createElement('div'); compteur.className = 'rp-compteur'; fig.appendChild(compteur);
    var point = document.createElementNS(NS, 'circle'); point.setAttribute('r', 6); point.setAttribute('class', 'rp-point-essai'); svg.appendChild(point);
    var evenement = document.createElementNS(NS, 'g'); evenement.setAttribute('class', 'rp-evenement'); svg.appendChild(evenement);
    var enCours = null;

    function badge(q, texte) {
      evenement.innerHTML = '';
      var c = document.createElementNS(NS, 'circle'); c.setAttribute('cx', q[0]); c.setAttribute('cy', q[1]); c.setAttribute('r', 11); c.setAttribute('class', 'rp-onde');
      var w = texte.length * 7.4 + 18, x = Math.max(ax.gauche + 4, Math.min(q[0] - w - 14, ax.droite - w));
      var y = Math.max(q[1] - 34, ax.haut + 4);
      var r = document.createElementNS(NS, 'rect'); r.setAttribute('x', x); r.setAttribute('y', y); r.setAttribute('width', w); r.setAttribute('height', 24); r.setAttribute('class', 'rp-badge');
      var t = document.createElementNS(NS, 'text'); t.setAttribute('x', x + 9); t.setAttribute('y', y + 16); t.setAttribute('class', 'rp-badge-txt'); t.textContent = texte;
      evenement.appendChild(c); evenement.appendChild(r); evenement.appendChild(t);
    }

    function jouer() {
      clearTimeout(enCours);
      svg.classList.add('rp-rejeu'); evenement.innerHTML = '';
      var t0 = performance.now(), duree = 5200, maxF = -Infinity, signale = false;
      (function etape(t) {
        var k = Math.min(n, Math.max(2, Math.round((t - t0) / duree * n)));
        var vus = complet.slice(0, k);
        essai.el.setAttribute('points', vus.map(function (q) { return q[0] + ',' + q[1]; }).join(' '));
        var q = vus[vus.length - 1], F = ax.versY(q[1]), d = ax.versX(q[0]);
        point.setAttribute('cx', q[0]); point.setAttribute('cy', q[1]); point.style.opacity = 1;
        compteur.innerHTML = '<span>F</span><b>' + fr(Math.max(F, 0), 0) + ' N</b><span>δ</span><b>' + fr(Math.max(d, 0), 1) + ' mm</b>';
        compteur.style.opacity = 1;
        if (F > maxF) maxF = F;
        if (!signale && maxF - F > 300) {              // chute brutale de la force : fissure
          var pic = vus.reduce(function (a, b) { return a[1] < b[1] ? a : b; });
          var exact = (window.RP_DONNEES && svg.getAttribute('aria-label') === 'Essai final et prédiction') ? window.RP_DONNEES.fissureN : maxF;
          badge(pic, 'Fissure : ' + fr(exact, 0) + ' N'); signale = true;
        }
        if (k < n) { enCours = setTimeout(function () { etape(performance.now()); }, 16); return; }
        if (!signale) badge(q, 'Rupture : ' + fr(F, 0) + ' N');
        svg.classList.remove('rp-rejeu');
        bouton.innerHTML = '↻ Rejouer l’essai';
      })(t0);
    }
    bouton.addEventListener('click', jouer);
    if (window.IntersectionObserver) {
      var io = new IntersectionObserver(function (es) {
        if (es[0].isIntersecting) { io.disconnect(); setTimeout(jouer, 400); }
      }, { threshold: 0.6 });
      io.observe(svg);
    }
  }

  /* ---------- 3. calculateur de flèche ---------- */
  function deltaPour(courbe, F) {
    for (var i = 1; i < courbe.length; i++) {
      var a = courbe[i - 1], b = courbe[i];
      if (b[1] >= F && a[1] <= F && b[1] !== a[1]) return a[0] + (F - a[1]) * (b[0] - a[0]) / (b[1] - a[1]);
    }
    return null;
  }

  function calculateur(el) {
    var D = window.RP_DONNEES; if (!D) return;
    var curseur = el.querySelector('input[type=range]');
    var sortie = el.querySelector('[data-sortie=force]');
    var cases = {}; el.querySelectorAll('[data-res]').forEach(function (c) { cases[c.dataset.res] = c; });
    var etat = el.querySelector('[data-etat]');
    el.appendChild(indice('déplacer le curseur de force', 'rp-indice--calc'));
    var svg = document.querySelector('svg.graphe[aria-label="Prédiction EF de la V finale"]');
    var ax = svg && axes(svg), mEF, mPred, ligne;
    if (ax) {
      ligne = document.createElementNS(NS, 'line'); ligne.setAttribute('class', 'rp-calc-ligne'); svg.appendChild(ligne);
      mEF = document.createElementNS(NS, 'circle'); mEF.setAttribute('r', 6); mEF.setAttribute('class', 'rp-calc-ef'); svg.appendChild(mEF);
      mPred = document.createElementNS(NS, 'circle'); mPred.setAttribute('r', 6); mPred.setAttribute('class', 'rp-calc-pred'); svg.appendChild(mPred);
    }
    function maj() {
      var F = +curseur.value;
      sortie.textContent = fr(F, 0) + ' N';
      var dEF = deltaPour(D.ef20, F), dP = dEF === null ? null : dEF * D.calage, dM = deltaPour(D.essai, F);
      cases.ef.textContent = dEF === null ? '—' : fr(dEF, 1) + ' mm';
      cases.pred.textContent = dP === null ? '—' : fr(dP, 1) + ' mm';
      cases.mes.textContent = dM === null ? (F > D.fissureN ? 'fissurée' : '—') : fr(dM, 1) + ' mm';
      cases.ecart.textContent = (dP !== null && dM !== null && dM > 0) ? ((dP - dM) / dM * 100 >= 0 ? '+' : '−') + fr(Math.abs((dP - dM) / dM * 100), 1) + ' %' : '—';
      var msg;
      if (F < D.contactN) msg = 'La lame est libre : la butée n’est pas encore en contact (contact vers ' + D.contactN + ' N en EF).';
      else if (F <= D.fissureN) msg = 'La lame s’appuie sur la butée : la raideur augmente.';
      else msg = 'Au-delà de ' + D.fissureN + ' N, la pièce réelle s’est fissurée : le modèle ne prédit pas la rupture.';
      if (F >= 150 && F <= 350) msg += ' Le calage (× ' + fr(D.calage, 3) + ') a été établi dans cette plage.';
      etat.textContent = msg;
      if (ax && dEF !== null) {
        var y = ax.pyY(F);
        ligne.setAttribute('x1', ax.gauche); ligne.setAttribute('x2', ax.droite); ligne.setAttribute('y1', y); ligne.setAttribute('y2', y);
        mEF.setAttribute('cx', ax.pxX(dEF)); mEF.setAttribute('cy', y);
        mPred.setAttribute('cx', ax.pxX(Math.min(dP, 30))); mPred.setAttribute('cy', y);
      }
      curseur.style.setProperty('--p', (F / +curseur.max * 100) + '%');
    }
    curseur.addEventListener('input', maj);
    maj();
  }

  /* ---------- 4. bascule avant / après ---------- */
  function bascule(el) {
    var boutons = el.querySelectorAll('[data-vue]'), vues = el.querySelectorAll('figure[data-vue-nom]');
    function montrer(n) {
      boutons.forEach(function (b) { b.classList.toggle('actif', b.dataset.vue === n); });
      vues.forEach(function (v) { v.classList.toggle('visible', v.dataset.vueNom === n); });
    }
    boutons.forEach(function (b) { b.addEventListener('click', function () { montrer(b.dataset.vue); }); });
    montrer(boutons[0].dataset.vue);
  }

  function demarrer() {
    document.querySelectorAll('svg.graphe').forEach(function (svg) {
      var axe = svg.querySelector('text.g-axe');
      if (!axe || axe.textContent.indexOf('Déplacement') !== 0) return;   // seulement les courbes force–déplacement
      var fig = svg.closest('figure'); if (!fig) return;
      fig.classList.add('rp-fig-interactive');
      survol(svg, fig);
      var cap = fig.querySelector('figcaption');
      var ind = indice('survoler la courbe pour lire les valeurs', 'rp-indice--graphe');
      if (cap) cap.appendChild(ind); else fig.appendChild(ind);
      var lab = svg.getAttribute('aria-label');
      if (lab === 'Essai V0 et modèle poutre' || lab === 'Essai final et prédiction') rejeu(svg, fig);
    });
    document.querySelectorAll('.rp-calc').forEach(calculateur);
    document.querySelectorAll('.rp-bascule').forEach(bascule);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();

/* ---------- Agrandir une image de figure au clic ---------- */
(function () {
  function init() {
    var voile = document.createElement('div');
    voile.className = 'rp-loupe';
    voile.innerHTML = '<img alt=""><p></p><button type="button" aria-label="Fermer">×</button>';
    document.body.appendChild(voile);
    var grande = voile.querySelector('img'), legende = voile.querySelector('p');
    function fermer() { voile.classList.remove('ouvert'); }
    voile.addEventListener('click', fermer);
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fermer(); });
    document.querySelectorAll('main figure img, .vue-portfolio figure img, #view-bloc1 figure img, #view-bloc2 figure img').forEach(function (img) {
      if (img.closest('a, button, .rp-3d')) return;
      img.classList.add('rp-agrandissable');
      img.title = 'Cliquer pour agrandir';
      img.addEventListener('click', function () {
        grande.src = img.currentSrc || img.src; grande.alt = img.alt;
        var cap = img.closest('figure').querySelector('figcaption');
        legende.textContent = cap ? cap.textContent : '';
        voile.classList.add('ouvert');
      });
    });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else init();
})();

/* ---------- Animations EF : vidéos synchronisées + compteur force / déplacement ---------- */
(function () {
  function fr(v, n) { return v.toFixed(n).replace('.', ','); }
  function forcePour(d) {
    var c = (window.RP_DONNEES || {}).ef20; if (!c) return null;
    if (d >= c[c.length - 1][0]) return null;              // au-delà de la courbe EF
    for (var i = 1; i < c.length; i++) if (c[i][0] >= d) {
      var a = c[i - 1], b = c[i]; return a[1] + (b[1] - a[1]) * (d - a[0]) / (b[0] - a[0]);
    }
    return null;
  }
  function deplPour(F) {
    var c = (window.RP_DONNEES || {}).ef20; if (!c) return null;
    for (var i = 1; i < c.length; i++) if (c[i][1] >= F) {
      var a = c[i - 1], b = c[i]; return a[0] + (b[0] - a[0]) * (F - a[1]) / (b[1] - a[1]);
    }
    return null;
  }
  function init(el) {
    var vids = el.querySelectorAll('video'); if (!vids.length) return;
    var maitre = vids[0], t0 = +el.dataset.t0, rampe = +el.dataset.rampe, dmax = +el.dataset.dmax;
    var sF = el.querySelector('[data-anim=F]'), sD = el.querySelector('[data-anim=d]');
    var barre = el.querySelector('.rp-anim__barre i'), repere = el.querySelector('.rp-anim__barre em');
    var bouton = el.querySelector('.rp-anim__pause'), enPause = false, visible = false;
    var d1080 = deplPour(1080); if (repere && d1080) repere.style.left = (100 * d1080 / dmax) + '%';
    function maj() {
      var t = maitre.currentTime || 0;
      var d = Math.min(Math.max((t - t0) / rampe, 0), 1) * dmax;
      var F = forcePour(d);
      sD.textContent = fr(d, 1) + ' mm';
      sF.textContent = F === null ? '> 1190 N' : Math.round(F / 10) * 10 + ' N';
      sF.classList.toggle('chaud', F === null || F >= 1080);
      barre.style.width = (100 * d / dmax) + '%';
      for (var i = 1; i < vids.length; i++) if (Math.abs(vids[i].currentTime - t) > 0.12) vids[i].currentTime = t;
    }
    function jouer() { vids.forEach(function (v) { var p = v.play(); if (p && p.catch) p.catch(function () {}); }); }
    function arreter() { vids.forEach(function (v) { v.pause(); }); }
    setInterval(function () { if (visible && !enPause) maj(); }, 50);
    maitre.addEventListener('seeked', maj);
    bouton.addEventListener('click', function () {
      enPause = !enPause;
      if (enPause) { arreter(); bouton.textContent = '▶ Lecture'; } else { jouer(); bouton.textContent = '❚❚ Pause'; }
    });
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        visible = es[0].isIntersecting;
        if (visible && !enPause) jouer(); else arreter();
      }, { threshold: 0.25 }).observe(el);
    } else { visible = true; jouer(); }
    maj();
  }
  function demarrer() { document.querySelectorAll('.rp-anim').forEach(init); }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
