import { PHOTO_LIBRARY } from './photo-library';
import type { Random } from './random';
import type { SiteImage } from './types';

export type Orientation = 'l' | 'p';

interface Photo {
  id: string;
  orientation: string;
}

/** Groups that show the surroundings of a subject, as "nature" in "house in nature". */
const SCENERY = /mountains|beach|desert|city|farm|abstract/;

const GROUPS = PHOTO_LIBRARY.map(([tags, photos]) => ({
  tags: tags.split(' '),
  isScenery: SCENERY.test(tags),
  photos: photos.split(' ').map((entry): Photo => {
    const [id, orientation] = entry.split(':');
    return { id, orientation };
  }),
}));

type Gender = 'man' | 'woman';

const FOR_WOMEN = /\b(wom[ae]n|ladies|lady|girls?|bridal|female)\b|سيدات|نساء|نسائي|للبنات|حريمي/i;
const FOR_MEN = /\b(m[ae]n|gentlem[ae]n|male|barber\w*)\b|رجال|حلاق/i;

/** Whose photos would look wrong on a site for women only, or for men only. */
export function getUnfittingGender(about: string): Gender | undefined {
  const isForWomen = FOR_WOMEN.test(about);
  const isForMen = FOR_MEN.test(about);
  return isForWomen === isForMen ? undefined : isForWomen ? 'man' : 'woman';
}

/** Subjects offered to the model, so it only asks for photos that exist. */
export const PHOTO_SUBJECTS = PHOTO_LIBRARY.map(([tags]) => tags);

function normalizeWord(word: string) {
  if (word === 'women' || word === 'men') {
    return word.replace('men', 'man');
  }
  return word.length > 3 ? word.replace(/ies$/, 'y').replace(/s$/, '') : word;
}

/** Normalised once, because every photo of every site is looked up here. */
const GROUP_TAGS = GROUPS.map((group) => group.tags.map(normalizeWord));

function scoreGroup(tags: string[], words: Set<string>) {
  const matched = tags.filter((tag) => words.has(tag));
  // "Business woman" is not about every photo that shows a woman.
  const isOnlyGender = tags[0] !== 'portrait' && matched.every((tag) => tag === 'man' || tag === 'woman');
  const matches = isOnlyGender ? 0 : matched.length;
  // Prefer the group that is mostly about the subject over one that merely mentions it.
  return matches === 0 ? 0 : matches + matches / tags.length;
}

export class PhotoPicker {
  private readonly used = new Set<string>();

  constructor(
    private readonly random: Random,
    alreadyUsed: Iterable<string> = [],
    private readonly unfitting?: Gender
  ) {
    for (const src of alreadyUsed) {
      const id = src.match(/photo-([\w-]+)/)?.[1];
      if (id) {
        this.used.add(id);
      }
    }
  }

  /** Whether a photo that is not on the site yet is left for one of the subjects. */
  hasFresh(...subjects: string[]) {
    return subjects.some((subject) => this.findFresh(subject) !== null);
  }

  /** Returns null when nothing relevant is left, unless `allowRepeat` is set. */
  pick(subject: string, alt: string, orientation: Orientation, allowRepeat = false): SiteImage | null {
    const fresh = this.findFresh(subject);
    if (fresh) {
      return this.take(fresh, alt, orientation);
    }
    const [closest] = this.rank(subject);
    return allowRepeat && closest ? this.take(closest.group.photos, alt, orientation) : null;
  }

  private rank(subject: string) {
    const words = new Set(subject.toLowerCase().split(/[^a-z]+/).filter(Boolean).map(normalizeWord));
    return GROUPS.map((group, index) => ({ group, score: scoreGroup(GROUP_TAGS[index], words) }))
      .filter((entry) => entry.score > 0 && !(this.unfitting && entry.group.tags.includes(this.unfitting)))
      .sort((left, right) => right.score - left.score);
  }

  private findFresh(subject: string): Photo[] | null {
    const ranked = this.rank(subject);
    const isAboutScenery = ranked[0]?.group.isScenery;
    const minimum = (ranked[0]?.score ?? 0) * 0.45;
    for (const { group, score } of ranked) {
      if (score < minimum) {
        break;
      }
      if (group.isScenery && !isAboutScenery) {
        continue;
      }
      const free = group.photos.filter((photo) => !this.used.has(photo.id));
      if (free.length > 0) {
        return free;
      }
    }
    return null;
  }

  private take(photos: Photo[], alt: string, orientation: Orientation): SiteImage {
    const fitting = photos.filter((photo) => photo.orientation === orientation);
    const pool = fitting.length > 0 ? fitting : photos;
    const photo = pool[Math.floor(this.random() * pool.length)];
    this.used.add(photo.id);
    return { src: `https://images.unsplash.com/photo-${photo.id}?auto=format&fit=crop&q=75&w=1600`, alt };
  }
}
