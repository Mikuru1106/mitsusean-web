// First journey values (record ids and sources in the playtest report).
// Health is rescaled for a short, five-floor run. Stance stays much closer
// to the reference because charged attacks already do 25–40 stance damage.
function foe(record: number, hp: number, stance: number, divisor: number, stanceScale = 1) {
  return {
    record,
    referenceHp: hp,
    referenceStance: stance,
    hp: Math.round(hp / divisor),
    balance: Math.round(stance * stanceScale),
  }
}
export const scaling = {
  foot: foe(43111210, 219, 30, 6.7, 0.88),
  captain: foe(43511010, 657, 65, 5.35, 0.84),
  sentinel: foe(32510010, 2889, 80, 12.9, 0.85),
  omen: foe(21300014, 4174, 80, 11.5, 0.98),
  roots: foe(46400014, 4492, 120, 10.9, 0.9),
  grafted: foe(47500014, 6080, 105, 10.6),
} as const
