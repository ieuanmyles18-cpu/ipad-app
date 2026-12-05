#!/usr/bin/env python3
"""Adds the radiation glossary (sec 'radiation') to data/glossary.json. Safe to run again: replaces earlier radiation terms.
Each line: term | stands for | category | definition"""
import json, os
SRC = '''Electromagnetic radiation | EM | Basics | Energy travelling as waves of electric and magnetic field at the speed of light: radio, microwaves, infrared, light, UV, X-rays and gamma rays.
Wavelength | λ | Basics | Distance between wave crests. λ = c / f.
Frequency | f | Basics | Wave cycles per second (Hz). Higher frequency means shorter wavelength and more energy per photon.
Photon | | Basics | A single packet of electromagnetic energy, E = h·f.
Electronvolt | eV | Basics | Energy unit for photons: E (eV) = 1239.8 / λ (nm). Visible light is about 1.6–3.3 eV.
Ionising radiation | | Basics | Radiation with enough photon energy (above about 10 eV) to knock electrons off atoms: far UV, X-rays and gamma rays.
Non-ionising radiation | | Basics | Radio, microwaves, infrared, visible and most UV: harms mainly by heating or photochemical damage.
Inverse square law | | Basics | Intensity from a point source falls with the square of distance: double the distance, a quarter of the intensity.
Irradiance | E | Basics | Radiant power arriving per area (W/m² or mW/cm²).
Radiant exposure | Dose, H | Basics | Energy arriving per area over a time (J/m² or mJ/cm²) = irradiance × time.
Lumen | lm | Light | Unit of light output, weighted for the eye's sensitivity (peak at 555 nm).
Candela | cd | Light | Luminous intensity: lumens per steradian in a given direction.
Lux | lx | Light | Illuminance: lumens per square metre falling on a surface.
Luminous efficacy | lm/W | Light | Light output per watt of electrical input. LEDs 100–200 lm/W, halogen 15–25.
Beam angle | | Light | Full angle over which a lamp's intensity is at least half its peak.
Colour temperature | CCT | Light | Temperature of a black body that glows the same colour, in kelvin: 2700 K warm, 4000 K neutral, 6500 K daylight.
Colour rendering index | CRI, Ra | Light | How faithfully a light source shows colours compared with a reference, out of 100.
Utilisation factor | UF | Light | Share of lamp lumens that reach the working plane, set by the fitting and the room.
Maintenance factor | MF | Light | Allowance for lamp ageing and dirt; typically 0.7–0.9.
Glare | UGR | Light | Discomfort or loss of vision from bright sources in view; the unified glare rating limits it.
Refractive index | n | Light | Ratio of the speed of light in a vacuum to that in a material.
Snell's law | | Light | n₁·sin θ₁ = n₂·sin θ₂: how light bends crossing a boundary.
Critical angle | | Light | Angle beyond which light going into a lower index is totally reflected.
Total internal reflection | TIR | Light | Complete reflection inside a higher-index material beyond the critical angle: how optical fibres work.
Numerical aperture | NA | Light | Sine of the acceptance half-angle of a fibre or lens: √(n_core² − n_clad²) for a fibre.
Laser class | | Light | Hazard classification of lasers from 1 (safe) through 1M, 2, 2M, 3R, 3B to 4 (skin, eye and fire hazard).
Black body | | Infrared | An ideal surface that absorbs all radiation and emits the most possible at each temperature.
Emissivity | ε | Infrared | How well a surface emits thermal radiation compared with a black body (0–1).
Stefan–Boltzmann law | | Infrared | Total radiation from a surface: P = ε·σ·A·T⁴, σ = 5.67 × 10⁻⁸ W/(m²·K⁴).
Wien's law | | Infrared | Peak wavelength of black-body radiation: λmax = 2898 / T µm.
Planck's law | | Infrared | The full spectrum of black-body radiation at a temperature.
Thermal camera | Thermography | Infrared | Camera imaging the 8–14 µm (long wave) or 3–5 µm (mid wave) infrared emitted by objects.
Distance-to-spot ratio | D:S | Infrared | For an IR thermometer, measuring distance divided by spot diameter.
Reflected apparent temperature | RAT | Infrared | Temperature of the surroundings reflected in the target; entered on thermal cameras to correct readings.
NETD | Noise-equivalent temperature difference | Infrared | Smallest temperature difference a thermal camera can resolve, e.g. 50 mK.
Short-wave IR heater | | Infrared | Quartz-tungsten element at 1800–2400 °C peaking near 1–1.5 µm: fast, intense heat.
Medium-wave IR heater | | Infrared | Quartz or carbon element at about 800–1200 °C peaking near 2–3 µm.
Long-wave IR heater | | Infrared | Ceramic or panel element at 300–700 °C peaking at 3–5 µm; absorbed well by polymers and resins.
UV-A | | Ultraviolet | 315–400 nm: curing, black-light inspection, tanning.
UV-B | | Ultraviolet | 280–315 nm: sunburn, vitamin D, weathering tests.
UV-C | | Ultraviolet | 100–280 nm: germicidal; harmful to skin and eyes within seconds to minutes.
Photoinitiator | | Ultraviolet | Ingredient in UV-curing resins that absorbs UV and starts polymerisation; sets the wavelength needed.
Oxygen inhibition | | Ultraviolet | Air at the surface stopping free-radical UV cure, leaving a tacky layer.
Radiometer | | Ultraviolet | Meter measuring UV irradiance and dose at a chosen wavelength band.
Actinic weighting | Eeff | Ultraviolet | UV irradiance weighted by its effectiveness at harming skin and eyes; the basis of exposure limits.
Log reduction | | Ultraviolet | Kill rate in powers of ten: 1 log = 90%, 3 log = 99.9%, 4 log = 99.99%.
Arc eye | Photokeratitis | Ultraviolet | Painful burn of the cornea from UV, typically from welding arcs or UV-C lamps.
dBm | | Radio | Power in decibels relative to 1 mW: 0 dBm = 1 mW, 20 dBm = 100 mW, 30 dBm = 1 W.
dBi | | Radio | Antenna gain relative to an ideal isotropic antenna.
EIRP | Effective isotropic radiated power | Radio | Transmitter power plus antenna gain minus cable loss; legal limits are usually set in EIRP.
ERP | Effective radiated power | Radio | Like EIRP but relative to a dipole: ERP = EIRP − 2.15 dB.
Free-space path loss | FSPL | Radio | Spreading loss between antennas: 20·log₁₀(d km) + 20·log₁₀(f MHz) + 32.44 dB.
Link budget | | Radio | Sum of gains and losses from transmitter to receiver, compared with the receiver sensitivity.
Link margin | Fade margin | Radio | How many dB the received signal is above the sensitivity; 10–20 dB for reliable links.
Receiver sensitivity | | Radio | Weakest signal a receiver can decode at a stated data rate, in dBm.
Fresnel zone | | Radio | Ellipsoid around the line of sight carrying most of the signal; keep 60% of the first zone clear.
Radio horizon | | Radio | Furthest line-of-sight distance over the curved Earth: about 4.12·(√h₁ + √h₂) km with heights in m.
Polarisation | | Radio | Orientation of the electric field: vertical, horizontal or circular (LHCP, RHCP). Mismatch costs signal.
Diversity | | Radio | Using two or more antennas or receivers and picking the better signal to reduce fades.
RSSI | Received signal strength indicator | Radio | Receiver's measure of signal level, usually in dBm.
LQ | Link quality | Radio | Share of packets received correctly, as reported by RC links such as ELRS and Crossfire.
SNR | Signal-to-noise ratio | Radio | Signal power over noise power in dB; LoRa can decode below 0 dB.
LoRa | Long range | Radio | Spread-spectrum modulation trading data rate for very good sensitivity and range.
Telemetry | | Radio | Data sent back from a vehicle: position, battery, attitude and status.
VSWR | Voltage standing wave ratio | Radio | How well an antenna is matched to its feed; 1:1 perfect, under 2:1 acceptable.
Quarter-wave whip | | Radio | Monopole antenna a quarter wavelength long over a ground plane.
Dipole | | Radio | Antenna of two quarter-wave elements fed in the centre; 2.15 dBi.
Patch antenna | | Radio | Flat directional antenna with moderate gain (6–9 dBi), common on ground stations and goggles.
Multipath | | Radio | Signals arriving by several reflected paths that add and cancel, causing fades and video break-up.
Duty cycle limit | | Radio | Regulatory limit on the share of time a device may transmit in a band, e.g. 1% at 868 MHz in Europe.
Becquerel | Bq | Ionising | Activity: one radioactive decay per second. Sources are rated in GBq or TBq.
Curie | Ci | Ionising | Older unit of activity: 1 Ci = 37 GBq.
Gray | Gy | Ionising | Absorbed dose: one joule of radiation energy absorbed per kilogram.
Sievert | Sv | Ionising | Dose weighted for the radiation type and the organs exposed; usually mSv or µSv.
Dose rate | | Ionising | Dose per unit time, e.g. µSv/h, measured with a survey meter.
Half-life | T½ | Ionising | Time for half of the radioactive atoms in a source to decay.
Half-value layer | HVL | Ionising | Thickness of a material that halves the gamma or X-ray dose rate.
Tenth-value layer | TVL | Ionising | Thickness that cuts the dose rate to a tenth; about 3.3 HVL.
Gamma constant | Γ | Ionising | Dose rate at 1 m from a source per unit activity, e.g. mSv/h per GBq.
Build-up factor | | Ionising | Correction for scattered radiation that makes broad-beam shielding less effective than narrow-beam figures suggest.
Alpha particle | α | Ionising | Helium nucleus; stopped by paper or skin, hazardous inside the body.
Beta particle | β | Ionising | Fast electron from a nucleus; stopped by a few mm of aluminium or plastic.
Gamma ray | γ | Ionising | High-energy photon from a nucleus; reduced, never fully stopped, by dense shielding.
Neutron | n | Ionising | Uncharged particle; slowed by hydrogen-rich materials such as water and polyethylene.
Bremsstrahlung | | Ionising | X-rays made when fast electrons are slowed in matter, as in an X-ray tube or when betas hit lead.
Compton scattering | | Ionising | Main way medium-energy gamma rays lose energy: they bounce off electrons and change direction.
Photoelectric effect | | Ionising | A photon is absorbed by an atom, ejecting an electron; dominant at low energies in heavy elements.
Industrial radiography | | Ionising | Imaging the inside of welds, castings and assemblies with X-rays or gamma rays on film or a digital detector.
Controlled area | | Ionising | Area where special procedures are needed to limit dose; under UK IRR17 typically where the dose rate can exceed 7.5 µSv/h.
Supervised area | | Ionising | Area kept under review where doses could exceed public levels but do not need a controlled area.
RPA | Radiation protection adviser | Ionising | Qualified expert an employer consults on radiation safety (UK IRR17).
RPS | Radiation protection supervisor | Ionising | Person appointed on site to make sure the local rules are followed.
Dosimeter | | Ionising | Badge or electronic device worn to record a person's dose.
Survey meter | | Ionising | Hand-held instrument that shows the dose rate; used to check sources and boundaries.
ALARP | As low as reasonably practicable | Ionising | Principle that doses are kept as low as reasonably practicable, not just under the limits.
Contamination | | Ionising | Radioactive material where it should not be (on surfaces, skin or inside the body), unlike external irradiation.
Time, distance, shielding | | Ionising | The three ways to cut external dose: spend less time, stand further away, put dense material in between.
'''
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'glossary.json')
d = json.load(open(p))
d['terms'] = [t for t in d['terms'] if t.get('sec') != 'radiation']
n = 0
for ln in SRC.strip().splitlines():
    t, full, cat, defn = [x.strip() for x in ln.split('|')]
    d['terms'].append({'t': t, 'full': full, 'def': defn, 'sec': 'radiation', 'cat': cat}); n += 1
json.dump(d, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(n, 'radiation terms;', len(d['terms']), 'total')
