/* A local, per-customer scratch pad. It does not participate in price or progress. */
(function () {
  'use strict';
  const screen = document.getElementById('trollbutikken-screen');
  if (!screen || !window.HTMLDialogElement?.prototype.showModal) return;
  const dialog = document.createElement('dialog');
  dialog.id = 'tb-scratch';
  dialog.setAttribute('aria-labelledby', 'tb-scratch-title');
  dialog.innerHTML = `
    <div class="tb-scratch-header">
      <h2 id="tb-scratch-title">Kladdelapp</h2>
      <button type="button" data-tb-scratch-close aria-label="Lukk kladdelappen" autofocus>Lukk</button>
    </div>
    <div class="tb-scratch-tools" role="group" aria-label="Slik bruker du kladdelappen">
      <button type="button" data-tb-scratch-mode="draw" aria-pressed="true">Tegn</button>
      <button type="button" data-tb-scratch-mode="type" aria-pressed="false">Skriv</button>
      <button type="button" data-tb-scratch-undo aria-label="Angre siste strek" disabled>Angre</button>
      <button type="button" data-tb-scratch-context aria-expanded="false" aria-controls="tb-scratch-context">Varene</button>
    </div>
    <ul id="tb-scratch-context" class="tb-scratch-context" hidden></ul>
    <p id="tb-scratch-info">Tegn med fingeren, pennen eller musen.</p>
    <svg class="tb-scratch-paper" viewBox="0 0 600 300" preserveAspectRatio="none" aria-hidden="true"></svg>
    <textarea class="tb-scratch-typed" id="tb-scratch-typed" aria-label="Skriv på kladdelappen" maxlength="250" autocomplete="off" spellcheck="false" hidden></textarea>`;
  screen.append(dialog);

  const paper = dialog.querySelector('svg'), typed = dialog.querySelector('textarea'),
    info = dialog.querySelector('#tb-scratch-info'),
    undo = dialog.querySelector('[data-tb-scratch-undo]'),
    contextButton = dialog.querySelector('[data-tb-scratch-context]'),
    contextList = dialog.querySelector('#tb-scratch-context'),
    modes = [...dialog.querySelectorAll('[data-tb-scratch-mode]')];
  let customer = null, opener = null, drawn = [], active = null, mode = 'draw';

  function setMode(next) {
    mode = next;
    const drawing = mode === 'draw';
    modes.forEach(button => button.setAttribute('aria-pressed', String(button.dataset.tbScratchMode === mode)));
    paper.toggleAttribute('hidden', !drawing);
    typed.hidden = drawing;
    undo.hidden = !drawing;
    info.textContent = drawing ? 'Tegn med fingeren, pennen eller musen.' : 'Skriv tall eller regnestykker her.';
  }
  function finishStroke() {
    if (!active) return;
    if (paper.hasPointerCapture(active.pointer)) paper.releasePointerCapture(active.pointer);
    active = null;
  }
  function reset() {
    finishStroke();
    drawn = [];
    paper.replaceChildren();
    typed.value = '';
    undo.disabled = true;
  }
  function coords(event) {
    const r = paper.getBoundingClientRect();
    return [
      Math.round(Math.min(599, Math.max(1, (event.clientX - r.left) * 600 / r.width))),
      Math.round(Math.min(299, Math.max(1, (event.clientY - r.top) * 300 / r.height)))
    ];
  }
  function setContext() {
    const label = element => element?.textContent.trim() || '';
    const till = screen.querySelector('.tb-sceneTill');
    const lines = till ? Array.from(till.querySelectorAll('.tb-checkoutBasket li'), row => {
      const item = label(row.querySelector('b')), unit = label(row.querySelector('small'));
      return item && unit ? item + ': ' + unit : '';
    }) : [
      ['Varene koster', label(screen.querySelector('.tb-counterTotal strong'))],
      ['Kunden betalte', label(screen.querySelector('.tb-banknote strong'))]
    ].map(([name, amount]) => amount && name + ': ' + amount);
    contextList.replaceChildren(...lines.filter(Boolean).map(line => {
      const row = document.createElement('li');
      row.textContent = line;
      return row;
    }));
    contextButton.textContent = till ? 'Varene' : 'Beløpene';
    contextButton.toggleAttribute('hidden', !contextList.children.length);
    contextButton.setAttribute('aria-expanded', 'false');
    contextList.hidden = true;
  }
  function open(button, keyboard) {
    if (customer !== button.dataset.tbScratchId) {
      customer = button.dataset.tbScratchId;
      reset();
      setMode(keyboard ? 'type' : 'draw');
    }
    opener = button;
    setContext();
    dialog.showModal();
  }

  screen.addEventListener('click', event => {
    const source = event.target.closest?.('[data-tb-scratch-id]');
    if (source && !dialog.open) open(source, event.detail === 0);
  });
  dialog.addEventListener('click', event => {
    const button = event.target.closest?.('button');
    if (button?.hasAttribute('data-tb-scratch-close')) dialog.close();
    if (button?.hasAttribute('data-tb-scratch-mode')) setMode(button.dataset.tbScratchMode);
    if (button === contextButton) {
      contextList.hidden = !contextList.hidden;
      contextButton.setAttribute('aria-expanded', String(!contextList.hidden));
    }
    if (button === undo) {
      finishStroke();
      drawn.pop()?.remove();
      undo.disabled = drawn.length === 0;
      if (undo.disabled) modes[0].focus({preventScroll:true});
    }
  });
  dialog.addEventListener('close', () => {
    finishStroke();
    if (opener?.isConnected && screen.classList.contains('active')) opener.focus({preventScroll:true});
    opener = null;
  });
  paper.addEventListener('pointerdown', event => {
    if (active || !event.isPrimary || event.button !== 0 || drawn.length >= 100) return;
    event.preventDefault();
    const [x,y] = coords(event);
    const path = document.createElementNS(paper.namespaceURI, 'path');
    path.setAttribute('d', 'M'+x+' '+y+'h.15');
    paper.append(path);
    drawn.push(path);
    active = {pointer:event.pointerId,path,d:'M'+x+' '+y,x,y};
    paper.setPointerCapture(event.pointerId);
    undo.disabled = false;
  });
  paper.addEventListener('pointermove', event => {
    if (active?.pointer !== event.pointerId || active.d.length > 2600) return;
    const samples = event.getCoalescedEvents?.();
    for (const sample of samples?.length ? samples : [event]) {
      const [x,y] = coords(sample);
      if (x === active.x && y === active.y) continue;
      active.d += 'L'+x+' '+y;
      active.x = x; active.y = y;
    }
    active.path.setAttribute('d', active.d);
  });
  for (const type of ['pointerup','pointercancel','lostpointercapture']) {
    paper.addEventListener(type, event => {
      if (active?.pointer === event.pointerId) finishStroke();
    });
  }
  new MutationObserver(() => {
    if (dialog.open && !screen.classList.contains('active')) dialog.close();
  }).observe(screen, {attributes:true,attributeFilter:['class']});
})();
