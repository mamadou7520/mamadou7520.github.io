/* Rapport de projet — navigation en arbre
   Bloc 1 / Bloc 2 (nœuds de tête) -> une partie affichée à la fois.
   Adresse de chaque partie dans l'URL : details.html#b1-3, #b2-7, #bloc1 (intro du bloc)… */
(function () {
  var vues = { bloc1: document.getElementById('view-bloc1'), bloc2: document.getElementById('view-bloc2') };

  // 1. Étiquetage des éléments de chaque bloc avec la partie à laquelle ils appartiennent
  var courant = 'bloc1';
  Array.prototype.forEach.call(vues.bloc1.children, function (el) {
    if (el.classList.contains('projet-tete')) { el.dataset.partie = 'bloc1'; return; }
    if (el.classList.contains('b1-tete')) courant = el.id;
    el.dataset.partie = courant;
  });
  vues.bloc2.querySelector('.projet-tete').dataset.partie = 'bloc2';
  vues.bloc2.querySelectorAll('section.bloc[id^="b2-"]').forEach(function (s) { s.dataset.partie = s.id; });

  // 2. Ordre de lecture et libellés (tirés de l'arbre)
  var ordre = [], libelles = {};
  document.querySelectorAll('.rp-arbre [data-partie]').forEach(function (b) {
    var id = b.dataset.partie;
    ordre.push(id);
    libelles[id] = b.classList.contains('rp-tete')
      ? 'Bloc ' + id.slice(-1) + ' · introduction'
      : b.querySelector('.rp-num').textContent + ' · ' + b.lastElementChild.textContent;
  });

  // 3. Navigation précédent / suivant en bas de chaque bloc
  Object.keys(vues).forEach(function (k) {
    var n = document.createElement('nav');
    n.className = 'rp-suite';
    n.setAttribute('aria-label', 'Partie précédente ou suivante');
    vues[k].appendChild(n);
  });
  function bouton(id, sens) {
    if (!id) return '';
    var bloc = id === 'bloc2' || id.indexOf('b2-') === 0 ? 'Bloc 2' : 'Bloc 1';
    return '<button type="button" class="' + sens + '" data-aller="' + id + '"><small>' +
      (sens === 'suivant' ? 'Suivant →' : '← Précédent') + ' · ' + bloc + '</small>' + libelles[id] + '</button>';
  }

  // 4. Frises de la démarche, en haut de chaque bloc (l'étape en cours s'allume)
  var FRISES = {
    bloc1: [
      { nom: 'Besoin', detail: 'Brevets', parties: ['b1-1'] },
      { nom: 'Contraintes', detail: 'Cahier des charges', parties: ['b1-2'] },
      { nom: 'Prédimensionnement', detail: 'Calculs de poutre', parties: ['b1-3', 'b1-4'] },
      { nom: 'Matériau', detail: 'PLA imprimé', parties: ['b1-5'] },
      { nom: 'CAO', detail: 'Pied V0', parties: ['b1-6'] }
    ],
    bloc2: [
      { nom: 'Mesurer', detail: 'Essai V0', parties: ['b2-1'] },
      { nom: 'Expliquer', detail: 'EF et calage', parties: ['b2-2', 'b2-3', 'b2-4'] },
      { nom: 'Reconcevoir', detail: 'V finale', parties: ['b2-5'] },
      { nom: 'Prédire', detail: 'EF V finale', parties: ['b2-6'] },
      { nom: 'Mesurer', detail: 'Essai final', parties: ['b2-7'] },
      { nom: 'Expliquer', detail: 'Fissure', parties: ['b2-8'] },
      { nom: 'Comparer', detail: 'Marche, métrologie', parties: ['b2-9', 'b2-10'] },
      { nom: 'Conclure', detail: 'Bilan', parties: ['b2-11'] }
    ]
  };
  Object.keys(FRISES).forEach(function (k) {
    var f = document.createElement('nav');
    f.className = 'rp-frise';
    f.setAttribute('aria-label', 'Démarche du ' + (k === 'bloc1' ? 'Bloc 1' : 'Bloc 2'));
    f.innerHTML = '<ol>' + FRISES[k].map(function (e, i) {
      return '<li><button type="button" data-aller="' + e.parties[0] + '" data-parties="' + e.parties.join(' ') + '">' +
        '<span class="rp-frise__pastille">' + (i + 1) + '</span><span class="rp-frise__txt"><b>' + e.nom + '</b><small>' + e.detail + '</small></span></button></li>';
    }).join('') + '</ol>';
    vues[k].insertBefore(f, vues[k].firstChild);
  });
  function majFrise(bloc, id) {
    var etapes = vues[bloc].querySelectorAll('.rp-frise button'), actif = -1;
    etapes.forEach(function (b, i) { if (b.dataset.parties.split(' ').indexOf(id) >= 0) actif = i; });
    etapes.forEach(function (b, i) {
      b.classList.toggle('actif', i === actif);
      b.classList.toggle('fait', actif >= 0 && i < actif);
    });
    vues[bloc].querySelector('.rp-frise').style.setProperty('--avance-n', actif < 0 ? 0 : actif / (etapes.length - 1));
  }

  function blocDe(id) { return id === 'bloc2' || id.indexOf('b2-') === 0 ? 'bloc2' : 'bloc1'; }

  function aller(id) {
    if (ordre.indexOf(id) < 0) id = 'bloc1';
    var bloc = blocDe(id);

    Object.keys(vues).forEach(function (k) {
      var v = vues[k];
      v.classList.toggle('hidden', k !== bloc);
      v.querySelectorAll('[data-partie]').forEach(function (el) {
        el.classList.toggle('rp-cache', el.dataset.partie !== id);
      });
    });

    document.querySelectorAll('.rp-noeud').forEach(function (n) {
      var ouvert = n.dataset.bloc === bloc;
      n.classList.toggle('ouvert', ouvert);
      n.querySelector('.rp-tete').setAttribute('aria-expanded', ouvert);
    });
    document.querySelectorAll('.rp-arbre [data-partie]').forEach(function (b) {
      b.classList.toggle('actif', b.dataset.partie === id);
      if (b.dataset.partie === id) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });

    var i = ordre.indexOf(id);
    vues[bloc].querySelector('.rp-suite').innerHTML = bouton(ordre[i - 1], 'precedent') + bouton(ordre[i + 1], 'suivant');

    majFrise(bloc, id);

    var fil = document.getElementById('rp-fil');
    fil.innerHTML = '<b>Bloc ' + bloc.slice(-1) + '</b>' + (id === bloc ? '' : ' › ' + libelles[id]);

    var m = document.getElementById('methodology-btn');
    if (m) m.classList.toggle('invisible', id !== 'b1-1');

    vues[bloc].scrollTop = 0;
    document.body.classList.remove('rp-arbre-ouvert');
    if (location.hash.slice(1) !== id) history.replaceState(null, '', '#' + id);
  }

  document.addEventListener('click', function (e) {
    var cible = e.target.closest('.rp-arbre [data-partie], [data-aller], .sommaire a[href^="#"]');
    if (!cible) return;
    e.preventDefault();
    aller(cible.dataset.partie || cible.dataset.aller || cible.getAttribute('href').slice(1));
  });
  window.addEventListener('hashchange', function () { aller(location.hash.slice(1)); });

  // compatibilité avec l'ancien nom de fonction
  window.switchTab = function (bloc) { aller(bloc); };

  aller(location.hash.slice(1));
})();
