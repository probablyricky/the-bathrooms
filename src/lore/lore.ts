/**
 * The mythology of HOLD IT. All flavor text lives here so it can grow without
 * touching gameplay code.
 */

export interface God {
  name: string;
  title: string;
}

export const GODS = {
  piss: { name: 'URINOS', title: 'the Golden Flood, the Ever-Full' },
  shit: { name: 'SKATHOTH', title: 'the Brown Below, Mother of the Great Loosening' },
} satisfies Record<string, God>;

export const TITLE_LORE = `
  <p class="lore">Before the first toilet, there were the Two:
  <b class="piss">${GODS.piss.name}</b>, ${GODS.piss.title}, and
  <b class="shit">${GODS.shit.name}</b>, ${GODS.shit.title}.
  They built these endless halls as their temple: THE BATHROOMS. The walls are stained in His color.
  The carpet is damp with Hers.</p>`;

/** Shown when a floor starts. Floors past the end of the list use `floorLore`'s fallback. */
const FLOOR_LORE: readonly string[] = [
  'THE FIRST TRIAL: Carry your tribute to the Porcelain Throne. Do NOT spill it on the carpet.',
  'THE SECOND TRIAL: The carpet here drinks what the unworthy spilled. It is still thirsty.',
  'THE THIRD TRIAL: The hum is the Choir of Urinos, singing of your bladder.',
  'THE FOURTH TRIAL: The office where the Clerks of Skathoth file the names of everyone who shit themselves.',
];

export function floorLore(index: number): string {
  return FLOOR_LORE[index] ?? `TRIAL ${index + 1}: Deeper in the temple. The Two are watching. Clench.`;
}

export interface ScripturePage {
  title: string;
  text: string;
}

/** Collected in order across a run, one per floor. */
export const SCRIPTURE: readonly ScripturePage[] = [
  {
    title: 'THE BOOK OF HOLDING, I:1',
    text: 'In the beginning the Two were one, a single swollen god who could not find a toilet. And so it burst, and so the Bathrooms were made.',
  },
  {
    title: 'THE BOOK OF HOLDING, I:2',
    text: 'Urinos took the yellow and painted the walls. Skathoth took the brown and soaked the carpet. And the fluorescent lights buzzed, and it was gross.',
  },
  {
    title: 'THE BOOK OF HOLDING, II:1',
    text: 'Offer your tribute ONLY at the Porcelain Throne. Whoever pisses on the carpet has given Urinos a lesser tribute, and Urinos keeps them forever.',
  },
  {
    title: 'THE BOOK OF WIND, I:1',
    text: 'A fart is a prayer to Skathoth. Pray a little and She gives you speed. Pray too much and She answers you completely.',
  },
  {
    title: 'THE BOOK OF WIND, I:2',
    text: 'Blessed are the Sharters, for they got greedy. Their khakis hang in Her cathedral as a warning.',
  },
  {
    title: 'THE BOOK OF USHERS, I:1',
    text: 'The Smilers are the Grinning Ushers of Urinos. They smile because they can smell how bad you need to go.',
  },
  {
    title: 'THE BOOK OF USHERS, I:2',
    text: 'The Hounds serve Skathoth. They follow the smell of prayer. Pray quietly, pilgrim.',
  },
  {
    title: 'THE BOOK OF HOLDING, III:1',
    text: 'Almond Water is the holy water of Urinos. How it makes you need to piss less is a mystery of the faith. Do not ask.',
  },
  {
    title: 'THE BOOK OF SECRETS, I:1',
    text: 'Where the wallpaper glows a little more golden, do not stop. Walk into it. Urinos keeps a shrine for pilgrims who look closely.',
  },
  {
    title: 'THE BOOK OF HOLDING, IV:1',
    text: 'Whoever reads all ten verses in one pilgrimage will not be sent to an ordinary Throne. They will be summoned to the Twin Thrones.',
  },
];

export const WIN_LORE: readonly string[] = [
  'The Throne accepts your tribute. Far away, the Two grunt with satisfaction.',
  'The flush echoes through the temple like a hymn. URINOS is pleased. SKATHOTH is patient.',
  'A proper tribute, made at a proper Throne. The walls hum a little lower in approval.',
  'You made it. The Two grumble; they wanted your pants. Next time, pilgrim.',
];

export const LEVEL_UP_LORE = 'The Two take notice. Your bladder grows stronger, your asshole tighter. Accept a blessing:';

export const CREATURE_LORE: Readonly<Record<string, string>> = {
  smiler: 'a Grinning Usher of URINOS',
  hound: 'a Hound of SKATHOTH',
};

export const LOSS_LORE = {
  accident: `<p class="lore piss">${GODS.piss.name} HAS ACCEPTED YOUR OFFERING.</p><p>The Golden Flood laughs inside the walls. Your warm tribute joins the stains of ten thousand pilgrims who came before you.</p>`,
  pooped: `<p class="lore shit">${GODS.shit.name} HAS ANSWERED YOUR PRAYERS.</p><p>You prayed too loud and too often. The Brown Below heard every word, and gave you everything.</p>`,
  caught: (usher: string) =>
    `<p class="lore">You are dragged before the Twin Thrones by ${usher}.</p><p>You soil yourself on the way. Both gods take their share.</p>`,
};

export const FINAL_VERSE_TOAST = 'THE FINAL VERSE IS COMPLETE. The next Throne leads to the Twin Thrones.';

export const SECRET_FLOOR_LORE =
  'THE LAST TRIAL: The Two are sitting side by side, waiting. Every Usher and Hound is here. Do not keep the gods waiting.';

export const SHRINE_FOUND_TOAST = 'You walked straight through the wall. The air smells like warm pennies.';

export const SHRINE_INTRO =
  'A golden idol of URINOS squats on a pedestal, dripping. Nothing that hunts you can follow you in here. The idol offers a bargain:';

export const TRUE_ENDING = `
  <p>You sit on the golden throne. Then, to be safe, on the brown one.</p>
  <p class="lore piss">URINOS weeps golden tears.</p>
  <p class="lore shit">SKATHOTH lets out a long, satisfied rumble.</p>
  <p>They were never trying to make you soil yourself. They wanted someone who could hold it long enough to read every verse and still make it to the Thrones.
  You are that pilgrim. You are the Holder.</p>
  <p class="lore">...Then they tell you the bad news. You drank a lot of Almond Water on the way down. You will have to go again. Soon.</p>`;
