(() => {
  'use strict';

  /* ========================================================================
     1. Estado del encabezado con IntersectionObserver (sin scroll listener)
     ======================================================================== */
  const header = document.getElementById('site-header');
  const sentinel = document.getElementById('scroll-sentinel');

  if (header && sentinel && 'IntersectionObserver' in window) {
    const headerObserver = new IntersectionObserver(
      (entries) => {
        const isAtTop = entries[0]?.isIntersecting ?? true;
        header.classList.toggle('is-scrolled', !isAtTop);
      },
      { threshold: 0 }
    );
    headerObserver.observe(sentinel);
  }

  /* ========================================================================
     2. Fallback IntersectionObserver para animaciones scroll-driven
     ======================================================================== */
  const supportsViewTimeline =
    typeof CSS !== 'undefined' &&
    CSS.supports('(animation-timeline: view()) and (animation-range: entry)');
  const allowsMotion = window.matchMedia('(prefers-reduced-motion: no-preference)').matches;

  if (!supportsViewTimeline && allowsMotion && 'IntersectionObserver' in window) {
    const revealEls = document.querySelectorAll('.reveal-item');
    revealEls.forEach((el) => el.classList.add('js-reveal-pending'));

    const revealObserver = new IntersectionObserver(
      (entries, observer) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            entry.target.classList.add('is-revealed');
            observer.unobserve(entry.target);
          }
        }
      },
      { threshold: 0.12, rootMargin: '0px 0px -40px 0px' }
    );

    revealEls.forEach((el) => revealObserver.observe(el));
  }

  /* ========================================================================
     3. Diálogos nativos con Light-Dismiss (closedby="any" + fallback Safari)
     ======================================================================== */
  function attachLightDismissFallback(dialog) {
    if (!dialog || 'closedBy' in HTMLDialogElement.prototype) return;

    dialog.addEventListener('click', (event) => {
      if (event.target !== dialog) return;
      const rect = dialog.getBoundingClientRect();
      const insideContent =
        rect.top <= event.clientY &&
        event.clientY <= rect.top + rect.height &&
        rect.left <= event.clientX &&
        event.clientX <= rect.left + rect.width;

      if (!insideContent) {
        dialog.close();
      }
    });
  }

  const quoteDialog = document.getElementById('quote-dialog');
  const mapDialog = document.getElementById('map-dialog');
  const mobileDrawer = document.getElementById('mobile-drawer');
  const menuToggle = document.getElementById('menu-toggle');
  const modalList = document.getElementById('modal-list');
  const modalStatus = document.getElementById('modal-status');

  attachLightDismissFallback(quoteDialog);
  attachLightDismissFallback(mapDialog);
  attachLightDismissFallback(mobileDrawer);

  function openQuoteDialog(prefillText) {
    if (!quoteDialog) return;
    if (mobileDrawer && mobileDrawer.open) {
      mobileDrawer.close();
    }
    if (mapDialog && mapDialog.open) {
      mapDialog.close();
    }
    if (modalStatus) {
      modalStatus.hidden = true;
      modalStatus.textContent = '';
    }
    if (modalList && typeof prefillText === 'string' && prefillText.trim()) {
      modalList.value = prefillText.trim();
    }
    if (!quoteDialog.open) {
      quoteDialog.showModal();
    }
  }

  function openMapDialog() {
    if (!mapDialog) return;
    if (mobileDrawer && mobileDrawer.open) {
      mobileDrawer.close();
    }
    if (quoteDialog && quoteDialog.open) {
      quoteDialog.close();
    }
    if (!mapDialog.open) {
      mapDialog.showModal();
    }
  }

  document.querySelectorAll('[data-open-quote]').forEach((btn) => {
    btn.addEventListener('click', () => openQuoteDialog(''));
  });

  document.querySelectorAll('[data-open-map]').forEach((btn) => {
    btn.addEventListener('click', openMapDialog);
  });

  document.querySelectorAll('[data-close-quote]').forEach((btn) => {
    btn.addEventListener('click', () => quoteDialog && quoteDialog.close());
  });

  document.querySelectorAll('[data-close-map]').forEach((btn) => {
    btn.addEventListener('click', () => mapDialog && mapDialog.close());
  });

  if (menuToggle && mobileDrawer) {
    menuToggle.addEventListener('click', () => {
      mobileDrawer.showModal();
      menuToggle.setAttribute('aria-expanded', 'true');
    });

    mobileDrawer.addEventListener('close', () => {
      menuToggle.setAttribute('aria-expanded', 'false');
    });

    document.querySelectorAll('[data-close-drawer], [data-drawer-link]').forEach((el) => {
      el.addEventListener('click', () => mobileDrawer.close());
    });
  }

  /* ========================================================================
     6. Validación accesible después de interactuar (:user-invalid + ARIA)
     ======================================================================== */
  const linkError = (el, shown) => {
    const errorId = el.dataset.error;
    if (!errorId) return;
    const ids = (el.getAttribute('aria-describedby') || '')
      .split(/\s+/)
      .filter((id) => id && id !== errorId);
    if (shown) ids.push(errorId);
    if (ids.length) el.setAttribute('aria-describedby', ids.join(' '));
    else el.removeAttribute('aria-describedby');
  };

  const announcer = document.createElement('div');
  announcer.setAttribute('aria-live', 'polite');
  announcer.classList.add('visually-hidden');
  document.body.append(announcer);

  let announceTimer;
  let announcedField;

  const spokenText = (node) => {
    const copy = node.cloneNode(true);
    copy.querySelectorAll('[aria-hidden="true"]').forEach((n) => n.remove());
    copy.querySelectorAll('[role="img"][aria-label]').forEach((n) => {
      n.replaceWith(`${n.getAttribute('aria-label')}: `);
    });
    return copy.textContent.replace(/\s+/g, ' ').trim();
  };

  const announceError = (el) => {
    const error = document.getElementById(el.dataset.error);
    if (!error) return;
    const label = el.labels?.[0] ? `${spokenText(el.labels[0])}: ` : '';
    clearTimeout(announceTimer);
    announcer.textContent = '';
    announcedField = el;
    announceTimer = setTimeout(() => {
      announcer.textContent = label + spokenText(error);
    }, 500);
  };

  const supportsUserInvalid =
    typeof CSS !== 'undefined' && CSS.supports('selector(:user-invalid)');

  if (supportsUserInvalid) {
    const flagged = new WeakSet();
    const announced = new WeakSet();

    const syncAria = (el, announce = false) => {
      if (!el.matches?.('input, select, textarea') || !el.dataset.error) return;
      const invalid = el.matches(':user-invalid');
      if (invalid) {
        if (announce && !announced.has(el)) {
          announceError(el);
          announced.add(el);
        }
        el.setAttribute('aria-invalid', 'true');
        linkError(el, true);
        flagged.add(el);
      } else if (flagged.has(el) || el.getAttribute('aria-invalid') !== 'true') {
        el.setAttribute('aria-invalid', 'false');
        linkError(el, false);
        flagged.delete(el);
        announced.delete(el);
        if (announcedField === el) {
          clearTimeout(announceTimer);
          announcer.textContent = '';
        }
      }
    };

    document.querySelectorAll('[data-error]').forEach((el) => syncAria(el));

    document.addEventListener('blur', (e) => syncAria(e.target, true), true);
    document.addEventListener('input', (e) => {
      if (e.target.hasAttribute?.('aria-invalid')) syncAria(e.target);
    });
    document.addEventListener('change', (e) => syncAria(e.target, true), true);
    document.addEventListener(
      'invalid',
      (e) => {
        announced.add(e.target);
        syncAria(e.target);
      },
      true
    );
    document.addEventListener(
      'reset',
      (e) => {
        setTimeout(() => {
          [...e.target.elements].forEach((el) => syncAria(el));
        });
      },
      true
    );
  } else {
    // Fallback WeakMap para navegadores sin :user-invalid
    const dirtyState = new WeakMap();

    const updateFallback = (input) => {
      const isValid = input.validity.valid;
      input.classList.toggle('user-invalid-fallback', !isValid);
      input.classList.toggle('user-valid-fallback', isValid);
      input.setAttribute('aria-invalid', isValid ? 'false' : 'true');
      linkError(input, !isValid);
    };

    document.querySelectorAll('[data-error]').forEach((el) => {
      el.setAttribute('aria-invalid', 'false');
    });

    const handleFallback = (event) => {
      const input = event.target;
      if (event.type === 'reset') {
        for (const control of input.elements || []) {
          dirtyState.delete(control);
          control.classList.remove('user-invalid-fallback', 'user-valid-fallback');
          if (control.dataset?.error) {
            control.setAttribute('aria-invalid', 'false');
            linkError(control, false);
          }
        }
        return;
      }
      if (!input.checkValidity || !input.dataset?.error) return;

      if (event.type === 'invalid') {
        dirtyState.set(input, { hasInteracted: true, hasBlurred: true });
        updateFallback(input);
        return;
      }

      const state = dirtyState.get(input) || { hasInteracted: false, hasBlurred: false };
      if (event.type === 'input' || event.type === 'change') {
        state.hasInteracted = true;
        dirtyState.set(input, state);
        if (state.hasBlurred) updateFallback(input);
      } else if (event.type === 'blur') {
        state.hasBlurred = true;
        dirtyState.set(input, state);
        if (state.hasInteracted) updateFallback(input);
      }
    };

    document.addEventListener('blur', handleFallback, true);
    document.addEventListener('input', handleFallback);
    document.addEventListener('change', handleFallback);
    document.addEventListener('invalid', handleFallback, true);
    document.addEventListener('reset', handleFallback, true);
  }

  /* Manejo de envío para ambos formularios de cotización */
  function wireQuoteForm(formId, statusId, isModal = false) {
    const form = document.getElementById(formId);
    const status = document.getElementById(statusId);
    if (!form || !status) return;

    form.addEventListener('submit', (event) => {
      event.preventDefault();

      if (!form.checkValidity()) {
        const firstInvalid = form.querySelector(':invalid');
        if (firstInvalid) {
          firstInvalid.focus();
        }
        return;
      }

      const data = new FormData(form);
      const clientName = String(data.get('name') || '').trim();
      const clientPhone = String(data.get('phone') || '').trim();

      status.textContent = `Gracias, ${clientName}. Registramos tu solicitud de cotización y te contactaremos al ${clientPhone} en horario hábil.`;
      status.hidden = false;
      form.reset();

      if (isModal) {
        status.scrollIntoView({ behavior: allowsMotion ? 'smooth' : 'auto', block: 'nearest' });
      }
    });
  }

  wireQuoteForm('contact-form', 'contact-status', false);
  wireQuoteForm('modal-quote-form', 'modal-status', true);
})();
