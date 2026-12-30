// A bounded QR version 1-L encoder for the contract's eight-digit one-time PIN.
// Numeric mode: 19 data codewords, 7 Reed–Solomon parity codewords, mask 0.
// This encodes only the opaque PIN; it never embeds a task, address or identity.
export function numericQrMatrix(pin: string): boolean[][] {
  if (!/^[0-9]{8}$/.test(pin))
    throw new Error("A handover QR requires an eight-digit PIN.");
  const bits: number[] = [];
  const append = (value: number, width: number) => {
    for (let shift = width - 1; shift >= 0; shift--)
      bits.push((value >>> shift) & 1);
  };
  append(1, 4);
  append(pin.length, 10);
  for (let index = 0; index < pin.length; index += 3) {
    const digits = pin.slice(index, index + 3);
    append(
      Number(digits),
      digits.length === 3 ? 10 : digits.length === 2 ? 7 : 4,
    );
  }
  append(0, Math.min(4, 152 - bits.length));
  while (bits.length % 8) bits.push(0);
  const words: number[] = [];
  for (let offset = 0; offset < bits.length; offset += 8)
    words.push(
      bits
        .slice(offset, offset + 8)
        .reduce((value, bit) => (value << 1) | bit, 0),
    );
  for (let pad = 0; words.length < 19; pad++)
    words.push(pad % 2 === 0 ? 0xec : 0x11);

  const multiply = (left: number, right: number) => {
    let value = 0;
    while (right) {
      if (right & 1) value ^= left;
      left <<= 1;
      if (left & 0x100) left ^= 0x11d;
      right >>>= 1;
    }
    return value;
  };
  let generator = [1];
  let root = 1;
  for (let degree = 0; degree < 7; degree++) {
    const next = Array<number>(generator.length + 1).fill(0);
    generator.forEach((coefficient, index) => {
      next[index] ^= coefficient;
      next[index + 1] ^= multiply(coefficient, root);
    });
    generator = next;
    root = multiply(root, 2);
  }
  const parity = Array<number>(7).fill(0);
  for (const word of words) {
    const factor = word ^ parity.shift()!;
    parity.push(0);
    for (let index = 0; index < parity.length; index++)
      parity[index] ^= multiply(generator[index + 1], factor);
  }
  const payload: number[] = [];
  for (const word of [...words, ...parity])
    for (let shift = 7; shift >= 0; shift--) payload.push((word >>> shift) & 1);

  const size = 21;
  const matrix = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false),
  );
  const reserved = Array.from({ length: size }, () =>
    Array<boolean>(size).fill(false),
  );
  const fixed = (x: number, y: number, dark: boolean) => {
    if (x < 0 || y < 0 || x >= size || y >= size) return;
    matrix[y][x] = dark;
    reserved[y][x] = true;
  };
  for (const [centerX, centerY] of [
    [3, 3],
    [17, 3],
    [3, 17],
  ]) {
    for (let dy = -4; dy <= 4; dy++)
      for (let dx = -4; dx <= 4; dx++) {
        const distance = Math.max(Math.abs(dx), Math.abs(dy));
        fixed(centerX + dx, centerY + dy, distance !== 2 && distance !== 4);
      }
  }
  for (let index = 8; index <= 12; index++) {
    fixed(6, index, index % 2 === 0);
    fixed(index, 6, index % 2 === 0);
  }
  const formatData = 1 << 3; // L error correction, mask 0.
  let remainder = formatData;
  for (let index = 0; index < 10; index++)
    remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537);
  const format = ((formatData << 10) | remainder) ^ 0x5412;
  const formatBit = (index: number) => ((format >>> index) & 1) !== 0;
  for (let index = 0; index <= 5; index++) fixed(8, index, formatBit(index));
  fixed(8, 7, formatBit(6));
  fixed(8, 8, formatBit(7));
  fixed(7, 8, formatBit(8));
  for (let index = 9; index < 15; index++)
    fixed(14 - index, 8, formatBit(index));
  for (let index = 0; index < 8; index++)
    fixed(size - 1 - index, 8, formatBit(index));
  for (let index = 8; index < 15; index++)
    fixed(8, size - 15 + index, formatBit(index));
  fixed(8, 13, true);

  let offset = 0;
  let upwards = true;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let step = 0; step < size; step++) {
      const y = upwards ? size - 1 - step : step;
      for (let column = 0; column < 2; column++) {
        const x = right - column;
        if (!reserved[y][x])
          matrix[y][x] =
            Boolean(payload[offset++] ?? 0) !== ((x + y) % 2 === 0);
      }
    }
    upwards = !upwards;
  }
  return matrix;
}
