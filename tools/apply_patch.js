#!/usr/bin/env node
/*
 * apply_patch.js - reproduce the "homing X = 0" patch on JL1v2 firmware.
 *
 *   node apply_patch.js <original.bin> <patched.bin>
 *
 * The original file must be the 45328-byte build whose EEPROM page sits at
 * 0x0800FC00 (JL1v2_eeprom64k.bin). The script refuses to touch anything if
 * the expected instruction is not where it should be.
 *
 * Patch (file offset 0x33FC, address 0x080033FC):
 *   before: 00 f1 00 40   add.w r0, r0, #-0x80000000
 *   after : 00 20 00 bf   movs  r0, #0 ; nop
 */

const fs = require('fs');

const [, , src, dst] = process.argv;
if (!src || !dst) {
  console.error('usage: node apply_patch.js <original.bin> <patched.bin>');
  process.exit(2);
}

const OFFSET = 0x33fc;
const EXPECTED = Buffer.from([0x00, 0xf1, 0x00, 0x40]);
const PATCHED = Buffer.from([0x00, 0x20, 0x00, 0xbf]);
const SIZE = 45328;

const buf = fs.readFileSync(src);

if (buf.length !== SIZE) {
  console.error(`error: expected a ${SIZE}-byte image, got ${buf.length}. Wrong firmware?`);
  process.exit(1);
}

const current = buf.subarray(OFFSET, OFFSET + 4);
if (current.equals(PATCHED)) {
  console.log('already patched, nothing to do');
  fs.writeFileSync(dst, buf);
  process.exit(0);
}
if (!current.equals(EXPECTED)) {
  console.error(
    `error: unexpected bytes at 0x${OFFSET.toString(16)}: ${current.toString('hex')} ` +
    `(expected ${EXPECTED.toString('hex')}). Aborting, flash image untouched.`
  );
  process.exit(1);
}

const original = Buffer.from(buf);
PATCHED.copy(buf, OFFSET);
fs.writeFileSync(dst, buf);

let diffs = 0;
for (let i = 0; i < original.length; i++) if (original[i] !== buf[i]) diffs++;

console.log(`ok: ${src} -> ${dst}`);
console.log(`    ${EXPECTED.toString('hex')} -> ${PATCHED.toString('hex')} @ 0x0800${OFFSET.toString(16).toUpperCase()}`);
console.log(`    bytes changed: ${diffs}`);
