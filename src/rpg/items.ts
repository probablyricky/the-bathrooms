import * as THREE from 'three';
import type { Player } from '../entities/Player';
import { psxLambert } from '../render/psxMaterial';
import type { Bladder } from '../systems/Bladder';
import type { Gut } from '../systems/Gut';

export type ItemId = 'energy_drink' | 'antacid' | 'almond_water' | 'diaper';

export interface ItemTargets {
  player: Player;
  bladder: Bladder;
  gut: Gut;
}

export interface ItemDef {
  id: ItemId;
  name: string;
  description: string;
  /** KeyboardEvent.code that uses the item; null for passive items. */
  key: string | null;
  keyLabel: string;
  /** Relative spawn frequency. */
  weight: number;
  hudColor: string;
  use: ((t: ItemTargets) => void) | null;
  build: () => THREE.Group;
}

function mesh(geometry: THREE.BufferGeometry, color: number, y: number): THREE.Mesh {
  const m = new THREE.Mesh(geometry, psxLambert({ color }));
  m.position.y = y;
  return m;
}

function group(...children: THREE.Object3D[]): THREE.Group {
  const g = new THREE.Group();
  g.add(...children);
  return g;
}

/** Add an entry here (and to ItemId) to create a new pickup. */
export const ITEMS: Record<ItemId, ItemDef> = {
  energy_drink: {
    id: 'energy_drink',
    name: 'Energy Drink',
    description: 'Full stamina and 6s of free sprinting. Goes straight to your bladder (+6%).',
    key: 'Digit1',
    keyLabel: '1',
    weight: 3,
    hudColor: '#7ad040',
    use: ({ player, bladder }) => {
      player.energize(6);
      bladder.level = Math.min(0.99, bladder.level + 0.06);
    },
    build: () =>
      group(
        mesh(new THREE.CylinderGeometry(0.09, 0.09, 0.3, 7), 0x1a1a1a, 0.15),
        mesh(new THREE.CylinderGeometry(0.092, 0.092, 0.12, 7), 0x6ad030, 0.17),
        mesh(new THREE.CylinderGeometry(0.07, 0.09, 0.03, 7), 0xb0b0b0, 0.315),
      ),
  },
  antacid: {
    id: 'antacid',
    name: 'Antacid',
    description: 'Settles your angry guts: shart risk -45%.',
    key: 'Digit2',
    keyLabel: '2',
    weight: 3,
    hudColor: '#f08ab0',
    use: ({ gut }) => gut.relieve(0.45),
    build: () =>
      group(
        mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.2, 6), 0xf0a0c0, 0.1),
        mesh(new THREE.CylinderGeometry(0.085, 0.085, 0.06, 6), 0xf4f4ec, 0.23),
      ),
  },
  almond_water: {
    id: 'almond_water',
    name: 'Almond Water',
    description: 'Holy water of Urinos. Somehow makes you need to piss less: -15%.',
    key: 'Digit3',
    keyLabel: '3',
    weight: 2,
    hudColor: '#e8dcc0',
    use: ({ bladder }) => (bladder.level = Math.max(0, bladder.level - 0.15)),
    build: () =>
      group(
        mesh(new THREE.CylinderGeometry(0.08, 0.08, 0.34, 6), 0xe8e0c8, 0.17),
        mesh(new THREE.CylinderGeometry(0.03, 0.07, 0.08, 6), 0xe8e0c8, 0.38),
        mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 6), 0x3060c0, 0.44),
        mesh(new THREE.CylinderGeometry(0.082, 0.082, 0.1, 6), 0xc8a060, 0.16),
      ),
  },
  diaper: {
    id: 'diaper',
    name: 'Adult Diaper',
    description: 'Vestment of the Unworthy. Auto: catches one full piss or shit so you survive.',
    key: null,
    keyLabel: 'AUTO',
    weight: 1,
    hudColor: '#ffffff',
    use: null,
    build: () => {
      const pad = mesh(new THREE.BoxGeometry(0.34, 0.1, 0.26), 0xf8f8f4, 0.05);
      const tab = mesh(new THREE.BoxGeometry(0.36, 0.04, 0.06), 0x80b0e0, 0.1);
      return group(pad, tab);
    },
  },
};

export const ITEM_LIST: readonly ItemDef[] = Object.values(ITEMS);
