/**
 * Tracker Forwarding Service
 * Forwards subscription events to configured trackers (Adjust, AppsFlyer, Facebook, TikTok, custom webhooks)
 * Similar to Apphud's Connection Builder
 */

/**
 * Forward events to all configured trackers
 */
async function forwardToTrackers(db, events) {
  const configs = db.prepare(
    'SELECT * FROM tracker_configs WHERE enabled = 1'
  ).all();

  for (const config of configs) {
    const trackerConfig = JSON.parse(config.config);
    const eventMappings = JSON.parse(config.event_mappings);
    const filters = JSON.parse(config.filters);

    for (const event of events) {
      // Apply filters
      if (!passesFilters(event, filters)) continue;

      // Check if this event type is mapped
      const mappedEventName = eventMappings[event.event_type];
      if (!mappedEventName) continue;

      try {
        await sendToTracker(config.tracker_name, trackerConfig, event, mappedEventName);

        // Update forwarded_to in events table
        db.prepare(`
          UPDATE events SET forwarded_to = json_insert(forwarded_to, '$[#]', ?)
          WHERE id = ?
        `).run(config.tracker_name, event.id);
      } catch (error) {
        console.error(`Failed to forward to ${config.tracker_name}:`, error.message);
      }
    }
  }
}

/**
 * Check if an event passes the configured filters
 */
function passesFilters(event, filters) {
  if (filters.environment && event.environment !== filters.environment) return false;
  if (filters.product_ids && !filters.product_ids.includes(event.product_id)) return false;
  if (filters.countries && !filters.countries.includes(event.country_code)) return false;
  if (filters.skip_sandbox && event.environment === 'sandbox') return false;
  if (filters.require_idfa && !event.idfa) return false;
  if (filters.min_revenue_usd && (event.price_usd || 0) < filters.min_revenue_usd) return false;
  if (filters.durations && !filters.durations.includes(event.subscription_duration)) return false;
  return true;
}

/**
 * Send event to a specific tracker
 */
async function sendToTracker(trackerName, config, event, mappedEventName) {
  switch (trackerName) {
    case 'adjust':
      return sendToAdjust(config, event, mappedEventName);
    case 'appsflyer':
      return sendToAppsFlyer(config, event, mappedEventName);
    case 'facebook':
      return sendToFacebook(config, event, mappedEventName);
    case 'tiktok':
      return sendToTikTok(config, event, mappedEventName);
    case 'webhook':
      return sendToWebhook(config, event, mappedEventName);
    default:
      console.warn(`Unknown tracker: ${trackerName}`);
  }
}

/**
 * Adjust S2S integration
 */
async function sendToAdjust(config, event, mappedEventName) {
  const eventToken = config.event_tokens?.[mappedEventName];
  if (!eventToken) return;

  const params = new URLSearchParams({
    app_token: config.app_token,
    event_token: eventToken,
    s2s: '1',
  });

  if (event.idfa) params.set('idfa', event.idfa);
  if (event.idfv) params.set('idfv', event.idfv);
  if (event.price_local && event.currency) {
    params.set('revenue', event.price_local.toString());
    params.set('currency', event.currency);
  }
  if (event.environment === 'sandbox') {
    params.set('environment', 'sandbox');
  }

  const url = `https://s2s.adjust.com/event?${params.toString()}`;
  const response = await fetch(url);
  if (!response.ok) throw new Error(`Adjust responded with ${response.status}`);
}

/**
 * AppsFlyer S2S integration
 */
async function sendToAppsFlyer(config, event, mappedEventName) {
  const url = `https://api2.appsflyer.com/inappevent/${config.app_id}`;

  const payload = {
    appsflyer_id: event.device_id,
    eventName: mappedEventName,
    eventValue: JSON.stringify({
      af_revenue: event.price_local,
      af_currency: event.currency,
      af_content_id: event.product_id,
      af_order_id: event.transaction_id,
    }),
    eventCurrency: event.currency,
    customer_user_id: event.user_id,
  };

  if (event.idfa) payload.idfa = event.idfa;

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'authentication': config.dev_key,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) throw new Error(`AppsFlyer responded with ${response.status}`);
}

/**
 * Facebook Conversions API
 */
async function sendToFacebook(config, event, mappedEventName) {
  const url = `https://graph.facebook.com/v18.0/${config.pixel_id}/events`;

  const eventData = {
    event_name: mappedEventName,
    event_time: Math.floor(new Date(event.timestamp).getTime() / 1000),
    action_source: 'app',
    user_data: {},
    custom_data: {
      content_ids: [event.product_id],
      content_type: 'product',
    },
  };

  if (event.price_usd) {
    eventData.custom_data.value = event.price_usd;
    eventData.custom_data.currency = 'USD';
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      data: [eventData],
      access_token: config.access_token,
    }),
  });

  if (!response.ok) throw new Error(`Facebook responded with ${response.status}`);
}

/**
 * TikTok Events API
 */
async function sendToTikTok(config, event, mappedEventName) {
  const url = 'https://business-api.tiktok.com/open_api/v1.3/event/track/';

  const payload = {
    pixel_code: config.pixel_id,
    event: mappedEventName,
    event_id: event.id,
    timestamp: new Date(event.timestamp).toISOString(),
    context: {
      user: { external_id: event.user_id },
      ad: {},
    },
    properties: {
      content_id: event.product_id,
    },
  };

  if (event.price_usd) {
    payload.properties.value = event.price_usd;
    payload.properties.currency = 'USD';
  }

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Access-Token': config.access_token,
    },
    body: JSON.stringify(payload),
  });

  if (!response.ok) throw new Error(`TikTok responded with ${response.status}`);
}

/**
 * Custom Webhook (like Apphud Connection Builder)
 */
async function sendToWebhook(config, event, mappedEventName) {
  const headers = {
    'Content-Type': 'application/json',
    ...(config.headers || {}),
  };

  // Build payload using template if provided, otherwise send full event
  let payload;
  if (config.payload_template) {
    payload = renderTemplate(config.payload_template, event, mappedEventName);
  } else {
    payload = {
      event_name: mappedEventName,
      ...event,
    };
  }

  const response = await fetch(config.url, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });

  if (!response.ok) throw new Error(`Webhook responded with ${response.status}`);
}

/**
 * Simple template rendering for webhook payloads
 * Supports {{ event.field_name }} syntax
 */
function renderTemplate(template, event, mappedEventName) {
  let rendered = JSON.stringify(template);

  rendered = rendered.replace(/\{\{\s*event_name\s*\}\}/g, mappedEventName);

  const eventFields = [
    'id', 'event_type', 'timestamp', 'user_id', 'device_id',
    'product_id', 'transaction_id', 'original_transaction_id',
    'price_usd', 'price_local', 'currency', 'country_code',
    'environment', 'app_version', 'os_version', 'device_model',
    'idfa', 'idfv', 'paywall_id', 'subscription_duration',
  ];

  for (const field of eventFields) {
    const regex = new RegExp(`\\{\\{\\s*event\\.${field}\\s*\\}\\}`, 'g');
    const value = event[field];
    rendered = rendered.replace(regex, value != null ? String(value) : '');
  }

  return JSON.parse(rendered);
}

module.exports = { forwardToTrackers };
