// An entirely local maker portal. The host owns entering/leaving computer mode.
const desktop = (() => {
  let root, desk, tab = 'apps', previousFocus, message = '';
  const releases = new Set();
  const icons = {
    home: '<path d="m3 10 9-7 9 7v10H7V10h10v10"/>',
    apps: '<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
    person: '<circle cx="12" cy="7" r="4"/><path d="M4 22v-4a8 8 0 0 1 16 0v4"/>',
    play: '<path d="m9 5 11 7-11 7z"/>',
    arrow: '<path d="M4 12h16m-6-6 6 6-6 6"/>',
    leave: '<path d="M10 3H4v18h6m-1-9h12m-5-5 5 5-5 5"/>',
    check: '<path d="m5 12 4 4L19 6"/>',
    stop: '<rect x="5" y="5" width="14" height="14" rx="1"/>',
  };
  const icon = name => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" aria-hidden="true">${icons[name] || icons.apps}</svg>`;
  const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

  function close() {
    if (!root || root.hidden) return;
    root.hidden = true;
    previousFocus?.focus?.({preventScroll: true});
    leaveComputer();
  }

  function render(focusKey) {
    desktopStill = false;
    const appearance = tab === 'appearance';
    const atHotel = hotel.active;
    const location = atHotel ? 'Hotel Aurelia' : 'Greenwich Office';
    const destination = atHotel ? 'Greenwich Office' : 'Hotel Aurelia';
    const list = appearance ? wardrobe.list : atHotel ? [] : challenges.list;
    root.innerHTML = `
      <div class="maker-browser" aria-hidden="true"><span class="maker-browser-dots">● ● ●</span><span class="maker-browser-tab"><span class="maker-mark small"></span> Power Apps</span><span class="maker-address">▣ &nbsp; make.powerapps.com <span>LOCAL SIMULATION</span></span></div>
      <header class="maker-topbar"><span class="maker-waffle" aria-hidden="true">⠿</span><span class="maker-brand"><span class="maker-mark"></span>Power Apps</span><span class="maker-environment"><small>Environment</small>${location} <span aria-hidden="true">⌄</span></span><span class="maker-avatar" title="Local player">${atHotel ? 'HA' : 'GO'}</span></header>
      <div class="maker-workspace">
        <nav class="maker-nav" aria-label="Maker portal">
          <div class="maker-nav-title">WORKSPACE</div>
          <button type="button" data-action="apps" aria-label="Home" aria-current="${appearance ? 'false' : 'page'}">${icon('home')}<span>Home</span></button>
          <button type="button" data-action="appearance" aria-label="Appearance" aria-current="${appearance ? 'page' : 'false'}">${icon('person')}<span>Appearance</span></button>
          <div class="maker-nav-rule"></div>
          <div class="maker-nav-caption">THIS COMPUTER</div>
          <div class="maker-machine"><span class="maker-online"></span><span>Dell workstation<small>${atHotel ? 'Hotel reception' : 'Connected to the office'}</small></span></div>
          <div class="maker-nav-bottom"><button type="button" data-action="leave" aria-label="Leave computer">${icon('leave')}<span>Leave computer</span><kbd>Esc</kbd></button></div>
        </nav>
        <main class="maker-main" id="maker-main">
          <div class="maker-breadcrumb">${location} <span>/</span> ${appearance ? 'Appearance' : atHotel ? 'Reception' : 'Maker home'}</div>
          <div class="maker-heading"><div><h1 id="maker-title">${appearance ? 'Appearance' : atHotel ? 'Welcome to Aurelia' : 'Your apps'}</h1><p>${appearance ? 'Choose a look or customise your current colours.' : atHotel ? 'Stay a little longer, or head back together.' : 'Play a challenge in Greenwich Office.'}</p></div><span class="maker-local-badge"><span class="maker-online"></span>Local workspace</span></div>
          <section class="maker-destination" aria-labelledby="maker-destination-title"><div class="maker-destination-seal" aria-hidden="true">${atHotel ? 'GO' : 'A'}</div><div class="maker-destination-copy"><span class="maker-destination-eyebrow">${atHotel ? 'BACK TO YOUR WORKSPACE' : 'A CHANGE OF SCENE'}</span><h2 id="maker-destination-title">${destination}</h2><p>${atHotel ? 'Return everyone to Greenwich Office.' : 'Take everyone to a grand island retreat.'}</p><span class="maker-destination-note">Everyone moves together when you select travel.</span></div><button type="button" data-action="travel" aria-label="${atHotel ? 'Return' : 'Travel'} to ${destination} with everyone">${atHotel ? 'Return everyone' : 'Travel with everyone'}${icon('arrow')}</button></section>
          ${appearance ? `<section class="maker-paint" aria-label="Customise your current look"><div><strong>Your colours</strong><small>Current look</small></div>${Object.entries(wardrobe.colors).map(([channel, value]) => `<label><input type="color" value="${escape(value)}" data-channel="${escape(channel)}" data-action="paint-${escape(channel)}" aria-label="${escape(channel)} colour"><span>${escape(channel)}</span></label>`).join('')}<button type="button" data-action="reset-paint">Reset colours</button></section>` : ''}
          ${appearance || !atHotel ? `<section class="maker-library" aria-labelledby="maker-library-title"><div class="maker-section-heading"><h2 id="maker-library-title">${appearance ? 'Office collection' : 'Ready to play'} <span>${list.length}</span></h2><span>${appearance ? 'Saved on this device' : 'World activities'}</span></div>
          ${!appearance && challenges.active ? `<div class="maker-running" role="status"><span class="maker-online"></span><div><strong>You have a challenge in progress</strong><small>Leave the computer to continue, or stop it here.</small></div><button type="button" data-action="stop">${icon('stop')}Stop challenge</button></div>` : ''}
          <div class="maker-cards ${appearance ? 'maker-outfits' : ''}">${list.map((item, i) => {
            const selected = appearance && wardrobe.current === item.id;
            return `<article class="maker-card"><div class="maker-card-art maker-palette-${i % 4}" aria-hidden="true">${appearance ? `<div class="maker-character"><span></span><i></i><b></b></div><div class="maker-outfit-ring"></div>` : `<div class="maker-app-icon">${icon(i % 2 ? 'apps' : 'play')}</div><div class="maker-card-grid"></div>`}<span class="maker-card-kind">${appearance ? 'CHARACTER' : 'CANVAS APP'}</span>${selected ? `<span class="maker-selected">${icon('check')}Current look</span>` : ''}</div><div class="maker-card-body"><h3>${escape(item.name)}</h3><p>${escape(item.description)}</p><div class="maker-card-footer"><span>${appearance ? 'Office collection' : 'Greenwich Office'}</span><button type="button" data-action="${appearance ? 'apply' : 'launch'}" data-index="${i}" ${selected ? 'disabled' : ''} aria-label="${escape((appearance ? 'Wear ' : 'Play ') + item.name)}">${selected ? 'Wearing' : appearance ? 'Wear look' : 'Play'}${icon(selected ? 'check' : 'arrow')}</button></div></div></article>`;
          }).join('')}</div>${list.length ? '' : '<p class="maker-empty">Your workspace is getting ready. Come back soon.</p>'}</section>` : ''}
          <footer class="maker-content-footer"><span><span class="maker-mark small"></span> Power Apps · ${location}</span><span>Simulated portal · No cloud connection</span></footer>
        </main>
      </div>
      <footer class="maker-desktop-footer"><span><strong>DELL</strong><span class="maker-online"></span> ${location.toUpperCase()}</span><span><kbd>↑</kbd><kbd>↓</kbd> navigate <kbd>Enter</kbd> select <kbd>Esc</kbd> leave</span></footer>
      <div class="maker-announcement" role="status" aria-live="polite">${escape(message)}</div>`;
    if (appearance) {
      root.querySelectorAll('.maker-card').forEach((card, index) => {
        const colours = list[index].colors;
        ['primary', 'secondary', 'accent'].forEach((channel, i) => {
          const colour = colours?.[i];
          if (/^#[0-9a-f]{6}$/i.test(colour)) card.style.setProperty(`--look-${channel}`, colour);
        });
      });
    }
    if (focusKey) {
      const [action, index] = focusKey.split(':');
      root.querySelector(`[data-action="${action}"]${index === undefined ? '' : `[data-index="${index}"]`}`)?.focus({preventScroll: true});
    }
  }

  function activate(button) {
    const action = button.dataset.action;
    const index = Number(button.dataset.index);
    message = '';
    try {
      if (action === 'leave') return close();
      if (action === 'travel') {
        close();
        hotel.travel();
        return;
      }
      if (action === 'apps' || action === 'appearance') {
        tab = action;
        render(action);
        root.querySelector('main').scrollTop = 0;
      } else if (action === 'apply') {
        const item = wardrobe.list[index];
        if (wardrobe.apply(item.id) === false) throw new Error('Appearance unavailable');
        message = `${item.name} selected. Your new look is ready.`;
        render('appearance');
      } else if (action === 'reset-paint') {
        wardrobe.resetPaint();
        message = 'Original colours restored for this look.';
        render('reset-paint');
      } else if (action === 'stop') {
        challenges.stop();
        message = 'Challenge stopped. Choose an app to play again.';
        render('apps');
      } else if (action === 'launch') {
        const item = challenges.list[index], origin = desk;
        close();
        challenges.start(item.id, origin);
      }
    } catch (error) {
      // Keep failures visible rather than leaving a silent, inert control.
      message = 'That action could not finish. Please try again.';
      if (!root.hidden) render(action === 'apply' ? 'appearance' : 'apps');
      console.error('Maker portal action failed:', error);
    }
  }

  function mount() {
    root = document.createElement('section');
    root.id = 'maker-desktop';
    root.hidden = true;
    root.tabIndex = -1;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'maker-title');
    document.body.append(root);
    root.addEventListener('click', event => {
      event.stopPropagation();
      const button = event.target.closest('button');
      if (button && !button.disabled) activate(button);
    });
    root.addEventListener('change', event => {
      const channel = event.target.dataset.channel;
      if (!channel) return;
      event.stopPropagation();
      const applied = wardrobe.paint({[channel]: event.target.value});
      message = applied ? 'Your colours are saved for this look.' : 'That colour could not be applied.';
      render(`paint-${channel}`);
    });
    // Stop the game's document-level mouse handler from stealing button focus.
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'dblclick', 'wheel', 'touchstart', 'touchmove', 'touchend']) {
      root.addEventListener(type, event => event.stopPropagation());
    }
    // The slim desktop border still exposes the office underneath it.
    for (const type of ['pointerdown', 'pointerup', 'pointermove', 'mousedown', 'mouseup', 'click', 'wheel', 'touchstart', 'touchmove', 'touchend']) {
      window.addEventListener(type, event => {
        if (!root.hidden && !root.contains(event.target)) {
          event.stopImmediatePropagation();
          if (event.cancelable) event.preventDefault();
        }
      }, {capture: true, passive: false});
    }
    root.addEventListener('contextmenu', event => { event.preventDefault(); event.stopPropagation(); });
    window.addEventListener('keydown', event => {
      if (root.hidden) {
        if (releases.has(event.code)) {
          event.stopImmediatePropagation();
          event.preventDefault();
        }
        return;
      }
      releases.add(event.code);
      event.stopImmediatePropagation();
      // Preserve browser shortcuts without allowing the game to see them.
      if (event.ctrlKey || event.metaKey || event.altKey) return;
      event.preventDefault();
      if (event.repeat && ['Escape', 'Enter', 'Space'].includes(event.code)) return;
      if (event.key === 'Escape') return close();
      const buttons = [...root.querySelectorAll('button:not(:disabled), input')].filter(button => button.getClientRects().length);
      const current = buttons.indexOf(document.activeElement);
      if (['ArrowDown', 'ArrowRight', 'ArrowUp', 'ArrowLeft', 'Tab', 'Home', 'End'].includes(event.key)) {
        let next;
        if (event.key === 'Home') next = 0;
        else if (event.key === 'End') next = buttons.length - 1;
        else {
          const backwards = ['ArrowUp', 'ArrowLeft'].includes(event.key) || (event.key === 'Tab' && event.shiftKey);
          next = (current + (backwards ? -1 : 1) + buttons.length) % buttons.length;
        }
        buttons[next]?.focus();
      } else if (event.key === 'Enter' || event.code === 'Space') {
        if (document.activeElement?.matches('button:not(:disabled), input') && root.contains(document.activeElement)) document.activeElement.click();
      }
    }, true);
    window.addEventListener('keyup', event => {
      if (root.hidden && !releases.has(event.code)) return;
      releases.delete(event.code);
      event.stopImmediatePropagation();
      event.preventDefault();
    }, true);
    window.addEventListener('blur', () => releases.clear());
  }

  return {
    close,
    open(origin) {
      if (!root) mount();
      if (root.hidden) previousFocus = document.activeElement;
      desk = origin;
      tab = 'apps';
      message = '';
      root.hidden = false;
      render('apps');
    },
  };
})();

// Same portal anatomy as the interactive screen, sized for a Dell's canvas.
// Deliberately independent of challenge/wardrobe initialization order.
function drawMakerPortal(ctx, width, height, atHotel = false) {
  ctx.save();
  ctx.scale(width / 1024, height / 576);
  const rect = (colour, x, y, w, h) => { ctx.fillStyle = colour; ctx.fillRect(x, y, w, h); };
  const text = (value, x, y, size = 14, colour = '#323130', bold = false) => {
    ctx.fillStyle = colour;
    ctx.font = `${bold ? '600 ' : ''}${size}px "Segoe UI", sans-serif`;
    ctx.fillText(value, x, y);
  };
  rect('#f5f5f5', 0, 0, 1024, 576);
  rect('#252737', 0, 0, 1024, 28);
  text('Power Apps', 34, 19, 13, '#fff');
  rect('#fff', 254, 5, 512, 18);
  text('make.powerapps.com  /  Local simulation', 270, 18, 10, '#555');
  rect('#742774', 0, 28, 1024, 48);
  text('⠿', 16, 62, 30, '#fff');
  text('Power Apps', 58, 59, 20, '#fff', true);
  text('Environment', 814, 47, 10, '#ead9ed');
  text(atHotel ? 'Hotel Aurelia' : 'Greenwich Office', 814, 64, 14, '#fff', true);
  rect('#fff', 0, 76, 180, 478);
  text('WORKSPACE', 20, 110, 10, '#777', true);
  rect('#f4e8f5', 8, 126, 164, 40);
  rect('#742774', 8, 130, 3, 32);
  text('⌂   Home', 24, 152, 15, '#742774', true);
  text('♙   Appearance', 24, 195, 15);
  text('THIS COMPUTER', 20, 258, 10, '#777');
  rect('#2c8b61', 22, 276, 6, 6);
  text('Dell workstation', 36, 284, 12);
  text('Leave computer    Esc', 24, 526, 12);
  text(atHotel ? 'Hotel Aurelia  /  Reception' : 'Greenwich Office  /  Maker home', 210, 106, 11, '#777');
  text(atHotel ? 'Welcome to Aurelia' : 'Your apps', 210, 146, 27, '#252337', true);
  text(atHotel ? 'Stay a little longer, or head back together.' : 'Play a challenge or take everyone somewhere new.', 210, 172, 13, '#666');
  rect('#15494c', 210, 194, 784, 182);
  text(atHotel ? 'BACK TO YOUR WORKSPACE' : 'A CHANGE OF SCENE', 234, 221, 10, '#dfca98', true);
  text(atHotel ? 'Greenwich Office' : 'Hotel Aurelia', 234, 259, 28, '#fff6e2', true);
  text('Everyone moves together when you select travel.', 234, 287, 13, '#e2eeea');
  rect('#f0ddac', 234, 310, 190, 36);
  text(atHotel ? 'Return everyone  →' : 'Travel with everyone  →', 247, 333, 12, '#173e3e', true);
  ctx.strokeStyle = '#cbb57a';
  ctx.lineWidth = 2;
  ctx.strokeRect(805, 231, 82, 104);
  text(atHotel ? 'GO' : 'A', atHotel ? 821 : 833, 297, 36, '#dfca98');
  if (!atHotel) text('Ready to play', 210, 410, 18, '#323130', true);
  (atHotel ? [] : ['Aisle slalom', 'Parcel relay', 'Signal sweep']).forEach((label, index) => {
    const x = 210 + index * 265;
    rect('#fff', x, 426, 254, 109);
    rect(['#e1d5f2', '#d5e9e7', '#dce5f4'][index], x, 426, 254, 52);
    rect(['#8849ad', '#3e7f7b', '#5579ae'][index], x + 16, 438, 28, 28);
    ctx.fillStyle = '#fff';
    ctx.beginPath();ctx.moveTo(x + 27, 445);ctx.lineTo(x + 36, 452);ctx.lineTo(x + 27, 459);ctx.closePath();ctx.fill();
    text(label, x + 14, 501, 14, '#323130', true);
    text('Greenwich Office', x + 14, 522, 10, '#777');
    text('Play →', x + 197, 522, 11, '#742774', true);
  });
  rect('#252737', 0, 554, 1024, 22);
  text(atHotel ? 'DELL   ●   HOTEL AURELIA' : 'DELL   ●   GREENWICH OFFICE', 15, 569, 10, '#e1e2e9');
  text('LOCAL WORKSPACE', 900, 569, 9, '#c5b5d7');
  ctx.restore();
}
