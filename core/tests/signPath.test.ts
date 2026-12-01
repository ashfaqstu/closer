import { describe, expect, it } from 'vitest';
import { PHRASE_BANK } from '../src/data/phraseBank';
import { anchorPoint, buildSignPath, dot, HeadPose, length, unit, partnerTarget, sub, v } from '../src/signPath';

// Wearer at the origin, eyes 160 cm up, facing -Z (Lens Studio default).
const head: HeadPose = { position: v(0, 160, 0), forward: v(0, 0, -1) };
// Partner standing 120 cm in front, slightly to the wearer's left.
const partner = v(-30, 162, -120);

describe('anchors', () => {
  it('places the chin below the eyes and in front of the face', () => {
    const chin = anchorPoint(head, 'chin');
    expect(chin.y).toBeLessThan(160);
    expect(chin.z).toBeLessThan(0);
  });

  it('mirrors side anchors for left-handed signers', () => {
    const r = anchorPoint(head, 'shoulder', 'right');
    const l = anchorPoint(head, 'shoulder', 'left');
    expect(r.x).toBeGreaterThan(0);
    expect(l.x).toBeCloseTo(-r.x);
  });

  it('follows the head when the wearer turns', () => {
    const turned: HeadPose = { position: head.position, forward: v(1, 0, 0) };
    const chin = anchorPoint(turned, 'chin');
    expect(chin.x).toBeGreaterThan(0);
    expect(Math.abs(chin.z)).toBeLessThan(1e-6);
  });
});

describe('buildSignPath', () => {
  it('aims a directional sign (THANK-YOU) at the real partner', () => {
    const path = buildSignPath({ start: 'chin', movement: 'arc_toward', towardPartner: true }, head, partner);
    expect(path.start).toEqual(anchorPoint(head, 'chin'));
    const travel = unit(sub(path.end, path.start));
    const wanted = unit(sub(partnerTarget(partner), path.start));
    expect(dot(travel, wanted)).toBeGreaterThan(0.99);
    expect(path.aim).not.toBeNull();
    expect(path.aim!.to).toEqual(partnerTarget(partner));
  });

  it('never reaches further than an arm (reach cap)', () => {
    const far = v(0, 160, -900);
    const path = buildSignPath({ start: 'chin', movement: 'arc_toward', towardPartner: true }, head, far);
    expect(length(sub(path.end, path.start))).toBeLessThanOrEqual(38 + 1e-6);
  });

  it('stops at the partner when they are closer than arm reach', () => {
    const close = v(0, 150, -40);
    const path = buildSignPath({ start: 'neutral', movement: 'arc_toward', towardPartner: true }, head, close);
    expect(length(sub(path.end, partnerTarget(close)))).toBeLessThan(1e-6);
  });

  it('falls back to straight ahead when no partner is known', () => {
    const path = buildSignPath({ start: 'chin', movement: 'arc_toward', towardPartner: true }, head, null);
    expect(path.end.z).toBeLessThan(path.start.z);
    expect(path.aim).toBeNull();
  });

  it('keeps non-directional signs on the body (PLEASE circles on the chest)', () => {
    const path = buildSignPath({ start: 'chest', movement: 'circle', towardPartner: false }, head, partner);
    for (const p of path.points) expect(length(sub(p, path.start))).toBeLessThanOrEqual(8.01);
    expect(path.aim).toBeNull();
  });

  it('builds a path for every card in the phrase bank', () => {
    for (const card of PHRASE_BANK.phrases) {
      expect(card.path, card.id).toBeDefined();
      const path = buildSignPath(card.path!, head, partner);
      expect(path.points.length).toBeGreaterThanOrEqual(5);
      expect(path.durationMs).toBeGreaterThan(0);
      for (const p of path.points) expect(Number.isFinite(p.x + p.y + p.z)).toBe(true);
    }
  });
});
