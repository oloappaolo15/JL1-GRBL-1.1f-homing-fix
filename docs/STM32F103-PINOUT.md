# STM32F103C8T6 — riferimento pin (LQFP48)

Tabella di riferimento per la scheda Wainlux JL1, ricavata dal datasheet ST
**DS5319 Rev. 19** (`STMicroelectronics-STM32F103C8T6-datasheet.pdf`, presente
in questa cartella). Il package del `C8T6` è **LQFP48** (48 pin).

Fonti interne al datasheet:

- **Tabella 5** — *Medium-density STM32F103xx pin definitions* (numeri di pin,
  tipo I/O, marcatura `FT`, funzioni alternate)
- **Tabella 6** — *Voltage characteristics*
- **Tabella 9** — *General operating conditions*
- **Tabella 36** — *I/O static characteristics*
- **§2.3.8** — *Boot modes*

## 1. Pin che interessano la JL1

`FT` = 5 V tolerant, secondo la nota 2 della Tabella 5. Una cella vuota significa
che il pin **non** è 5 V tolerant.

| Pin LQFP48 | Nome | Tipo | FT | Funzioni alternate (Tab. 5) | Uso sulla JL1 |
|---:|---|---|:---:|---|---|
| 7 | NRST | I/O | | — | reset |
| 8 | VSSA | supply | — | — | massa analogica |
| 9 | VDDA | supply | — | — | alimentazione analogica (ADC), ≥ 2,4 V se si usa l'ADC |
| **10** | **PA0-WKUP** | I/O | | ADC12_IN0, TIM2_CH1_ETR, USART2_CTS | **M8** — puntatore laser / air assist |
| **11** | **PA1** | I/O | | ADC12_IN1, TIM2_CH2, USART2_RTS | **M7** — mist |
| 12 | PA2 | I/O | | ADC12_IN2, USART2_TX | UART2 → zoccolo ESP-12F |
| 13 | PA3 | I/O | | ADC12_IN3, USART2_RX | UART2 → zoccolo ESP-12F |
| 14 | PA4 | I/O | | ADC12_IN4, SPI1_NSS | X DIR |
| 15 | PA5 | I/O | | ADC12_IN5, SPI1_SCK | enable driver, attivo basso |
| 16 | PA6 | I/O | | ADC12_IN6, TIM3_CH1, SPI1_MISO | Y DIR |
| 17 | PA7 | I/O | | ADC12_IN7, TIM3_CH2, SPI1_MOSI | pulsante del pannello |
| **18** | **PB0** | I/O | | **ADC12_IN8, TIM3_CH3**, TIM1_CH2N | **PWM laser** (M3/M4 + `S`) |
| 20 | PB2 / BOOT1 | I/O | sì | — | BOOT1, già a GND sulla PCB |
| 21 | PB10 | I/O | sì | I2C2_SCL, USART3_TX, TIM2_CH3 | — |
| 22 | PB11 | I/O | sì | I2C2_SDA, USART3_RX, TIM2_CH4 | — |
| 23 | VSS_1 | supply | — | — | GND |
| 24 | VDD_1 | supply | — | — | **alimentazione, NON GND** |
| 30 | PA9 | I/O | sì | USART1_TX, TIM1_CH2 | UART1 → CH340 → USB (bootloader) |
| 31 | PA10 | I/O | sì | USART1_RX, TIM1_CH3 | UART1 → CH340 → USB (bootloader) |
| 32 | PA11 | I/O | sì | USART1_CTS, CANRX, USBDM, TIM1_CH4 | finecorsa **X** |
| 33 | PA12 | I/O | sì | USART1_RTS, CANTX, USBDP, TIM1_ETR | finecorsa **Y** |
| 34 | PA13 | I/O | sì | JTMS / **SWDIO** | header ST-Link |
| 35 | VSS_2 | supply | — | — | GND |
| 36 | VDD_2 | supply | — | — | alimentazione |
| 37 | PA14 | I/O | sì | JTCK / **SWCLK** | header ST-Link |
| 38 | PA15 | I/O | sì | JTDI, TIM2_CH1_ETR, SPI1_NSS | — |
| 43 | PB7 | I/O | sì | I2C1_SDA, TIM4_CH2, USART1_RX | — |
| **44** | **BOOT0** | **I** | **no** | — | **jumper di flashing** → R19 → 3,3 V |
| 45 | PB8 | I/O | sì | TIM4_CH3, I2C1_SCL, CANRX | Y STEP |
| 46 | PB9 | I/O | sì | TIM4_CH4, I2C1_SDA, CANTX | X STEP |
| 47 | VSS_3 | supply | — | — | GND |
| 48 | VDD_3 | supply | — | — | alimentazione 3,3 V |

### Il punto importante: quali pin NON sono 5 V tolerant

**PA0, PA1, PB0 e BOOT0 non hanno la marcatura `FT`** nella Tabella 5: sono
pin con funzione analogica (ADC) o dedicati. Per essi la Tabella 6 dà come
massimo assoluto **4,0 V**: collegarli a 5 V li mette fuori specifica.

Questo vale anche per **PB0**, il PWM del laser. Se la scheda adapter o un
modulo esterno presenta un segnale `TTL` a 5 V, **non va collegato direttamente
a PB0**: serve un partitore (per esempio 10 kΩ / 20 kΩ) o un convertitore di
livello.

BOOT0 è inoltre di tipo **`I`** (solo ingresso, non I/O): non è un GPIO e non ha
le soglie standard degli altri pin (Tabella 36).

## 2. Alimentazione e limiti elettrici

| Parametro | Valore | Fonte |
|---|---|---|
| `VDD` operativo | 2,0 – 3,6 V | Tab. 9 |
| `VDDA` operativo (ADC non usato) | 2,0 – 3,6 V, uguale a `VDD` | Tab. 9 |
| `VDDA` minimo con ADC in uso | 2,4 V | §2.3.9 / Tab. 9 |
| `VDD – VSS` massimo assoluto | **4,0 V** | Tab. 6 |
| Ingresso su pin **non** `FT` | `VSS – 0,3 V` … **4,0 V** | Tab. 6 |
| Ingresso su pin `FT` | `VSS – 0,3 V` … `VDD + 4,0 V` | Tab. 6 |
| `VIH` (tutti gli I/O tranne BOOT0) | 0,65 · `VDD` | Tab. 36 |
| `VIL` (tutti gli I/O tranne BOOT0) | 0,35 · `VDD` | Tab. 36 |
| `fHCLK` massimo | 72 MHz | Tab. 9 |

I valori della Tabella 6 sono **assoluti**, non operativi: superarli anche per
poco non significa "funziona lo stesso", ma stressare il dispositivo.

## 3. Boot modes (§2.3.8)

| BOOT0 (pin 44) | BOOT1 / PB2 (pin 20) | Avvio da |
|:---:|:---:|---|
| 0 | x | **User Flash** — funzionamento normale |
| 1 | 0 | **System memory** — bootloader seriale via USART1 (PA9/PA10) |
| 1 | 1 | Embedded SRAM |

Sulla JL1 BOOT1 è già a GND, quindi basta portare **BOOT0 a 3,3 V prima
dell'accensione** per entrare nel bootloader usato dal flashing seriale tramite
CH340. Il bootloader di sistema lavora a **115200 8E1**, mentre GRBL usa
**115200 8N1**.

## 4. Ricadute pratiche

- **Mai 5 V su BOOT0 né sull'header ST-Link**: BOOT0 non è `FT` e SWDIO/SWCLK
  funzionano a 3,3 V. I 4 punti di prelievo verificati sulla scheda sono
  descritti nei README.
- **Le masse** dell'LQFP48 sono i pin **8 (VSSA), 23, 35 e 47**. Il pin **24 è
  VDD_1**, non GND.
- **Il PWM laser (PB0)** è a 3,3 V: l'ESP8266/Arduino può leggerlo direttamente
  (con 1 kΩ in serie e 10 kΩ di pull-down), senza partitore — purché si misuri
  prima che il segnale non sia stato riscalato a 5 V da una scheda esterna.
- **M8 / M7 (PA0 / PA1)** pilotano il puntatore e il mist: il prelievo per
  l'air assist va fatto su un segnale a 3,3 V.

## Riferimenti nel repository

- [`README.it.md`](../README.it.md) — preparazione hardware, procedura di flash
- [`README.md`](../README.md) — versione inglese
- [`PATCH.md`](PATCH.md) — patch firmware e indirizzi di codice
- `STMicroelectronics-STM32F103C8T6-datasheet.pdf` — documento sorgente
