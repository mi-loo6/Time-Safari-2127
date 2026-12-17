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

  initCountdown();
  initMarquee();
  initCards();
  initPlaystyle();
  initHeroPop();
})();
