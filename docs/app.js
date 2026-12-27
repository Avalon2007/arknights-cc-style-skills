/* CC/ARCHIVE — 24s 四季文字循环舞台 + 章节交互
   所有帧画面只由帧号 n 决定：n = floor(t * 25), 0..599
   一季 150 帧（6s），分为 3 个 50 帧镜头。
*/
(function () {
  'use strict';

  var SEASONS = ['zhuoran', 'chaoxi', 'jingzui', 'huguang'];
  var SEASON_LEN = 150;
  var SHOT_LEN = 50;
  var TOTAL = 600;
  var FPS = 25;
  var FRAME_MS = 1000 / FPS;

  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ------------------------------ scale canvases --------------------------- */
  function fitCanvas(box, canvas) {
    if (!box || !canvas) return;
    var w = box.clientWidth;
    if (!w) return;
    canvas.style.transform = 'scale(' + (w / 1920) + ')';
  }
  function fitAll() {
    var reelBox = document.getElementById('reelViewport');
    var reelCanvas = document.getElementById('reelCanvas');
    if (reelBox && reelCanvas) fitCanvas(reelBox, reelCanvas);
    document.querySelectorAll('.poster').forEach(function (p) {
      fitCanvas(p, p.querySelector('.scale-canvas'));
    });
  }
  window.addEventListener('resize', fitAll);
  if (window.ResizeObserver) {
    var ro = new ResizeObserver(function (entries) {
      entries.forEach(function (en) {
        var t = en.target;
        if (t.id === 'reelViewport') fitCanvas(t, document.getElementById('reelCanvas'));
        else if (t.classList.contains('poster')) fitCanvas(t, t.querySelector('.scale-canvas'));
      });
    });
    var rv = document.getElementById('reelViewport');
    if (rv) ro.observe(rv);
    document.querySelectorAll('.poster').forEach(function (p) { ro.observe(p); });
  }

  /* ------------------------------- math helpers ---------------------------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function expo(D, k, r) { return D * Math.pow(r, k); }

  /* --------------------------------- reel refs ----------------------------- */
  var frames = {};
  document.querySelectorAll('[data-rf]').forEach(function (f) {
    frames[f.getAttribute('data-rf')] = {
      el: f,
      shots: Array.prototype.slice.call(f.querySelectorAll('.shot'))
    };
  });

  var Z = {};
  var C = {};
  var J = {};
  var H = {};

  (function cacheRefs() {
    var zf = frames.zhuoran.el;
    Z.guide = zf.querySelector('[data-z-guide]');
    Z.main = zf.querySelector('[data-z-main]');
    Z.shotB = zf.querySelector('.z-shot-b');
    Z.wall = zf.querySelector('[data-z-wall]');
    Z.shotC = zf.querySelector('.z-shot-c');
    Z.final = zf.querySelector('[data-z-final]');
    Z.flabel = zf.querySelector('[data-z-flabel]');
    Z.f2 = zf.querySelector('.z-f2');

    var cf = frames.chaoxi.el;
    C.main = cf.querySelector('[data-c-main]');
    C.sub = cf.querySelector('[data-c-sub]');
    C.down = cf.querySelector('[data-c-down]');
    C.downLetters = Array.prototype.slice.call(cf.querySelectorAll('[data-c-down] span'));
    C.title = cf.querySelector('[data-c-title]');

    var jf = frames.jingzui.el;
    J.a = jf.querySelector('[data-j-a]');
    J.bh = jf.querySelector('[data-j-bh]');
    J.bs = jf.querySelector('[data-j-bs]');
    J.c = jf.querySelector('[data-j-c]');

    var hf = frames.huguang.el;
    H.left = hf.querySelector('[data-h-left]');
    H.right = hf.querySelector('[data-h-right]');
    H.sub = hf.querySelector('[data-h-sub]');
    H.crosses = Array.prototype.slice.call(hf.querySelectorAll('.h-cross'));
    H.dial = hf.querySelector('[data-h-dial]');
    H.words = hf.querySelector('[data-h-words]');
    H.wordItems = Array.prototype.slice.call(hf.querySelectorAll('.h-word')).map(function (w) {
      return {
        start: parseInt(w.getAttribute('data-start'), 10),
        blk: w.querySelector('.h-blk'),
        txt: w.querySelector('.h-txt')
      };
    });
    H.cTitle = hf.querySelector('[data-h-ctitle]');
    H.cBand = hf.querySelector('[data-h-cband]');
    H.cLine = hf.querySelector('[data-h-cline]');
    H.cEnd = hf.querySelector('[data-h-cend]');
  })();

  function showShot(season, idx) {
    frames[season].shots.forEach(function (s, i) {
      s.classList.toggle('on', i === idx);
    });
  }

  /* ------------------------------- renderers ------------------------------- */

  function renderZhuoran(shot, k) {
    if (shot === 0) {
      /* T1 guide → T2 main → slow drift */
      var gtext = k < 3 ? 'NOTE' : 'NOTE THE';
      if (Z.guide.textContent !== gtext) Z.guide.textContent = gtext;
      var gtop = k < 6 ? 505 : 300 + 205 * Math.pow(0.42, k - 6);
      var gsp = k < 6 ? 54 : 48;
      Z.guide.style.top = gtop.toFixed(1) + 'px';
      Z.guide.style.letterSpacing = gsp + 'px';
      Z.guide.style.textIndent = gsp + 'px';

      if (k < 8) {
        Z.main.style.opacity = '0';
      } else {
        Z.main.style.opacity = '1';
        Z.main.style.color = k < 10 ? '#CE080A' : '#E0DFE3';
        var sc = 1 + Math.max(0, k - 10) * 0.0008;
        var dx = -Math.max(0, k - 10) * 0.55;
        Z.main.style.transform = 'translate(-50%, -50%) translate(' + dx.toFixed(2) + 'px, 0) scale(' + sc.toFixed(4) + ')';
      }
    } else if (shot === 1) {
      /* T8 wall of words: red / black / red, decelerating slide, crush exit */
      Z.shotB.style.background = (k === 1) ? '#000000' : '#850E0C';
      var off = -46 * (1 - Math.pow(0.78, k));
      var sy = 1;
      if (k >= 46) {
        sy = [0.95, 0.86, 0.76, 0.58][Math.min(3, k - 46)];
      }
      Z.wall.style.transform = 'translateX(' + off.toFixed(2) + 'px) scaleY(' + sy + ')';
    } else {
      /* T22 pull-the-ground-away */
      var pulled = k >= 18;
      Z.shotC.style.background = pulled ? '#050505' : '#D8D6CF';
      Z.f2.style.opacity = k >= 6 ? '1' : '0';
      var sc2 = 1 + Math.max(0, k - 18) * 0.0008;
      Z.final.style.transform = 'scale(' + sc2.toFixed(4) + ')';
      Z.flabel.style.color = pulled ? '#E0DFE3' : '#1B1C1F';
    }
  }

  function renderChaoxi(shot, k) {
    var frameEl = frames.chaoxi.el;
    if (shot === 0) {
      frameEl.style.background = '#101826';
      /* T4 tracking collapse: .4em -> -0.025em, 8 frames */
      var ls = -0.025 + 0.43 * Math.pow(0.56, k);
      if (k >= 22) ls = -0.025;
      C.main.style.letterSpacing = ls.toFixed(4) + 'em';
      var dx = -Math.max(0, k - 14) * 0.72;
      C.main.style.transform = 'translate(-50%, -50%) translate(' + dx.toFixed(2) + 'px, 0)';
      C.sub.style.opacity = k >= 14 ? '1' : '0';
    } else if (shot === 1) {
      frameEl.style.background = '#101826';
      /* T5 vertical flip / stretch up, staggered */
      var seq = [0.21, 0.10, 0.46, 0.94, 0.98, 1];
      C.downLetters.forEach(function (sp, i) {
        var ki = k - i * 0.55;
        var idx = ki < 0 ? 0 : Math.min(5, Math.floor(ki));
        sp.style.transform = 'scaleY(' + seq[idx] + ')';
      });
      var dy = -0.25 * Math.max(0, k - 15);
      C.down.style.transform = 'translateY(' + dy.toFixed(2) + 'px)';
    } else {
      /* T13 persistent title, background hard-cuts while type holds */
      var bg = '#101826';
      if (k >= 48) bg = '#1B2A44';
      else if (k >= 32) bg = '#2D3E5C';
      else if (k >= 16) bg = '#212941';
      frameEl.style.background = bg;
      var ls2 = 0.01 + 0.18 * Math.pow(0.5, Math.min(k, 14)) + Math.max(0, k - 14) * 0.0012;
      C.title.style.letterSpacing = ls2.toFixed(4) + 'em';
      C.title.style.textIndent = ls2.toFixed(4) + 'em';
    }
  }

  function renderJingzui(shot, k) {
    if (shot === 0) {
      /* 02 tracking decelerate fly-in + accelerated exit */
      var offX = k < 20 ? 660 * Math.pow(0.60, k) : 0;
      var ls = k < 20 ? 0.22 * Math.pow(0.62, k) : 0;
      var exitY = k >= 33 ? Math.pow(k - 33, 1.8) * 5.5 : 0;
      J.a.style.letterSpacing = ls.toFixed(4) + 'em';
      J.a.style.transform = 'translate(-50%, -54%) translate(' + offX.toFixed(2) + 'px, ' + (-exitY).toFixed(2) + 'px)';
    } else if (shot === 1) {
      /* 05 hollow outline leads one frame, solid follows same trajectory */
      var ys = 600 * Math.pow(0.72, k);
      var yh = 600 * Math.pow(0.72, k + 1);
      J.bs.style.transform = 'translate(-50%, -54%) translateY(' + ys.toFixed(2) + 'px)';
      J.bh.style.transform = 'translate(-50%, -54%) translateY(' + yh.toFixed(2) + 'px)';
    } else {
      /* 15 word pops big, then drifts */
      var sc = k < 12 ? 1 - 0.45 * Math.pow(0.58, k) : 1;
      var dy = -Math.max(0, k - 14) * 0.8;
      J.c.style.transform = 'translate(-50%, -54%) translateY(' + dy.toFixed(2) + 'px) scale(' + sc.toFixed(4) + ')';
    }
  }

  function renderHuguang(shot, k) {
    /* HUD crosses: pop outward in shot A, stay put otherwise */
    var co = k < 12 && shot === 0 ? Math.pow(0.6, k) : 0;
    H.crosses.forEach(function (c, i) {
      var isLeft = (i === 0 || i === 2);
      c.style.transform = 'translateX(' + ((isLeft ? 114 : -71) * co).toFixed(2) + 'px)';
    });

    if (shot === 0) {
      /* R1 slide apart */
      var decay = 0.83 * Math.pow(0.73, k) + 0.17 * Math.pow(0.93, k);
      H.left.style.transform = 'translateX(' + (75 * decay).toFixed(2) + 'px)';
      H.right.style.transform = 'translateX(' + (-57 * decay).toFixed(2) + 'px)';
      H.sub.style.opacity = k >= 8 ? '1' : '0';
    } else if (shot === 1) {
      /* R11 block holds 2 frames, then becomes the word */
      H.dial.style.transform = 'rotate(' + (k * 0.3).toFixed(2) + 'deg)';
      H.words.style.transform = 'translateX(' + (-1.07 * k).toFixed(2) + 'px)';
      H.wordItems.forEach(function (w) {
        var s = w.start;
        var showBlk = (k === s - 2 || k === s - 1);
        var showTxt = k >= s;
        w.blk.style.display = showBlk ? 'block' : 'none';
        w.txt.style.visibility = showTxt ? 'visible' : 'hidden';
      });
    } else {
      /* R2 color change → scale up → teal band covers → collapse to a line */
      var title = H.cTitle, band = H.cBand, line = H.cLine, end = H.cEnd;
      band.style.display = 'none';
      line.style.display = 'none';
      end.style.display = 'none';
      if (k < 30) {
        title.style.display = 'block';
        title.style.color = '#DFDCD0';
        title.style.webkitTextStrokeColor = '#DFDCD0';
        title.style.transform = 'none';
      } else if (k === 30) {
        title.style.display = 'block';
        title.style.color = '#55696D';
        title.style.webkitTextStrokeColor = '#55696D';
        title.style.transform = 'none';
      } else if (k === 31) {
        title.style.display = 'block';
        title.style.color = '#5C9199';
        title.style.webkitTextStrokeColor = '#5C9199';
        title.style.transform = 'scale(1.28)';
      } else if (k === 32) {
        title.style.display = 'none';
        band.style.display = 'block';
        band.style.background = '#5C9199';
      } else {
        title.style.display = 'none';
        line.style.display = 'block';
        end.style.display = 'block';
      }
    }
  }

  var RENDERERS = [renderZhuoran, renderChaoxi, renderJingzui, renderHuguang];
  var state = {
    frame: 26,
    playing: !reduced,
    season: 0,
    shot: -1,
    section: 'hero'
  };

  function draw(force) {
    var n = ((Math.floor(state.frame) % TOTAL) + TOTAL) % TOTAL;
    var season = Math.floor(n / SEASON_LEN);
    var local = n - season * SEASON_LEN;
    var shot = Math.floor(local / SHOT_LEN);
    var k = local - shot * SHOT_LEN;

    showShot(SEASONS[season], shot);
    frames[SEASONS[season]].el.style.display = 'block';
    SEASONS.forEach(function (s, i) {
      if (i !== season) frames[s].el.style.display = 'none';
    });

    RENDERERS[season](shot, k);

    /* UI */
    var status = state.playing ? 'PLAYING ' : 'PAUSED ';
    if (season !== state.season || shot !== state.shot || force) {
      state.season = season;
      state.shot = shot;
      tabs.forEach(function (b, i) { b.classList.toggle('on', i === season); });
      if (state.section === 'hero') applyTheme(SEASONS[season], 'hero');
    }
    readout.textContent = status + pad2(season + 1) + ' / 04 · ' + pad3(local) + ' / 150F';
    state.lastN = n;
  }

  function pad2(n) { return n < 10 ? '0' + n : '' + n; }
  function pad3(n) { return n < 10 ? '00' + n : (n < 100 ? '0' + n : '' + n); }

  /* ------------------------------- reel controls --------------------------- */
  var tabs = Array.prototype.slice.call(document.querySelectorAll('#reelTabs button'));
  var readout = document.getElementById('reelReadout');
  var playBtn = document.getElementById('reelPlay');

  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      var s = parseInt(b.getAttribute('data-season'), 10);
      state.frame = s * SEASON_LEN + 20;
      draw(true);
    });
  });

  if (reduced) {
    state.frame = 30;
    playBtn.textContent = 'PLAY';
  }
  playBtn.addEventListener('click', function () {
    state.playing = !state.playing;
    playBtn.textContent = state.playing ? 'PAUSE' : 'PLAY';
    lastNow = 0;
    draw(true);
  });

  /* ---------------------------- theme + active nav ------------------------- */
  var THEME_FOR_SECTION = {
    hero: null,
    zhuoran: 'zhuoran',
    chaoxi: 'chaoxi',
    jingzui: 'jingzui',
    huguang: 'huguang',
    compare: 'zhuoran',
    install: 'huguang'
  };
  var navLinks = Array.prototype.slice.call(document.querySelectorAll('.topnav a'));
  function applyTheme(theme, section) {
    if (!theme) return;
    if (document.documentElement.getAttribute('data-theme') !== theme) {
      document.documentElement.setAttribute('data-theme', theme);
    }
    var activeKey = (section === 'hero') ? ('#/' + theme) : ('#' + section);
    navLinks.forEach(function (a) {
      var href = a.getAttribute('href') || '';
      var match = false;
      if (section === 'hero') match = (a.getAttribute('data-nav') === theme);
      else if (section === 'compare') match = (href === '#compare');
      else if (section === 'install') match = (href === '#install');
      else match = (a.getAttribute('data-nav') === theme);
      a.classList.toggle('on', !!match);
    });
  }

  var sectionIds = ['hero', 'zhuoran', 'chaoxi', 'jingzui', 'huguang', 'compare', 'install'];
  var sectionEls = sectionIds.map(function (id) { return document.getElementById(id); });
  function updateSection() {
    var probe = window.scrollY + 48 + window.innerHeight * 0.30;
    var current = 'hero';
    for (var i = 0; i < sectionEls.length; i++) {
      var el = sectionEls[i];
      if (!el) continue;
      var top = el.getBoundingClientRect().top + window.scrollY;
      if (top <= probe) current = sectionIds[i];
    }
    if (current !== state.section) {
      state.section = current;
      var theme = THEME_FOR_SECTION[current];
      if (current === 'hero') applyTheme(SEASONS[Math.floor((state.frame % TOTAL) / SEASON_LEN)], 'hero');
      else applyTheme(theme, current);
    }
  }
  window.addEventListener('scroll', updateSection, { passive: true });

  /* ------------------------------ poster in-view --------------------------- */
  var posters = Array.prototype.slice.call(document.querySelectorAll('[data-anim]'));
  if (window.IntersectionObserver) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) {
          en.target.classList.add('play');
          io.unobserve(en.target);
        }
      });
    }, { threshold: 0.18 });
    posters.forEach(function (p) { io.observe(p); });
  } else {
    posters.forEach(function (p) { p.classList.add('play'); });
  }

  /* -------------------------------- copy buttons --------------------------- */
  document.querySelectorAll('.copy').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var row = btn.closest('.prompt');
      var text = row ? row.querySelector('[data-prompt]').textContent.trim() : '';
      function done() {
        btn.textContent = 'COPIED';
        btn.classList.add('done');
        setTimeout(function () { btn.textContent = 'COPY'; btn.classList.remove('done'); }, 1400);
      }
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).then(done, fallback);
      } else {
        fallback();
      }
      function fallback() {
        var ta = document.createElement('textarea');
        ta.value = text;
        ta.setAttribute('readonly', '');
        ta.style.position = 'fixed'; ta.style.left = '-9999px';
        document.body.appendChild(ta);
        ta.select();
        try { document.execCommand('copy'); } catch (e) {}
        document.body.removeChild(ta);
        done();
      }
    });
  });

  /* --------------------------------- main loop ----------------------------- */
  var lastNow = 0;
  function tick(now) {
    if (!lastNow) lastNow = now;
    var dt = now - lastNow;
    lastNow = now;
    if (dt > 200) dt = 200; /* tab switch guard */
    if (state.playing) {
      state.frame = (state.frame + dt / FRAME_MS) % TOTAL;
      draw(false);
    }
    requestAnimationFrame(tick);
  }

  /* debug / QA hook */
  window.__ccReel = {
    jumpTo: function (season, local) {
      state.frame = (season * SEASON_LEN + (local || 0)) % TOTAL;
      draw(true);
    },
    pause: function () { state.playing = false; playBtn.textContent = 'PLAY'; draw(true); },
    play: function () { state.playing = true; playBtn.textContent = 'PAUSE'; lastNow = 0; draw(true); },
    get frame() { return state.frame; }
  };

  /* QA / deep-link params: ?s=1&f=30&pause=1&scroll=chaoxi */
  var params = new URLSearchParams(window.location.search);
  if (params.has('s')) {
    var qs = clamp(parseInt(params.get('s'), 10) || 0, 0, 3);
    var qf = clamp(parseInt(params.get('f'), 10) || 30, 0, 149);
    state.frame = qs * SEASON_LEN + qf;
  }
  if (params.get('pause') === '1') {
    state.playing = false;
    playBtn.textContent = 'PLAY';
  }
  var qScroll = params.get('scroll');
  if (qScroll) {
    state.scrollTarget = qScroll;
  }

  function boot() {
    fitAll();
    if (state.scrollTarget) {
      var target = document.getElementById(state.scrollTarget);
      if (target) {
        var htmlEl = document.documentElement;
        var prevBehavior = htmlEl.style.scrollBehavior;
        htmlEl.style.scrollBehavior = 'auto';
        window.scrollTo(0, target.getBoundingClientRect().top + window.scrollY);
        htmlEl.style.scrollBehavior = prevBehavior;
      }
    }
    draw(true);
    updateSection();
    requestAnimationFrame(tick);
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(function () { fitAll(); draw(true); });
    }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
