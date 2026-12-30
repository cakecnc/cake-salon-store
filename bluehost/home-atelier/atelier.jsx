// Composed inside the verified static page module. Reuse its React, language,
// theme, motion controllers, product links, design library and inquiry form.
export default function createAtelier({
  React, jsx, copy, rules, cycleHook, Arrow, Heading, Showcase,
  Wraps, Samples, out, store, blank, print, wraps, rounds, purposes
}) {
  const { useState, useEffect } = React;
  const { formats, recommend, editable, fill, withSelection } = rules;
  const photos = [
    ['/optimized/cookie-thank-you-480-6cef5502f88b.webp', '/optimized/cookie-thank-you-960-f2e9663f920d.webp'],
    ['/optimized/macaron-thin-floral-480-5d0ff7c287c0.webp', '/optimized/macaron-thin-floral-960-b162407b54a4.webp'],
    ['/salon-20261213/wrap-fruit-480-94a63348f4c2.webp', '/salon-20261213/wrap-fruit-960-6949af7ebfe4.webp']
  ];
  const heroOrder = [2, 0, 1];
  const format = (pattern, values) => pattern.replace(/\{(\w+)\}/g, (_, key) => values[key]);
  const packText = (t, result) => result.packs === 1 ? t.onePack : format(t.packs, result);
  const modified = e => e.metaKey || e.ctrlKey || e.shiftKey || e.altKey;

  function Photo({ kind, alt, priority = false }) {
    const [small, large] = photos[kind];
    return <img src={large} alt={alt} width="960" height="720"
      srcSet={small + ' 480w, ' + large + ' 960w'}
      sizes="(max-width: 760px) 91vw, (max-width: 1350px) 46vw, 610px"
      loading={priority ? 'eager' : 'lazy'} fetchPriority={priority ? 'high' : 'auto'} />;
  }

  function Hero({ lang, wave, plan }) {
    const [slide, setSlide] = useState(0);
    const cycle = cycleHook(React, jsx, lang, slide, setSlide, heroOrder.length);
    const t = plan.t;
    const start = e => {
      if (!modified(e)) plan.start(heroOrder[slide]);
    };
    return <section id="top" className="hero atelier">
      <div className="shell lead-grid">
        <div className="lead">
          <p className="eyebrow">{t.label}</p>
          <h1>{t.title[0]}<br /><em>{t.title[1]}</em></h1>
          <p className="intro">{t.intro[0]}<br />{t.intro[1]}</p>
          <div className="actions">
            <a className="btn" href="#size-finder" onClick={start}>{t.find}<Arrow /></a>
            <a className="at-blank" href={blank} {...out}>{t.blank}<Arrow out /></a>
          </div>
        </div>
        <div className="exhibit">
          <div className="stage inspiration-card" ref={cycle.stage} data-paused={cycle.paused}>
            {cycle.slides(i => <Photo kind={heroOrder[i]} priority alt={t.photos[heroOrder[i]]} />)}
          </div>
          <div className="picks" role="group" aria-label={t.type}>
            {heroOrder.map((kind, i) =>
              <button key={kind} type="button" aria-pressed={i === slide}
                onClick={() => { cycle.choose(i); plan.pick(kind); }}>
                <img alt="" width="40" height="30" src={photos[kind][0]} />
                <span>{t.types[kind]}</span>
              </button>)}
          </div>
        </div>
      </div>
      {wave}
    </section>;
  }

  function usePlan(lang, choose, manual) {
    const t = copy[lang];
    const [input, set] = useState({ kind: 0, diameter: '', quantity: '1', custom: false, explicit: false });
    const update = change => set(prev => ({ ...prev, explicit: true, ...change }));
    const pick = kind => set(prev => prev.kind === kind ? { ...prev, explicit: true } :
      { ...prev, kind, diameter: '', custom: false, explicit: true });
    // Only a deliberate choice can change the order. The slideshow can run independently.
    const start = kind => { if (!input.explicit) pick(kind); };
    const result = recommend(input);
    const { kind, custom, quantity } = input;
    const { size, width } = result;
    const name = result.withWraps ? t.set : size ? format(t.round, { size }) : '';
    const link = rounds[result.storeIndex];

    function selection() {
      if (!input.explicit || result.error) return null;
      const notes = [t.types[kind]];
      if (width) notes.push(format(t.flat, { width }));
      if (custom) notes.push(t.customSize);
      if (kind > 2) notes.push(t.hints[kind - 3]);
      if (size) notes.push(name, packText(t, result));
      return { purpose: purposes[kind], product: t.types[kind], size: name,
        quantity, notes: notes.join(' · ') };
    }
    function ask(event, request) {
      if (modified(event)) return;
      const next = withSelection(request, selection());
      if (next) choose(next);
    }
    function recordInput(event) {
      const field = event.target;
      const form = field.closest('#custom-design');
      if (!form) return;
      const key = field.tagName === 'TEXTAREA' ? 'notes' :
        editable[Array.from(form.querySelectorAll('input')).indexOf(field)];
      if (key) manual.current.add(key);
    }
    function capture(event) {
      const target = event.target;
      if (target.closest('#custom-design .purpose-grid button')) manual.current.add('purpose');
      if (target.closest('#menu a[href="#custom-design"]')) ask(event);
      const button = target.closest('#sheet-show .cs-choices button');
      if (button) pick(Array.from(button.parentElement.children).indexOf(button));
    }
    return { t, input, update, pick, start, recordInput, capture, result, name, link, ask };
  }

  function OrderLink({ plan, className }) {
    const { result, t, link, name, ask } = plan;
    if (result.error) return <a href="#size-finder" className={className}>{t.find}<Arrow /></a>;
    if (result.ask) return <a href="#custom-design" className={className} onClick={ask}>{t.ask}<Arrow /></a>;
    return <a href={link} className={className} {...out}>{format(t.shop, { name })}<Arrow out /></a>;
  }

  function Recommendation({ plan }) {
    const { t, input, result, ask, name } = plan;
    const { error, extra, margin, perPack, packs, size } = result;
    const errors = { empty: t.empty, diameter: t.invalid, quantity: t.badCount };
    let message = input.kind > 2 ? t.hints[input.kind - 3] : input.custom ? t.customHelp : t.small;
    return <div className="at-result">
      <div aria-live="polite" aria-atomic="true" id="at-feedback">
        {error ? <p>{errors[error]}</p> : result.ask ? <p>{message}</p> : <>
          <h3>{name} <b>{packText(t, result)}</b></h3>
          <p>{result.withWraps ? t.cake : format(t.contents, { perPack, packs, total: perPack * packs })}
            {extra > 0 && ' ' + format(t.extra, result)}</p>
          <p>{margin ? format(t.margin, result) : t.exact}</p>
        </>}
      </div>
      {!error && <div className="at-buy">
        <OrderLink plan={plan} className="btn" />
        {size && <a href="#custom-design" className="at-link" onClick={ask}>{t.nav[4]}<Arrow /></a>}
      </div>}
      {input.kind === 2 && <a className="at-link" {...out} href={wraps[0]}>{t.wrap}<Arrow out /></a>}
    </div>;
  }

  function SizeChart({ t, size }) {
    return <div className="at-compare">
      <h3>{t.compare}</h3>
      <div className="at-circles">
        {formats.map(({ size: mm }, i) =>
          <div key={mm} data-match={size === mm}>
            <span aria-hidden="true" style={{ '--mm': mm }} />
            <strong>{mm}mm</strong><small>{t.units[i]}</small>
          </div>)}
      </div>
      <p>{t.scale}</p>
    </div>;
  }

  function Finder({ plan }) {
    const { t, result, input, pick, update } = plan;
    const { kind, custom, diameter, quantity } = input;
    return <section className="shell block" id="size-finder">
      <div className="row">
        <Heading label="SIZE GUIDE">{t.find}</Heading>
        <a className="view" href="/printing-guide/">{t.guide}<Arrow /></a>
      </div>
      <div className="at-finder">
        <div className="at-control">
          <div className="at-kind"><label htmlFor="dessert-kind">{t.finder}</label>
            <div>
              {kind < 3 && <img src={photos[kind][0]} alt="" loading="lazy" width="52" height="39" />}
              <select id="dessert-kind" value={kind} onChange={e => pick(Number(e.target.value))}>
                {t.types.map((label, i) => <option key={i} value={i}>{label}</option>)}
              </select>
            </div>
          </div>
          <div className="at-inputs">
            {kind < 3 && !custom &&
              <label>{t.diameter} (mm)
                <input inputMode="decimal" type="text" id="flat-mm" placeholder={['60', '40', '150'][kind]}
                  value={diameter} aria-invalid={result.error === 'diameter'}
                  aria-describedby="flat-guide at-feedback" onChange={e => update({ diameter: e.target.value })} />
              </label>}
            <label>{t.quantity}
              <input inputMode="numeric" type="text" id="piece-count"
                value={quantity} aria-invalid={result.error === 'quantity'}
                aria-describedby="at-feedback" onChange={e => update({ quantity: e.target.value })} />
            </label>
          </div>
          {kind < 3 && <>
            {!custom && <p className="at-help" id="flat-guide">{t.measure}</p>}
            <label className="at-check">
              <input type="checkbox" checked={custom} onChange={e => update({ custom: e.target.checked })} />
              {t.custom}
            </label>
          </>}
          {kind === 0 && !custom && !diameter && quantity === '1' &&
            <button className="at-example" type="button"
            onClick={() => update({ kind: 0, diameter: '60', quantity: '24', custom: false })}>{t.tryExample}</button>}
          <Recommendation plan={plan} />
        </div>
        <div>
          <SizeChart t={t} size={result.size} />
          <details className="at-layout">
            <summary>{t.formCompare}</summary>
            <div>
              <a href="#size-finder">
                <span className="at-round" aria-hidden="true" />{t.own[0]}
              </a>
              <a href={print} {...out}>
                <span className="at-page" aria-hidden="true" />{t.own[1]}
              </a>
            </div>
            <p>{t.sampleOnly}</p>
          </details>
        </div>
      </div>
    </section>;
  }

  function Products({ t, lang, existing, art }) {
    return <section className="shell block" id="products">
      <div className="row">
        <Heading label="ORDER GUIDE">{t.productTitle}</Heading>
        <a className="view" href={store} {...out}>{existing.shop}<Arrow out /></a>
      </div>
      <div className="at-offers">
        {t.priceLabel.map((who, i) => {
          const link = [print, blank, '#business'][i];
          return <article key={who} className="product-card" id={['print', 'a4', 'at-group'][i]}>
            <a className="at-art" href={link} aria-label={[t.print, existing.options[1][4], t.nav[3]][i]}
              {...(i === 2 ? {} : out)}>
              {i === 2 ? <img src="/salon-20261213/cs-diecut-1ca2e01bedf0.webp" loading="lazy"
                alt={t.example[2]} width="512" height="512" /> :
                React.cloneElement(art[1 - i], { sizes: '(max-width: 760px) 91vw, 380px' })}
            </a>
            <div className="at-offer-body">
              <p className="eyebrow">{who}</p>
              <h3>{[t.printName, existing.options[1][1], t.bulk][i]}</h3>
              <strong>{i === 2 ? t.quote : existing.options[i][3]} {i === 1 && <small>{existing.pack}</small>}</strong>
              <p>{t.short[i]}</p>
              <div className="links">
                <a href={link} {...(i === 2 ? {} : out)}>
                  {[t.print, existing.options[1][4], t.nav[3]][i]}<Arrow out={i !== 2} />
                </a>
                {i === 0 && <a href="#size-finder">{t.own[0]}<Arrow /></a>}
              </div>
            </div>
          </article>;
        })}
      </div>
      <Wraps lang={lang} />
      <p className="note">{existing.note} <a className="at-link" href="/printing-guide/">{t.guide}<Arrow /></a></p>
    </section>;
  }

  function Steps({ t, existing, originalSteps }) {
    return <section id="how" className="tutorial">
      <div className="shell how-grid">
        <div className="at-process">
          <img src="/optimized/icing-sheet-process-960-c693c8d7b340.webp" width="960" height="540"
            alt="" loading="lazy" />
          <p>{existing.howIntro}</p>
        </div>
        <div>
          <Heading label="HOW TO USE">{t.process}</Heading>
          <ol className="at-steps">{t.steps.map((s, i) => <li key={i}><span aria-hidden="true">0{i + 1}</span>{s}</li>)}</ol>
          <details className="at-guide"><summary>{t.original}</summary>{originalSteps}</details>
        </div>
      </div>
    </section>;
  }

  const examples = [
    { image: '/optimized/macaron-thin-anniversary-480-29cdff3cec59.webp', kind: 1, purpose: 0 },
    { image: '/salon-20261213/cs-party-81ff5e1c4a3e.webp', kind: 0, purpose: 2 },
    { image: '/salon-20261213/cs-diecut-1ca2e01bedf0.webp', kind: 0, purpose: 1 },
    { image: '/optimized/coffee-thank-you-480-877e400381d2.webp', kind: 3, purpose: 4 },
    { image: '/gallery-photos-20261120/cs-w01.webp', kind: 0, purpose: 3 },
    { image: '/optimized/cotton-face-cat-480-453ae16d8276.webp', kind: 6, purpose: 5 }
  ];

  function Gallery({ plan, existing, choose, lang }) {
    const { t, ask } = plan;
    const [index, select] = useState(0);
    const example = examples[index];
    const inquire = e => {
      ask(e, { purpose: example.purpose, product: t.types[example.kind], size: '',
        notes: t.occasion[index] + ' · ' + t.example[index] });
    };
    return <section id="inspiration" className="gallery block">
      <div className="shell">
        <Heading label="DESIGN COLLECTION">{t.collection}</Heading>
        <div className="at-filter" role="group" aria-label={t.collection}>
          {t.occasion.map((name, i) => <button key={i} type="button" aria-pressed={index === i}
            onPointerEnter={e => { if (e.pointerType === 'mouse') select(i); }}
            onClick={() => select(i)}>{name}</button>)}
        </div>
        <div className="at-story">
          <div className="at-story-photo inspiration-card">
            <img src={example.image} alt={t.example[index]} loading="lazy" />
          </div>
          <div>
            <div aria-live="polite" aria-atomic="true">
              <h3>{t.example[index]}</h3>
              <p>{t.idea[index]}</p>
            </div>
            <a className="at-link" href="#custom-design" onClick={inquire}>{t.similar}<Arrow /></a>
          </div>
        </div>
        <div className="row at-gallery-more">
          <a className="view" href="#applications">{existing.use}<Arrow /></a>
          <a className="view" href="/designer?v=20261213a">{existing.studio}<Arrow out /></a>
        </div>
      </div>
      <details className="at-library">
        <summary className="shell">{t.all}</summary>
        <Samples t={existing} choose={choose} lang={lang} />
      </details>
    </section>;
  }

  function Business({ plan, image }) {
    const { t } = plan;
    const ask = e => plan.ask(e, { purpose: 1, product: '', size: '', notes: t.bulk });
    return <section id="business" className="business">
      <div className="shell pair">
        {image}
        <div>
          <p className="eyebrow">{t.bulk}</p>
          <h2>{t.business}</h2>
          <p>{t.brief}</p>
          <ul>{t.service.map(s => <li key={s}>{s}</li>)}</ul>
          <a href="#custom-design" className="btn" onClick={ask}>{t.group}<Arrow /></a>
        </div>
      </div>
    </section>;
  }

  function Dock({ plan }) {
    const [visible, setVisible] = useState(false);
    useEffect(() => {
      const start = document.querySelector('#size-finder .at-result');
      const stop = document.getElementById('custom-design');
      const header = document.querySelector('.site-header');
      const refresh = () => setVisible(start.getBoundingClientRect().bottom <= header.offsetHeight &&
        stop.getBoundingClientRect().top > window.innerHeight);
      const observer = new IntersectionObserver(refresh);
      observer.observe(start);
      observer.observe(stop);
      refresh();
      window.addEventListener('scroll', refresh, { passive: true });
      window.addEventListener('resize', refresh);
      return () => {
        observer.disconnect();
        window.removeEventListener('scroll', refresh);
        window.removeEventListener('resize', refresh);
      };
    }, []);
    if (!visible) return null;
    return <div className="mobile-cta at-dock"><OrderLink plan={plan} /></div>;
  }

  function Sections({ lang, existing, choose, plan, art, wave, originalSteps }) {
    const t = plan.t;
    return <>
      <Hero lang={lang} wave={wave} plan={plan} />
      <Showcase lang={lang} choose={choose} />
      <Finder plan={plan} />
      <Products t={t} lang={lang} existing={existing} art={art} />
      <Steps t={t} existing={existing} originalSteps={originalSteps} />
      <Gallery plan={plan} lang={lang} existing={existing} choose={choose} />
    </>;
  }
  return { fill, usePlan, Sections, Business, Dock };
}
