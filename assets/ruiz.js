(() => {
  const d = document;
  const $ = (s, c = d) => c.querySelector(s);
  const $$ = (s, c = d) => [...c.querySelectorAll(s)];
  const root = d.documentElement;
  const body = d.body;

  const isMotionAllowed = () =>
    root.classList.contains('motion') &&
    body.dataset.scrollAnimations !== 'false' &&
    !window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const isSmoothAllowed = () =>
    isMotionAllowed() && body.dataset.smoothScroll !== 'false';

  const BLANK_GIF = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  let lenis = null;
  let globalScrollBound = false;
  let docEscBound = false;
  let resizeBound = false;
  let projectModalBound = false;
  let activeModalRelease = null;

  function lockScroll(locked) {
    root.classList.toggle('rd-scroll-locked', locked);
    body.style.overflow = locked ? 'hidden' : '';
    if (lenis) {
      if (locked) lenis.stop();
      else lenis.start();
    }
  }

  function focusEl(el, preventScroll = false) {
    if (!el || typeof el.focus !== 'function') return;
    try {
      el.focus(preventScroll ? { preventScroll: true } : undefined);
    } catch {
      el.focus();
    }
  }

  function captureFocused(fallback = null) {
    const active = d.activeElement;
    if (active && active !== body && active !== root) return active;
    return fallback;
  }

  function anyOverlayOpen() {
    const drawer = $('#mobile-drawer');
    const cart = $('#cart-drawer');
    const modal = $('#rd-project-modal');
    return Boolean(
      (drawer && !drawer.hidden) ||
      (cart && !cart.hidden) ||
      (modal && !modal.hidden)
    );
  }

  function goTo(target, opts = {}) {
    if (lenis) {
      lenis.scrollTo(target, opts);
      return;
    }
    const behavior = isMotionAllowed() ? 'smooth' : 'auto';
    if (typeof target === 'number') {
      window.scrollTo({ top: target, behavior });
      return;
    }
    if (target) {
      target.scrollIntoView({ behavior });
    }
  }

  /* ---------- Smooth Scroll + Progress Bar + Header Scroll State ---------- */
  function setupCoreScroll() {
    const motionAllowed = isMotionAllowed();
    const bar = $('.bar');
    const header = $('#site-header');

    if (motionAllowed && window.gsap && window.ScrollTrigger) {
      gsap.registerPlugin(ScrollTrigger);

      if (isSmoothAllowed() && window.Lenis && !lenis) {
        lenis = new Lenis({ lerp: 0.1 });
        lenis.on('scroll', ScrollTrigger.update);
        gsap.ticker.add((t) => lenis.raf(t * 1000));
        gsap.ticker.lagSmoothing(0);
      }

      if (!globalScrollBound && (bar || header)) {
        globalScrollBound = true;
        ScrollTrigger.create({
          start: 0,
          end: 'max',
          onUpdate: (s) => {
            const y = s.scroll();
            if (bar) bar.style.transform = `scaleX(${s.progress})`;
            if (header) {
              header.classList.toggle('solid', y > 40);
              const dropOpen = Boolean($('.nav-drop.is-open', header));
              const menuOpen = root.classList.contains('menu-open');
              header.classList.toggle('hide', !dropOpen && !menuOpen && s.direction === 1 && y > 420);
            }
          }
        });
      }
      return;
    }

    if (!motionAllowed) {
      root.classList.remove('motion');
      root.classList.add('rm');
    }

    if (!globalScrollBound && (bar || header)) {
      globalScrollBound = true;
      let lastY = window.scrollY || 0;
      window.addEventListener('scroll', () => {
        const y = window.scrollY || 0;
        const max = Math.max(1, d.documentElement.scrollHeight - window.innerHeight);
        if (bar) bar.style.transform = `scaleX(${Math.min(1, y / max)})`;
        if (header) {
          header.classList.toggle('solid', y > 40);
          const dropOpen = Boolean($('.nav-drop.is-open', header));
          const menuOpen = root.classList.contains('menu-open');
          header.classList.toggle('hide', !dropOpen && !menuOpen && y > lastY && y > 420);
        }
        lastY = y;
      }, { passive: true });
    }
  }

  /* ---------- Header Desktop Mega Menu & Mobile Sheet ---------- */
  function setupHeader(scope = d) {
    const header = $('#site-header', scope) || $('#site-header');
    const navWrap = header ? $('.nav-wrap', header) : null;
    const dropBtns = header ? $$('.nav-drop', header) : [];
    const megaMenus = header ? $$('.mega', header) : [];

    let closeTimer = null;

    const closeAllMega = ({ restoreFocus = false } = {}) => {
      clearTimeout(closeTimer);
      dropBtns.forEach((btn) => {
        const wasOpen = btn.classList.contains('is-open');
        btn.classList.remove('is-open');
        btn.setAttribute('aria-expanded', 'false');
        if (restoreFocus && wasOpen) btn.focus();
      });
      megaMenus.forEach((m) => {
        m.classList.remove('on');
        m.hidden = true;
      });
    };

    const openMega = (btn, mega) => {
      clearTimeout(closeTimer);
      dropBtns.forEach((b) => {
        const active = b === btn;
        b.classList.toggle('is-open', active);
        b.setAttribute('aria-expanded', String(active));
      });
      megaMenus.forEach((m) => {
        const active = m === mega;
        m.hidden = !active;
        m.classList.toggle('on', active);
      });
      if (header) header.classList.remove('hide');
    };

    dropBtns.forEach((btn) => {
      if (btn.dataset.rdMegaBound === '1') return;
      btn.dataset.rdMegaBound = '1';
      const targetId = btn.getAttribute('aria-controls');
      const mega = (targetId && d.getElementById(targetId)) || (navWrap && $('.mega', navWrap));
      if (!mega) return;

      btn.addEventListener('click', (e) => {
        e.preventDefault();
        const isOpen = btn.classList.contains('is-open');
        if (isOpen) closeAllMega();
        else openMega(btn, mega);
      });

      btn.addEventListener('mouseenter', () => {
        if (window.innerWidth >= 1101) openMega(btn, mega);
      });

      btn.addEventListener('mouseleave', () => {
        if (window.innerWidth >= 1101) {
          closeTimer = setTimeout(() => closeAllMega(), 160);
        }
      });

      mega.addEventListener('mouseenter', () => clearTimeout(closeTimer));
      mega.addEventListener('mouseleave', () => {
        if (window.innerWidth >= 1101) {
          closeTimer = setTimeout(() => closeAllMega(), 160);
        }
      });

      $$('a', mega).forEach((a) => {
        a.addEventListener('click', () => closeAllMega());
      });

      const l2Triggers = $$('[data-mega-l2]', mega);
      const l3Panels = $$('.mega-l3-panel', mega);
      if (l2Triggers.length && l3Panels.length) {
        const activateL2 = (trigger) => {
          const panelId = trigger.getAttribute('data-mega-l2');
          l2Triggers.forEach((t) => t.classList.toggle('is-active', t === trigger));
          l3Panels.forEach((p) => {
            p.hidden = p.id !== panelId;
          });
        };
        l2Triggers.forEach((trigger) => {
          trigger.addEventListener('mouseenter', () => activateL2(trigger));
          trigger.addEventListener('focus', () => activateL2(trigger));
        });
      }
    });

    if (navWrap && navWrap.dataset.rdOutBound !== '1') {
      navWrap.dataset.rdOutBound = '1';
      d.addEventListener('click', (e) => {
        if (!navWrap.contains(e.target)) closeAllMega();
      });
      navWrap.addEventListener('focusout', (e) => {
        if (e.relatedTarget && !navWrap.contains(e.relatedTarget)) {
          closeAllMega();
        }
      });
    }

    /* Mobile Sheet Drawer */
    const menuBtn = $('#menu-open');
    const drawer = $('#mobile-drawer');
    if (menuBtn && drawer && menuBtn.dataset.rdSheetBound !== '1') {
      menuBtn.dataset.rdSheetBound = '1';
      let lastFocused = null;

      const setDrawer = (open, { restoreFocus = true } = {}) => {
        if (open) closeAllMega();
        drawer.hidden = !open;
        root.classList.toggle('menu-open', open);
        menuBtn.setAttribute('aria-expanded', String(open));
        lockScroll(open || anyOverlayOpen());
        if (open) {
          if (header) header.classList.remove('hide');
          lastFocused = captureFocused(menuBtn);
          const firstTarget = $('.sheet-drop, a, button', drawer);
          if (firstTarget) setTimeout(() => focusEl(firstTarget, true), 40);
        } else if (restoreFocus && lastFocused) {
          focusEl(lastFocused, true);
          lastFocused = null;
        }
      };

      menuBtn.addEventListener('click', () => setDrawer(drawer.hidden));

      drawer.addEventListener('click', (e) => {
        if (e.target === drawer) setDrawer(false);
      });

      $$('.sheet-drop', drawer).forEach((btn) => {
        btn.addEventListener('click', () => {
          const group = btn.closest('.sheet-group');
          const sub = group ? $('.sheet-sub', group) : null;
          const willOpen = btn.getAttribute('aria-expanded') !== 'true';
          btn.setAttribute('aria-expanded', String(willOpen));
          if (group) {
            group.classList.toggle('is-open', willOpen);
            group.classList.toggle('open', willOpen);
          }
          if (sub) sub.hidden = !willOpen;
        });
      });

      $$('a', drawer).forEach((a) => {
        a.addEventListener('click', () => setDrawer(false, { restoreFocus: false }));
      });

      $$('[data-cart-open]', drawer).forEach((b) => {
        b.addEventListener('click', () => setDrawer(false, { restoreFocus: false }));
      });

      window.matchMedia('(min-width: 1101px)').addEventListener('change', (e) => {
        if (e.matches && !drawer.hidden) setDrawer(false, { restoreFocus: false });
        if (!e.matches) closeAllMega();
      });

      if (!docEscBound) {
        docEscBound = true;
        d.addEventListener('keydown', (e) => {
          if (e.key !== 'Escape') return;
          const pm = $('#rd-project-modal');
          if (pm && !pm.hidden) return;
          const cd = $('#cart-drawer');
          if (cd && !cd.hidden) return;
          if (!drawer.hidden) {
            setDrawer(false);
            return;
          }
          if ($('.nav-drop.is-open')) {
            closeAllMega({ restoreFocus: true });
          }
        });
      }
    }
  }

  /* ---------- GSAP ScrollTrigger Choreography ---------- */
  function setupScrollChoreography(scope = d) {
    const motionAllowed = isMotionAllowed();

    /* Step tracker works with ScrollTrigger (desktop) or IntersectionObserver + clicks */
    $$('#proceso, .process', scope).forEach((proc) => {
      if (proc.dataset.rdProcBound === '1') return;
      proc.dataset.rdProcBound = '1';

      const steps = $$('.step', proc);
      const reel = $('.step-reel', proc);
      const barFill = $('.step-bar i', proc);
      if (!steps.length) return;

      const activateStep = (idx) => {
        steps.forEach((s, i) => s.classList.toggle('is-active', i === idx));
        if (reel) reel.style.transform = `translateY(-${idx * 100}%)`;
        if (barFill) barFill.style.transform = `scaleX(${(idx + 1) / steps.length})`;
      };

      activateStep(0);

      steps.forEach((step, idx) => {
        step.addEventListener('click', () => activateStep(idx));
      });

      if (motionAllowed && window.gsap && window.ScrollTrigger) {
        steps.forEach((step, idx) => {
          ScrollTrigger.create({
            trigger: step,
            start: 'top 58%',
            end: 'bottom 42%',
            onEnter: () => activateStep(idx),
            onEnterBack: () => activateStep(idx)
          });
        });
      } else if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver((entries) => {
          entries.forEach((entry) => {
            if (!entry.isIntersecting) return;
            const idx = steps.indexOf(entry.target);
            if (idx >= 0) activateStep(idx);
          });
        }, { threshold: 0.55 });
        steps.forEach((s) => io.observe(s));
      }
    });

    /* Underlines & fit checklist highlights */
    const revealHighlight = (el, cls = 'on') => {
      if (motionAllowed && window.gsap && window.ScrollTrigger) {
        ScrollTrigger.create({
          trigger: el,
          start: 'top 82%',
          once: true,
          onEnter: () => el.classList.add(cls)
        });
      } else if ('IntersectionObserver' in window) {
        const io = new IntersectionObserver(([entry]) => {
          if (entry.isIntersecting) {
            el.classList.add(cls);
            io.disconnect();
          }
        }, { threshold: 0.25 });
        io.observe(el);
      } else {
        el.classList.add(cls);
      }
    };

    $$('.g-underline, .fit', scope).forEach((el) => {
      if (el.dataset.rdHlBound === '1') return;
      el.dataset.rdHlBound = '1';
      revealHighlight(el, 'on');
    });

    if (!motionAllowed || !window.gsap || !window.ScrollTrigger) return;

    /* Hero parallax + subtle entrance from visible state */
    $$('.hero', scope).forEach((hero) => {
      if (hero.dataset.rdHeroAnim === '1') return;
      hero.dataset.rdHeroAnim = '1';

      const isBoxed = hero.classList.contains('hero-boxed');
      const media = $('.hero-media', hero);
      const inner = $('.hero-inner', hero);
      const cue = $('.scroll-cue', hero);
      const box = $('.hero-box', hero);
      const lineIns = $$('.hero-title .line-in', hero);
      const items = $$('.chip, .hero-sub, .hero-ctas, .hero-proof', hero);

      if (isBoxed && box) {
        gsap.from(box, {
          y: 14,
          duration: 0.75,
          ease: 'power3.out',
          clearProps: 'transform'
        });
      }
      if (lineIns.length) {
        gsap.from(lineIns, {
          yPercent: 108,
          duration: 0.95,
          stagger: 0.08,
          ease: 'expo.out',
          clearProps: 'transform'
        });
      }
      if (items.length) {
        gsap.from(items, {
          y: 16,
          duration: 0.75,
          stagger: 0.07,
          delay: 0.12,
          ease: 'power3.out',
          clearProps: 'transform'
        });
      }

      if (isBoxed) return;

      if (media) {
        gsap.to(media, {
          scale: 0.96,
          ease: 'none',
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            scrub: true
          }
        });
      }
      if (inner) {
        gsap.to(inner, {
          yPercent: -18,
          ease: 'none',
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: 'bottom top',
            scrub: true
          }
        });
      }
      if (cue) {
        gsap.to(cue, {
          opacity: 0,
          y: 10,
          ease: 'none',
          scrollTrigger: {
            trigger: hero,
            start: 'top top',
            end: '24% top',
            scrub: true
          }
        });
      }
    });

    /* Built showcase: configurable 3D tilt + full-page image scroll inside frame */
    $$('.built-stage', scope).forEach((stage) => {
      if (stage.dataset.rdBuiltAnim === '1') return;
      stage.dataset.rdBuiltAnim = '1';

      const animEnabled = stage.dataset.builtAnim !== 'false';
      const rawMode = stage.dataset.builtMode || 'scrub_slow';
      const dev = $('.device', stage);
      const shot = $('.built-shot', stage);
      const screen = $('.device-screen', stage);

      if (!animEnabled || rawMode === 'static') return;

      const travel = Math.max(10, Math.min(100, Number(stage.dataset.builtTravel || 55)));
      const distanceVh = Math.max(80, Math.min(300, Number(stage.dataset.builtDistance || 180)));
      const scrubInt = Math.max(0, Math.min(30, Number(stage.dataset.builtScrub !== undefined ? stage.dataset.builtScrub : 14)));
      const scrubVal = scrubInt > 0 ? scrubInt / 10 : true;
      const scrollStart = stage.dataset.builtStart || 'top 70%';
      const tiltAngle = Math.max(0, Math.min(24, Number(stage.dataset.builtTilt !== undefined ? stage.dataset.builtTilt : 10)));
      const initScalePct = Math.max(84, Math.min(100, Number(stage.dataset.builtScale !== undefined ? stage.dataset.builtScale : 94)));
      const initScale = initScalePct / 100;
      const autoDur = Math.max(10, Math.min(60, Number(stage.dataset.builtAutoDur || 26)));

      const mode = rawMode === 'pinned' && window.innerWidth < 760 ? 'scrub_slow' : rawMode;

      const computeYPercent = () => {
        if (!shot || !screen) return -35 * (travel / 100);
        const sh = shot.offsetHeight || 0;
        const vh = screen.clientHeight || 0;
        if (sh <= vh) return 0;
        const pct = -((sh - vh) / sh) * 100 * (travel / 100);
        return Math.max(-92, Math.min(0, pct));
      };

      if (dev && (tiltAngle > 0 || initScale < 1)) {
        gsap.from(dev, {
          rotateX: tiltAngle,
          scale: initScale,
          y: tiltAngle > 0 ? Math.round(tiltAngle * 2.5) : 20,
          ease: 'none',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: stage,
            start: 'top 92%',
            end: mode === 'pinned' ? 'top 15%' : 'top 35%',
            scrub: scrubVal,
            invalidateOnRefresh: true
          }
        });
      }

      if (!shot) return;

      if (mode === 'auto_loop') {
        const startAutoLoop = () => {
          if (stage._rdAutoTween) {
            stage._rdAutoTween.kill();
            stage._rdAutoTween = null;
          }
          const targetY = computeYPercent();
          if (targetY === 0) return;
          gsap.set(shot, { yPercent: 0 });
          stage._rdAutoTween = gsap.to(shot, {
            yPercent: targetY,
            duration: autoDur,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut'
          });
        };

        if (shot.complete && shot.naturalHeight > 0) {
          startAutoLoop();
        } else {
          shot.addEventListener('load', startAutoLoop, { once: true });
        }

        if (dev && dev.dataset.rdAutoHoverBound !== '1') {
          dev.dataset.rdAutoHoverBound = '1';
          const ctrl = new AbortController();
          stage._rdBuiltAbort = ctrl;
          const slowDown = () => {
            if (stage._rdAutoTween) {
              gsap.to(stage._rdAutoTween, { timeScale: 0.2, duration: 0.45, ease: 'power2.out', overwrite: true });
            }
          };
          const speedUp = () => {
            if (stage._rdAutoTween) {
              gsap.to(stage._rdAutoTween, { timeScale: 1, duration: 0.45, ease: 'power2.out', overwrite: true });
            }
          };
          dev.addEventListener('mouseenter', slowDown, { signal: ctrl.signal });
          dev.addEventListener('mouseleave', speedUp, { signal: ctrl.signal });
          dev.addEventListener('focusin', slowDown, { signal: ctrl.signal });
          dev.addEventListener('focusout', speedUp, { signal: ctrl.signal });
        }
        return;
      }

      if (!shot.complete || shot.naturalHeight === 0) {
        shot.addEventListener('load', () => {
          if (window.ScrollTrigger) ScrollTrigger.refresh();
        }, { once: true });
      }

      if (mode === 'pinned') {
        gsap.to(shot, {
          yPercent: computeYPercent,
          ease: 'none',
          scrollTrigger: {
            trigger: stage,
            start: () => (stage.offsetHeight > window.innerHeight * 0.82 ? 'top 10%' : 'center center'),
            end: () => `+=${Math.round(window.innerHeight * (distanceVh / 100))}`,
            pin: true,
            pinSpacing: true,
            anticipatePin: 1,
            scrub: scrubVal,
            invalidateOnRefresh: true
          }
        });
        return;
      }

      /* Default: 'scrub_slow' */
      gsap.to(shot, {
        yPercent: computeYPercent,
        ease: 'none',
        scrollTrigger: {
          trigger: stage,
          start: scrollStart,
          end: () => `+=${Math.round(window.innerHeight * (distanceVh / 100))}`,
          scrub: scrubVal,
          invalidateOnRefresh: true
        }
      });
    });

    /* Service hero browser showcase (.svc-pin or standalone .svc-stage) */
    $$('.svc-pin, .svc-hero .svc-stage', scope).forEach((el) => {
      const stage = el.classList.contains('svc-stage') ? el : $('.svc-stage', el);
      const triggerEl = el;
      if (!stage || stage.dataset.rdSvcAnim === '1') return;
      stage.dataset.rdSvcAnim = '1';

      const dev = $('.svc-device', stage);
      const shot = $('.svc-shot', stage);
      const screen = $('.svc-screen', stage);
      const phone = $('.phone, .svc-side-tile', stage);

      if (dev) {
        gsap.from(dev, {
          rotateX: 14,
          scale: 0.92,
          ease: 'none',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: triggerEl,
            start: 'top 90%',
            end: 'top 30%',
            scrub: true
          }
        });
      }
      if (shot) {
        gsap.to(shot, {
          yPercent: () => {
            if (!screen) return -32;
            const sh = shot.offsetHeight || 0;
            const vh = screen.clientHeight || 0;
            if (sh <= vh) return 0;
            const pct = -((sh - vh) / sh) * 100;
            return Math.max(-76, Math.min(-10, pct));
          },
          ease: 'none',
          scrollTrigger: {
            trigger: triggerEl,
            start: 'top 55%',
            end: 'bottom 20%',
            scrub: true,
            invalidateOnRefresh: true
          }
        });
      }
      if (phone) {
        gsap.fromTo(
          phone,
          { y: 28 },
          {
            y: -24,
            ease: 'none',
            scrollTrigger: {
              trigger: triggerEl,
              start: 'top 60%',
              end: 'bottom 40%',
              scrub: true
            }
          }
        );
      }
    });

    /* Stacking project cards */
    $$('.stack', scope).forEach((stack) => {
      if (stack.dataset.rdStackAnim === '1') return;
      stack.dataset.rdStackAnim = '1';

      if (stack.dataset.stackAnim === 'false') return;

      const scalePct = Math.max(85, Math.min(100, Number(stack.dataset.stackScale !== undefined ? stack.dataset.stackScale : 94)));
      const targetScale = scalePct / 100;
      const scrubInt = Math.max(0, Math.min(24, Number(stack.dataset.stackScrub !== undefined ? stack.dataset.stackScrub : 8)));
      const scrubVal = scrubInt > 0 ? scrubInt / 10 : true;
      const dimPct = Math.max(0, Math.min(60, Number(stack.dataset.stackDim !== undefined ? stack.dataset.stackDim : 0)));
      const dimOpacity = dimPct / 100;

      const cards = $$('.stack-card', stack);
      cards.forEach((card, idx) => {
        if (idx === cards.length - 1) return;
        const nextCard = cards[idx + 1];
        const inner = $('.stack-inner', card);
        const dim = $('.stack-dim', card);

        if (inner && targetScale < 1) {
          gsap.to(inner, {
            scale: targetScale,
            ease: 'none',
            scrollTrigger: {
              trigger: nextCard,
              start: 'top 86%',
              end: 'top 20%',
              scrub: scrubVal
            }
          });
        }
        if (dim && dimOpacity > 0) {
          gsap.to(dim, {
            opacity: dimOpacity,
            ease: 'none',
            scrollTrigger: {
              trigger: nextCard,
              start: 'top 86%',
              end: 'top 20%',
              scrub: scrubVal
            }
          });
        }
      });
    });

    /* Bento tile photo parallax */
    $$('.tile-photo', scope).forEach((tile) => {
      if (tile.dataset.rdTileAnim === '1') return;
      tile.dataset.rdTileAnim = '1';
      const media = $('.tile-media', tile) || $('img', tile);
      if (media) {
        gsap.fromTo(
          media,
          { yPercent: -8 },
          {
            yPercent: 8,
            ease: 'none',
            scrollTrigger: {
              trigger: tile,
              start: 'top bottom',
              end: 'bottom top',
              scrub: true
            }
          }
        );
      }
    });

    /* Masked line reveals on scroll (no CSS opacity: 0 pre-hiding) */
    $$('.reveal-lines', scope).forEach((el) => {
      if (el.closest('.hero') || el.dataset.rdLinesAnim === '1') return;
      el.dataset.rdLinesAnim = '1';
      const ins = $$('.line-in', el);
      if (!ins.length) return;
      gsap.from(ins, {
        yPercent: 105,
        duration: 0.9,
        stagger: 0.08,
        ease: 'expo.out',
        clearProps: 'transform',
        scrollTrigger: {
          trigger: el,
          start: 'top 90%',
          once: true
        }
      });
    });
  }

  /* ---------- Hero Vertical Showcase Smooth Hover Slowdown (WAAPI) ---------- */
  const heroRampMap = new WeakMap();

  function setupHeroShowcase(scope = d) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    $$('.hero-vcols', scope).forEach((vcols) => {
      if (vcols.dataset.rdHeroShowcaseBound === '1') return;
      vcols.dataset.rdHeroShowcaseBound = '1';

      const enabled = vcols.dataset.heroCarousel !== 'false';
      const hoverBehavior = vcols.dataset.hoverBehavior || 'slow';
      const ratioPct = Math.max(10, Math.min(80, Number(vcols.dataset.hoverRatio || 25)));
      const slowRatio = ratioPct / 100;
      const cols = $$('.hero-vcol', vcols);
      const tracks = $$('.hero-vtrack', vcols);
      if (!enabled || reducedMotion || !cols.length || !tracks.length) return;

      if (hoverBehavior === 'none') {
        tracks.forEach((track) => {
          track.style.animationPlayState = 'running';
          if (typeof track.getAnimations === 'function') {
            track.getAnimations().forEach((anim) => {
              anim.playbackRate = 1;
            });
          }
        });
        return;
      }

      if (hoverBehavior !== 'slow') return;

      const ctrl = new AbortController();
      const activeRafs = new Set();
      vcols._rdHeroAbort = ctrl;
      vcols._rdHeroRafs = activeRafs;

      const rampTrack = (track, targetRate) => {
        track.style.animationPlayState = 'running';
        if (typeof track.getAnimations !== 'function') return;
        track.getAnimations().forEach((anim) => {
          const prevRaf = heroRampMap.get(anim);
          if (prevRaf) {
            cancelAnimationFrame(prevRaf);
            activeRafs.delete(prevRaf);
          }

          const startRate = Number.isFinite(anim.playbackRate) ? anim.playbackRate : 1;
          if (Math.abs(startRate - targetRate) < 0.005) {
            anim.playbackRate = targetRate;
            heroRampMap.delete(anim);
            return;
          }

          const startTime = performance.now();
          const duration = 350;
          let currentId = 0;
          const tick = (now) => {
            activeRafs.delete(currentId);
            if (ctrl.signal.aborted) {
              heroRampMap.delete(anim);
              return;
            }
            const t = Math.min(1, (now - startTime) / duration);
            const eased = 1 - Math.pow(1 - t, 3);
            anim.playbackRate = startRate + (targetRate - startRate) * eased;
            if (t < 1) {
              currentId = requestAnimationFrame(tick);
              heroRampMap.set(anim, currentId);
              activeRafs.add(currentId);
            } else {
              anim.playbackRate = targetRate;
              heroRampMap.delete(anim);
            }
          };
          currentId = requestAnimationFrame(tick);
          heroRampMap.set(anim, currentId);
          activeRafs.add(currentId);
        });
      };

      cols.forEach((col) => {
        const track = $('.hero-vtrack', col);
        if (!track) return;
        track.style.animationPlayState = 'running';

        const enter = () => rampTrack(track, slowRatio);
        const leave = () => rampTrack(track, 1);

        col.addEventListener('mouseenter', enter, { signal: ctrl.signal });
        col.addEventListener('mouseleave', leave, { signal: ctrl.signal });
        col.addEventListener('focusin', enter, { signal: ctrl.signal });
        col.addEventListener('focusout', (e) => {
          if (!col.contains(e.relatedTarget)) leave();
        }, { signal: ctrl.signal });
      });
    });
  }

  /* ---------- Marquee Smooth Hover Slowdown (Web Animations API) ---------- */
  const marqueeRampMap = new WeakMap();

  function setupMarquee(scope = d) {
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    $$('.marquee', scope).forEach((marquee) => {
      if (marquee.dataset.rdMarqueeBound === '1') return;
      marquee.dataset.rdMarqueeBound = '1';

      const enabled = marquee.dataset.marqueeEnabled !== 'false';
      const hoverBehavior = marquee.dataset.hoverBehavior || 'slow';
      const ratioPct = Math.max(10, Math.min(80, Number(marquee.dataset.hoverRatio || 25)));
      const slowRatio = ratioPct / 100;
      const hoverScope = marquee.dataset.hoverScope || 'row';

      const rows = $$('.marquee-row', marquee);
      const tracks = $$('.marquee-track', marquee);
      if (!tracks.length) return;

      if (!enabled || reducedMotion) {
        tracks.forEach((track) => {
          track.style.animationPlayState = 'paused';
        });
        return;
      }

      const ctrl = new AbortController();
      marquee._rdAbort = ctrl;

      if (hoverBehavior === 'none') {
        tracks.forEach((track) => {
          track.style.animationPlayState = 'running';
          if (typeof track.getAnimations === 'function') {
            track.getAnimations().forEach((anim) => {
              anim.playbackRate = 1;
            });
          }
        });
        return;
      }

      if (hoverBehavior === 'pause') {
        const bindPauseTarget = (targetEl, targetTracks) => {
          const setPaused = (paused) => {
            targetTracks.forEach((track) => {
              track.style.animationPlayState = paused ? 'paused' : 'running';
            });
          };
          targetEl.addEventListener('mouseenter', () => setPaused(true), { signal: ctrl.signal });
          targetEl.addEventListener('mouseleave', () => setPaused(false), { signal: ctrl.signal });
          targetEl.addEventListener('focusin', () => setPaused(true), { signal: ctrl.signal });
          targetEl.addEventListener('focusout', (e) => {
            if (!targetEl.contains(e.relatedTarget)) setPaused(false);
          }, { signal: ctrl.signal });
        };

        tracks.forEach((track) => {
          track.style.animationPlayState = 'running';
        });
        if (hoverScope === 'marquee') {
          bindPauseTarget(marquee, tracks);
        } else {
          rows.forEach((row) => {
            const rowTracks = $$('.marquee-track', row);
            if (rowTracks.length) bindPauseTarget(row, rowTracks);
          });
        }
        return;
      }

      /* Default: 'slow' — smoothly ramp playbackRate without ever pausing to 0 */
      tracks.forEach((track) => {
        track.style.animationPlayState = 'running';
      });

      const rampTrack = (track, targetRate) => {
        track.style.animationPlayState = 'running';
        if (typeof track.getAnimations !== 'function') return;
        const anims = track.getAnimations();
        anims.forEach((anim) => {
          const prevRaf = marqueeRampMap.get(anim);
          if (prevRaf) cancelAnimationFrame(prevRaf);

          const startRate = Number.isFinite(anim.playbackRate) ? anim.playbackRate : 1;
          if (Math.abs(startRate - targetRate) < 0.005) {
            anim.playbackRate = targetRate;
            return;
          }

          const startTime = performance.now();
          const duration = 360;
          const tick = (now) => {
            const t = Math.min(1, (now - startTime) / duration);
            const eased = 1 - Math.pow(1 - t, 3);
            anim.playbackRate = startRate + (targetRate - startRate) * eased;
            if (t < 1) {
              marqueeRampMap.set(anim, requestAnimationFrame(tick));
            } else {
              anim.playbackRate = targetRate;
              marqueeRampMap.delete(anim);
            }
          };
          marqueeRampMap.set(anim, requestAnimationFrame(tick));
        });
      };

      const bindSlowTarget = (targetEl, targetTracks) => {
        const enter = () => targetTracks.forEach((t) => rampTrack(t, slowRatio));
        const leave = () => targetTracks.forEach((t) => rampTrack(t, 1));
        targetEl.addEventListener('mouseenter', enter, { signal: ctrl.signal });
        targetEl.addEventListener('mouseleave', leave, { signal: ctrl.signal });
        targetEl.addEventListener('focusin', enter, { signal: ctrl.signal });
        targetEl.addEventListener('focusout', (e) => {
          if (!targetEl.contains(e.relatedTarget)) leave();
        }, { signal: ctrl.signal });
      };

      if (hoverScope === 'marquee') {
        bindSlowTarget(marquee, tracks);
      } else {
        rows.forEach((row) => {
          const rowTracks = $$('.marquee-track', row);
          if (rowTracks.length) bindSlowTarget(row, rowTracks);
        });
      }
    });
  }

  /* ---------- Horizontal Rail (Drag + Prev/Next Buttons + Optional Auto-Drift) ---------- */
  function setupRail(scope = d) {
    $$('.rail-wrap', scope).forEach((wrap) => {
      if (wrap.dataset.rdRailBound === '1') return;
      wrap.dataset.rdRailBound = '1';

      const animEnabled = wrap.dataset.railAnim !== 'false';
      const rail = $('.rail', wrap);
      const cards = $$('.rail-card', wrap);

      if (animEnabled && cards.length && isMotionAllowed() && window.gsap && window.ScrollTrigger) {
        gsap.from(cards, {
          y: 18,
          duration: 0.7,
          stagger: 0.05,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: wrap,
            start: 'top 88%',
            once: true
          }
        });
      }

      if (!rail) return;

      const ctrl = new AbortController();
      wrap._rdRailAbort = ctrl;

      let autoPaused = false;
      let resumeTimer = null;
      const pauseTemporarily = (ms = 1200) => {
        autoPaused = true;
        clearTimeout(resumeTimer);
        resumeTimer = setTimeout(() => {
          autoPaused = false;
        }, ms);
      };

      $$('[data-rail]', wrap).forEach((btn) => {
        btn.addEventListener('click', () => {
          pauseTemporarily(1200);
          const dir = Number(btn.dataset.rail || 1);
          const step = Math.max(300, rail.clientWidth * 0.72);
          rail.scrollBy({
            left: dir * step,
            behavior: isMotionAllowed() ? 'smooth' : 'auto'
          });
        }, { signal: ctrl.signal });
      });

      let isDown = false;
      let startX = 0;
      let startScroll = 0;
      let moved = false;

      rail.addEventListener('pointerdown', (e) => {
        if (e.pointerType !== 'mouse' || e.button !== 0) return;
        isDown = true;
        moved = false;
        autoPaused = true;
        startX = e.clientX;
        startScroll = rail.scrollLeft;
        rail.dataset.justDragged = '0';
      }, { signal: ctrl.signal });

      window.addEventListener('pointermove', (e) => {
        if (!isDown) return;
        const dx = e.clientX - startX;
        if (Math.abs(dx) > 6) {
          moved = true;
          rail.classList.add('dragging');
          rail.scrollLeft = startScroll - dx;
        }
      }, { signal: ctrl.signal });

      const endDrag = () => {
        if (!isDown) return;
        isDown = false;
        rail.classList.remove('dragging');
        if (moved) {
          rail.dataset.justDragged = '1';
          setTimeout(() => { rail.dataset.justDragged = '0'; }, 80);
        }
        pauseTemporarily(900);
      };

      window.addEventListener('pointerup', endDrag, { signal: ctrl.signal });
      window.addEventListener('pointercancel', endDrag, { signal: ctrl.signal });

      /* Optional continuous slow horizontal auto-drift */
      const autoScroll = wrap.dataset.railAuto === 'true';
      if (autoScroll && animEnabled && isMotionAllowed()) {
        const speedSec = Math.max(15, Math.min(80, Number(wrap.dataset.railSpeed || 35)));
        rail.style.scrollSnapType = 'none';

        let hovered = false;
        let touching = false;
        let driftDir = 1;
        let edgeWait = 0;
        let floatScroll = rail.scrollLeft;
        let lastTime = performance.now();

        wrap.addEventListener('mouseenter', () => { hovered = true; }, { signal: ctrl.signal });
        wrap.addEventListener('mouseleave', () => { hovered = false; floatScroll = rail.scrollLeft; }, { signal: ctrl.signal });
        wrap.addEventListener('focusin', () => { hovered = true; }, { signal: ctrl.signal });
        wrap.addEventListener('focusout', (e) => {
          if (!wrap.contains(e.relatedTarget)) {
            hovered = false;
            floatScroll = rail.scrollLeft;
          }
        }, { signal: ctrl.signal });
        rail.addEventListener('touchstart', () => { touching = true; }, { passive: true, signal: ctrl.signal });
        rail.addEventListener('touchend', () => { touching = false; pauseTemporarily(1200); floatScroll = rail.scrollLeft; }, { passive: true, signal: ctrl.signal });

        const stepAuto = (now) => {
          const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
          lastTime = now;

          const maxScroll = Math.max(0, rail.scrollWidth - rail.clientWidth);
          if (maxScroll > 2 && !hovered && !touching && !isDown && !autoPaused && !d.hidden) {
            if (edgeWait > 0) {
              edgeWait -= dt;
            } else {
              if (Math.abs(rail.scrollLeft - floatScroll) > 4) {
                floatScroll = rail.scrollLeft;
              }
              const pxPerSec = Math.max(18, Math.min(200, maxScroll / speedSec));
              floatScroll += driftDir * pxPerSec * dt;
              if (floatScroll >= maxScroll) {
                floatScroll = maxScroll;
                driftDir = -1;
                edgeWait = 0.8;
              } else if (floatScroll <= 0) {
                floatScroll = 0;
                driftDir = 1;
                edgeWait = 0.8;
              }
              rail.scrollLeft = floatScroll;
            }
          } else {
            floatScroll = rail.scrollLeft;
          }

          wrap._rdRailRaf = requestAnimationFrame(stepAuto);
        };

        wrap._rdRailRaf = requestAnimationFrame(stepAuto);
      }
    });
  }

  /* ---------- Project Full-Page Lightbox Modal ---------- */
  function setupProjectModal() {
    const modal = $('#rd-project-modal');
    if (!modal) return;

    const imgEl = $('[data-pm-img]', modal);
    const titleEl = $('[data-pm-title]', modal);
    const metaEl = $('[data-pm-meta]', modal);
    const urlEl = $('[data-pm-url]', modal);
    const pillsEl = $('[data-pm-pills]', modal);
    const scrollBox = $('.g-pm-scroll', modal);
    const quoteBtn = $('[data-pm-quote]', modal);
    const closeBtns = $$('[data-pm-close]', modal);

    let lastFocused = null;

    const closeModal = ({ restoreFocus = true } = {}) => {
      if (modal.hidden) return;
      modal.hidden = true;
      if (imgEl) {
        imgEl.onload = null;
        imgEl.onerror = null;
        imgEl.src = BLANK_GIF;
        imgEl.alt = '';
        imgEl.setAttribute('width', '1080');
        imgEl.setAttribute('height', '4104');
      }
      lockScroll(anyOverlayOpen());
      if (restoreFocus && lastFocused) {
        focusEl(lastFocused, true);
      }
      lastFocused = null;
    };

    activeModalRelease = closeModal;

    const openModal = (trigger) => {
      const cardImg = $('img', trigger);
      const fallbackSrc = cardImg ? (cardImg.currentSrc || cardImg.getAttribute('src') || '') : '';
      const fullSrc =
        trigger.dataset.fullSrc ||
        trigger.dataset.fullImage ||
        trigger.dataset.src ||
        fallbackSrc;
      if (!fullSrc) return;

      lastFocused = captureFocused(trigger);

      const title =
        trigger.dataset.title ||
        trigger.dataset.projectTitle ||
        ($('h3', trigger) ? $('h3', trigger).textContent.trim() : '') ||
        ($('.hero-card-name', trigger) ? $('.hero-card-name', trigger).textContent.trim() : '');
      const meta =
        trigger.dataset.meta ||
        trigger.dataset.projectMeta ||
        ($('.meta', trigger) ? $('.meta', trigger).textContent.trim() : '') ||
        ($('.hero-card-tag', trigger) ? $('.hero-card-tag', trigger).textContent.trim() : '');
      const rawUrl =
        trigger.dataset.url ||
        trigger.dataset.projectUrl ||
        trigger.getAttribute('href') ||
        '';
      const cleanDomain = rawUrl
        .replace(/^https?:\/\//i, '')
        .replace(/^\/+/, '')
        .split('#')[0] || 'ruizdigital.io';

      if (imgEl) {
        imgEl.onload = () => {
          if (imgEl.naturalWidth > 0 && imgEl.naturalHeight > 0) {
            imgEl.setAttribute('width', String(imgEl.naturalWidth));
            imgEl.setAttribute('height', String(imgEl.naturalHeight));
          }
        };
        imgEl.onerror = () => {
          if (fallbackSrc && imgEl.src !== fallbackSrc) {
            imgEl.onerror = null;
            imgEl.src = fallbackSrc;
          }
        };
        imgEl.setAttribute('width', trigger.dataset.fullWidth || '1080');
        imgEl.setAttribute('height', trigger.dataset.fullHeight || '1600');
        imgEl.src = BLANK_GIF;
        imgEl.src = fullSrc;
        imgEl.alt = title ? `Captura completa de ${title}` : 'Captura completa del proyecto';
      }
      if (titleEl) titleEl.textContent = title;
      if (metaEl) metaEl.textContent = meta;
      if (urlEl) {
        urlEl.textContent = '';
        const em = d.createElement('em');
        em.textContent = 'https://';
        urlEl.appendChild(em);
        urlEl.appendChild(d.createTextNode(cleanDomain));
      }
      if (pillsEl) {
        pillsEl.textContent = '';
        const combinedPills = [
          trigger.dataset.pills,
          trigger.dataset.projectPills,
          trigger.dataset.tags
        ].filter(Boolean).join(',');
        const seen = new Set();
        const rawPills = (combinedPills
          ? combinedPills.split(/[|,]/).map((s) => s.trim())
          : $$('.pill', trigger).map((p) => p.textContent.trim())
        ).filter((txt) => {
          if (!txt) return false;
          const key = txt.toLowerCase();
          if (seen.has(key)) return false;
          seen.add(key);
          return true;
        });
        rawPills.forEach((txt) => {
          const span = d.createElement('span');
          span.className = 'pill';
          span.textContent = txt;
          pillsEl.appendChild(span);
        });
      }

      if (scrollBox) scrollBox.scrollTop = 0;
      modal.hidden = false;
      lockScroll(true);
      const firstClose = $('.g-close', modal) || closeBtns[0];
      focusEl(firstClose || modal, true);
    };

    if (!projectModalBound) {
      projectModalBound = true;

      closeBtns.forEach((btn) => {
        btn.addEventListener('click', () => closeModal());
      });

      if (quoteBtn) {
        quoteBtn.addEventListener('click', () => closeModal({ restoreFocus: false }));
      }

      d.addEventListener('click', (e) => {
        const trigger = e.target.closest('[data-project-open], .stack-card[data-full-src], .rail-card[data-full-src], .hero-card[data-full-src]');
        if (!trigger) return;
        const rail = trigger.closest('.rail');
        if (rail && rail.dataset.justDragged === '1') {
          e.preventDefault();
          return;
        }
        const hasSrc = Boolean(
          trigger.dataset.fullSrc ||
          trigger.dataset.fullImage ||
          trigger.dataset.src ||
          (trigger.hasAttribute('data-project-open') && $('img', trigger))
        );
        if (hasSrc) {
          e.preventDefault();
          openModal(trigger);
        }
      });

      d.addEventListener('keydown', (e) => {
        if (modal.hidden) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          closeModal();
          return;
        }
        if (e.key === 'Tab') {
          const focusables = $$('a[href], button:not([disabled]), [tabindex]:not([tabindex="-1"])', modal)
            .filter((el) => el.offsetParent !== null);
          if (!focusables.length) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && d.activeElement === first) {
            e.preventDefault();
            last.focus();
          } else if (!e.shiftKey && d.activeElement === last) {
            e.preventDefault();
            first.focus();
          }
        }
      });
    }
  }

  /* ---------- Quote Band (#cotizar): Reveal + Validation ---------- */
  function setupQuoteBand(scope = d) {
    $$('#cotizar, .rd-quote-sec', scope).forEach((sec) => {
      const toggleBtn = $('.rd-quote-toggle, [data-quote-toggle]', sec);
      const panelId = toggleBtn && toggleBtn.getAttribute('aria-controls');
      const panel = (panelId && d.getElementById(panelId)) || $('.quote-panel, .form-card[data-quote-panel]', sec);
      const closeBtn = $('.q-close', sec);
      const form = $('#quote-form', sec) || $('.q-form', sec);
      if (form) form.noValidate = true;

      const setOpen = (open, { focus = false } = {}) => {
        if (panel) panel.hidden = !open;
        if (toggleBtn) toggleBtn.setAttribute('aria-expanded', String(open));
        if (open && focus && panel) {
          const successBox = $('[data-posted-ok], .q-success', panel);
          if (successBox) {
            if (!successBox.hasAttribute('tabindex')) successBox.setAttribute('tabindex', '-1');
            setTimeout(() => focusEl(successBox, true), 60);
          } else {
            const first = $('input:not([type="hidden"]), textarea, button', panel);
            if (first) setTimeout(() => focusEl(first, true), 60);
          }
        }
        if (window.ScrollTrigger) ScrollTrigger.refresh();
      };

      const postedOk = $('[data-posted-ok]', sec);
      const serverErrs = $('[data-server-errors]', sec);
      const wantsQuoteOpen =
        window.location.hash === '#cotizar' ||
        window.location.hash === '#quote-form' ||
        window.location.search.indexOf('contact_posted=true') !== -1 ||
        Boolean(postedOk || serverErrs);

      if (sec.dataset.rdQuoteReady === '1' || sec.dataset.rdQuoteBound === '1') {
        if (panel && panel.hidden && wantsQuoteOpen) {
          setOpen(true, { focus: Boolean(postedOk || serverErrs) });
        }
        return;
      }

      sec.dataset.rdQuoteReady = '1';
      sec.dataset.rdQuoteBound = '1';

      if (toggleBtn && panel) {
        toggleBtn.addEventListener('click', () => setOpen(panel.hidden, { focus: panel.hidden }));
      }
      if (closeBtn && panel) {
        closeBtn.addEventListener('click', () => {
          setOpen(false);
          focusEl(toggleBtn, true);
        });
      }

      if (panel && wantsQuoteOpen) {
        setOpen(true, { focus: Boolean(postedOk || serverErrs) });
      }

      if (!form) return;

      const svcHidden = $('.q-svc-hidden', form);
      const svcChecks = $$('.q-svc-chk', form);
      const nameIn = $('input[name="contact[name]"], .q-field input[type="text"]', form);
      const emailIn = $('input[name="contact[email]"], .q-field input[type="email"]', form);
      const msgIn = $('textarea[name="contact[body]"], textarea', form);
      const errSvc = $('.q-err-svc', form);
      const errName = $('.q-err-name', form);
      const errEmail = $('.q-err-email', form);
      const errMsg = $('.q-err-msg', form);
      const emailRe = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

      const showErr = (el, input, text) => {
        if (el) {
          el.textContent = text || '';
          el.hidden = !text;
        }
        if (input) {
          if (text) input.setAttribute('aria-invalid', 'true');
          else input.removeAttribute('aria-invalid');
        }
      };

      const syncServices = () => {
        if (svcHidden) {
          svcHidden.value = svcChecks.filter((c) => c.checked).map((c) => c.value).join(', ');
        }
        if (svcChecks.some((c) => c.checked)) {
          showErr(errSvc, null, '');
        }
      };
      svcChecks.forEach((c) => c.addEventListener('change', syncServices));
      syncServices();

      if (nameIn) {
        nameIn.addEventListener('input', () => {
          if (nameIn.value.trim()) showErr(errName, nameIn, '');
        });
      }
      if (emailIn) {
        emailIn.addEventListener('input', () => {
          if (emailRe.test(emailIn.value.trim())) showErr(errEmail, emailIn, '');
        });
      }
      if (msgIn) {
        msgIn.addEventListener('input', () => {
          if (msgIn.value.trim().length >= 10) showErr(errMsg, msgIn, '');
        });
      }

      form.addEventListener('submit', (e) => {
        syncServices();
        const svcs = svcChecks.filter((c) => c.checked);
        const nameVal = nameIn ? nameIn.value.trim() : '';
        const emailVal = emailIn ? emailIn.value.trim() : '';
        const msgVal = msgIn ? msgIn.value.trim() : '';

        const eSvc = svcChecks.length && !svcs.length ? 'Elige al menos un servicio para poder cotizar.' : '';
        const eName = nameIn && !nameVal ? 'Falta tu nombre. Escríbelo para saber a quién dirigir la propuesta.' : '';
        const eEmail = emailIn
          ? (!emailVal
            ? 'Falta tu correo. Sin él no podemos enviarte la propuesta.'
            : (emailRe.test(emailVal) ? '' : 'El formato del correo no es válido. Usa algo como nombre@tuempresa.com.'))
          : '';
        const eMsg = msgIn && msgVal.length < 10
          ? 'Cuéntanos un poco más (mínimo 10 caracteres) para preparar una propuesta precisa.'
          : '';

        showErr(errSvc, null, eSvc);
        showErr(errName, nameIn, eName);
        showErr(errEmail, emailIn, eEmail);
        showErr(errMsg, msgIn, eMsg);

        if (eSvc || eName || eEmail || eMsg) {
          e.preventDefault();
          if (eSvc && svcChecks[0]) focusEl(svcChecks[0]);
          else if (eName && nameIn) focusEl(nameIn);
          else if (eEmail && emailIn) focusEl(emailIn);
          else if (eMsg && msgIn) focusEl(msgIn);
        }
      });
    });
  }

  /* ---------- Anchor Links (#hash & /#hash) ---------- */
  function setupAnchors(scope = d) {
    const normPath = (p) => (p || '/').replace(/\/+$/, '') || '/';
    $$('a[href*="#"]', scope).forEach((a) => {
      if (a.dataset.rdAnchorBound === '1') return;
      a.dataset.rdAnchorBound = '1';

      a.addEventListener('click', (e) => {
        const raw = a.getAttribute('href') || '';
        const hashIdx = raw.indexOf('#');
        if (hashIdx === -1) return;

        const pathPart = raw.slice(0, hashIdx);
        const hash = raw.slice(hashIdx);
        if (pathPart && normPath(pathPart) !== '/' && normPath(pathPart) !== normPath(window.location.pathname)) return;

        const target = hash.length > 1 ? $(hash) : null;
        if (!target) {
          if (hash === '#cotizar' && window.RuizRoutes && window.RuizRoutes.root) {
            e.preventDefault();
            window.location.href = window.RuizRoutes.root.replace(/\/?$/, '/') + '#cotizar';
          }
          return;
        }

        e.preventDefault();
        if (activeModalRelease) activeModalRelease({ restoreFocus: false });

        if (hash === '#cotizar') {
          const panel = $('.quote-panel[hidden], .form-card[hidden]', target);
          const toggle = $('.rd-quote-toggle, [data-quote-toggle]', target);
          if (panel) panel.hidden = false;
          if (toggle) toggle.setAttribute('aria-expanded', 'true');
          if (window.ScrollTrigger) ScrollTrigger.refresh();
        }

        goTo(target, { offset: -86, duration: 1.05 });
      });
    });
  }

  /* ---------- Cart Drawer + Ajax Cart + Selling Plan Changes ---------- */
  function setupCartDrawer() {
    const drawer = $('#cart-drawer');
    const backdrop = $('#cart-backdrop');
    let lastCartFocused = null;
    let isUpdating = false;

    const openDrawer = () => {
      if (!drawer || !backdrop) return;
      if (drawer.hidden) lastCartFocused = captureFocused();
      drawer.hidden = false;
      backdrop.hidden = false;
      lockScroll(true);
      const closeBtn = $('[data-cart-close]', drawer);
      focusEl(closeBtn || drawer, true);
    };

    const closeDrawer = ({ restoreFocus = true } = {}) => {
      if (!drawer || !backdrop || drawer.hidden) return;
      drawer.hidden = true;
      backdrop.hidden = true;
      lockScroll(anyOverlayOpen());
      if (restoreFocus) {
        if (lastCartFocused && lastCartFocused.offsetParent !== null) {
          focusEl(lastCartFocused, true);
        } else {
          focusEl($('.cart-trigger'), true);
        }
      }
      lastCartFocused = null;
    };

    $$('[data-cart-open]').forEach((btn) => {
      if (btn.dataset.rdCartOpenBound === '1') return;
      btn.dataset.rdCartOpenBound = '1';
      btn.addEventListener('click', (e) => {
        if (body.dataset.cartType === 'page' || !drawer) return;
        e.preventDefault();
        openDrawer();
      });
    });

    async function refreshCartUI() {
      if (!drawer) return;
      const active = d.activeElement;
      const activeLine = active && active.dataset ? active.dataset.line : '';
      const activeType = active
        ? (active.matches('[data-cart-selling-plan]') ? 'sp' : (active.matches('[data-cart-qty]') ? 'qty' : ''))
        : '';

      const res = await fetch(`${window.RuizRoutes.cartUrl}?view=drawer`, {
        headers: { Accept: 'text/html' }
      });
      if (!res.ok) {
        window.location.reload();
        return;
      }
      const html = await res.text();
      const doc = new DOMParser().parseFromString(html, 'text/html');
      const nextDrawer = $('#cart-drawer', doc);
      if (nextDrawer) {
        drawer.innerHTML = nextDrawer.innerHTML;
        bindCartInnerEvents();
        const nextCount = $('[data-cart-count]', nextDrawer);
        $$('[data-header-cart-count]').forEach((el) => {
          if (nextCount) el.textContent = nextCount.textContent.replace(/[()]/g, '').trim();
        });
        if (!drawer.hidden && activeType && activeLine) {
          const restoreTarget = activeType === 'sp'
            ? $(`[data-cart-selling-plan][data-line="${activeLine}"]`, drawer)
            : $(`[data-cart-qty][data-line="${activeLine}"]`, drawer);
          focusEl(restoreTarget || $('[data-cart-close]', drawer), true);
        }
      }
    }

    async function changeCartLine(payload, reloadPage = false) {
      if (isUpdating) return;
      isUpdating = true;
      if (drawer && !reloadPage) {
        $$('.qty-btn, .cart-remove, .cart-sp-select', drawer).forEach((el) => {
          el.disabled = true;
        });
      }
      try {
        const res = await fetch(`${window.RuizRoutes.cartChange}.js`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) {
          if (reloadPage) window.location.reload();
          else await refreshCartUI();
          return;
        }
        if (reloadPage) {
          window.location.reload();
        } else {
          await refreshCartUI();
        }
      } finally {
        isUpdating = false;
        if (drawer && !reloadPage) {
          $$('.qty-btn, .cart-remove, .cart-sp-select', drawer).forEach((el) => {
            el.disabled = false;
          });
        }
      }
    }

    function bindCartInnerEvents() {
      if (!drawer) return;
      $$('[data-cart-close]', drawer).forEach((btn) => btn.addEventListener('click', () => closeDrawer()));
      $$('[data-cart-qty]', drawer).forEach((btn) => {
        btn.addEventListener('click', () => {
          changeCartLine({
            line: Number(btn.dataset.line),
            quantity: Number(btn.dataset.quantity)
          });
        });
      });
      $$('[data-cart-selling-plan]', drawer).forEach((sel) => {
        sel.addEventListener('change', () => {
          changeCartLine({
            line: Number(sel.dataset.line),
            quantity: Number(sel.dataset.quantity),
            selling_plan: sel.value || null
          });
        });
      });
    }

    if (drawer && backdrop && drawer.dataset.rdCartBound !== '1') {
      drawer.dataset.rdCartBound = '1';
      backdrop.addEventListener('click', () => closeDrawer());
      d.addEventListener('keydown', (e) => {
        if (drawer.hidden) return;
        if (e.key === 'Escape') {
          e.preventDefault();
          closeDrawer();
          return;
        }
        if (e.key === 'Tab') {
          const focusables = $$('a[href], button:not([disabled]), select:not([disabled]), input:not([disabled]), [tabindex]:not([tabindex="-1"])', drawer)
            .filter((el) => el.offsetParent !== null);
          if (!focusables.length) return;
          const first = focusables[0];
          const last = focusables[focusables.length - 1];
          if (e.shiftKey && d.activeElement === first) {
            e.preventDefault();
            focusEl(last);
          } else if (!e.shiftKey && d.activeElement === last) {
            e.preventDefault();
            focusEl(first);
          }
        }
      });
      bindCartInnerEvents();
    }

    /* Main Cart Page selling_plan switcher */
    $$('[data-page-selling-plan]').forEach((sel) => {
      if (sel.dataset.rdSpBound === '1') return;
      sel.dataset.rdSpBound = '1';
      sel.addEventListener('change', () => {
        changeCartLine({
          line: Number(sel.dataset.line),
          quantity: Number(sel.dataset.quantity),
          selling_plan: sel.value || null
        }, true);
      });
    });

    window.RuizCart = {
      open: openDrawer,
      close: closeDrawer,
      refresh: refreshCartUI,
      change: changeCartLine
    };
  }

  /* ---------- Service Blueprint Interactive Diagram ---------- */
  function setupServiceBlueprint(scope = d) {
    $$('.svc-hero .bp', scope).forEach((bp) => {
      if (bp.dataset.rdBpBound === '1') return;
      bp.dataset.rdBpBound = '1';

      const items = $$('.bp-item', bp);
      const btns = $$('.bp-layer', bp);
      const roIdx = $('.bp-ro-idx', bp);
      const roTxt = $('.bp-ro-text', bp);
      let selected = '1';

      const paint = (activeId, hotId) => {
        const shown = hotId || activeId;
        items.forEach((item) => {
          const id = item.dataset.bpItem;
          item.classList.toggle('is-active', id === activeId);
          item.classList.toggle('is-hot', Boolean(hotId) && id === hotId);
        });
        btns.forEach((btn) => {
          btn.setAttribute('aria-pressed', String(btn.dataset.layer === activeId));
        });
        const targetBtn = btns.find((b) => b.dataset.layer === shown);
        if (roIdx) roIdx.textContent = String(shown).padStart(2, '0');
        if (roTxt && targetBtn) roTxt.textContent = targetBtn.dataset.detail || '';
      };

      btns.forEach((btn) => {
        const id = btn.dataset.layer;
        btn.addEventListener('mouseenter', () => paint(selected, id));
        btn.addEventListener('mouseleave', () => paint(selected, null));
        btn.addEventListener('focus', () => paint(selected, id));
        btn.addEventListener('blur', () => paint(selected, null));
        btn.addEventListener('click', () => {
          selected = id;
          paint(selected, null);
        });
      });
    });
  }

  window.RuizTheme = {
    goTo,
    motionAllowed: () => isMotionAllowed()
  };

  function bindResizeRefresh() {
    if (resizeBound) return;
    resizeBound = true;
    let resizeTimer = null;
    const scheduleRefresh = () => {
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(() => {
        if (window.ScrollTrigger) ScrollTrigger.refresh();
      }, 180);
    };
    window.addEventListener('resize', scheduleRefresh, { passive: true });
    window.addEventListener('orientationchange', scheduleRefresh, { passive: true });
  }

  function cleanupSection(sectionEl) {
    if (!sectionEl) return;

    if (window.ScrollTrigger) {
      ScrollTrigger.getAll().forEach((st) => {
        const trig = st.trigger;
        if (trig && (trig === sectionEl || sectionEl.contains(trig))) {
          st.kill();
        }
      });
    }

    $$('.built-stage', sectionEl).forEach((stage) => {
      if (stage._rdAutoTween) {
        stage._rdAutoTween.kill();
        stage._rdAutoTween = null;
      }
      if (stage._rdBuiltAbort) {
        stage._rdBuiltAbort.abort();
        stage._rdBuiltAbort = null;
      }
      delete stage.dataset.rdBuiltAnim;
      const dev = $('.device', stage);
      const shot = $('.built-shot', stage);
      if (dev) delete dev.dataset.rdAutoHoverBound;
      if (window.gsap) {
        if (dev) gsap.set(dev, { clearProps: 'transform' });
        if (shot) gsap.set(shot, { clearProps: 'transform' });
      }
    });

    $$('.stack', sectionEl).forEach((stack) => {
      delete stack.dataset.rdStackAnim;
      if (window.gsap) {
        $$('.stack-inner, .stack-dim', stack).forEach((el) => {
          gsap.set(el, { clearProps: 'transform,opacity' });
        });
      }
    });

    $$('.hero-vcols', sectionEl).forEach((vcols) => {
      if (vcols._rdHeroRafs) {
        vcols._rdHeroRafs.forEach((id) => cancelAnimationFrame(id));
        vcols._rdHeroRafs.clear();
        vcols._rdHeroRafs = null;
      }
      if (vcols._rdHeroAbort) {
        vcols._rdHeroAbort.abort();
        vcols._rdHeroAbort = null;
      }
      $$('.hero-vtrack', vcols).forEach((track) => {
        if (typeof track.getAnimations === 'function') {
          track.getAnimations().forEach((anim) => {
            anim.playbackRate = 1;
          });
        }
      });
      delete vcols.dataset.rdHeroShowcaseBound;
    });

    $$('.marquee', sectionEl).forEach((marquee) => {
      if (marquee._rdAbort) {
        marquee._rdAbort.abort();
        marquee._rdAbort = null;
      }
      delete marquee.dataset.rdMarqueeBound;
    });

    $$('.rail-wrap', sectionEl).forEach((wrap) => {
      if (wrap._rdRailRaf) {
        cancelAnimationFrame(wrap._rdRailRaf);
        wrap._rdRailRaf = null;
      }
      if (wrap._rdRailAbort) {
        wrap._rdRailAbort.abort();
        wrap._rdRailAbort = null;
      }
      delete wrap.dataset.rdRailBound;
    });
  }

  /* ---------- Floating Back-to-Top Button (shows after Hero / 1st Section) ---------- */
  let floatingTopBound = false;
  function setupFloatingActions() {
    const topBtn = $('#rd-back-to-top');
    if (!topBtn || floatingTopBound) return;
    floatingTopBound = true;

    const getThreshold = () => {
      const firstSec = $('#main > .shopify-section, #main > section, .hero');
      if (firstSec) {
        const bottom = firstSec.offsetTop + firstSec.offsetHeight;
        if (bottom > 240) return Math.max(260, bottom - 120);
      }
      return Math.max(320, Math.round(window.innerHeight * 0.85));
    };

    let threshold = getThreshold();
    const updateVisibility = (scrollY) => {
      const y = typeof scrollY === 'number' ? scrollY : (window.scrollY || root.scrollTop || 0);
      const visible = y > threshold;
      topBtn.classList.toggle('is-visible', visible);
      topBtn.setAttribute('aria-hidden', String(!visible));
      topBtn.setAttribute('tabindex', visible ? '0' : '-1');
    };

    topBtn.addEventListener('click', () => {
      goTo(0);
    });

    window.addEventListener('scroll', () => updateVisibility(), { passive: true });
    window.addEventListener('resize', () => {
      threshold = getThreshold();
      updateVisibility();
    }, { passive: true });

    if (lenis && typeof lenis.on === 'function') {
      lenis.on('scroll', (e) => updateVisibility(e && typeof e.scroll === 'number' ? e.scroll : undefined));
    }

    updateVisibility();
  }

  function boot(scope = d) {
    setupCoreScroll();
    setupHeader(scope);
    setupScrollChoreography(scope);
    setupHeroShowcase(scope);
    setupMarquee(scope);
    setupServiceBlueprint(scope);
    setupRail(scope);
    setupProjectModal();
    setupQuoteBand(scope);
    setupAnchors(scope);
    setupCartDrawer();
    setupFloatingActions();
    bindResizeRefresh();
  }

  const refreshOnFonts = () => {
    if (d.fonts && d.fonts.ready) {
      d.fonts.ready.then(() => {
        if (window.ScrollTrigger) ScrollTrigger.refresh();
      });
    }
  };

  if (d.readyState === 'loading') {
    d.addEventListener('DOMContentLoaded', () => {
      boot(d);
      refreshOnFonts();
    });
  } else {
    boot(d);
    refreshOnFonts();
  }

  window.addEventListener('load', () => {
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  });

  d.addEventListener('shopify:section:unload', (e) => {
    cleanupSection(e.target);
  });

  d.addEventListener('shopify:section:load', (e) => {
    const sectionEl = e.target || d;
    cleanupSection(sectionEl);
    boot(sectionEl);
    if (window.ScrollTrigger) ScrollTrigger.refresh();
  });
})();
