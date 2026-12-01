# CodeRunner — Phase 0 research

Retrieved 2026-12-01. **Sources attested as verified by the physician on 2026-12-01** (design choices: section 6). Rules: [`../src/config/acls.ts`](../src/config/acls.ts).

## 0. How much to trust each source

`cpr.heart.org` and `ahajournals.org` refused automated access (HTTP 403). They were not read directly.

| ID | Document | How it was read | Trust |
|----|----------|-----------------|-------|
| **A** | [Adult Cardiac Arrest Algorithm, © 2025][A] | PDF from `professional.heart.org`; text and drawing read | official |
| **P** | [Post–Cardiac Arrest Care Algorithm, © 2025][P] | PDF from `professional.heart.org`; text read | official |
| **H** | [Highlights of the 2025 Guidelines][H] | PDF from `www.heart.org`; searched passages read. It prints no COR/LOE | official |
| **9** | [Part 9: Adult ALS][9] | **Third-party mirror** ([sae-emergencias.org.ar][9m]) of the Circulation PDF. Title, authors and DOI match PubMed | mirror — verify |
| **7** | [Part 7: Adult BLS][7] | **Web-search excerpt only** | snippet — verify |

No erratum or focused update after October 2025 turned up in one web search. That does not prove none exists.

**Before sign-off:** open [9] and [7] in your own browser and check the rows marked *mirror* or *snippet*.

## 1. Adult cardiac arrest algorithm ([A])

```
1  Start CPR, bag-mask + O2, attach monitor ── shockable? ──┬─ yes → 2 VF/pVT
                                                            └─ no  → 9 Asystole/PEA
2 → 3 SHOCK → 4 CPR 2 min (IV/IO)
      check: shockable → 5 ; not → 12
5 SHOCK → 6 CPR 2 min (epi q3–5 min; consider airway + capnography)
      check: shockable → 7 ; not → 12
7 SHOCK → 8 CPR 2 min (amiodarone or lidocaine; treat causes)
      check: shockable → 5 ; not → 12
9  Epinephrine ASAP → 10 CPR 2 min (IV/IO; epi q3–5 min; consider airway)
      check: shockable → 5 ; not → 11
11 CPR 2 min (treat causes)
      check: shockable → 5 ; not → 12
12 No signs of ROSC → 10 ; ROSC → post-arrest care ; consider appropriateness of continuing
```

The 2025 drawing says "Go to 5" from the non-shockable side. The AHA ACLS app's store screenshot shows "Go to 5 or 7", apparently an earlier edition. The config follows the 2025 PDF.

## 2. Numbers

### CPR, airway
| Item | Value | Source |
|---|---|---|
| CPR cycle | 2 min | [A] boxes 4–11 |
| Rate / depth | 100–120/min; ≥2 in (5 cm), full recoil | [A] |
| Ventilation, no advanced airway | 30:2 | [A] |
| Ventilation, advanced airway | 1 breath q6 s (10/min), continuous compressions | [A]; [9] 2b C-LD |
| Compressor change | q2 min or sooner | [A] |
| ETCO2 low or falling | reassess CPR quality | [A] |
| Compression fraction | ≥60% may be reasonable (2b C-LD) | [7] **snippet** |
| Pulse check | ≤10 s (1 C-LD) | [7] **snippet** |
| Advanced airway timing | defer if it interrupts compressions (1 C-LD) | [9] mirror |
| Airway confirmation | continuous waveform capnography (1 C-LD) | [9] mirror |

The only "<10 s pause" statement found in [H] is in the **pediatric** section. It is not applied to adults.

### Defibrillation
| Item | Value | Source |
|---|---|---|
| Biphasic initial | manufacturer (eg, 120–200 J); unknown → maximum | [A] |
| Subsequent | equivalent; higher may be considered | [A]; [9] 2b B-R |
| Fixed vs escalating | per manufacturer (2a C-LD) | [9] mirror |
| Monophasic | 360 J | [A] |
| Stacked shocks | single shock preferred (2a B-NR) | [9] mirror |
| Vector change / double sequential after ≥3 shocks | usefulness not established (2b B-R) | [9] mirror |
| Pacing in established arrest | not routine (3: No Benefit) | [9] mirror |

### Drugs and access
| Item | Value | Source |
|---|---|---|
| Epinephrine | 1 mg IV/IO q3–5 min | [A]; [9] 2a B-R |
| Epi, non-shockable | as soon as feasible (2a B-NR) | [A], [9] |
| Epi, shockable | after initial defibrillation fails (2a B-NR); drawn at box 6 | [A], [9] |
| High-dose epi | not routine (3: No Benefit) | [9] mirror |
| Amiodarone | 300 mg bolus, then 150 mg | [A] |
| Lidocaine | 1–1.5 mg/kg, then 0.5–0.75 mg/kg | [A] |
| Antiarrhythmic indication | VF/pVT unresponsive to defibrillation (2b B-R); box 8 | [9], [A] |
| Vasopressin | no advantage over epi (3: No Benefit) | [9] mirror |
| Calcium, bicarbonate, magnesium | not routine (3: No Benefit) | [9] mirror |
| Steroids; beta-blockers, procainamide, sotalol, bretylium | uncertain benefit (2b) | [9] mirror |
| Access | IV first (1 A); IO if IV fails or not feasible (2a A) | [9] mirror |

### ROSC and termination
- The 2025 algorithm text has **no ROSC-criteria panel**.
- [9] mirror: an abrupt ETCO2 rise may be used to detect ROSC (2b B-NR). Supporting text suggests >10 mm Hg may indicate it, with no absolute cutoff. An arterial line may also be used (2b C-EO).
- [9] mirror: intubated, ETCO2 not >10 mm Hg after 20 min of ALS may be one part of a multimodal termination decision (2b C-LD). Non-intubated: do not use an ETCO2 cutoff (3: Harm).

### H's and T's ([A])
Hypovolemia · Hypoxia · Hydrogen ion (acidosis) · Hypo-/hyperkalemia · Hypothermia
Tension pneumothorax · Tamponade (cardiac) · Toxins · Thrombosis (pulmonary) · Thrombosis (coronary)

## 3. Post-ROSC care ([P], [H])

| Step | Target | Source |
|---|---|---|
| Airway | assess, place/exchange, confirm | [P] |
| Oxygen | FiO2 100% until measurable, then SpO2 90–98% (PaO2 60–105) | [P] |
| Ventilation | PaCO2 35–45 mm Hg unless severe acidemia | [P] |
| Blood pressure | MAP ≥65 mm Hg | [P], [H] |
| Tests | 12-lead ECG; consider CT and/or ultrasound | [P] |
| Emergency cardiac intervention (consider) | persistent STE, cardiogenic shock, recurrent/refractory ventricular arrhythmia, severe ischemia | [P] |
| Temperature | not following commands: 32–37.5 °C ASAP | [P] |
| Duration | ≥36 h while unresponsive | [H] |
| Angiography | before discharge if suspected cardiac cause | [H] |
| Seizures | EEG if not following commands | [P] |
| Glucose | avoid <70 and >180 mg/dL | [P] |
| Antibiotics | consider | [P] |
| Prognostication | multimodal, ≥72 h from ROSC or normothermia | [P] |

## 4. Not found — shown as UNVERIFIED in the app

- Timing of the **second** antiarrhythmic dose (the config derives it from the loop).
- Maximum lidocaine total, and switching or combining amiodarone with lidocaine.
- Cardiac-arrest doses for bicarbonate, calcium, magnesium, vasopressin. No dose is prefilled.
- Formal ROSC criteria (pulse and blood pressure wording).
- The CPR amber threshold, the "too soon" warning, the default metronome rate and the joule quick-pick buttons. These are app design choices. Epinephrine thresholds and 200 J are physician choices (section 6).

## 5. Existing apps

Based on public store pages and one 2020 review. No app was installed or used. Screenshots were viewed only for AHA ACLS. Google Play pages did not load. Review samples were very small (1–4 visible per app) and mostly positive.

| | [AHA ACLS][m1] (MGH) | [CodeTick][m2] | [ACLS Assist][m3] | [Code Blue: CPR Event Timer][m4] |
|---|---|---|---|---|
| Price | free + $3.99 subscription tier | free | free + $9.99 / $19.99 subscriptions | $9.99 paid |
| Rating (count) | 4.9 (425) | 5.0 (13, PH store) | 5.0 (2) | recently reset |
| Timers | CPR, epi, shock; "turn red" when due ([2020 review][r]) | 2-min CPR, epi countdown, spoken cues | 2-min CPR, pulse check, epi 3–5 min visual alert | CPR, shock, epi; 3-min epi alert |
| Logging | CPR, epi, shock, intubation, notes | shocks, drugs, airway, notes | one-tap meds, defib, airway | events, meds, rhythm |
| Export | downloadable log | share / PDF | PDF | PDF, CSV |
| CCF | yes (pause/resume buttons) | estimated | not stated | not stated (pause indicator) |
| Haptics / metronome | both | metronome | not stated | metronome 100–120 |
| ROSC | button to post-arrest path | checklist, one-tap re-arrest | ROSC and code-end records | not stated |
| Undo / edit | not stated | editable log, undo | add missed events (top tier) | not stated |

Only CodeTick looks free without a paid tier: ACLS Assist charges for full reporting, and Code Blue is a paid app.

**AHA ACLS layout, from its store screenshots:** counter chips (CPR, epi, shock) across the top, log count top right, the full algorithm chart in the middle, total timer and Start at the bottom, reference panels as accordions.

### Gap analysis

**Done well:** official algorithm in view; timers with counters; one-tap logging; exportable log; CCF; haptics and metronome; direct ROSC-to-post-arrest step.

**Likely clunky mid-code — our inference, not reported by users:**
- A dense full-page algorithm chart is hard to read at arm's length on a phone.
- Small counter chips at the top are out of thumb reach.
- Undo and timestamp editing are mostly absent from descriptions, or paywalled.
- CCF that depends on pause/resume taps is only as good as the tapping.
- Paywalls on reporting features.

**What CodeRunner does about it (original layout, no copied text, icons or screens):**
- One large "what now" prompt; the chart is collapsed until asked for.
- Primary actions in the bottom thumb zone, ≥48 px.
- Every entry undoable and its time editable, free.
- A rhythm check starts the compression pause and "Resume CPR" ends it, so CCF costs no extra taps.
- Free, offline, no account, nothing leaves the device.

## 5b. Reference algorithms

On 2026-12-01 the physician supplied twelve 2025 AHA algorithm charts as images. `src/config/algorithms.ts` summarises them
in original wording. The images are not stored in this repository. The adult arrest and post-arrest charts supplied match
the files read in section 0. 

## 6. Physician decisions (2026-12-01)

| # | Topic | Decision |
|---|-------|----------|
| 1 | Antiarrhythmic after PEA/asystole → VF | Follow the drawing: prompt after the 2nd shock. Straight VF path stays after the 3rd |
| 2 | Second antiarrhythmic dose | Next visit to box 8 |
| 3 | Epinephrine timer | AHA 3–5 min: amber 3:00, red 5:00. The 2-min timer is for CPR and rhythm checks |
| 4 | Biphasic energy | Prefill 200 / 200 / 200 J (local protocol), editable |
| 5 | Other drugs | Dose blank, typed during the code; free-text drug entry |
| 6 | ROSC wording | Pulse/BP, abrupt ETCO2 rise, arterial waveform |

**Attestation (2026-12-01):** the physician stated that all sources are verified and the standard algorithms are followed, and asked for the in-app review warning to be removed. The "how it was read" labels in section 0 describe the automated research only.

[A]: https://professional.heart.org/-/media/CPR-Files/CPR-Guidelines-Files/2025-Algorithms/Algorithm-ACLS-CA-250527.pdf
[P]: https://professional.heart.org/-/media/CPR-Files/CPR-Guidelines-Files/2025-Algorithms/PCAC-Algorithm-ACLS-PCAC-250527.pdf
[H]: https://www.heart.org/en/-/media/CPR-Files/2025-documents-for-cpr-heart-edits-posting/Resuscitation-Science/252500_Hghlghts_2025ECCGuidelines.pdf
[9]: https://doi.org/10.1161/CIR.0000000000001376
[9m]: https://sae-emergencias.org.ar/wp-content/uploads/2026/04/Part-9-Adult-Advanced-Life-Support-AHA-2025.pdf
[7]: https://doi.org/10.1161/CIR.0000000000001369
[m1]: https://apps.apple.com/us/app/aha-acls/id1506944443
[m2]: https://apps.apple.com/ph/app/codetick/id6781130749
[m3]: https://apps.apple.com/app/id6762579327
[m4]: https://apps.apple.com/us/app/code-blue-cpr-event-timer/id1004299858
[r]: https://www.imedicalapps.com/2020/09/massachusetts-general-hospital-acls-app-review/
