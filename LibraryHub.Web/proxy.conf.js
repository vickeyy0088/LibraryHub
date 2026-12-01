// Aspire injects the API address as services__<resource>__<scheme>__0 when it starts this app.
// Outside Aspire (plain `npm start`) it falls back to the API's launchSettings URL.
const target =
  process.env['services__libraryhub-api__https__0'] ??
  process.env['services__libraryhub-api__http__0'] ??
  'https://localhost:7137';

module.exports = {
  '/api': {
    target,
    secure: false,
    changeOrigin: true,
  },
};
