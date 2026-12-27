import { EQUIPMENT_KEYS, type EquipmentKey } from '../equipment/catalog';
import { DIETS, MAX_LABEL_LENGTH, type Diet } from './recipe-input';
import { parseFavoritesFilter } from './recipe-page';

/** The "up to N minutes" choices of the time filter. */
export const TIME_OPTIONS = [15, 30, 60, 120] as const;

/** At most this many search words are used; the rest are ignored. */
export const MAX_SEARCH_TERMS = 5;
/** A search word is cut to this length. */
export const MAX_SEARCH_TERM_LENGTH = 50;

/** What the library shows, read from the URL. */
export interface RecipeFilters {
  /** The words to search for in names and ingredients; all must match. */
  terms: string[];
  /** Only recipes that take at most this long in total. */
  maxMinutes: number | null;
  diet: Diet | null;
  cuisine: string | null;
  /** Only recipes that use this equipment. */
  equipment: EquipmentKey | null;
  favoritesOnly: boolean;
}

/** No search and no filter. */
export const NO_FILTERS: RecipeFilters = {
  terms: [],
  maxMinutes: null,
  diet: null,
  cuisine: null,
  equipment: null,
  favoritesOnly: false,
};

type QueryValue = string | string[] | undefined;

/** The query parameters the library reads. */
export interface LibraryQuery {
  q?: QueryValue;
  time?: QueryValue;
  diet?: QueryValue;
  cuisine?: QueryValue;
  equipment?: QueryValue;
  favorites?: QueryValue;
  page?: QueryValue;
}

/**
 * Splits a search text into words. The URL is user input, so the number and
 * the length of the words are capped; a repeated parameter is ignored.
 */
const parseTerms = (value: QueryValue): string[] =>
  typeof value === 'string'
    ? value
        .split(/\s+/)
        .filter(Boolean)
        .slice(0, MAX_SEARCH_TERMS)
        .map(term => term.slice(0, MAX_SEARCH_TERM_LENGTH))
    : [];

const parseMaxMinutes = (value: QueryValue): number | null => {
  const minutes = TIME_OPTIONS.find(option => String(option) === value);
  return minutes ?? null;
};

const parseDiet = (value: QueryValue): Diet | null =>
  DIETS.find(diet => diet === value) ?? null;

const parseEquipment = (value: QueryValue): EquipmentKey | null =>
  EQUIPMENT_KEYS.find(key => key === value) ?? null;

const parseCuisine = (value: QueryValue): string | null => {
  if (typeof value !== 'string') return null;
  const cuisine = value.trim();
  return cuisine !== '' && cuisine.length <= MAX_LABEL_LENGTH ? cuisine : null;
};

/**
 * Reads the search and the filters from the query. Anything that is not a
 * known value (or is repeated) is ignored, so a made-up URL shows the plain
 * library instead of an error.
 */
export const parseRecipeFilters = (query: LibraryQuery): RecipeFilters => ({
  terms: parseTerms(query.q),
  maxMinutes: parseMaxMinutes(query.time),
  diet: parseDiet(query.diet),
  cuisine: parseCuisine(query.cuisine),
  equipment: parseEquipment(query.equipment),
  favoritesOnly: parseFavoritesFilter(query.favorites),
});

/** Whether a search or a filter other than "favorites" is on. */
export const hasSearchOrFilters = (filters: RecipeFilters): boolean =>
  filters.terms.length > 0 ||
  filters.maxMinutes !== null ||
  filters.diet !== null ||
  filters.cuisine !== null ||
  filters.equipment !== null;

/**
 * The link to a page of the library with these filters. The first page needs
 * no `page`, and nothing that is off appears in the link.
 */
export const libraryHref = (filters: RecipeFilters, page = 1): string => {
  const params = new URLSearchParams();
  if (filters.terms.length > 0) params.set('q', filters.terms.join(' '));
  if (filters.maxMinutes !== null) {
    params.set('time', String(filters.maxMinutes));
  }
  if (filters.diet) params.set('diet', filters.diet);
  if (filters.cuisine) params.set('cuisine', filters.cuisine);
  if (filters.equipment) params.set('equipment', filters.equipment);
  if (filters.favoritesOnly) params.set('favorites', '1');
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `/recipes?${query}` : '/recipes';
};
