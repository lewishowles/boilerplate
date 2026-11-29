// Sample list response used when mock data is switched on. Add records to
// `items`, and optionally set `itemsTotal`.
export const mock{{ NAME | pascal }} = { items: [] };

// The sample record loaded for ID 1 and returned by a sample create.
export const mock{{ SINGULAR_NAME | pascal }} = { {{ ID_NAME }}: 1 };
