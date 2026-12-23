//number as plain digits, never e-notation (5e-8 gives 0.00000005)
export default function plainNumber(value) {
  if (typeof value === 'number' && value < 0) return '-' + plainNumber(-value);
  const text = String(value).trim();
  const match = /^(\d+)(?:\.(\d+))?e([+-]?\d+)$/i.exec(text);
  if (!match) return text;
  const digits = match[1] + (match[2] || '');
  const point = match[1].length + Number(match[3]);
  const whole = point <= 0 ? '0' : digits.slice(0, point).padEnd(point, '0');
  const fraction = point <= 0 ? '0'.repeat(-point) + digits : digits.slice(point);
  const trimmed = fraction.replace(/0+$/, '');
  return trimmed ? `${whole.replace(/^0+(?=\d)/, '')}.${trimmed}` : whole.replace(/^0+(?=\d)/, '');
}
