// Provider registry. Only the demo provider can run.
const { DemoProvider } = require('./demo');

// Placeholder for a future integration. It refuses to run until a documented,
// authorised integration exists (see RESEARCH.md and ROADMAP.md).
class AuthorisedProvider {
  constructor() { this.name = 'authorised'; this.isDemo = false; }
  _blocked() {
    throw new Error('Authorised provider is disabled: no documented permission or official integration has been verified.');
  }
  async checkAvailability() { this._blocked(); }
  async book() { this._blocked(); }
  async getBooking() { this._blocked(); }
  findByIdempotencyKey() { this._blocked(); }
}

function getProvider(name, db, opts) {
  if (name === 'demo') return new DemoProvider(db, opts);
  if (name === 'authorised') {
    if (process.env.AUTHORISED_PROVIDER_ENABLED !== 'true') {
      throw new Error('Authorised provider is disabled.');
    }
    return new AuthorisedProvider();
  }
  throw new Error(`Unknown provider: ${name}`);
}

module.exports = { getProvider };
