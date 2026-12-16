// How each kind of product looks in the shop: the colour behind the bottle.
// A new type that is not listed here gets the plain cream panel.
const PANELS = {
  'White wine': 'bg-panel-white',
  'Red wine': 'bg-panel-red',
  'Strawberry wine': 'bg-panel-strawberry',
  'King coconut wine': 'bg-panel-coconut',
};
export const panelOf = (product) => (/glass/i.test(product.name) ? 'bg-white' : PANELS[product.type] ?? 'bg-cream-deep');
