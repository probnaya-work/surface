'use strict';

const Frame37Support = (() => {
  const byId = id => document.getElementById(id);
  const money = cents => '€' + (cents / 100).toFixed(cents % 100 ? 2 : 0);
  const validSession = id => /^cs_(test|live)_[a-zA-Z0-9]{10,200}$/.test(id);

  function parseAmount(value) {
    const parts = /^(\d{0,6})(?:[.,](\d{1,2}))?$/.exec(value.trim());
    if (!parts || !(parts[1] || parts[2])) return null;
    const amount = Number(parts[1]) * 100 + Number((parts[2] || '').padEnd(2, '0'));
    return amount === 0 || amount >= 50 ? amount : null;
  }

  async function request(data) {
    const response = await fetch('/api/frame-37', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(data), credentials: 'omit', referrerPolicy: 'no-referrer',
      redirect: 'error', signal: AbortSignal.timeout(15000)
    });
    if (!response.ok) throw new Error('Stripe unavailable');
    return response.json();
  }

  function bind(downloadSet) {
    const form = byId('support');
    const custom = byId('support-amount');
    const other = byId('support-other');
    const submit = byId('support-submit');
    const error = byId('support-error');
    const dialog = byId('support-review');
    const link = byId('stripe-link');
    const info = byId('support-info');
    const retry = byId('support-retry');
    const preview = form.hasAttribute('data-preview') || location.protocol === 'file:' || !window.isSecureContext;
    let attempt;
    let generation = 0;

    function amount() {
      return other.checked ? parseAmount(custom.value) : Number(form.querySelector('input:checked').value);
    }
    function update() {
      custom.disabled = byId('support-custom').hidden = !other.checked;
      error.textContent = '';
      custom.removeAttribute('aria-invalid');
      const free = amount() === 0;
      submit.innerHTML = (free ? 'Full set ' : 'Continue ') + Frame37.arrow(free ? 'down' : 'right');
    }
    byId('go-support').addEventListener('click', () => {
      byId('support-title').focus({ preventScroll: true });
      form.scrollIntoView({ block: 'center' });
    });
    form.querySelectorAll('input[type="radio"]').forEach(radio => {
      radio.addEventListener('change', () => {
        update();
        if (other.checked) custom.focus();
      });
    });
    custom.addEventListener('input', update);
    update();

    function disableLink() {
      link.removeAttribute('href');
      link.setAttribute('aria-disabled', 'true');
    }
    async function prepare(cents) {
      const current = ++generation;
      retry.hidden = true;
      disableLink();
      link.hidden = false;
      if (preview) {
        info.textContent = 'Preview only. Stripe Checkout is off here. No payment will be taken.';
        return;
      }
      info.textContent = 'Preparing Stripe Checkout…';
      try {
        // Keep the same attempt across network retries for the same amount.
        if (attempt?.amount !== cents || Date.now() - attempt.started > 30 * 60 * 1000) {
          attempt = { amount: cents, id: crypto.randomUUID(), started: Date.now() };
        }
        const { sessionId, checkoutUrl } = await request({
          action: 'create-checkout', attemptId: attempt.id, amount: cents
        });
        if (current !== generation || !dialog.open) return;
        const target = typeof checkoutUrl === 'string' && checkoutUrl.split('#', 1)[0];
        if (!validSession(sessionId) ||
            !['c', 'g'].some(route => target === 'https://checkout.stripe.com/' + route + '/pay/' + sessionId)) {
          throw new Error('Invalid checkout');
        }
        info.textContent = (sessionId.startsWith('cs_test_') ? 'Test mode. ' : '') +
          'One-time payment via Stripe. Your prints stay open in this tab.';
        link.href = checkoutUrl;
        link.removeAttribute('aria-disabled');
      } catch {
        if (current !== generation || !dialog.open) return;
        info.textContent = 'Stripe is unavailable. Select €0 to download the full set.';
        link.hidden = true;
        retry.hidden = false;
      }
    }
    // Retire the completed Checkout URL when the verified return tab is available.
    // This signal never grants access or acts as a payment receipt.
    if (!preview && 'BroadcastChannel' in window) {
      const completed = new BroadcastChannel('frame-37-support');
      completed.onmessage = event => {
        if (!attempt || event.data !== attempt.id) return;
        attempt = null;
        if (dialog.open) dialog.close();
        byId('full-set').focus({ preventScroll: true });
        byId('full-set').scrollIntoView({ block: 'center' });
      };
    }
    dialog.addEventListener('close', () => {
      generation++;
      disableLink();
    });
    retry.addEventListener('click', () => prepare(amount()));
    byId('support-edit').addEventListener('click', () => {
      dialog.close();
      (other.checked ? custom : form.querySelector('input:checked')).focus();
    });
    form.addEventListener('submit', event => {
      event.preventDefault();
      if (submit.disabled || dialog.open) return;
      const cents = amount();
      if (cents === null) {
        custom.setAttribute('aria-invalid', 'true');
        error.textContent = 'Enter €0 or at least €0.50. Use up to six digits and two decimal places.';
        custom.focus();
        return;
      }
      if (!cents) return downloadSet();
      byId('support-total').textContent = money(cents);
      dialog.showModal();
      prepare(cents);
    });
  }

  // This runs only in the tab returning from Checkout. The studio never navigates.
  function receipt() {
    const params = new URLSearchParams(location.search);
    const title = byId('support-state');
    const message = byId('support-message');
    const retry = byId('check-again');
    if (!params.size) return;
    history.replaceState(null, '', location.pathname);
    if (params.get('checkout') === 'cancelled') {
      title.textContent = 'Checkout cancelled';
      message.textContent = 'Close this tab to return to your prints.';
      return;
    }
    const sessionId = params.get('session_id');
    const amount = Number(params.get('amount'));
    const attemptId = params.get('attemptId');
    if (!validSession(sessionId) || !attemptId || !Number.isInteger(amount) || amount < 50 || amount > 99999999) {
      title.textContent = 'Unable to verify this payment';
      return;
    }
    async function verify() {
      retry.hidden = true;
      title.textContent = 'Checking your payment…';
      try {
        const result = await request({ action: 'verify-support', sessionId, amount, attemptId });
        if (result.paid !== true || result.amount !== amount) throw new Error('Unconfirmed');
        title.textContent = sessionId.startsWith('cs_test_') ? 'Test payment confirmed' : 'Payment confirmed';
        message.textContent = money(amount) + ' confirmed by Stripe. In your original tab, choose Full set to save your ZIP.';
      } catch {
        title.textContent = 'Payment not confirmed yet';
        message.textContent = 'Some payments take time. Check your payment status before trying again. Your prints are in the original tab.';
        retry.hidden = false;
        return;
      }
      if ('BroadcastChannel' in window) {
        const completed = new BroadcastChannel('frame-37-support');
        completed.postMessage(attemptId);
        completed.close();
      }
    }
    retry.addEventListener('click', verify);
    verify();
  }
  return { bind, receipt, parseAmount };
})();

if (typeof module !== 'undefined') module.exports = Frame37Support;
else if (document.getElementById('support-state')) Frame37Support.receipt();
