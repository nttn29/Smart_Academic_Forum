export function initialForName(name) {
  const words = String(name || '').trim().split(/\s+/).filter(Boolean);
  return (words.at(-1)?.[0] || '?').toLocaleUpperCase('vi');
}
