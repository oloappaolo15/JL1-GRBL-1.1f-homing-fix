# The patch, byte by byte

## Why a firmware patch was necessary

The GRBL setting `$23` (homing direction invert mask) controls *which way* each
axis searches, and `$130`/`$131` are the travel limits. Neither of them changes
**the machine position assigned after a successful homing cycle** — in stock
GRBL that value is computed from `max_travel` and the homing mask, and in this
STMF32 port it was replaced by a hand-written, per-axis constant.

Measured on the machine (GRBL 1.1f, `$23=3`, `$3=1`, `$130=220`, `$131=290`):

```
$H
<Idle|MPos:220.000,0.000,0.000|...>     X = $130, Y = 0
```

`220.000` is exactly `$130`; `0.000` is exactly `0`. X and Y use two different
conventions because the firmware was built for a frame whose **X switch is at
the right end** (upstream README: *"Homing hard coded for home switches at
bottom right and exclusively positive work space"*). On frames with the X
switch on the left — this one — the coordinate bookkeeping is mirrored:

- machine zero must be at the **left** end (where the switch is),
- the work area extends `0 … $130` to the right,
- but the firmware reports the corner as `$130`, i.e. *outside* the work area.

Consequence: with soft limits enabled (`$20=1`) every jog towards the work area
is rejected (`error:15`), while jogging into the switch is allowed.

## Locating the code

`report_grbl_settings` (string `$0=` … `$132=` printer) revealed the layout of
the settings struct in RAM:

| setting | settings offset |
|---|---|
| `$100` `$101` `$102` (`steps_per_mm`) | `0x00 0x04 0x08` |
| `$110` `$111` `$112` (`max_rate`) | `0x0c 0x10 0x14` |
| `$120` `$121` `$122` (`accel`) | `0x18 0x1c 0x20` |
| `$130` `$131` `$132` (`max_travel`, stored negative) | `0x24 0x28 0x2c` |

`settings` = `0x200010B0`, `sys_position` = `0x20000F20`.

Searching for reads of `$23` (`homing_dir_mask`, offset `0x4a`) found
`limits_go_home`. Its final block, executed after the last locate cycle, is:

```
080033f8  ldr    r0, [r7, #0x24]        ; settings.max_travel[X]  = -220.0
080033fa  ldr    r1, [r7]               ; settings.steps_per_mm[X] = 80.0
080033fc  add.w  r0, r0, #-0x80000000   ; XOR sign bit -> +220.0
08003400  bl     0x08000cb0             ; __aeabi_fmul  -> 17600.0
08003404  bl     0x08009984             ; lroundf       -> 17600
08003408  movs   r3, #0
0800340a  ldr    r2, =0x20000f20        ; sys_position
0800340c  strb.w r3, [r8, #4]           ; sys.state = STATE_IDLE
08003410  stm.w  r2, {r0, r3}           ; sys_position[0]=X, sys_position[1]=Y=0
```

Note the asymmetry: X is computed from `max_travel`, Y is a plain constant `0`.
Nothing else (no `$` setting) is consulted.

## The patch

Two bytes at `0x080033FC`. The sign flip is replaced by "load zero", so the same
multiplication, the same rounding and the same store sequence run unchanged,
but X ends up at `0` steps:

```
before  00 f1 00 40    add.w r0, r0, #-0x80000000
after   00 20 00 bf    movs  r0, #0
                       nop
```

Disassembly after patching:

```
080033f8  786a       ldr   r0, [r7, #0x24]
080033fa  3968       ldr   r1, [r7]
080033fc  0020       movs  r0, #0
080033fe  00bf       nop
08003400  fdf756fc   bl    0x08000cb0     ; 0.0 * 80.0 = 0.0
08003404  06f0befa   bl    0x08009984     ; lroundf(0.0) = 0
08003408  0023       movs  r3, #0
0800340a  424a       ldr   r2, [pc, #0x108]
0800340c  88f80430   strb.w r3, [r8, #4]
08003410  82e80900   stm.w r2, {r0, r3} ; sys_position[0]=0, [1]=0
```

Only 2 of 45328 bytes differ (`f1` → `20` at `0x080033FD`, `40` → `bf` at
`0x080033FF`). The code is reachable only from `limits_go_home`, i.e. only
during a homing cycle.

## Result

```
$H
<Idle|MPos:0.000,0.000,0.000|...>       repeatable from any start position
```

Soft limits then behave as designed: `0 … $130` on X, `0 … $131` on Y, with the
switches at `0`.

## Limits of this patch

- Tailored to a **64 KB** part; `sys_position`, `settings` and the code address
  are specific to this build. `tools/apply_patch.js` verifies the image size and
  the exact instruction before writing, so it also works on the other JL1v2
  image that contains the same code (`DEE_JL1/Firmware/JL1v2.bin`).
- Do not apply it to a frame whose X switch is at the right end: the stock
  behaviour is correct there and this patch would break it.
- `$HX` / `$HY` remain broken in this port; the patch does not touch them.

## Hardware reference

Pin numbers, 5 V tolerance, voltage limits and boot modes of the
STM32F103C8T6 (LQFP48) are summarized in
[STM32F103-PINOUT.md](STM32F103-PINOUT.md), extracted from the ST datasheet
DS5319 Rev. 19.
