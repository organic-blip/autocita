// Simulated appointment provider. Makes NO network requests.
// Reproduces: no availability, availability, slot taken, booking success,
// booking failure, verification required, service temporarily unavailable.

class ProviderUnavailableError extends Error {
  constructor() { super('Service temporarily unavailable'); this.code = 'SERVICE_UNAVAILABLE'; }
}

// Scenarios let you force an outcome while demoing or testing.
const SCENARIOS = ['random', 'available', 'none', 'slot_taken', 'booking_fails', 'verification', 'service_down'];

function pad(n) { return String(n).padStart(2, '0'); }

class DemoProvider {
  constructor(db, { rng = Math.random } = {}) {
    this.db = db;
    this.rng = rng;
    this.name = 'demo';
    this.isDemo = true;
  }

  _slots(offices, dateFrom, dateTo, count) {
    const start = new Date(dateFrom + 'T00:00:00Z').getTime();
    const end = new Date(dateTo + 'T00:00:00Z').getTime();
    const days = Math.max(0, Math.round((end - start) / 86400000));
    const slots = [];
    for (let i = 0; i < count; i++) {
      const d = new Date(start + Math.floor(this.rng() * (days + 1)) * 86400000);
      const mins = 9 * 60 + Math.floor(this.rng() * 20) * 15; // 09:00–13:45
      slots.push({
        officeId: offices[Math.floor(this.rng() * offices.length)],
        date: d.toISOString().slice(0, 10),
        time: `${pad(Math.floor(mins / 60))}:${pad(mins % 60)}`,
      });
    }
    return slots;
  }

  async checkAvailability({ offices, dateFrom, dateTo, scenario = 'random' }) {
    if (scenario === 'service_down' || (scenario === 'random' && this.rng() < 0.05)) {
      throw new ProviderUnavailableError();
    }
    const has = scenario === 'none' ? false
      : scenario === 'random' ? this.rng() < 0.35 : true;
    if (!has) return { slots: [] };
    return { slots: this._slots(offices, dateFrom, dateTo, 6) };
  }

  async book({ slot, idempotencyKey, scenario = 'random' }) {
    // Idempotent: same key returns the same booking, never a second one.
    const existing = await this.findByIdempotencyKey(idempotencyKey);
    if (existing) return { status: 'confirmed', reference: existing.reference, slot: existing };

    let outcome = 'confirmed';
    if (scenario === 'slot_taken') outcome = 'slot_taken';
    else if (scenario === 'booking_fails') outcome = 'failed';
    else if (scenario === 'verification') outcome = 'verification_required';
    else if (scenario === 'random') {
      const r = this.rng();
      outcome = r < 0.75 ? 'confirmed' : r < 0.85 ? 'slot_taken' : r < 0.95 ? 'failed' : 'verification_required';
    }
    if (outcome !== 'confirmed') return { status: outcome };

    const reference = 'DEMO-' + Math.floor(this.rng() * 1e8).toString().padStart(8, '0');
    await this.db.prepare(
      'INSERT INTO demo_provider_bookings (reference, idempotency_key, office_id, date, time) VALUES (?,?,?,?,?)'
    ).run(reference, idempotencyKey, slot.officeId, slot.date, slot.time);
    return { status: 'confirmed', reference, slot: { officeId: slot.officeId, date: slot.date, time: slot.time } };
  }

  // Used to validate a confirmation really exists on the provider side.
  async getBooking(reference) {
    const r = await this.db.prepare('SELECT * FROM demo_provider_bookings WHERE reference = ?').get(reference);
    return r ? { reference: r.reference, officeId: r.office_id, date: r.date, time: r.time } : null;
  }

  async findByIdempotencyKey(key) {
    const r = await this.db.prepare('SELECT * FROM demo_provider_bookings WHERE idempotency_key = ?').get(key);
    return r ? { reference: r.reference, officeId: r.office_id, date: r.date, time: r.time } : null;
  }
}

module.exports = { DemoProvider, ProviderUnavailableError, SCENARIOS };
