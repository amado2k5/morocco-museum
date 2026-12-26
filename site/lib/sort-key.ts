/** The key that puts a name in the order of the alphabet: no case, no accents, no article and no mark (“, [) at its start. */
export function sortKey(label: string): string {
  return label.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/^[^\p{L}\p{N}]+/u, '').replace(/^(the|al-|el-|a|an) /, '').replace(/[^a-z0-9]+/g, ' ').trim();
}
