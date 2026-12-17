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

  initCountdown();
  initMarquee();
  initCards();
})();
