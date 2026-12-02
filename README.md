# JL1 GRBL 1.1f — homing fix: X = 0 at home

Patched firmware for **Wainlux JL1** laser engravers (STM32F103C8T6, 64 KB flash)
whose **X limit switch is at the LEFT end** of travel.

Stock DEE_JL1 firmware hardcodes the machine position after homing as
`X = $130`, `Y = 0` — correct only for frames whose X switch sits at the
**right** end. On frames with the X switch on the left, X reports
`220.000` instead of `0.000`, soft limits (`$20=1`) block all jogging into the
work area, and no `$` setting can change it (the value is a constant in
`limits_go_home`).

This build changes **2 bytes** so that homing sets `X = 0`, exactly like Y.

| | before | after |
|---|---|---|
| after `$H` | `MPos:220.000,0.000` | `MPos:0.000,0.000` |
| jog towards work area with `$20=1` | blocked (`error:15`) | allowed |
| soft limits | unusable | work: `0 … $130` / `0 … $131` |

## Contents

```
firmware/
  JL1v2_eeprom64k_X0.bin        patched firmware (flash this one)
  JL1v2_eeprom64k_original.bin  unpatched reference / rollback
  SHA256SUMS.txt
docs/
  PATCH.md                      exact patch, disassembly, rationale
  GRBL-settings.txt             known-good settings for this machine
  STM32F103-PINOUT.md           LQFP48 pinout and electrical limits (ST datasheet)
  images/
    boot0-jumper.png            BOOT0 pad, 3.3 V sources, procedure
    stm32-pinout.png            MCU pinout, ST-Link header, limits, laser
tools/
  apply_patch.js                reproduces the patch from the original binary
LICENSE
README.it.md                    Italian version of this document
```

## Hardware preparation: BOOT0, 3.3 V and the programming header

The board is an STM32F103C8T6 in LQFP48 plus two A5988 stepper drivers and a
CH340 USB-UART. There is **no BOOT0 button**: BOOT0 (pin 44) is pulled to GND by
**R19 (100 Ω)** and you have to force it to 3.3 V **before** powering up.

![BOOT0 jumper on the JL1 board](docs/images/boot0-jumper.png)
![BOOT0 jumper on the JL1 board](docs/images/JL1_1.png)
### Finding the right pad

- Next to the chip there are two pads belonging to R19. The pad **toward the
  chip** is BOOT0; the other one is GND.
- With the board **powered off**, check with a multimeter in continuity: the pad
  that beeps against GND is *not* BOOT0.
- Never solder a permanent bridge: BOOT0 must be released again before the
  firmware can start.

### Where to take 3.3 V (never 5 V)

| Source | How |
|---|---|
| 4-pin ST-Link header (empty pads near the chip) | one pad is marked **V+** — measure it against GND: it must read **3.3 V** |
| Winbond 25Q64 SPI flash (U1), pin 8 | pin 8 = VCC (3.3 V), pin 4 = GND, opposite corners |
| AMS1117 regulator output | pin 2 / tab = 3.3 V, pin 1 = GND, pin 3 = **5 V (do not use)** |
| Two AA cells (3 V) | through the 100 Ω of R19 — zero risk for the board, only during power-up |

> ⚠️ **Never 5 V on BOOT0.** Measure with the multimeter before connecting
> anything. `V+` on the ST-Link header is 3.3 V, but the same header is often
> labelled for 5 V on cheap clones: verify, do not assume.

### Order of operations

1. Power off, unplug the mains.
2. Disconnect **both motor connectors** and the **laser module**.
3. Connect only USB: it powers the CH340, not the MCU.
4. Verify 3.3 V with the multimeter (probe → chosen source, other probe → GND).
5. Jumper 3.3 V → BOOT0 pad of R19.
6. Switch the 12 V on: with the jumper installed the MCU boots the system
   bootloader instead of the firmware.
7. Flash (command below), then **remove the jumper immediately**.
8. Power off, reconnect motors and laser, power on.

With the jumper closed GRBL does not answer and no `Grbl` banner appears — that
is expected, the CH340 is now talking to the STM32 bootloader.

Tip: soldering a 0.1 mm wire to the BOOT0 pad and keeping it as a test point
saves you from poking the chip with a probe every time.

### MCU pinout (useful for diagnostics)

![STM32F103C8T6 pinout on the JL1 board](docs/images/stm32-pinout.png)

| Signal | Pin | Notes |
|---|---|---|
| PA9 / PA10 | 30 / 31 | UART1 → CH340 → USB. GRBL 115200 8N1, bootloader 115200 8E1 |
| PA13 / PA14 | 34 / 37 | SWDIO / SWCLK — 4-pin ST-Link header, **3.3 V only** |
| PA11 | 32 | X limit input |
| PA12 | 33 | Y limit input |
| PA4 / PA6 | 14 / 16 | X DIR / Y DIR |
| PB9 / PB8 | 46 / 45 | X STEP / Y STEP |
| PA5 | 15 | driver enable, active low |
| PB0 | 18 | laser PWM (M3/M4 + S) |
| PA0 / PA1 | 10 / 11 | cross-pointer (M8 on, M9 off) / mist (M7) |
| PA7 | 17 | panel button |
| PA2 / PA3 | 12 / 13 | UART2 → ESP-12F socket |
| BOOT0 | 44 | to R19 → 3.3 V for the serial bootloader |
| PB2 | 20 | BOOT1, already tied to GND on the PCB |

> Full pin table with pin numbers, `FT` (5 V tolerant) marking, voltages and boot
> modes: [`docs/STM32F103-PINOUT.md`](docs/STM32F103-PINOUT.md), extracted from
> the ST datasheet DS5319 Rev. 19.

### Checking a limit switch with a multimeter

Machine powered, 12 V on, GRBL connected: put the black probe on **GND** (pins
23, 35 or 47 — pin 24 is VDD_1, not GND) and the red one on **PA11 (pin 32)** for
X or **PA12 (pin 33)** for Y. The level must change when the carriage presses the switch. If it never
changes, it is a wiring/switch problem, not a firmware one — and no GRBL setting
can compensate for it.

You can also watch the `Pn:` field of the status report: press a switch by hand
and poll `?`; the corresponding letter (`Pn:X`, `Pn:Y`) must appear.

## Flashing (serial bootloader, no ST-Link needed)

The JL1 board exposes the STM32 built-in UART bootloader through its CH340.

1. Power off, unplug mains.
2. **Disconnect motors and laser** from the board.
3. Jumper **BOOT0 → 3.3 V** (pad R19). **Never 5 V.**
4. Apply power *with the jumper already installed*; the MCU boots the
   system bootloader on the CH340 port (115200 8E1).
5. Close any software using the port, then write and verify:

```bat
STM32_Programmer_CLI.exe -c port=COM6 br=115200 P=EVEN ^
  -w JL1v2_eeprom64k_X0.bin 0x08000000 -v
```

6. Power off, **remove the BOOT0 jumper**, reconnect motors, power on.

With ST-Link instead: same file, same address `0x08000000`, 3.3 V only.

> ⚠️ The write erases flash pages 0–44. In our unit the EEPROM page was
> re-initialised as well, so **the settings reverted to the compiled defaults**
> (`$130=150`, `$131=260`, `$20=1`, `$21=1`). Re-apply
> [`docs/GRBL-settings.txt`](docs/GRBL-settings.txt) after flashing.

## Verify

```
$X            (unlock after ALARM at power-up)
$130=220
$131=290
$20=0
$H            (head moves to the front-left corner)
?             -> <Idle|MPos:0.000,0.000,0.000|...>
```

Then jog away and home again — the values must be identical:

```
$J=G91 X80 Y120 F1500
$H
?             -> <Idle|MPos:0.000,0.000,0.000|...>
```

Set the work zero on the corner (stored in EEPROM, survives power cycles):

```
G10 L20 P1 X0 Y0
```

And only then enable soft limits:

```
$20=1
```


## Rollback

Flash `firmware/JL1v2_eeprom64k_original.bin` the same way. Nothing else
(EEPROM contents, wiring) is touched by this patch.

## Known quirks of this firmware port

- `$HX` / `$HY` are **not supported**: they answer `error:3` and leave the
  controller stuck in `Home`. Use only the full `$H` cycle.
- Homing makes the serial link silent for ~10–20 s (and may print the
  `Grbl 1.1f` banner afterwards). Waiting is normal, no need to reset.
- `$25` above ~1500 mm/min makes the gantry slam into the switch and can
  produce `ALARM:8` (pull-off failed). `$25=800` works reliably here.
- Laser cross-pointer is mapped to `M7`/`M8` (on) and `M9` (off).

## License

Derived from [LsrSal/DEE_JL1](https://github.com/LsrSal/DEE_JL1), which is
released as freeware — see [LICENSE](LICENSE). No warranty of any kind:
flashing is at your own risk.
