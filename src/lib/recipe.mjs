// Helpers for showing recipe frontmatter, shared by the cookbook pages.

export const variantSlug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');

/** A time as written, or undefined where the recipe says it has none ("N/A", "None"). */
export function formatTime(value) {
  if (!value || /^(n\/?a|none)$/i.test(value.trim())) return undefined;
  return value.replace(/\b(minutes?|hours?)\b/gi, (unit) => unit.toLowerCase());
}

/** "350", "350 F" and "350 degrees" all become "350 °F"; "Low" stays as it is. */
export function formatTemperature(value) {
  const shown = formatTime(value);
  const degrees = shown?.match(/^(\d+)\s*(?:°?\s*F|degrees(?:\s*F)?)?$/i);
  return degrees ? `${degrees[1]} °F` : shown;
}

/** How a recipe can be vegetarian: "Vegetarian", "Vegetarian option", or undefined. */
export function vegetarianLabel(data) {
  if (vegetarianVariant(data)) return 'Vegetarian option';
  return data.vegetarian ? 'Vegetarian' : undefined;
}

export const vegetarianVariant = (data) => data.variants?.find((variant) => variant.vegetarian);

/** The text of a recipe's ingredient lines, for search. */
export function ingredientText(body) {
  return (body ?? '')
    .split('\n')
    .filter((line) => /^\s*- \[[ x]\] /i.test(line))
    .map((line) => line.replace(/^\s*- \[[ x]\] /i, '').replace(/<!--.*?-->/g, ''))
    .join(' ')
    .toLowerCase();
}
