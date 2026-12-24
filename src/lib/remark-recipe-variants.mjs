// Applies the `variants` in a recipe's frontmatter to its Markdown (see README, "Offering a variant").
//
// Each change names a line of the recipe. The original line is marked as left out of that variant,
// and its replacement, if there is one, is added after it, hidden until the variant is chosen
// (src/scripts/recipe-variants.js). Without JavaScript the recipe reads as written.
import { variantSlug } from './recipe.mjs';

const normalize = (text) =>
  text
    .replace(/[‘’]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();

function textOf(node) {
  if (node.type === 'html') return '';
  return node.value ?? (node.children ?? []).map(textOf).join('');
}

function listItems(node, found = []) {
  (node.children ?? []).forEach((child) => {
    if (child.type === 'listItem') {
      const paragraph = child.children.find((c) => c.type === 'paragraph');
      found.push({
        parent: node,
        node: child,
        text: normalize(paragraph ? textOf(paragraph) : ''),
      });
    }
    listItems(child, found);
  });
  return found;
}

function setProps(node, props) {
  node.data = { ...node.data, hProperties: { ...node.data?.hProperties, ...props } };
}

export default function remarkRecipeVariants() {
  return (tree, file) => {
    const variants = file.data.astro?.frontmatter?.variants;
    if (!Array.isArray(variants)) return;

    // Matched against the recipe as written, before any variant adds lines.
    const items = listItems(tree);

    variants.forEach(({ name, changes }) => {
      const slug = variantSlug(name);
      changes.forEach(({ line, to }) => {
        const matches = items.filter((item) => item.text.startsWith(normalize(line)));
        if (matches.length !== 1) {
          throw new Error(
            `${file.path ?? 'recipe'}: the "${name}" variant changes "${line}", which matches ` +
              `${matches.length} lines of the recipe. It has to match the start of exactly one.`,
          );
        }

        const { parent, node } = matches[0];
        const omitted = node.data?.hProperties?.dataVariantOmit;
        setProps(node, { dataVariantOmit: omitted ? `${omitted} ${slug}` : slug });

        if (to) {
          const replacement = {
            type: 'listItem',
            spread: false,
            checked: node.checked ?? null,
            children: [{ type: 'paragraph', children: [{ type: 'text', value: to }] }],
          };
          setProps(replacement, { dataVariant: slug, hidden: true });
          parent.children.splice(parent.children.indexOf(node) + 1, 0, replacement);
        }
      });
    });
  };
}
