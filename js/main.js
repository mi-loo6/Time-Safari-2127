(() => {
  'use strict';

  // ----------------------------------------------------------
  // 開園までのカウントダウン
  // data-countdown に開園日時を入れる（例: 2027-02-06T10:00:00+09:00）
  // ----------------------------------------------------------
  const initCountdown = () => {
    const root = document.querySelector('[data-countdown]');
    if (!root) return;

    const target = new Date(root.dataset.countdown).getTime();
    if (Number.isNaN(target)) return;

    const units = {
      days: root.querySelector('[data-countdown-unit="days"]'),
      hours: root.querySelector('[data-countdown-unit="hours"]'),
      minutes: root.querySelector('[data-countdown-unit="minutes"]'),
      seconds: root.querySelector('[data-countdown-unit="seconds"]'),
    };
    const pad = (n) => String(n).padStart(2, '0');
    let timerId = null;

    const update = () => {
      const remain = Math.max(0, Math.floor((target - Date.now()) / 1000));

      units.days.textContent = pad(Math.floor(remain / 86400));
      units.hours.textContent = pad(Math.floor((remain % 86400) / 3600));
      units.minutes.textContent = pad(Math.floor((remain % 3600) / 60));
      units.seconds.textContent = pad(remain % 60);

      if (remain === 0 && timerId) clearInterval(timerId);
    };

    update();
    timerId = setInterval(update, 1000);
  };

  // ----------------------------------------------------------
  // カードの列を複製して、途切れずに横に流れるようにする
  // ----------------------------------------------------------
  const initMarquee = () => {
    document.querySelectorAll('[data-marquee]').forEach((track) => {
      Array.from(track.children).forEach((item) => {
        const clone = item.cloneNode(true);
        clone.setAttribute('aria-hidden', 'true');
        clone.querySelectorAll('button, a').forEach((el) => el.setAttribute('tabindex', '-1'));
        track.appendChild(clone);
      });
    });
  };

  // ----------------------------------------------------------
  // カードの列を、指やマウスのドラッグ・横スクロールでも動かせるようにする
  // （自動で流れるCSSアニメーションの再生位置をずらすので、途切れずにループする）
  // ----------------------------------------------------------
  const initMarqueeDrag = () => {
    const DRAG_START = 6; // これ以上（px）動いたらドラッグ、それ未満はタップとして扱う
    const FRICTION = 0.95; // 指を離したあとの滑り（1に近いほど長く滑る）

    document.querySelectorAll('[data-marquee]').forEach((track) => {
      const row = track.parentElement;
      let pointerId = null;
      let startX = 0;
      let lastX = 0;
      let lastTime = 0;
      let velocity = 0; // 1ミリ秒あたりに動いたpx
      let dragging = false;
      let ignoreClick = false; // ドラッグの直後に、カードが裏返らないようにする
      let glideId = null;

      // 列を dx（px）だけ横に動かす
      const move = (dx) => {
        const animation = track.getAnimations()[0];
        if (!animation) {
          row.scrollLeft -= dx; // 「動きを減らす」設定のときは普通の横スクロール
          return;
        }
        const { duration, direction } = animation.effect.getComputedTiming();
        const sign = direction === 'reverse' ? 1 : -1;
        const loopWidth = track.offsetWidth / 2; // 複製した分を除いた1周の長さ
        const time = animation.currentTime + (sign * dx * duration) / loopWidth;
        animation.currentTime = (((time % duration) + duration) % duration) + duration; // マイナスにならないようにする
      };

      const stopGlide = () => {
        cancelAnimationFrame(glideId);
        row.classList.remove('quiz__row--dragging');
      };

      // 指を離したあと、少し滑ってから自動の流れに戻る
      const glide = (prev) => {
        glideId = requestAnimationFrame((now) => {
          const dt = Math.max(now - prev, 0);
          move(velocity * dt);
          velocity *= FRICTION ** (dt / 16);
          if (Math.abs(velocity) < 0.02) stopGlide();
          else glide(now);
        });
      };

      row.addEventListener('pointerdown', (e) => {
        if (pointerId !== null || e.button !== 0) return;
        stopGlide();
        pointerId = e.pointerId;
        startX = e.clientX;
        lastX = e.clientX;
        lastTime = performance.now();
        velocity = 0;
        dragging = false;
        ignoreClick = false;
      });

      window.addEventListener('pointermove', (e) => {
        if (e.pointerId !== pointerId) return;
        if (!dragging) {
          if (Math.abs(e.clientX - startX) < DRAG_START) return;
          dragging = true;
          lastX = e.clientX;
          row.classList.add('quiz__row--dragging');
          if (row.contains(document.activeElement)) document.activeElement.blur(); // フォーカスが残ると止まったままになるため
        }
        const now = performance.now();
        const dx = e.clientX - lastX;
        move(dx);
        velocity = velocity * 0.4 + (dx / Math.max(now - lastTime, 1)) * 0.6;
        lastX = e.clientX;
        lastTime = now;
      });

      const end = (e) => {
        if (e.pointerId !== pointerId) return;
        pointerId = null;
        if (!dragging) return;
        dragging = false;
        ignoreClick = true;
        setTimeout(() => { ignoreClick = false; }, 0);
        const now = performance.now();
        if (now - lastTime > 80) velocity = 0; // 止めてから離したときは滑らせない
        glide(now);
      };
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);

      row.addEventListener('click', (e) => {
        if (!ignoreClick) return;
        e.preventDefault();
        e.stopPropagation();
      }, true);

      // トラックパッドの2本指の横スクロール（縦スクロールはそのままページを動かす）
      row.addEventListener('wheel', (e) => {
        if (!track.getAnimations().length || Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.preventDefault();
        stopGlide();
        move(-e.deltaX);
      }, { passive: false });
    });
  };

  // ----------------------------------------------------------
  // カードをタップで裏返す
  // ----------------------------------------------------------
  const initCards = () => {
    document.addEventListener('click', (e) => {
      const card = e.target.closest('.card');
      if (!card) return;

      const isFlipped = card.classList.toggle('card--flipped');
      card.setAttribute('aria-pressed', String(isFlipped));
    });
  };

  // ----------------------------------------------------------
  // プレイスタイル：スクロールでレシートが1枚ずつ印刷されて出てくる
  // 1枚目が出る → 止まる → 2枚目が出て1枚目を下へ押し出す → 止まる → 3枚目…
  // ----------------------------------------------------------
  const initPlaystyle = () => {
    const section = document.querySelector('[data-playstyle]');
    if (!section) return;

    const papers = section.querySelector('[data-playstyle-papers]');
    const receipts = Array.from(papers.children);
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const HOLD = 0.7; // 1枚出し終わってから次が出るまでの「止まる」長さ（出てくる長さ＝1）
    let stops = []; // 帯の位置（translateY）。[全部隠れた状態, 1枚目, 2枚目, 3枚目]
    let ticking = false;

    const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    const clamp = (n) => Math.min(Math.max(n, 0), 1);

    // 各レシートの上端がスリットに来る位置を測る
    const measure = () => {
      stops = [
        -(papers.offsetHeight + 20),
        ...receipts.map((receipt) => -receipt.offsetTop),
      ];
    };

    // スクロール量（0〜1）→ 帯の位置
    const getY = (progress) => {
      const moves = stops.length - 1;
      const unit = 1 + HOLD;
      const x = progress * moves * unit;
      const i = Math.min(Math.floor(x / unit), moves - 1);
      const t = easeInOut(Math.min((x - i * unit) / 1, 1));
      return stops[i] + (stops[i + 1] - stops[i]) * t;
    };

    const update = () => {
      ticking = false;
      const rect = section.getBoundingClientRect();
      const vh = window.innerHeight;
      // セクションが画面の半分まで来たら印刷スタート、セクションの下端が画面の下に来たら終わり
      const start = vh * 0.5;
      const progress = clamp((start - rect.top) / (rect.height - vh + start));
      papers.style.transform = `translateY(${getY(progress)}px)`;
    };

    const requestUpdate = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };

    const refresh = () => {
      measure();
      update();
    };

    const enable = () => {
      section.classList.add('playstyle--animated');
      refresh();
      window.addEventListener('scroll', requestUpdate, { passive: true });
      window.addEventListener('resize', refresh);
    };

    const disable = () => {
      section.classList.remove('playstyle--animated');
      papers.style.transform = '';
      window.removeEventListener('scroll', requestUpdate);
      window.removeEventListener('resize', refresh);
    };

    // 「動きを減らす」設定のときは動かさない（設定が途中で変わっても対応）
    const apply = () => (reducedMotion.matches ? disable() : enable());
    reducedMotion.addEventListener('change', apply);
    apply();

    // 画像やフォントの読み込みで高さが変わったら測り直す
    window.addEventListener('load', () => !reducedMotion.matches && refresh());
    document.fonts?.ready.then(() => !reducedMotion.matches && refresh());
  };

  // ----------------------------------------------------------
  // ヒーローの動物：画面に入ったら、左から順番にポップに登場
  // （順番と遅れ時間は scss/_hero.scss の .hero__visual--shown）
  // ----------------------------------------------------------
  const initHeroPop = () => {
    const visual = document.querySelector('[data-hero-pop]');
    if (!visual) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (!('IntersectionObserver' in window)) return;

    visual.classList.add('hero__visual--pop'); // 登場前は隠す

    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        visual.classList.add('hero__visual--shown');
        observer.disconnect(); // 1回だけ
      });
    }, { threshold: 0.3 }); // 3割見えたらスタート

    observer.observe(visual);
  };

  // ----------------------------------------------------------
  // ファーストビュー：スクロールで図鑑のページがめくれる
  // 右端（綴じ目）を軸に、1枚目 → 2枚目 → 3枚目 → 4枚目 の順に表示
  // ----------------------------------------------------------
  const initFv = () => {
    const section = document.querySelector('[data-fv]');
    if (!section) return;

    const pages = Array.from(section.querySelectorAll('.fv__page'));
    const buttons = Array.from(section.querySelectorAll('[data-fv-index]'));
    const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

    const turns = pages.length - 1; // めくる回数（4ページなら3回）
    const HOLD = 0.8; // 1ページを見せて止まる長さ（めくる長さ＝1）
    const unit = 1 + HOLD;
    const total = HOLD + turns * unit; // 最初に1ページ目で止まる分＋（めくる＋止まる）×回数
    const inner = section.querySelector('.fv__inner');
    let animated = false;
    let ticking = false;

    const clamp = (n, min = 0, max = 1) => Math.min(Math.max(n, min), max);
    const easeInOut = (t) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

    // セクションの中でどれだけスクロールしたか（0〜1）
    const getProgress = () => {
      const rect = section.getBoundingClientRect();
      const range = rect.height - inner.offsetHeight; // 固定されている間のスクロール量
      return range > 0 ? clamp(-rect.top / range) : 0;
    };

    // i枚目のページがどれだけめくれたか（0〜1）
    const getTurn = (progress, i) => {
      const start = HOLD + i * unit; // i枚目がめくれ始める位置
      return easeInOut(clamp((progress * total - start) / 1));
    };

    const setActive = (index) => {
      buttons.forEach((button, i) => {
        const isActive = i === index;
        button.classList.toggle('fv__index-button--active', isActive);
        button.setAttribute('aria-current', isActive ? 'true' : 'false');
      });
    };

    const update = () => {
      ticking = false;
      const progress = getProgress();
      let current = 0;

      pages.forEach((page, i) => {
        if (i === turns) return; // 最後のページはめくらない
        const t = getTurn(progress, i);
        const lift = Math.sin(t * Math.PI); // めくっている途中ほど大きくなる
        // 右端を軸に回転。左下の角から持ち上がるように少し傾ける
        page.style.transform = t > 0
          ? `rotateY(${t * 180}deg) rotateX(${lift * -8}deg) translateZ(${lift * 20}px)`
          : '';
        page.style.setProperty('--shade', lift.toFixed(3));
        page.style.visibility = t >= 1 ? 'hidden' : ''; // めくり終わったページは隠す
        if (t >= 0.5) current = i + 1;
      });

      setActive(current);
    };

    const requestUpdate = () => {
      if (ticking) return;
      ticking = true;
      requestAnimationFrame(update);
    };

    // アイコンを押したら、そのページが開いている位置までスクロール
    buttons.forEach((button) => {
      button.addEventListener('click', () => {
        const index = Number(button.dataset.fvIndex);
        if (!animated) return;
        const range = section.offsetHeight - inner.offsetHeight;
        const progress = (HOLD * 0.5 + index * unit) / total; // そのページで止まっている位置の真ん中あたり
        const y = section.getBoundingClientRect().top + window.scrollY + range * progress;
        window.scrollTo({ top: y, behavior: 'smooth' });
      });
    });

    const enable = () => {
      animated = true;
      section.classList.add('fv--animated');
      update();
      window.addEventListener('scroll', requestUpdate, { passive: true });
      window.addEventListener('resize', requestUpdate);
    };

    const disable = () => {
      animated = false;
      section.classList.remove('fv--animated');
      pages.forEach((page) => {
        page.style.transform = '';
        page.style.visibility = '';
        page.style.removeProperty('--shade');
      });
      setActive(0);
      window.removeEventListener('scroll', requestUpdate);
      window.removeEventListener('resize', requestUpdate);
    };

    // 「動きを減らす」設定のときは動かさない（1ページ目だけ表示）
    const apply = () => (reducedMotion.matches ? disable() : enable());
    reducedMotion.addEventListener('change', apply);
    apply();
  };

  // ----------------------------------------------------------
  // SPIRAL WORLD：アトラクションのカードを矢印ボタンで1枚ずつ動かす
  // 端まで来たら反対側の端に戻る（指のスワイプは、CSSの横スクロールでそのまま動く）
  // ----------------------------------------------------------
  const initSlider = () => {
    document.querySelectorAll('[data-slider]').forEach((root) => {
      const list = root.querySelector('[data-slider-list]');
      const prev = root.querySelector('[data-slider-prev]');
      const next = root.querySelector('[data-slider-next]');
      if (!list || !prev || !next) return;

      // カード1枚＋すき間の幅
      const step = () => {
        const items = list.children;
        return items.length > 1 ? items[1].offsetLeft - items[0].offsetLeft : list.clientWidth;
      };

      const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
      const move = (dir) => {
        const max = list.scrollWidth - list.clientWidth;
        let left = list.scrollLeft + dir * step();
        if (dir > 0 && list.scrollLeft >= max - 1) left = 0; // 最後のカード → 最初へ
        if (dir < 0 && list.scrollLeft <= 1) left = max; // 最初のカード → 最後へ
        list.scrollTo({ left, behavior: reducedMotion.matches ? 'auto' : 'smooth' });
      };

      prev.addEventListener('click', () => move(-1));
      next.addEventListener('click', () => move(1));
    });
  };

  initFv();
  initSlider();
  initCountdown();
  initMarquee();
  initMarqueeDrag();
  initCards();
  initPlaystyle();
  initHeroPop();
})();
