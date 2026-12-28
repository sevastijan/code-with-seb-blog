/** Generates a fetch client that validates every response with zod. */
export default {
  input: './specs/base.json',
  output: 'generated/hey',
  plugins: ['@hey-api/client-fetch', '@hey-api/typescript', 'zod', { name: '@hey-api/sdk', validator: true }],
};
