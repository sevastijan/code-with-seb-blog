/**
 * One API, and a list of single changes to it. Every change has a spec and,
 * when it is about a response, the body that a server would send.
 */
const clone = (value) => structuredClone(value);

const base = {
  openapi: '3.0.3',
  info: { title: 'Orders', version: '1.0.0' },
  paths: {
    '/orders/{id}': {
      get: {
        operationId: 'getOrder',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'string' } }],
        responses: { 200: { description: 'The order', content: { 'application/json': { schema: { $ref: '#/components/schemas/Order' } } } } },
      },
    },
    '/orders': {
      get: {
        operationId: 'listOrders',
        parameters: [
          { name: 'status', in: 'query', required: false, schema: { type: 'string', enum: ['pending', 'paid', 'shipped'] } },
          { name: 'limit', in: 'query', required: false, schema: { type: 'integer', default: 50, maximum: 100 } },
        ],
        responses: { 200: { description: 'Orders', content: { 'application/json': { schema: { type: 'array', items: { $ref: '#/components/schemas/Order' } } } } } },
      },
      post: {
        operationId: 'createOrder',
        requestBody: { required: true, content: { 'application/json': { schema: { $ref: '#/components/schemas/NewOrder' } } } },
        responses: { 201: { description: 'Created', content: { 'application/json': { schema: { $ref: '#/components/schemas/Order' } } } } },
      },
    },
  },
  components: {
    schemas: {
      Order: {
        type: 'object',
        required: ['id', 'number', 'status', 'total', 'createdAt', 'customer'],
        properties: {
          id: { type: 'string' },
          number: { type: 'integer' },
          status: { type: 'string', enum: ['pending', 'paid', 'shipped'] },
          total: { type: 'integer', description: 'Amount in cents' },
          createdAt: { type: 'string', format: 'date-time' },
          note: { type: 'string' },
          customer: { type: 'object', required: ['name'], properties: { name: { type: 'string' } } },
        },
      },
      NewOrder: {
        type: 'object',
        required: ['sku'],
        properties: { sku: { type: 'string', maxLength: 64 }, quantity: { type: 'integer', default: 1 } },
      },
    },
  },
};

const body = {
  id: 'ord_1', number: 1042, status: 'paid', total: 4999,
  createdAt: '2026-12-28T10:00:00Z', note: 'Leave at the door', customer: { name: 'Ada' },
};

const order = (spec) => spec.components.schemas.Order;
const newOrder = (spec) => spec.components.schemas.NewOrder;

/** `edit` changes the spec, `send` changes the body. */
const list = [
  // Usually called safe
  { id: 'add-response-field', kind: 'additive', edit: (s) => { order(s).properties.currency = { type: 'string' }; }, send: (b) => { b.currency = 'EUR'; } },
  { id: 'add-enum-value', kind: 'additive', edit: (s) => { order(s).properties.status.enum.push('refunded'); }, send: (b) => { b.status = 'refunded'; } },
  { id: 'optional-field-omitted', kind: 'same spec', edit: () => {}, send: (b) => { delete b.note; } },
  { id: 'optional-field-null', kind: 'loosened', edit: (s) => { order(s).properties.note.nullable = true; }, send: (b) => { b.note = null; } },
  { id: 'integer-above-32-bit', kind: 'same spec', edit: () => {}, send: (b) => { b.number = 3000000000; } },
  { id: 'date-with-offset', kind: 'same spec', edit: () => {}, send: (b) => { b.createdAt = '2026-12-28T11:00:00.123+01:00'; } },
  { id: 'date-without-zone', kind: 'against spec', edit: () => {}, send: (b) => { b.createdAt = '2026-12-28T10:00:00'; } },
  { id: 'integer-to-decimal', kind: 'loosened', edit: (s) => { order(s).properties.total.type = 'number'; }, send: (b) => { b.total = 4999.5; } },
  // Clearly breaking
  { id: 'number-to-string', kind: 'breaking', edit: (s) => { order(s).properties.total.type = 'string'; }, send: (b) => { b.total = '4999'; } },
  { id: 'rename-required-field', kind: 'breaking', edit: (s) => { const o = order(s); o.properties.totalCents = o.properties.total; delete o.properties.total; o.required = o.required.map((k) => (k === 'total' ? 'totalCents' : k)); }, send: (b) => { b.totalCents = b.total; delete b.total; } },
  { id: 'required-field-optional', kind: 'breaking', edit: (s) => { order(s).required = order(s).required.filter((k) => k !== 'customer'); }, send: (b) => { delete b.customer; } },
  // Requests, checked only by the diff tools
  { id: 'add-optional-request-field', kind: 'request', edit: (s) => { newOrder(s).properties.gift = { type: 'boolean' }; } },
  { id: 'add-required-request-field', kind: 'request', edit: (s) => { newOrder(s).properties.email = { type: 'string' }; newOrder(s).required.push('email'); } },
  { id: 'shorter-max-length', kind: 'request', edit: (s) => { newOrder(s).properties.sku.maxLength = 32; } },
  { id: 'remove-request-enum-value', kind: 'request', edit: (s) => { s.paths['/orders'].get.parameters[0].schema.enum = ['pending', 'paid']; } },
  { id: 'change-default', kind: 'request', edit: (s) => { s.paths['/orders'].get.parameters[1].schema.default = 20; } },
  { id: 'remove-operation', kind: 'request', edit: (s) => { delete s.paths['/orders'].get; } },
  // No diff of a spec can see these
  { id: 'cents-to-euros', kind: 'meaning', edit: () => {}, send: (b) => { b.total = 50; } },
  { id: 'cents-to-euros-documented', kind: 'meaning', edit: (s) => { order(s).properties.total.description = 'Amount in euros'; } },
];

export const baseSpec = base;
export const baseBody = body;
export const changes = list.map(({ edit, send, ...rest }) => {
  const spec = clone(base);
  edit(spec);
  let response = null;
  if (send) { response = clone(body); send(response); }
  return { ...rest, spec, response };
});
