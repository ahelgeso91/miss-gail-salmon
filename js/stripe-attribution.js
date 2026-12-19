(function () {
  'use strict';

  const attributionKey = 'missGailCheckoutSource';
  const clean = value => String(value || '').toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
  const knownSources = new Set(['facebook', 'fb', 'instagram', 'ig', 'meta', 'google', 'bing', 'tiktok']);

  function getSourceTag() {
    try {
      const params = new URLSearchParams(window.location.search);
      let source = clean(params.get('utm_source'));
      let medium = clean(params.get('utm_medium'));

      if (!source && params.has('fbclid')) {
        source = 'facebook';
        medium = 'paid';
      }

      if (!source && !medium && document.referrer) {
        const referrerHost = new URL(document.referrer).hostname.replace(/^www\./, '');
        if (referrerHost && referrerHost !== window.location.hostname) {
          source = clean(referrerHost.split('.')[0]);
          medium = 'referral';
        }
      }

      if (!source && !medium) return sessionStorage.getItem(attributionKey) || 'direct_none';

      const safeSource = knownSources.has(source) ? source : (source ? 'other' : 'unknown');
      const safeMedium = /paid|cpc|ppc/.test(medium) ? 'paid'
        : ['organic', 'referral', 'email', 'social'].includes(medium) ? medium
          : (medium ? 'other' : 'unknown');
      const tag = [safeSource, safeMedium].join('_');
      sessionStorage.setItem(attributionKey, tag);
      return tag;
    } catch (error) {
      return 'unknown';
    }
  }

  const sourceTag = getSourceTag();

  const products = {
    '5kQdRbbc66lneoLamR7bW01': { box_size: '10lb', fulfillment: 'local', price_usd: 230 },
    '6oU8wR3JE4df2G38eJ7bW00': { box_size: '20lb', fulfillment: 'local', price_usd: 400 },
    '8x2fZj0xs9xzgwT66B7bW05': { box_size: '10lb', fulfillment: 'local_delivery', price_usd: 230 },
    '4gMcN77ZU7pr80ndz37bW06': { box_size: '20lb', fulfillment: 'local_delivery', price_usd: 400 },
    'dRmdRb3JE9xzcgD9iN7bW03': { box_size: '10lb', fulfillment: 'shipped', price_usd: 270 },
    'bJe4gB7ZUeRT3K752x7bW04': { box_size: '20lb', fulfillment: 'shipped', price_usd: 440 }
  };

  document.addEventListener('click', function (event) {
    const link = event.target.closest && event.target.closest('a[href]');
    if (!link) return;

    let checkoutUrl;
    try {
      checkoutUrl = new URL(link.href, window.location.href);
    } catch (error) {
      return;
    }
    if (checkoutUrl.hostname !== 'buy.stripe.com') return;

    const paymentLinkId = checkoutUrl.pathname.split('/').filter(Boolean).pop();
    const product = products[paymentLinkId] || {};
    checkoutUrl.searchParams.set('client_reference_id', sourceTag);

    const eventParams = {
      link_url: checkoutUrl.href,
      checkout_source: sourceTag,
      payment_link_id: paymentLinkId,
      box_size: product.box_size || 'unknown',
      fulfillment: product.fulfillment || 'unknown',
      value: product.price_usd,
      currency: 'USD'
    };

    const target = link.target;
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey || event.button !== 0;
    if (modified || target === '_blank') {
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'stripe_checkout_click', eventParams);
      }
      link.href = checkoutUrl.href;
      return;
    }

    event.preventDefault();
    let navigated = false;
    const continueToCheckout = function () {
      if (navigated) return;
      navigated = true;
      window.location.assign(checkoutUrl.href);
    };

    if (typeof window.gtag === 'function') {
      window.gtag('event', 'stripe_checkout_click', Object.assign({}, eventParams, {
        event_callback: continueToCheckout,
        event_timeout: 1200
      }));
      window.setTimeout(continueToCheckout, 1400);
    } else {
      continueToCheckout();
    }
  });
})();
