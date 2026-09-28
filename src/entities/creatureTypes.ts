import type * as THREE from 'three';
import type { CreatureState } from './Creature';
import { buildHoundModel, buildSmilerModel } from './models';

export interface CreatureModel {
  root: THREE.Group;
  /** Called every frame. `speed` is current ground speed in m/s. */
  animate(time: number, dt: number, speed: number, state: CreatureState): void;
}

export interface CreatureDef {
  id: string;
  name: string;
  radius: number;
  walkSpeed: number;
  chaseSpeed: number;
  sightRange: number;
  /** cos of half the vision cone angle. */
  fovCos: number;
  /** Hearing range for sprinting footsteps (walking is heard at a third of this). */
  hearingRange: number;
  catchRadius: number;
  /** Seconds a creature keeps tracking after losing sight of you. */
  loseInterestTime: number;
  /** Chance per idle stop to stand still and stare instead of moving on. */
  idleChance: number;
  buildModel(): CreatureModel;
}

/**
 * Registry of creature types. To add a new creature: write a model builder in
 * models.ts, add an entry here, and reference its id in a LevelDef.
 */
export const CREATURE_TYPES = {
  smiler: {
    id: 'smiler',
    name: 'Smiler',
    radius: 0.35,
    walkSpeed: 1.5,
    chaseSpeed: 4.0,
    sightRange: 16,
    fovCos: Math.cos((70 * Math.PI) / 180),
    hearingRange: 7,
    catchRadius: 0.9,
    loseInterestTime: 4,
    idleChance: 0.6,
    buildModel(): CreatureModel {
      const rig = buildSmilerModel();
      let phase = 0;
      return {
        root: rig.root,
        animate(time, dt, speed, state) {
          phase += dt * (2 + speed * 2.2);
          const s = Math.sin(phase);
          const a = Math.min(1, speed / 2);
          rig.legL.rotation.x = s * 0.5 * a;
          rig.legR.rotation.x = -s * 0.5 * a;
          rig.armL.rotation.x = -s * 0.25 * a + (state === 'chase' ? 0.9 : 0);
          rig.armR.rotation.x = s * 0.25 * a + (state === 'chase' ? 0.9 : 0);
          rig.head.rotation.z = Math.sin(time * 0.7) * 0.25;
          rig.head.rotation.y = state === 'idle' ? Math.sin(time * 0.4) * 0.8 : 0;
          rig.torso.rotation.x = state === 'chase' ? -0.25 : 0;
        },
      };
    },
  },
  hound: {
    id: 'hound',
    name: 'Hound',
    radius: 0.4,
    walkSpeed: 2.2,
    chaseSpeed: 5.3,
    sightRange: 8,
    fovCos: Math.cos((50 * Math.PI) / 180),
    hearingRange: 15,
    catchRadius: 1.0,
    loseInterestTime: 3,
    idleChance: 0.3,
    buildModel(): CreatureModel {
      const rig = buildHoundModel();
      let phase = 0;
      return {
        root: rig.root,
        animate(time, dt, speed, state) {
          phase += dt * (3 + speed * 3);
          const a = Math.min(1, speed / 2);
          rig.legs.forEach((leg, i) => {
            leg.rotation.x = Math.sin(phase + (i % 2 === 0 ? 0 : Math.PI) + (i > 1 ? Math.PI / 2 : 0)) * 0.7 * a;
          });
          rig.jaw.rotation.x = state === 'chase' ? 0.5 + Math.sin(time * 20) * 0.15 : 0.1;
          rig.head.rotation.y = Math.sin(time * 13) * 0.05 + (state === 'idle' ? Math.sin(time * 0.9) * 0.6 : 0);
          rig.body.position.y = Math.abs(Math.sin(phase)) * 0.06 * a;
        },
      };
    },
  },
} satisfies Record<string, CreatureDef>;

export type CreatureTypeId = keyof typeof CREATURE_TYPES;
