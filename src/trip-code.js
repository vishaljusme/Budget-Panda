// The database stores twelve uppercase hexadecimal digits. Separators and
// the Budget-Panda prefix are for display and may be omitted when typing.
export function normalizeTripCode(value) {
  if(typeof value !== 'string' || value.length > 48) return '';
  const digits=value.trim().toUpperCase().replace(/[\s-]/g,'').replace(/^BP/,'');
  return /^[0-9A-F]{12}$/.test(digits) ? digits : '';
}
export function displayTripCode(code) {
  const digits=normalizeTripCode(code);
  return digits ? 'BP-'+digits.match(/.{4}/g).join('-') : '';
}
