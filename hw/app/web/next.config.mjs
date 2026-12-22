// B06 · every UI path renders pages/index.jsx (server.mjs guards access first).
const views = ['login', 'submit', 'results', 'report', 'telemetry'];

export default {
  reactStrictMode: true,
  poweredByHeader: false,
  async rewrites() {
    return views.map(view => ({ source: `/${view}`, destination: `/?view=${view}` }));
  },
};
