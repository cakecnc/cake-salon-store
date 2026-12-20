// Injected into the pinned Cake Salon page module, alongside CsSheetShowcase.
// Take React and JSX from the host so there is a single component tree.
function useDessertCycle(React, jsx, lang, active, setActive, count) {
  const stage = React.useRef(null);
  const [motion, setMotion] = React.useState(null);
  const [paused, setPaused] = React.useState(false);
  const [visible, setVisible] = React.useState(false);
  const [holding, setHolding] = React.useState(false);
  const [previous, setPrevious] = React.useState(null);
  const [restart, setRestart] = React.useState(0);
  const running = motion && visible && !paused && !holding;
  const labels = {
    ko: ['제품 자동 전환 일시정지', '제품 자동 전환 재생'],
    en: ['Pause dessert slideshow', 'Play dessert slideshow'],
    ja: ['商品の自動切替を一時停止', '商品の自動切替を再生'],
    zh: ['暂停自动轮播', '开始自动轮播'],
  }[lang];

  React.useEffect(() => {
    const node = stage.current;
    const hero = node.closest('.hero');
    const reduced = matchMedia('(prefers-reduced-motion: reduce)');
    let inView = false;
    const update = () => {
      if (reduced.matches) setPrevious(null);
      setMotion(!reduced.matches);
      setVisible(!document.hidden && inView);
    };
    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= 0.3;
      update();
    }, { threshold: [0, 0.3] });
    const actions = hero.querySelector('.actions');
    const picks = hero.querySelector('.picks');
    const hover = matchMedia('(hover: hover)');
    const hold = () => {
      // A purchase or inquiry must never silently switch products mid-action.
      setHolding(actions.contains(document.activeElement) ||
        picks.querySelector(':focus-visible') !== null ||
        (hover.matches && (actions.matches(':hover') || picks.matches(':hover'))));
    };
    // Recheck once the browser has transferred focus to the next element.
    const afterFocus = () => queueMicrotask(hold);
    const zones = [actions, picks];
    hold();
    hero.addEventListener('focusin', afterFocus);
    hero.addEventListener('focusout', afterFocus);
    zones.forEach(zone => {
      zone.addEventListener('pointerenter', hold);
      zone.addEventListener('pointerleave', hold);
    });
    reduced.addEventListener('change', update);
    document.addEventListener('visibilitychange', update);
    observer.observe(node);
    update();
    return () => {
      observer.disconnect();
      reduced.removeEventListener('change', update);
      document.removeEventListener('visibilitychange', update);
      hero.removeEventListener('focusin', afterFocus);
      hero.removeEventListener('focusout', afterFocus);
      zones.forEach(zone => {
        zone.removeEventListener('pointerenter', hold);
        zone.removeEventListener('pointerleave', hold);
      });
    };
  }, []);

  React.useEffect(() => {
    if (!running) return;
    const actions = stage.current.closest('.hero').querySelector('.actions');
    const id = setInterval(() => {
      if (document.hidden || actions.contains(document.activeElement)) return;
      const images = stage.current.querySelectorAll('.cc-cake-visual img');
      for (let step = 1; step < count; step++) {
        const next = (active + step) % count;
        if (images[next].complete && images[next].naturalWidth > 0) {
          setPrevious(active);
          setActive(next);
          return;
        }
      }
    }, 6000);
    return () => clearInterval(id);
  }, [running, active, count, setActive, restart]);

  function choose(next) {
    if (active === next) {
      setRestart(n => n + 1);
      return;
    }
    setPrevious(motion ? active : null);
    setActive(next);
  }

  function slides(render) {
    // Preserve the existing server markup until hydration completes.
    if (motion === null) return jsx.jsx('figure', {
      className: 'cc-cake-visual', children: render(active),
    });
    const label = labels[Number(paused)];
    return jsx.jsxs(React.Fragment, {children: [
      jsx.jsx('style', {children: DESSERT_CSS}),
      Array.from({ length: count }, (_, index) => jsx.jsx('figure', {
        className: 'cc-cake-visual',
        'aria-hidden': index !== active,
        'data-slide': index === active ? (previous === null ? 'first' : 'enter')
          : index === previous ? 'leave' : 'hidden',
        children: render(index),
      }, index)),
      motion && jsx.jsx('button', {
        type: 'button', className: 'dessert-toggle', title: label, 'aria-label': label,
        onClick: () => setPaused(value => !value),
        children: paused ? '▶' : 'Ⅱ',
      }),
    ]});
  }

  return { stage, slides, choose, live: running ? 'off' : 'polite', paused: paused || !visible };
}
