/* Visionneuse 3D des pieds (STL exportés de 3DEXPERIENCE)
   <div class="rp-3d" data-modeles="v-finale,v0"></div>
   Les modèles sont fournis par assets/3d/*.js (base64), pour fonctionner aussi en local (file://). */
(function () {
  var LIBELLES = { 'v-finale': 'V finale', 'v0': 'V0' };
  var cache = {};

  function versTampon(b64) {
    var s = atob(b64), u = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
    return u.buffer;
  }

  function geometrie(nom) {
    if (cache[nom]) return cache[nom];
    var b64 = window.RP_STL && window.RP_STL[nom];
    if (!b64) return null;
    var g = new THREE.STLLoader().parse(versTampon(b64));
    g.rotateX(-Math.PI / 2);                       // CAO : Z vers le haut -> Y vers le haut
    if (THREE.BufferGeometryUtils && THREE.BufferGeometryUtils.toCreasedNormals) {
      g = THREE.BufferGeometryUtils.toCreasedNormals(g, Math.PI / 5);   // arrondis lissés, arêtes nettes
    } else {
      g.computeVertexNormals();
    }
    g.center();
    g.computeBoundingSphere();
    cache[nom] = g;
    return g;
  }

  function indice(texte, cls) {
    var s = document.createElement('span');
    s.className = 'rp-indice' + (cls ? ' ' + cls : '');
    s.innerHTML = '<svg class="rp-indice__ico" viewBox="0 0 24 24" aria-hidden="true"><path d="M9 11V5.5a1.5 1.5 0 0 1 3 0V10m0-.5V4a1.5 1.5 0 0 1 3 0v6m0-4.5a1.5 1.5 0 0 1 3 0V12m0-3.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-1.2a6 6 0 0 1-4.9-2.5L4.6 14a1.6 1.6 0 0 1 2.5-2l1.9 2" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg><b>Manipuler</b><span>' + texte + '</span>';
    return s;
  }

  function Visionneuse(el) {
    var modeles = (el.dataset.modeles || 'v-finale').split(',');
    el.innerHTML = '';
    var scene3d = document.createElement('div');
    scene3d.className = 'rp-3d__scene';
    el.appendChild(scene3d);

    var barre = document.createElement('div');
    barre.className = 'rp-3d__barre';
    el.appendChild(barre);
    el.appendChild(indice('glisser pour tourner · molette pour zoomer', 'rp-indice--3d'));

    var renderer;
    try {
      renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
    } catch (e) {
      scene3d.innerHTML = '<p class="rp-3d__erreur">La 3D n’est pas disponible dans ce navigateur.</p>';
      return;
    }
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.outputEncoding = THREE.sRGBEncoding;
    scene3d.appendChild(renderer.domElement);

    var scene = new THREE.Scene();
    var camera = new THREE.PerspectiveCamera(32, 1, 1, 5000);
    scene.add(new THREE.HemisphereLight(0xffffff, 0x2a1830, 0.85));
    var cle = new THREE.DirectionalLight(0xfff1dd, 1.0); cle.position.set(2, 3, 2.5); scene.add(cle);
    var contre = new THREE.DirectionalLight(0xC85AA2, 0.9); contre.position.set(-3, 1.5, -2); scene.add(contre);
    var bas = new THREE.DirectionalLight(0xF7A400, 0.35); bas.position.set(0, -2, 1); scene.add(bas);

    var matiere = new THREE.MeshStandardMaterial({ color: 0x30343c, roughness: 0.5, metalness: 0.12 });
    var maillage = new THREE.Mesh(new THREE.BufferGeometry(), matiere);
    scene.add(maillage);

    var controles = new THREE.OrbitControls(camera, renderer.domElement);
    controles.enableDamping = true;
    controles.enablePan = false;
    controles.autoRotate = true;
    controles.autoRotateSpeed = 1.4;
    var reprise;
    controles.addEventListener('start', function () { controles.autoRotate = false; clearTimeout(reprise); });
    controles.addEventListener('end', function () { reprise = setTimeout(function () { controles.autoRotate = true; }, 5000); });

    function charger(nom) {
      var g = geometrie(nom);
      if (!g) return;
      maillage.geometry = g;
      var r = g.boundingSphere.radius;
      camera.near = r / 50; camera.far = r * 30; camera.updateProjectionMatrix();
      camera.position.set(r * 1.5, r * 0.75, r * 2.6);
      controles.target.set(0, 0, 0);
      controles.minDistance = r * 1.2; controles.maxDistance = r * 6;
      controles.update();
      barre.querySelectorAll('button').forEach(function (b) { b.classList.toggle('actif', b.dataset.nom === nom); });
    }

    if (modeles.length > 1) {
      modeles.forEach(function (nom) {
        var b = document.createElement('button');
        b.type = 'button'; b.dataset.nom = nom; b.textContent = LIBELLES[nom] || nom;
        b.addEventListener('click', function () { charger(nom); });
        barre.appendChild(b);
      });
    }

    function taille() {
      var w = scene3d.clientWidth, h = scene3d.clientHeight;
      if (!w || !h) return;
      renderer.setSize(w, h, false);
      camera.aspect = w / h; camera.updateProjectionMatrix();
    }
    if (window.ResizeObserver) new ResizeObserver(taille).observe(scene3d);
    window.addEventListener('resize', taille);

    var visible = false;
    if (window.IntersectionObserver) {
      new IntersectionObserver(function (es) { visible = es[0].isIntersecting; if (visible) taille(); }).observe(el);
    } else { visible = true; }

    (function boucle() {
      requestAnimationFrame(boucle);
      if (!visible) return;
      controles.update();
      renderer.render(scene, camera);
    })();

    charger(el.dataset.defaut || modeles[0]);
    taille();
  }

  function demarrer() {
    if (!window.THREE || !THREE.STLLoader || !THREE.OrbitControls) return;
    document.querySelectorAll('.rp-3d').forEach(function (el) { new Visionneuse(el); });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', demarrer); else demarrer();
})();
