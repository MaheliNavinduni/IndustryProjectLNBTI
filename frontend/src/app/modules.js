// Every folder in src/modules that has a routes.jsx file joins the website by
// itself. A member only adds a folder and never edits a shared file.
//
// routes.jsx exports an object with any of these:
//   order        position of the module in the staff menu
//   routes       pages outside the staff area
//   staffRoutes  pages inside the staff area (below /staff)
//   menu         { title, items: [{ to, label, icon, permission }] }
const files = import.meta.glob('../modules/*/routes.jsx', { eager: true, import: 'default' });

export const modules = Object.values(files).sort((a, b) => (a.order ?? 99) - (b.order ?? 99));

export const staffMenus = modules.filter((module) => module.menu).map((module) => module.menu);
