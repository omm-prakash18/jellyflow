/* ── Built-in sample inputs shown in the sample picker ── */

export interface Sample {
  id: string;
  name: string;
  description: string;
  json: string;
}

const pretty = (v: unknown) => JSON.stringify(v, null, 2);

export const SAMPLES: Sample[] = [
  {
    id: 'payments',
    name: 'Payment gateway',
    description: 'Nested services, flags and arrays',
    json: pretty({
      system: 'E-Commerce Payment Gateway Engine',
      version: 'v2.4.0',
      environment: 'production',
      workflow: {
        auth_service: { provider: 'OAuth2 / JWT', token_validation: true, rate_limit_per_min: 5000 },
        order_service: {
          endpoint: 'POST /api/v2/checkout',
          validate_cart: true,
          inventory_check: { warehouse_api: 'https://inventory.internal/stock', reserve_hold_time_sec: 900 },
        },
        payment_processor: {
          primary_gateway: 'Stripe API',
          fallback_gateway: 'PayPal API',
          fraud_detection: { enabled: true, risk_threshold: 0.85 },
          supported_methods: ['credit_card', 'apple_pay', 'google_pay'],
        },
        notification_service: {
          email_provider: 'SendGrid',
          sms_provider: 'Twilio',
          webhooks: ['https://analytics.internal/events', 'https://crm.internal/orders'],
        },
      },
    }),
  },
  {
    id: 'pipeline',
    name: 'CI pipeline',
    description: 'Array of objects (stages → steps)',
    json: pretty({
      pipeline: 'deploy-web',
      trigger: { branch: 'main', on_push: true },
      stages: [
        { name: 'build', steps: ['install', 'compile'], cache: true },
        { name: 'test', steps: ['unit', 'e2e'], parallel: 4 },
        { name: 'deploy', requires_approval: true, targets: ['staging', 'production'] },
      ],
    }),
  },
  {
    id: 'graph',
    name: 'Explicit graph',
    description: 'nodes + edges format, including a cycle',
    json: pretty({
      nodes: [
        { id: 'start', type: 'start', label: 'Receive order' },
        { id: 'check', type: 'decision', label: 'In stock?' },
        { id: 'ship', type: 'process', label: 'Ship order' },
        { id: 'restock', type: 'database', label: 'Restock', sublabel: 'retry after restock' },
        { id: 'done', type: 'end', label: 'Done' },
      ],
      edges: [
        { source: 'start', target: 'check' },
        { source: 'check', target: 'ship', label: 'yes' },
        { source: 'check', target: 'restock', label: 'no' },
        { source: 'restock', target: 'check', label: 'retry' },
        { source: 'ship', target: 'done' },
      ],
    }),
  },
  {
    id: 'user',
    name: 'User profile',
    description: 'Small, flat-ish API response',
    json: pretty({
      id: 4821,
      name: 'Ada Lovelace',
      email_verified: true,
      roles: ['admin', 'editor'],
      address: { city: 'London', country: 'UK' },
      last_login: null,
    }),
  },
];

export const DEFAULT_SAMPLE = SAMPLES[0];
