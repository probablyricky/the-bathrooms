import type { Bladder } from '../systems/Bladder';
import type { Gut } from '../systems/Gut';
import type { Rng } from '../utils/rng';
import type { Inventory } from './Inventory';
import type { Progression } from './Progression';

export interface ShrineContext {
  progression: Progression;
  inventory: Inventory;
  bladder: Bladder;
  gut: Gut;
  rng: Rng;
}

export interface ShrineOffer {
  name: string;
  description: string;
  /** Applies the bargain and returns the message to show. */
  accept: (ctx: ShrineContext) => string;
}

/** Bargains offered at the hidden shrine of Urinos. */
export const SHRINE_OFFERS: readonly ShrineOffer[] = [
  {
    name: 'Pact of the Bladder',
    description: 'Bladder +25% right now. Urinos grants you a random perk.',
    accept: ({ progression, bladder, rng }) => {
      bladder.level = Math.min(0.95, bladder.level + 0.25);
      const [perk] = progression.offer(rng, 1);
      if (!perk) return 'Urinos has nothing left to give you. He takes the piss anyway.';
      progression.grant(perk);
      return `Urinos grants you ${perk.name}.`;
    },
  },
  {
    name: 'Tithe of Wind',
    description: 'Shart risk +40% right now. Receive an Adult Diaper and an Almond Water.',
    accept: ({ gut, inventory }) => {
      gut.pressure = Math.min(0.95, gut.pressure + 0.4);
      inventory.add('diaper');
      inventory.add('almond_water');
      return 'Skathoth rumbles in approval. Supplies appear at your feet.';
    },
  },
  {
    name: 'Humble Prayer',
    description: 'Kneel and pray. +60 XP. No strings attached. Probably.',
    accept: ({ progression }) => {
      progression.addXp(60);
      return 'The idol stares at you. You feel more experienced, and slightly wet.';
    },
  },
];
