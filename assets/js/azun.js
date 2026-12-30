/* ==========================================================================
   AZUN — comportamento compartilhado (index, downloads, api)
   Progressivo: sem JS, sem GSAP ou com movimento reduzido, tudo fica visível.
   ========================================================================== */
(function () {
  'use strict';

  var doc = document;
  var root = doc.documentElement;
  root.classList.add('js');

  var WA_NUMBER = '5592988389730';
  var mqReduce = window.matchMedia('(prefers-reduced-motion: reduce)');
  var mqDesktop = window.matchMedia('(min-width: 1024px)');

  function $(sel, ctx) { return (ctx || doc).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || doc).querySelectorAll(sel)); }
  function waLink(text) { return 'https://wa.me/' + WA_NUMBER + '?text=' + encodeURIComponent(text); }
  function onMQ(mq, fn) { if (mq.addEventListener) mq.addEventListener('change', fn); else if (mq.addListener) mq.addListener(fn); }
  function icons() { try { if (window.lucide && window.lucide.createIcons) window.lucide.createIcons(); } catch (e) { /* ícones são decorativos */ } }

  /* ---------- Foco preso (menu e modais) ---------- */
  var FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]):not([type="hidden"]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
  function trapTab(e, box) {
    if (e.key !== 'Tab') return;
    var items = $$(FOCUSABLE, box).filter(function (el) { return el.offsetParent !== null || el === doc.activeElement; });
    if (!items.length) { e.preventDefault(); return; }
    var first = items[0], last = items[items.length - 1];
    if (e.shiftKey && (doc.activeElement === first || !box.contains(doc.activeElement))) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && (doc.activeElement === last || !box.contains(doc.activeElement))) { e.preventDefault(); first.focus(); }
  }

  /* ======================================================================
     1. Menu do celular (tela cheia, cor chapada)
     ====================================================================== */
  function initMenu() {
    var btn = $('#nav-toggle');
    var menu = $('#mobile-menu');
    if (!btn || !menu) return;
    var closeBtn = $('.mmenu__close', menu);
    var open = false;

    function setOpen(state, restoreFocus) {
      open = state;
      menu.hidden = !state;
      if ('inert' in menu) menu.inert = !state;
      btn.setAttribute('aria-expanded', String(state));
      btn.setAttribute('aria-label', state ? 'Fechar menu' : 'Abrir menu');
      root.classList.toggle('menu-open', state);
      if (state) {
        var first = $('a, button', menu);
        if (first) first.focus();
      } else if (restoreFocus) {
        btn.focus();
      }
    }
    setOpen(false, false);
    btn.addEventListener('click', function () { setOpen(!open, true); });
    if (closeBtn) closeBtn.addEventListener('click', function () { setOpen(false, true); });
    menu.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); setOpen(false, true); return; }
      trapTab(e, menu);
    });
    $$('a', menu).forEach(function (a) {
      a.addEventListener('click', function () { setOpen(false, false); });
    });
    onMQ(mqDesktop, function (e) { if (e.matches && open) setOpen(false, false); });
  }

  /* ======================================================================
     2. Trilho de rolagem do desktop (substitui a barra nativa só se funcionar)
     ====================================================================== */
  function initRail() {
    var acts = $$('[data-act]');
    if (!acts.length || !('requestAnimationFrame' in window)) return;
    var rail = null, thumb, track, pct, marks = [], raf = 0, active = false, ro = null;

    function metrics() {
      var max = Math.max(1, doc.documentElement.scrollHeight - window.innerHeight);
      return { max: max, y: Math.min(max, Math.max(0, window.scrollY)) };
    }
    function update() {
      raf = 0;
      if (!active) return;
      var m = metrics();
      var th = track.clientHeight;
      var viewRatio = window.innerHeight / doc.documentElement.scrollHeight;
      var h = Math.max(36, Math.round(th * Math.min(1, viewRatio)));
      var p = m.y / m.max;
      thumb.style.height = h + 'px';
      thumb.style.transform = 'translateY(' + Math.round((th - h) * p) + 'px)';
      var val = Math.round(p * 100);
      thumb.setAttribute('aria-valuenow', String(val));
      thumb.setAttribute('aria-valuetext', val + '% da página');
      pct.textContent = val + '%';
      var currentIdx = 0;
      marks.forEach(function (mk, i) {
        var top = mk.el.getBoundingClientRect().top + m.y;
        var r = Math.min(1, top / m.max);
        mk.node.style.top = (track.offsetTop + r * th) + 'px';
        if (top <= m.y + window.innerHeight * 0.4) currentIdx = i;
      });
      marks.forEach(function (mk, i) { mk.node.classList.toggle('is-current', i === currentIdx); });
    }
    function schedule() { if (!raf) raf = requestAnimationFrame(update); }
    function scrollToRatio(r) {
      var m = metrics();
      window.scrollTo({ top: r * m.max, behavior: mqReduce.matches ? 'auto' : 'auto' });
    }
    function build() {
      rail = doc.createElement('div');
      rail.className = 'scroll-rail';
      rail.innerHTML =
        '<div class="scroll-rail__label" aria-hidden="true">ROLE</div>' +
        '<div class="scroll-rail__track"></div>' +
        '<div class="scroll-rail__thumb" role="scrollbar" tabindex="0" aria-orientation="vertical" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0" aria-label="Posição na página" aria-controls="conteudo"></div>' +
        '<div class="scroll-rail__pct" aria-hidden="true">0%</div>';
      track = $('.scroll-rail__track', rail);
      thumb = $('.scroll-rail__thumb', rail);
      pct = $('.scroll-rail__pct', rail);
      acts.forEach(function (el) {
        var n = doc.createElement('div');
        n.className = 'scroll-rail__mark';
        n.setAttribute('aria-hidden', 'true');
        var s = doc.createElement('span');
        s.textContent = el.getAttribute('data-act');
        n.appendChild(s);
        rail.appendChild(n);
        marks.push({ el: el, node: n });
      });
      track.addEventListener('click', function (e) {
        var rect = track.getBoundingClientRect();
        scrollToRatio((e.clientY - rect.top) / rect.height);
      });
      var dragging = false, startY = 0, startScroll = 0;
      thumb.addEventListener('pointerdown', function (e) {
        dragging = true; startY = e.clientY; startScroll = window.scrollY;
        thumb.classList.add('is-dragging');
        try { thumb.setPointerCapture(e.pointerId); } catch (err) { /* ok */ }
        e.preventDefault();
      });
      thumb.addEventListener('pointermove', function (e) {
        if (!dragging) return;
        var m = metrics();
        var free = Math.max(1, track.clientHeight - thumb.offsetHeight);
        window.scrollTo(0, startScroll + (e.clientY - startY) * (m.max / free));
      });
      function endDrag() { dragging = false; thumb.classList.remove('is-dragging'); }
      thumb.addEventListener('pointerup', endDrag);
      thumb.addEventListener('pointercancel', endDrag);
      thumb.addEventListener('keydown', function (e) {
        var m = metrics(), step = 80, page = window.innerHeight * 0.9, y = null;
        switch (e.key) {
          case 'ArrowDown': y = m.y + step; break;
          case 'ArrowUp': y = m.y - step; break;
          case 'PageDown': y = m.y + page; break;
          case 'PageUp': y = m.y - page; break;
          case 'Home': y = 0; break;
          case 'End': y = m.max; break;
        }
        if (y !== null) { e.preventDefault(); window.scrollTo(0, y); }
      });
      doc.body.appendChild(rail);
    }
    function enable() {
      try {
        if (!rail) build();
        active = true;
        root.classList.add('rail-ready');
        update();
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule);
        if ('ResizeObserver' in window) { ro = new ResizeObserver(schedule); ro.observe(doc.body); }
        if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(schedule);
      } catch (err) { disable(); }
    }
    function disable() {
      active = false;
      root.classList.remove('rail-ready');
      window.removeEventListener('scroll', schedule);
      window.removeEventListener('resize', schedule);
      if (ro) { ro.disconnect(); ro = null; }
    }
    if (mqDesktop.matches) enable();
    onMQ(mqDesktop, function (e) { if (e.matches) enable(); else disable(); });
  }

  /* ======================================================================
     3. Movimento (GSAP + ScrollTrigger), sempre de mão única e com vigia
     ====================================================================== */
  var motion = { ready: false, ctx: null };
  function revealTargets() { return $$('[data-reveal], [data-reveal] > *, .kin-word, [data-stagger] > *'); }
  function forceVisible() {
    if (window.gsap) { try { window.gsap.set(revealTargets(), { clearProps: 'opacity,transform,visibility' }); } catch (e) { /* segue */ } }
    revealTargets().forEach(function (el) { el.style.opacity = ''; el.style.transform = ''; el.style.visibility = ''; });
  }
  function killMotion() {
    if (motion.ctx) { try { motion.ctx.revert(); } catch (e) { /* segue */ } motion.ctx = null; }
    if (window.ScrollTrigger) { window.ScrollTrigger.getAll().forEach(function (t) { t.kill(); }); }
    forceVisible();
  }

  function splitWords(el) {
    if (el.getAttribute('data-split') === 'done') return;
    var walker = doc.createTreeWalker(el, NodeFilter.SHOW_TEXT, null);
    var nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    nodes.forEach(function (t) {
      if (!t.nodeValue.trim()) return;
      var frag = doc.createDocumentFragment();
      t.nodeValue.split(/(\s+)/).forEach(function (part) {
        if (!part) return;
        if (/^\s+$/.test(part)) { frag.appendChild(doc.createTextNode(part)); return; }
        var mask = doc.createElement('span'); mask.className = 'kin-mask';
        var w = doc.createElement('span'); w.className = 'kin-word'; w.textContent = part;
        mask.appendChild(w); frag.appendChild(mask);
      });
      t.parentNode.replaceChild(frag, t);
    });
    el.setAttribute('data-split', 'done');
  }

  function initMotion() {
    if (mqReduce.matches || !window.gsap || !window.ScrollTrigger) { forceVisible(); motion.ready = true; return; }
    var gsap = window.gsap, ST = window.ScrollTrigger;
    gsap.registerPlugin(ST);
    var CLR = 'transform,translate,rotate,scale,opacity';
    var once = function (trigger, start) { return { trigger: trigger, start: start || 'top 86%', once: true }; };

    motion.ctx = gsap.context(function () {
      /* 3.1 Chegada do hero: carimbo cai, palavras sobem da máscara, CTA estala, selos giram, arara pula */
      var hero = $('[data-hero]');
      if (hero) {
        var title = $('[data-kinetic]', hero);
        if (title) splitWords(title);
        var tl = gsap.timeline({ defaults: { ease: 'power3.out' } });
        var stamp = $$('[data-hero-stamp] > *', hero);
        if (stamp.length) tl.from(stamp, { clearProps: CLR, y: -40, rotation: -6, opacity: 0, duration: .5, stagger: .08, ease: 'back.out(2)' });
        if (title) tl.from($$('.kin-word', title), { clearProps: CLR, yPercent: 105, duration: .7, stagger: .055 }, '-=.2');
        var sub = $('[data-hero-sub]', hero);
        if (sub) tl.from(sub, { clearProps: CLR, x: -30, opacity: 0, duration: .5 }, '-=.35');
        var cta = $$('[data-hero-cta] > *', hero);
        if (cta.length) tl.from(cta, { clearProps: CLR, scale: .8, opacity: 0, duration: .45, stagger: .08, ease: 'back.out(2.4)' }, '-=.25');
        var art = $('[data-hero-art]', hero);
        if (art) tl.from(art, { clearProps: CLR, rotation: 10, y: 60, opacity: 0, duration: .8, ease: 'power4.out' }, '-=.6');
        var bird = $('[data-hero-bird]', hero);
        if (bird) tl.from(bird, { clearProps: CLR, y: -120, rotation: -40, opacity: 0, duration: .9, ease: 'bounce.out' }, '-=.4');
        var seals = $$('[data-hero-seals] > *', hero);
        if (seals.length) tl.from(seals, { clearProps: CLR, y: 40, rotation: function (i) { return i % 2 ? 14 : -14; }, opacity: 0, duration: .55, stagger: .07, ease: 'back.out(1.8)' }, '-=.6');
      }

      /* 3.2 Orientação das seções: títulos entram de lado, rótulos caem */
      $$('[data-reveal="title"]').forEach(function (el) {
        var fromRight = el.closest('.sec-head--right');
        gsap.from(el, { clearProps: CLR, x: fromRight ? 60 : -60, opacity: 0, duration: .7, ease: 'power3.out', scrollTrigger: once(el) });
      });
      $$('[data-reveal="label"]').forEach(function (el) {
        gsap.from(el, { clearProps: CLR, y: -18, rotation: -4, opacity: 0, duration: .45, ease: 'back.out(2)', scrollTrigger: once(el, 'top 90%') });
      });
      $$('[data-reveal="up"]').forEach(function (el) {
        gsap.from(el, { clearProps: CLR, y: 26, opacity: 0, duration: .6, ease: 'power2.out', scrollTrigger: once(el) });
      });

      /* 3.3 Coleções: cartões caem como cartazes colados, um de cada vez */
      $$('[data-stagger]').forEach(function (group) {
        var kind = group.getAttribute('data-stagger');
        var items = Array.prototype.slice.call(group.children);
        var from = kind === 'tilt'
          ? { y: 50, rotation: function (i) { return i % 2 ? 5 : -5; }, opacity: 0 }
          : kind === 'side'
            ? { x: -40, opacity: 0 }
            : { y: 34, opacity: 0 };
        from.duration = .6; from.stagger = .09; from.ease = 'power3.out'; from.clearProps = CLR;
        from.scrollTrigger = once(group, 'top 84%');
        gsap.from(items, from);
      });

      /* 3.4 O dia da loja: linha amarela acompanha a rolagem (decorativa) e o relógio anda */
      var day = $('[data-day]');
      if (day) {
        var clk = $('[data-clock]');
        if (clk) {
          gsap.set($('.clock__hand--h', clk), { rotation: 210, svgOrigin: '100 100' });
          gsap.set($('.clock__hand--m', clk), { rotation: 2520, svgOrigin: '100 100' });
        }
        var fill = $('.stops__fill', day);
        if (fill) {
          gsap.fromTo(fill, { scaleY: 0 }, { scaleY: 1, ease: 'none', scrollTrigger: { trigger: $('.stops', day), start: 'top 60%', end: 'bottom 60%', scrub: .4 } });
        }
        $$('.stop', day).forEach(function (stop) {
          var card = $('.stop__card', stop);
          gsap.from(card, { clearProps: CLR, x: 70, opacity: 0, duration: .6, ease: 'power3.out', scrollTrigger: once(stop, 'top 82%') });
          ST.create({ trigger: stop, start: 'top 55%', end: 'bottom 55%', onToggle: function (self) { if (self.isActive) setClock(stop); } });
        });
      }

      /* 3.5 Batida final: letras do rodapé caem uma a uma */
      var word = $('[data-footer-word]');
      if (word) {
        gsap.from($$('span', word), { clearProps: CLR, yPercent: 110, rotation: function (i) { return (i - 1.5) * 6; }, duration: .8, stagger: .08, ease: 'back.out(1.6)', scrollTrigger: once(word, 'top 95%') });
      }
      var finalT = $('[data-final]');
      if (finalT) {
        gsap.from(finalT, { clearProps: CLR, scale: .86, rotation: -2, opacity: 0, duration: .8, ease: 'elastic.out(1, .7)', scrollTrigger: once(finalT, 'top 85%') });
      }
    });

    ST.refresh();
    motion.ready = true;
  }

  /* Relógio do "dia da loja" (decorativo; cada parada tem a hora escrita no texto) */
  function setClock(stop) {
    var clock = $('[data-clock]');
    if (!clock || !stop) return;
    var t = (stop.getAttribute('data-time') || '07:00').split(':');
    var h = parseInt(t[0], 10) || 0, m = parseInt(t[1], 10) || 0;
    var total = h * 60 + m;
    var hh = $('.clock__hand--h', clock), mh = $('.clock__hand--m', clock);
    var readout = $('[data-clock-readout]'), name = $('[data-clock-name]');
    if (window.gsap && motion.ctx && !mqReduce.matches) {
      /* ângulos acumulados: o ponteiro dos minutos dá as voltas do intervalo */
      window.gsap.to(hh, { rotation: total * 0.5, svgOrigin: '100 100', duration: .7, ease: 'power2.inOut' });
      window.gsap.to(mh, { rotation: total * 6, svgOrigin: '100 100', duration: .7, ease: 'power2.inOut' });
    } else {
      hh.setAttribute('transform', 'rotate(' + ((total * 0.5) % 360) + ' 100 100)');
      mh.setAttribute('transform', 'rotate(' + ((m * 6) % 360) + ' 100 100)');
    }
    if (readout) readout.textContent = stop.getAttribute('data-time');
    if (name) name.textContent = stop.getAttribute('data-name') || '';
    var col = $('.day__clockcol');
    if (col) col.classList.toggle('is-alert', stop.classList.contains('stop--alert'));
  }
  function initClockFallback() {
    /* Sem GSAP: o relógio ainda acompanha as paradas com IntersectionObserver */
    if ((window.gsap && window.ScrollTrigger && !mqReduce.matches) || !('IntersectionObserver' in window)) return;
    var stops = $$('[data-day] .stop');
    if (!stops.length) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) setClock(en.target); });
    }, { rootMargin: '-45% 0px -50% 0px' });
    stops.forEach(function (s) { io.observe(s); });
  }

  /* Profundidade do hero: camadas seguem o ponteiro (só desktop com mouse) */
  function initDepth() {
    var hero = $('[data-hero]');
    if (!hero || mqReduce.matches || !window.matchMedia('(pointer: fine)').matches) return;
    var layers = $$('[data-depth]', hero);
    if (!layers.length) return;
    var raf = 0, px = 0, py = 0;
    function apply() {
      raf = 0;
      layers.forEach(function (l) {
        var d = parseFloat(l.getAttribute('data-depth')) || 10;
        l.style.translate = (px * d).toFixed(1) + 'px ' + (py * d).toFixed(1) + 'px';
      });
    }
    hero.addEventListener('pointermove', function (e) {
      var r = hero.getBoundingClientRect();
      px = (e.clientX - r.left) / r.width - .5; py = (e.clientY - r.top) / r.height - .5;
      if (!raf) raf = requestAnimationFrame(apply);
    }, { passive: true });
    hero.addEventListener('pointerleave', function () { px = 0; py = 0; if (!raf) raf = requestAnimationFrame(apply); });
  }

  /* Contadores: o número final já está no HTML; só anima quando há movimento */
  function initCounters() {
    var els = $$('[data-counter]');
    if (!els.length || mqReduce.matches || !('IntersectionObserver' in window)) return;
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        var el = en.target, end = parseFloat(el.getAttribute('data-counter')) || 0;
        var suffix = el.getAttribute('data-suffix') || '';
        var t0 = performance.now(), dur = 1100;
        (function step(now) {
          var p = Math.min(1, (now - t0) / dur);
          var v = Math.round(end * (1 - Math.pow(1 - p, 3)));
          el.textContent = v + suffix;
          if (p < 1) requestAnimationFrame(step); else el.textContent = el.getAttribute('data-final') || (end + suffix);
        })(t0);
      });
    }, { threshold: .6 });
    els.forEach(function (el) { el.setAttribute('data-final', el.textContent); io.observe(el); });
  }

  /* ======================================================================
     4. Abas "para quem" (sem JS, as três trilhas aparecem em sequência)
     ====================================================================== */
  function initTabs() {
    $$('[data-tabs]').forEach(function (box) {
      var tabs = $$('[role="tab"]', box);
      var panels = $$('[role="tabpanel"]', box);
      if (!tabs.length) return;
      box.classList.add('is-tabs');
      function select(i, focus) {
        tabs.forEach(function (t, j) {
          var on = i === j;
          t.setAttribute('aria-selected', String(on));
          t.tabIndex = on ? 0 : -1;
          panels[j].hidden = !on;
        });
        if (focus) tabs[i].focus();
      }
      tabs.forEach(function (t, i) {
        t.addEventListener('click', function () { select(i, false); });
        t.addEventListener('keydown', function (e) {
          var n = null;
          if (e.key === 'ArrowRight') n = (i + 1) % tabs.length;
          if (e.key === 'ArrowLeft') n = (i - 1 + tabs.length) % tabs.length;
          if (e.key === 'Home') n = 0;
          if (e.key === 'End') n = tabs.length - 1;
          if (n !== null) { e.preventDefault(); select(n, true); }
        });
      });
      select(0, false);
    });
  }

  /* ======================================================================
     5. Modal genérico (Esc, clique fora, foco preso, rola só o modal)
     ====================================================================== */
  function makeModal(el) {
    var lastFocus = null;
    var box = $('.modal__box', el);
    function close() {
      el.hidden = true;
      root.classList.remove('modal-open');
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    function open(focusSel) {
      lastFocus = doc.activeElement;
      el.hidden = false;
      root.classList.add('modal-open');
      var f = (focusSel && $(focusSel, el)) || $(FOCUSABLE, box);
      if (f) setTimeout(function () { f.focus(); }, 30);
    }
    el.addEventListener('click', function (e) { if (e.target === el) close(); });
    $$('[data-close]', el).forEach(function (b) { b.addEventListener('click', close); });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { e.preventDefault(); close(); return; }
      trapTab(e, box);
    });
    return { open: open, close: close, el: el };
  }

  /* ======================================================================
     6. Contato: modal do consultor → POST /api/contato → WhatsApp
     ====================================================================== */
  var contact = null;
  function initContact() {
    var el = $('#contato-modal');
    if (!el) return;
    contact = makeModal(el);
    var form = $('#contato-form', el);
    var stepForm = $('[data-step="form"]', el);
    var stepOk = $('[data-step="ok"]', el);
    var stepErr = $('[data-step="erro"]', el);
    var errBox = $('#contato-erro', el);
    var submit = $('button[type="submit"]', form);

    function reset(plano, msg) {
      stepForm.hidden = false; stepOk.hidden = true; stepErr.hidden = true;
      errBox.textContent = '';
      $$('[aria-invalid]', form).forEach(function (f) { f.removeAttribute('aria-invalid'); });
      if (msg) form.elements.mensagem.value = msg;
      else if (plano) form.elements.mensagem.value = 'Tenho interesse no plano ' + plano + '.';
    }
    function openContact(plano, msg) {
      reset(plano, msg);
      contact.open('#c-nome');
    }
    window.azunOpenContact = openContact;

    $$('[data-contact]').forEach(function (b) {
      b.addEventListener('click', function (e) {
        e.preventDefault();
        openContact(b.getAttribute('data-contact') || '', b.getAttribute('data-contact-msg') || '');
      });
    });
    doc.addEventListener('click', function (e) {
      var b = e.target.closest && e.target.closest('[data-contact-dyn]');
      if (!b) return;
      e.preventDefault();
      openContact(b.getAttribute('data-contact-dyn') || '');
    });

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var f = form.elements;
      var data = {
        nome: f.nome.value.trim(),
        telefone: f.telefone.value.trim(),
        empresa: f.empresa.value.trim(),
        segmento: f.segmento.value,
        email: f.email.value.trim(),
        mensagem: f.mensagem.value.trim()
      };
      var caixas = f.caixas ? f.caixas.value : '';
      var bad = [];
      if (!data.nome) bad.push(f.nome);
      if (data.telefone.replace(/\D/g, '').length < 10) bad.push(f.telefone);
      if (!data.empresa) bad.push(f.empresa);
      if (!data.segmento) bad.push(f.segmento);
      if (data.email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) bad.push(f.email);
      $$('[aria-invalid]', form).forEach(function (x) { x.removeAttribute('aria-invalid'); });
      if (bad.length) {
        bad.forEach(function (x) { x.setAttribute('aria-invalid', 'true'); });
        errBox.textContent = 'Confira os campos marcados: nome, WhatsApp com DDD, nome da loja e tipo de loja.';
        bad[0].focus();
        return;
      }
      if (caixas) data.mensagem = ('Caixas: ' + caixas + '. ' + data.mensagem).trim();

      var waText = 'Olá! Vim pelo site da Azun.' +
        '\nNome: ' + data.nome +
        '\nLoja: ' + data.empresa +
        '\nTipo de loja: ' + data.segmento +
        (data.email ? '\nE-mail: ' + data.email : '') +
        (data.mensagem ? '\nMensagem: ' + data.mensagem : '');
      var href = waLink(waText);

      submit.disabled = true;
      var oldLabel = submit.textContent;
      submit.textContent = 'Enviando...';

      fetch('/api/contato', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      }).then(function (r) {
        return r.json().catch(function () { return {}; }).then(function (j) { return { ok: r.ok && j.success !== false }; });
      }).catch(function () { return { ok: false }; }).then(function (res) {
        submit.disabled = false;
        submit.textContent = oldLabel;
        stepForm.hidden = true;
        var step = res.ok ? stepOk : stepErr;
        step.hidden = false;
        var link = $('[data-wa-result]', step);
        link.href = href;
        link.focus();
        if (res.ok) form.reset();
      });
    });
  }

  /* ======================================================================
     7. Planos dinâmicos: /api/planos com catálogo de reserva
     ====================================================================== */
  var FALLBACK_PLANOS = [
    { nome: 'Business', preco_mensal: 69.99, limite_produtos: 800, limite_usuarios: 6, limite_caixas: 2, destaque: 1, ativo: 1, descricao: '' },
    { nome: 'Premium', preco_mensal: 149.00, limite_produtos: 2000, limite_usuarios: 15, limite_caixas: 5, destaque: 0, ativo: 1, descricao: '' }
  ];
  var PLAN_COPY = {
    business: {
      frase: 'Para a loja com até 2 caixas que precisa de nota, estoque e financeiro.',
      flag: 'Recomendado para a maioria das lojas',
      extras: ['NFC-e e NF-e sem limite de notas', 'Impressora térmica e balança Toledo', 'Estoque e financeiro com DRE', 'Suporte pelo WhatsApp'],
      usuarios: 'com permissões'
    },
    premium: {
      label: 'Para restaurante e loja com vários caixas',
      frase: 'Mesas, comandas, delivery e iFood, com até 5 caixas.',
      extras: ['Mesas e comandas (Azun Comanda e Azun Gestor)', 'Delivery com motoboy (Azun Entregador) e iFood', 'WhatsApp integrado', 'Tudo do Business'],
      usuarios: 'com registro de quem fez o quê'
    }
  };
  var DISCOUNT = 0.15;
  var fmt = function (n) { return n.toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 }); };
  var fmtInt = function (n) { return Number(n).toLocaleString('pt-BR'); };
  var truthy = function (v) { return v === true || v === 1 || v === '1' || v === 'true'; };

  function initPlans() {
    var grid = $('#planos-grid');
    if (!grid) return;
    var cycle = 'mensal';
    var planos = FALLBACK_PLANOS;
    var toggles = $$('[data-billing]');

    function el(tag, cls, text) {
      var n = doc.createElement(tag);
      if (cls) n.className = cls;
      if (text != null) n.textContent = text;
      return n;
    }
    function card(p) {
      var key = String(p.nome || '').trim().toLowerCase();
      var copy = PLAN_COPY[key] || {};
      var featured = truthy(p.destaque);
      var mensal = parseFloat(p.preco_mensal) || 0;
      var anualMes = Math.round(mensal * (1 - DISCOUNT) * 100) / 100;
      var economia = Math.round((mensal - anualMes) * 12 * 100) / 100;

      var art = el('article', 'plan' + (featured ? ' plan--featured' : ''));
      art.setAttribute('aria-label', 'Plano ' + p.nome);
      if (featured) {
        var flag = el('div', 'plan__flag');
        flag.appendChild(el('span', null, copy.flag || 'Recomendado'));
        art.appendChild(flag);
      }
      if (copy.label) art.appendChild(el('p', 'meta', copy.label));
      art.appendChild(el('h3', 'plan__name', p.nome));
      art.appendChild(el('p', 'plan__desc', copy.frase || p.descricao || ''));

      var price = el('div', 'plan__price');
      if (mensal > 0) {
        price.appendChild(el('span', 'plan__cur', 'R$'));
        price.appendChild(el('span', 'plan__val', fmt(cycle === 'anual' ? anualMes : mensal)));
        price.appendChild(el('span', 'plan__per', '/mês'));
      } else {
        price.appendChild(el('span', 'plan__val', 'Grátis'));
      }
      art.appendChild(price);

      var sub = el('p', 'plan__sub');
      if (mensal > 0 && cycle === 'anual') {
        sub.appendChild(doc.createTextNode('Cobrado por ano. '));
        sub.appendChild(el('span', 'plan__save', 'Economize R$ ' + fmt(economia) + ' por ano'));
      } else if (mensal > 0 && featured) {
        sub.textContent = 'Cerca de R$ ' + fmt(Math.floor(mensal / 30 * 100) / 100) + ' por dia.';
      } else {
        sub.textContent = mensal > 0 ? 'Mensal, sem fidelidade.' : '';
      }
      art.appendChild(sub);

      var ul = el('ul', 'checks');
      ul.appendChild(el('li', null, 'Até ' + fmtInt(p.limite_produtos) + ' produtos'));
      ul.appendChild(el('li', null, 'Até ' + fmtInt(p.limite_usuarios) + ' ' + (Number(p.limite_usuarios) === 1 ? 'usuário' : 'usuários') + (copy.usuarios ? ' ' + copy.usuarios : '')));
      ul.appendChild(el('li', null, 'Até ' + fmtInt(p.limite_caixas) + ' ' + (Number(p.limite_caixas) === 1 ? 'caixa' : 'caixas')));
      (copy.extras || []).forEach(function (x) { ul.appendChild(el('li', null, x)); });
      art.appendChild(ul);

      var ctaBox = el('div', 'plan__cta');
      var a = el('a', 'btn btn--lg btn--block ' + (featured ? 'btn--ink' : 'btn--olho'), 'Quero o ' + p.nome);
      a.href = waLink('Olá! Tenho interesse no plano ' + p.nome + '.');
      a.setAttribute('data-contact-dyn', p.nome);
      ctaBox.appendChild(a);
      ctaBox.appendChild(el('small', null, 'Sem fidelidade.'));
      art.appendChild(ctaBox);
      return art;
    }
    function render() {
      var list = planos.filter(function (p) { return truthy(p.ativo); });
      if (!list.length) list = FALLBACK_PLANOS;
      list = list.slice().sort(function (a, b) {
        var fa = truthy(a.destaque) ? 0 : 1, fb = truthy(b.destaque) ? 0 : 1;
        if (fa !== fb) return fa - fb;
        return (parseFloat(a.preco_mensal) || 0) - (parseFloat(b.preco_mensal) || 0);
      });
      grid.textContent = '';
      list.forEach(function (p) { grid.appendChild(card(p)); });
      grid.setAttribute('data-count', String(list.length));
      grid.setAttribute('aria-busy', 'false');
    }
    toggles.forEach(function (b) {
      b.addEventListener('click', function () {
        cycle = b.getAttribute('data-billing');
        toggles.forEach(function (t) { t.setAttribute('aria-pressed', String(t === b)); });
        render();
        var live = $('#planos-status');
        if (live) live.textContent = cycle === 'anual' ? 'Mostrando preços do plano anual, com 15% de desconto.' : 'Mostrando preços mensais.';
      });
    });
    render();
    var ctrl = 'AbortController' in window ? new AbortController() : null;
    var timer = setTimeout(function () { if (ctrl) ctrl.abort(); }, 6000);
    fetch('/api/planos', { headers: { Accept: 'application/json' }, signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
      .then(function (data) {
        clearTimeout(timer);
        if (data && data.success && Array.isArray(data.planos) && data.planos.some(function (p) { return truthy(p.ativo); })) {
          planos = data.planos;
          render();
        }
      })
      .catch(function () { clearTimeout(timer); /* fica com o catálogo de reserva */ });
  }

  /* ======================================================================
     8. QR Code dos APKs (downloads)
     ====================================================================== */
  function initQr() {
    var el = $('#qr-modal');
    if (!el) return;
    var modal = makeModal(el);
    var box = $('#qrcode', el), urlText = $('#qr-url', el), title = $('#qr-title', el), appName = $('#qr-app', el);
    function draw(url, tries) {
      box.textContent = '';
      if (window.QRCode) {
        try {
          new window.QRCode(box, { text: url, width: 180, height: 180, colorDark: '#0d1424', colorLight: '#ffffff', correctLevel: window.QRCode.CorrectLevel.M });
          box.setAttribute('aria-label', 'QR Code para ' + url);
          return;
        } catch (e) { /* cai no aviso */ }
      }
      if (tries < 20) { box.textContent = 'Gerando o código...'; setTimeout(function () { draw(url, tries + 1); }, 250); }
      else box.textContent = 'Não foi possível gerar o QR Code. Use o link abaixo.';
    }
    window.openQrModal = function (arquivo, nome) {
      var file = arquivo || 'AzunComanda.apk';
      var url = window.location.origin + '/downloads/' + file;
      var label = nome || 'app Android';
      title.textContent = 'Baixar no celular';
      appName.textContent = label;
      urlText.textContent = url;
      urlText.href = url;
      draw(url, 0);
      modal.open('[data-close]');
    };
    window.closeQrModal = modal.close;
    $$('[data-qr]').forEach(function (b) {
      b.addEventListener('click', function () { window.openQrModal(b.getAttribute('data-qr'), b.getAttribute('data-qr-name')); });
    });
  }

  /* ======================================================================
     9. API: barra lateral com seção ativa, menu no celular, botão copiar
     ====================================================================== */
  function initApi() {
    var side = $('.api-side');
    if (!side) return;
    var toggle = $('.api-side__toggle', side), list = $('.api-side__list', side);
    if (toggle && list) {
      toggle.addEventListener('click', function () {
        var open = !list.classList.contains('is-open');
        list.classList.toggle('is-open', open);
        toggle.setAttribute('aria-expanded', String(open));
      });
      $$('a', list).forEach(function (a) {
        a.addEventListener('click', function () {
          if (!mqDesktop.matches) { list.classList.remove('is-open'); toggle.setAttribute('aria-expanded', 'false'); }
        });
      });
    }
    /* Busca: filtra os cartões de endpoint e os links da lateral */
    var search = $('#api-search'), empty = $('#api-search-empty');
    if (search) {
      search.addEventListener('input', function () {
        var term = search.value.toLowerCase().trim(), shown = 0;
        $$('.api-card').forEach(function (card) {
          var ok = !term || card.textContent.toLowerCase().indexOf(term) !== -1;
          card.hidden = !ok;
          if (ok) shown++;
        });
        $$('.sidebar-link', side).forEach(function (a) {
          var id = a.getAttribute('href').slice(1);
          var t = doc.getElementById(id);
          a.hidden = !!(term && t && t.classList.contains('api-card') && t.hidden);
        });
        if (empty) empty.textContent = term && !shown ? 'Nenhum endpoint com "' + search.value.trim() + '".' : '';
      });
    }

    var links = $$('.sidebar-link', side);
    var map = {};
    links.forEach(function (a) { map[a.getAttribute('href').slice(1)] = a; });
    var targets = Object.keys(map).map(function (id) { return doc.getElementById(id); }).filter(Boolean);
    var sections = $$('section[id]').filter(function (s) { return !map[s.id]; });
    var raf = 0;
    function mark() {
      raf = 0;
      /* linha de leitura a ~1/3 da tela: as seções têm scroll-margin grande, então
         uma linha logo abaixo do cabeçalho ficava acima do título recém-aberto */
      var line = Math.max((parseInt(getComputedStyle(root).getPropertyValue('--header-h'), 10) || 68) + 40, window.innerHeight * 0.33);
      var current = null, best = -Infinity;
      /* As seções também contam: ao entrar numa seção nova, marca o primeiro endpoint dela,
         e não o último da seção anterior */
      targets.concat(sections).forEach(function (t) {
        var top = t.getBoundingClientRect().top;
        if (top - line <= 0 && top > best) { best = top; current = t.id; }
      });
      if (current && !map[current]) {
        var sec = doc.getElementById(current);
        var first = targets.filter(function (t) { return sec.contains(t); })[0];
        current = first ? first.id : null;
      }
      if (!current && targets.length) current = targets[0].id;
      links.forEach(function (a) {
        var on = a.getAttribute('href') === '#' + current;
        a.classList.toggle('active', on);
        if (on) a.setAttribute('aria-current', 'location'); else a.removeAttribute('aria-current');
      });
      var act = map[current];
      if (act && mqDesktop.matches) {
        var sr = side.getBoundingClientRect(), ar = act.getBoundingClientRect();
        if (ar.top < sr.top + 20 || ar.bottom > sr.bottom - 20) side.scrollTop += (ar.top - sr.top) - sr.height / 2;
      }
    }
    window.addEventListener('scroll', function () { if (!raf) raf = requestAnimationFrame(mark); }, { passive: true });
    mark();

    $$('.code-block').forEach(function (block) {
      var pre = $('pre', block);
      if (!pre) return;
      var b = doc.createElement('button');
      b.type = 'button';
      b.className = 'copy-btn';
      b.setAttribute('aria-label', 'Copiar código');
      b.textContent = 'Copiar';
      b.addEventListener('click', function () {
        var text = pre.textContent;
        var done = function () {
          b.textContent = 'Copiado';
          b.classList.add('is-done');
          setTimeout(function () { b.textContent = 'Copiar'; b.classList.remove('is-done'); }, 1600);
        };
        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(done, function () { legacyCopy(text); done(); });
        } else { legacyCopy(text); done(); }
      });
      block.appendChild(b);
    });
    function legacyCopy(text) {
      var ta = doc.createElement('textarea');
      ta.value = text; ta.setAttribute('readonly', ''); ta.style.position = 'fixed'; ta.style.opacity = '0';
      doc.body.appendChild(ta); ta.select();
      try { doc.execCommand('copy'); } catch (e) { /* sem cópia */ }
      doc.body.removeChild(ta);
    }
  }

  /* ======================================================================
     Arranque
     ====================================================================== */
  function boot() {
    icons();
    initMenu();
    initTabs();
    initContact();
    initPlans();
    initQr();
    initApi();
    initRail();
    initCounters();
    initDepth();
    initClockFallback();
  }
  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', boot); else boot();

  /* Movimento só depois do load (GSAP vem por CDN com defer) */
  function startMotion() {
    try { initMotion(); } catch (e) { killMotion(); motion.ready = true; }
    icons();
  }
  if (doc.readyState === 'complete') startMotion(); else window.addEventListener('load', startMotion);

  /* Vigia: se algo travar, tudo volta a aparecer */
  setTimeout(function () { if (!motion.ready) forceVisible(); }, 3500);
  window.addEventListener('beforeprint', forceVisible);
  onMQ(mqReduce, function (e) { if (e.matches) killMotion(); });
})();
