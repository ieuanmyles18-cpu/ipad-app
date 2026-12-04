#!/usr/bin/env python3
"""Builds data/reference.json: the look-up tables shown in the Reference tabs.
Values are compiled from the standards named in each table; edit here and re-run."""
import json, os
T = []
def table(id, mode, title, hint, cols, rows, note='', src=''):
    T.append(dict(id=id, mode=mode, title=title, hint=hint, cols=cols, rows=rows, note=note, src=src))

# ---------------- mechanical ----------------
M = [('M1.6',0.35,1.25,'1.7','1.8','2.0','','','',''),('M2',0.4,1.6,'2.2','2.4','2.6','','','',''),('M2.5',0.45,2.05,'2.7','2.9','3.1','','','',''),
     ('M3',0.5,2.5,'3.2','3.4','3.6','5.5','6.5','3.4','6.72'),('M4',0.7,3.3,'4.3','4.5','4.8','7','8','4.4','8.96'),('M5',0.8,4.2,'5.3','5.5','5.8','8.5','10','5.4','11.2'),
     ('M6',1.0,5.0,'6.4','6.6','7.0','10','11','6.4','13.44'),('M8',1.25,6.8,'8.4','9.0','10','13','15','8.6','17.92'),('M10',1.5,8.5,'10.5','11','12','16','18','10.8','22.4'),
     ('M12',1.75,10.2,'13','13.5','14.5','18','20','13','26.88'),('M14',2.0,12.0,'15','15.5','16.5','21','24','15','30.8'),('M16',2.0,14.0,'17','17.5','18.5','24','26','17.5','33.6'),
     ('M20',2.5,17.5,'21','22','24','30','33','21.5','40.32'),('M24',3.0,21.0,'25','26','28','36','40','25.5','')]
table('metric-threads','mechanical','Metric coarse threads and holes','ISO 261, ISO 273, ISO 4762, ISO 10642',
  ['Thread','Pitch (mm)','Tap drill (mm)','Clearance fine','Clearance medium','Clearance coarse','Cap head Ø','Counterbore Ø','Counterbore depth','CSK head Ø (max)'],
  [list(r) for r in M], 'Tap drill ≈ major diameter − pitch (about 75–80% thread engagement). Counterbore sizes suit ISO 4762 socket cap screws (DIN 974-1 series 1 style). CSK is the theoretical maximum head diameter of an ISO 10642 90° countersunk screw: countersink to about this diameter.', 'ISO 273, ISO 4762, ISO 10642')
table('metric-fine','mechanical','Metric fine threads','ISO 261',['Thread','Tap drill (mm)'],
  [['M6 × 0.75','5.2'],['M8 × 1','7.0'],['M10 × 1.25','8.8'],['M10 × 1','9.0'],['M12 × 1.5','10.5'],['M12 × 1.25','10.8'],['M14 × 1.5','12.5'],['M16 × 1.5','14.5'],['M18 × 1.5','16.5'],['M20 × 1.5','18.5'],['M24 × 2','22.0']],
  'Tap drill = major diameter − pitch.')
table('unified','mechanical','Unified inch threads (UNC / UNF)','ASME B1.1',['Thread','Tap drill','Tap drill (in)','Close clearance','Free clearance'],
  [['#2-56 UNC','#50','0.0700','#44 (0.0860)','#41 (0.0960)'],['#4-40 UNC','#43','0.0890','#32 (0.1160)','#30 (0.1285)'],['#6-32 UNC','#36','0.1065','#27 (0.1440)','#25 (0.1495)'],
   ['#8-32 UNC','#29','0.1360','#18 (0.1695)','#16 (0.1770)'],['#10-24 UNC','#25','0.1495','#9 (0.1960)','#7 (0.2010)'],['#10-32 UNF','#21','0.1590','#9 (0.1960)','#7 (0.2010)'],
   ['1/4-20 UNC','#7','0.2010','F (0.2570)','H (0.2660)'],['1/4-28 UNF','#3','0.2130','F (0.2570)','H (0.2660)'],['5/16-18 UNC','F','0.2570','P (0.3230)','Q (0.3320)'],
   ['5/16-24 UNF','I','0.2720','P (0.3230)','Q (0.3320)'],['3/8-16 UNC','5/16','0.3125','W (0.3860)','X (0.3970)'],['3/8-24 UNF','Q','0.3320','W (0.3860)','X (0.3970)'],
   ['7/16-14 UNC','U','0.3680','29/64 (0.4531)','15/32 (0.4688)'],['1/2-13 UNC','27/64','0.4219','33/64 (0.5156)','17/32 (0.5312)'],['1/2-20 UNF','29/64','0.4531','33/64 (0.5156)','17/32 (0.5312)'],
   ['5/8-11 UNC','17/32','0.5312','41/64 (0.6406)','21/32 (0.6562)'],['3/4-10 UNC','21/32','0.6562','49/64 (0.7656)','25/32 (0.7812)']],
  'Tap drills for about 75% thread. 1 in = 25.4 mm.')
table('pipe','mechanical','Pipe threads (BSP and NPT)','ISO 228, ISO 7, ASME B1.20.1',['Size','TPI','BSP major Ø (mm)','G (parallel) tap drill','R (BSPT taper) tap drill','NPT tap drill'],
  [['1/8','28 (NPT 27)','9.728','8.8 mm','8.4 mm','R / 11/32 in (8.7 mm)'],['1/4','19 (NPT 18)','13.157','11.8 mm','11.2 mm','7/16 in (11.1 mm)'],['3/8','19 (NPT 18)','16.662','15.25 mm','14.75 mm','37/64 in (14.7 mm)'],
   ['1/2','14','20.955','19.0 mm','18.25 mm','23/32 in (18.3 mm)'],['3/4','14','26.441','24.5 mm','23.75 mm','59/64 in (23.4 mm)'],['1','11 (NPT 11.5)','33.249','30.75 mm','30.0 mm','1-5/32 in (29.4 mm)']],
  'BSP (Whitworth form, 55°) and NPT (60°) do not interchange even where the pitch matches. G seals on a washer or O-ring; R and NPT seal on the taper with sealant. Taper tap drills shown are for tapping without a taper reamer.')
nums = [.2280,.2210,.2130,.2090,.2055,.2040,.2010,.1990,.1960,.1935,.1910,.1890,.1850,.1820,.1800,.1770,.1730,.1695,.1660,.1610,.1590,.1570,.1540,.1520,.1495,.1470,.1440,.1405,.1360,.1285,
        .1200,.1160,.1130,.1110,.1100,.1065,.1040,.1015,.0995,.0980,.0960,.0935,.0890,.0860,.0820,.0810,.0785,.0760,.0730,.0700,.0670,.0635,.0595,.0550,.0520,.0465,.0430,.0420,.0410,.0400]
lets = dict(A=.234,B=.238,C=.242,D=.246,E=.250,F=.257,G=.261,H=.266,I=.272,J=.277,K=.281,L=.290,M=.295,N=.302,O=.316,P=.323,Q=.332,R=.339,S=.348,T=.358,U=.368,V=.377,W=.386,X=.397,Y=.404,Z=.413)
rows = [[f'#{i+1}', f'{v:.4f}', f'{v*25.4:.3f}'] for i, v in enumerate(nums)] + [[k, f'{v:.4f}', f'{v*25.4:.3f}'] for k, v in lets.items()]
rows.sort(key=lambda r: float(r[1]))
table('drills','mechanical','Number and letter drill sizes','ASME B94.11M',['Drill','inch','mm'], rows, 'Sorted by size. Nearest metric drill: round to the next 0.1 mm.')
table('sheet','mechanical','Sheet metal gauges','MSG steel, AWG/B&S aluminium, SWG',['Gauge','Steel MSG (in)','Steel (mm)','Aluminium AWG (in)','Aluminium (mm)','SWG (in)','SWG (mm)'],
  [[str(g), f'{s:.4f}', f'{s*25.4:.2f}', f'{a:.4f}' if a else '', f'{a*25.4:.2f}' if a else '', f'{w:.3f}', f'{w*25.4:.2f}'] for g, s, a, w in
   [(8,.1644,.1285,.160),(10,.1345,.1019,.128),(11,.1196,.0907,.116),(12,.1046,.0808,.104),(13,.0897,.0720,.092),(14,.0747,.0641,.080),(16,.0598,.0508,.064),(18,.0478,.0403,.048),(20,.0359,.0320,.036),(22,.0299,.0253,.028),(24,.0239,.0201,.022),(26,.0179,.0159,.018),(28,.0149,.0126,.0148)]],
  'The same gauge number means different thicknesses in different systems: always confirm in mm. Most metric suppliers sell sheet by thickness (0.5, 0.7, 0.9, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6 mm).')
table('keys','mechanical','Parallel keys and keyways','DIN 6885-1 / BS 4235-1',['Shaft Ø over–up to (mm)','Key b × h (mm)','Shaft depth t1','Hub depth t2'],
  [['6–8','2 × 2','1.2','1.0'],['8–10','3 × 3','1.8','1.4'],['10–12','4 × 4','2.5','1.8'],['12–17','5 × 5','3.0','2.3'],['17–22','6 × 6','3.5','2.8'],['22–30','8 × 7','4.0','3.3'],
   ['30–38','10 × 8','5.0','3.3'],['38–44','12 × 8','5.0','3.3'],['44–50','14 × 9','5.5','3.8'],['50–58','16 × 10','6.0','4.3'],['58–65','18 × 11','7.0','4.4'],['65–75','20 × 12','7.5','4.9'],
   ['75–85','22 × 14','9.0','5.4'],['85–95','25 × 14','9.0','5.4'],['95–110','28 × 16','10.0','6.4'],['110–130','32 × 18','11.0','7.4']],
  'Keyway width tolerance: shaft N9 / hub JS9 for a normal fit, P9 / P9 for a tight fit.')
table('circlips','mechanical','Circlips (retaining rings)','DIN 471 external / DIN 472 internal',['Type','Nominal Ø (mm)','Groove Ø (mm)','Groove width m (mm)','Ring thickness s (mm)'],
  [['External (shaft)',*r] for r in [['6','5.7','0.7','0.7'],['8','7.6','0.9','0.8'],['10','9.6','1.1','1.0'],['12','11.5','1.1','1.0'],['15','14.3','1.1','1.0'],['16','15.2','1.1','1.0'],['17','16.2','1.1','1.0'],['20','19.0','1.3','1.2'],['25','23.9','1.3','1.2'],['30','28.6','1.6','1.5'],['35','33.0','1.6','1.5'],['40','37.5','1.85','1.75'],['45','42.5','1.85','1.75'],['50','47.0','2.15','2.0']]] +
  [['Internal (bore)',*r] for r in [['10','10.4','1.1','1.0'],['12','12.5','1.1','1.0'],['15','15.7','1.1','1.0'],['16','16.8','1.1','1.0'],['19','20.0','1.1','1.0'],['20','21.0','1.1','1.0'],['22','23.0','1.1','1.0'],['25','26.2','1.3','1.2'],['28','29.4','1.3','1.2'],['30','31.4','1.3','1.2'],['32','33.7','1.3','1.2'],['35','37.0','1.6','1.5'],['40','42.5','1.85','1.75'],['47','49.5','1.85','1.75'],['52','55.0','2.15','2.0']]],
  'Check the supplier sheet for groove tolerances and the edge distance needed behind the groove.')
B = []
for s, dims in [('60', [(10,26,8),(12,28,8),(15,32,9),(17,35,10),(20,42,12),(25,47,12),(30,55,13),(35,62,14),(40,68,15),(45,75,16),(50,80,16)]),
                ('62', [(10,30,9),(12,32,10),(15,35,11),(17,40,12),(20,47,14),(25,52,15),(30,62,16),(35,72,17),(40,80,18),(45,85,19),(50,90,20)]),
                ('63', [(10,35,11),(12,37,12),(15,42,13),(17,47,14),(20,52,15),(25,62,17),(30,72,19),(35,80,21),(40,90,23),(45,100,25),(50,110,27)])]:
    for i, (d, D, w) in enumerate(dims): B.append([f'{s}{i:02d}', str(d), str(D), str(w)])
B = [['608','8','22','7'],['625','5','16','5'],['626','6','19','6'],['688','8','16','5']] + B
table('bearings','mechanical','Deep groove ball bearings','ISO 15, metric',['Bearing','Bore d (mm)','Outside D (mm)','Width B (mm)'], B,
  'Bore code: last two digits 00 = 10, 01 = 12, 02 = 15, 03 = 17 mm; from 04 up, × 5 (6205 = 25 mm). Series: 60 light, 62 medium, 63 heavy. Suffixes: ZZ / 2Z metal shields, 2RS rubber seals, C3 greater internal clearance (hot running or tight fits).')
table('oring-as568','mechanical','O-rings: AS568 inch sizes (selection)','AS568',['Dash','ID (in)','CS (in)','ID (mm)','CS (mm)'],
  [[f'-{n:03d}', f'{i:.3f}', f'{c:.3f}', f'{i*25.4:.2f}', f'{c*25.4:.2f}'] for n, i, c in
   [(n, .239 + (n - 10) * .0625, .070) for n in range(10, 31)] + [(n, .362 + (n - 110) * .0625, .103) for n in range(110, 131)] + [(n, .734 + (n - 210) * .0625, .139) for n in range(210, 231)] + [(n, 1.475 + (n - 325) * .125, .210) for n in range(325, 341)]],
  'Use the groove calculator below for gland dimensions. Common metric cross-sections: 1.0, 1.5, 1.78, 2.0, 2.4, 2.62, 3.0, 3.53, 4.0, 5.0, 5.33, 6.99 mm.')
table('preferred','mechanical','Preferred numbers and common stock','ISO 3 (Renard)',['Series','Values'],
  [['R10','1, 1.25, 1.6, 2, 2.5, 3.15, 4, 5, 6.3, 8 (× 10ⁿ)'],['R20','1, 1.12, 1.25, 1.4, 1.6, 1.8, 2, 2.24, 2.5, 2.8, 3.15, 3.55, 4, 4.5, 5, 5.6, 6.3, 7.1, 8, 9'],
   ['Round bar (mm)','3, 4, 5, 6, 8, 10, 12, 15, 16, 20, 25, 30, 35, 40, 45, 50, 60, 70, 75, 80, 90, 100'],['Flat bar (mm)','widths 10–200 in 5/10 mm steps; thickness 3, 5, 6, 8, 10, 12, 15, 20, 25'],
   ['SHS (mm)','20×20, 25×25, 30×30, 40×40, 50×50, 60×60, 70×70, 80×80, 100×100; wall 1.5–10'],['RHS (mm)','40×20, 50×25, 50×30, 60×40, 80×40, 100×50, 120×60, 150×100'],
   ['Plate / sheet (mm)','0.5, 0.7, 0.9, 1.0, 1.2, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10, 12, 15, 20, 25']],
  'Stock sizes vary by supplier and material: check availability before designing to an odd size.')
table('finish','mechanical','Surface roughness: Ra and N grades','ISO 1302',['N grade','Ra (µm)','Ra (µin)','Typical processes','Typical use'],
  [['N12','50','2000','flame cutting, rough sawing','non-functional'],['N11','25','1000','sawing, sand casting','rough surfaces'],['N10','12.5','500','rough milling/turning, laser and plasma cutting','clearance, non-mating'],
   ['N9','6.3','250','milling, drilling, die casting','non-critical machined faces'],['N8','3.2','125','milling, turning, boring','general machined faces'],['N7','1.6','63','fine turning/milling, reaming','mating faces, static O-ring grooves'],
   ['N6','0.8','32','grinding, fine reaming','sliding fits, bearing seats, static seal faces'],['N5','0.4','16','grinding, honing','bearing journals, dynamic seal surfaces'],['N4','0.2','8','honing, lapping, polishing','high-precision sliding, hydraulic rods'],
   ['N3','0.1','4','lapping, superfinishing','gauge faces'],['N2','0.05','2','lapping','gauges, optical'],['N1','0.025','1','superfinishing','reference surfaces']],
  'Rz is roughly 4–7 × Ra for machined surfaces. Finer finishes cost more: specify the coarsest finish that works.')
table('equiv-steel','mechanical','Steel grade equivalents','EN / BS / AISI / JIS (approximate)',['Common name','EN name','EN no.','BS (old)','AISI / SAE','JIS','Type'],
  [['Mild steel','S275JR','1.0044','43A','A36 (similar)','SS400','structural'],['Structural','S355J2','1.0577','50D','A572 Gr 50 (similar)','SM490','structural'],
   ['EN1A','11SMn30','1.0715','230M07','1215','SUM22','free-cutting'],['EN3B','C22','1.0402','070M20','1020','S20C','low carbon'],['EN8','C40','1.0511','080M40','1040','S40C','medium carbon'],
   ['EN9','C55','1.0535','070M55','1055','S55C','medium-high carbon'],['C45','C45','1.0503','080M46','1045','S45C','medium carbon'],['EN19','42CrMo4','1.7225','709M40','4140','SCM440','alloy, Q&T'],
   ['EN24','34CrNiMo6','1.6582','817M40','4340','SNCM439','alloy, Q&T'],['EN36','15NiCr13','1.5752','655M13','3310 (similar)','SNC815','case hardening'],
   ['O1','100MnCrW4','1.2510','BO1','O1','SKS3','oil-hardening tool steel'],['D2','X153CrMoV12','1.2379','BD2','D2','SKD11','cold-work tool steel'],['A2','X100CrMoV5','1.2363','BA2','A2','SKD12','air-hardening tool steel'],
   ['H13','X40CrMoV5-1','1.2344','BH13','H13','SKD61','hot-work tool steel'],['P20','40CrMnMo7','1.2311','','P20','','mould steel']],
  'Equivalents are approximate: compositions and property limits differ between standards. Specify one standard on the drawing.')
table('equiv-stainless','mechanical','Stainless steel equivalents','EN 10088 / ASTM / UNS / BS / JIS',['AISI','EN name','EN no.','UNS','BS (old)','JIS','Type and notes'],
  [['303','X8CrNiS18-9','1.4305','S30300','303S31','SUS303','austenitic, free-machining, poorer corrosion'],['304','X5CrNi18-10','1.4301','S30400','304S31','SUS304','austenitic, general purpose (A2 fasteners)'],
   ['304L','X2CrNi18-9','1.4307','S30403','304S11','SUS304L','low carbon for welding'],['316','X5CrNiMo17-12-2','1.4401','S31600','316S31','SUS316','austenitic with Mo, marine (A4 fasteners)'],
   ['316L','X2CrNiMo17-12-2','1.4404','S31603','316S11','SUS316L','low carbon for welding'],['321','X6CrNiTi18-10','1.4541','S32100','321S31','SUS321','Ti-stabilised, high temperature'],
   ['410','X12Cr13','1.4006','S41000','410S21','SUS410','martensitic, hardenable'],['420','X20Cr13','1.4021','S42000','420S29','SUS420J1','martensitic, cutlery and tools'],
   ['430','X6Cr17','1.4016','S43000','430S17','SUS430','ferritic, magnetic'],['17-4PH (630)','X5CrNiCuNb16-4','1.4542','S17400','','SUS630','precipitation hardening, high strength'],
   ['2205','X2CrNiMoN22-5-3','1.4462','S32205','','SUS329J3L','duplex, high strength and chloride resistance']],
  'Austenitic grades (3xx) are non-magnetic when annealed and cannot be hardened by heat treatment.')
table('equiv-al','mechanical','Aluminium and other alloy equivalents','EN 573 / old BS / UNS',['Alloy','EN name','EN no.','Old BS','Notes'],
  [['1050A','Al99.5','3.0255','1B','pure, formable'],['2014','AlCu4SiMg','3.1255','HE15','high strength, poor corrosion'],['2024','AlCu4Mg1','3.1355','','aerospace, fatigue'],
   ['5083','AlMg4.5Mn0.7','3.3547','NS8','marine, weldable'],['5754','AlMg3','3.3535','NS4 (similar)','sheet, weldable'],['6061','AlMg1SiCu','3.3211','H20 (similar)','general structural (US)'],
   ['6063','AlMg0.7Si','3.3206','HE9','extrusions, anodising'],['6082','AlSi1MgMn','3.2315','HE30','general structural (UK/EU)'],['7075','AlZn5.5MgCu','3.4365','','very high strength, poor weldability'],
   ['CP Ti Gr 2','Ti','3.7035','','commercially pure titanium'],['Ti-6Al-4V Gr 5','TiAl6V4','3.7165','','titanium workhorse alloy'],
   ['Brass CZ121','CuZn39Pb3','CW614N','CZ121','free-machining brass (C38500)'],['Phosphor bronze PB102','CuSn5','CW451K','PB102','springs, bearings (C51000)'],['Copper C101','Cu-ETP','CW004A','C101','electrical conductor (C11000)']])
table('al-tempers','mechanical','Aluminium temper codes','EN 515',['Temper','Meaning'],
  [['F','as fabricated'],['O','annealed, softest'],['H1x','strain hardened only (x = 2 quarter-hard, 4 half-hard, 8 full-hard)'],['H2x','strain hardened, partly annealed'],['H3x','strain hardened and stabilised'],
   ['T4','solution heat treated, naturally aged'],['T5','cooled from forming, artificially aged'],['T6','solution heat treated, artificially aged (peak strength)'],['T651','T6 + stress relieved by stretching (stable when machined)'],
   ['T73 / T7351','over-aged for stress-corrosion resistance (7xxx)']])

# ---------------- electrical ----------------
table('ip','electrical','IP ratings','IEC 60529',['Digit','First digit: solids','Second digit: water'],
  [['0','not protected','not protected'],['1','> 50 mm (back of hand)','vertically dripping water'],['2','> 12.5 mm (finger)','dripping water, tilted 15°'],['3','> 2.5 mm (tools)','spraying water up to 60°'],
   ['4','> 1 mm (wires)','splashing from any direction'],['5','dust-protected','water jets (6.3 mm nozzle)'],['6','dust-tight','powerful jets (12.5 mm nozzle)'],['7','','temporary immersion (to 1 m, 30 min)'],
   ['8','','continuous immersion (beyond 1 m, as agreed)'],['9K','','high-pressure, high-temperature wash-down']],
  'IP65: dust-tight and jet-proof. An X means not tested (IPX4). IP67 does not imply IP65/66 unless both are marked.')
table('nema','electrical','NEMA enclosure types','NEMA 250 (approximate IP comparison)',['Type','Protection','Roughly ≥ IP'],
  [['1','indoor, falling dirt','IP10'],['2','indoor, dripping water','IP11'],['3','outdoor, rain, sleet, windblown dust','IP54'],['3R','outdoor, rain and sleet','IP14'],['3S','as 3, operable when iced','IP54'],
   ['4','indoor/outdoor, hose-directed water','IP66'],['4X','as 4 plus corrosion resistance','IP66'],['6','temporary submersion','IP67'],['6P','prolonged submersion','IP68'],['12','indoor, dust and dripping oil','IP52'],['13','indoor, dust, spraying oil and coolant','IP54']],
  'NEMA types also cover corrosion, icing and construction, so an IP rating cannot be converted to a NEMA type; the comparison is one way only.')
table('colours','electrical','Cable colours','IEC 60445, BS 7671, NEC',['System','Line / phases','Neutral','Earth / ground','Notes'],
  [['UK and EU (since 2004/2006)','L brown; 3-phase L1 brown, L2 black, L3 grey','blue','green/yellow','harmonised colours'],['UK before 2004','L red; 3-phase red, yellow, blue','black','green/yellow (older: green)','mixed installations need a warning notice'],
   ['US 120/208 V','black, red, blue','white','green or bare','convention, not mandated for phases'],['US 277/480 V','brown, orange, yellow','grey','green or bare','convention'],
   ['DC (IEC 60445)','L+ brown, L− grey','M (mid-point) blue','green/yellow','old UK DC: + red, − black'],['Control wiring (IEC 60204-1)','AC control red, DC control blue, interlocks from external supply orange','light blue','green/yellow','machinery practice']],
  'Always prove dead before work: colours in an existing installation may not follow any standard.')
table('protection','electrical','Fuses and breakers','BS EN 60898, BS 88, BS 1362',['Device','Trips / clears at','Use'],
  [['MCB type B','3–5 × In instantaneous','resistive loads, domestic circuits'],['MCB type C','5–10 × In','motors, transformers, fluorescent lighting'],['MCB type D','10–20 × In','high inrush: welders, X-ray, large transformers'],
   ['MCB thermal','will not trip at 1.13 × In (1 h); trips at 1.45 × In within 1 h','overload'],['RCD type AC','sinusoidal earth leakage','older installations'],['RCD type A','AC and pulsating DC leakage','general use, appliances with electronics'],
   ['RCD type F / B','F: mixed frequency (single-phase drives); B: smooth DC too','VFDs, EV chargers, PV'],['Fuse gG','full-range (overload and short circuit)','cables, general'],['Fuse aM','short circuit only','motor circuits with separate overload'],
   ['Fuse gR / aR','semiconductor (very fast)','SSRs, drives, rectifiers'],['BS 1362 plug fuse','3, 5, 13 A','UK plugs: 3 A up to about 700 W, 13 A above']],
  'Breaker ratings: 6, 10, 16, 20, 25, 32, 40, 50, 63 A. Breaking capacity (e.g. 6 kA, 10 kA) must exceed the prospective fault current.')
table('cap-codes','electrical','Capacitor and resistor markings','IEC 60062',['Code','Meaning'],
  [['104','10 × 10⁴ pF = 100 nF (third digit = number of zeros, value in pF)'],['473','47 nF'],['222','2.2 nF'],['4n7','4.7 nF (letter marks the decimal point)'],['R47 / 4R7','0.47 Ω / 4.7 Ω'],
   ['103 (SMD resistor)','10 × 10³ = 10 kΩ'],['1002','100 × 10² = 10 kΩ (4-digit, 1%)'],['01C (EIA-96)','100 × 100 = 10 kΩ (code 01 = 100, C = × 100)'],
   ['Tolerance letters','B ±0.1 pF, C ±0.25 pF, D ±0.5 pF, F ±1%, G ±2%, J ±5%, K ±10%, M ±20%, Z +80/−20%'],
   ['Voltage codes','0J 6.3 V, 1A 10 V, 1C 16 V, 1E 25 V, 1V 35 V, 1H 50 V, 2A 100 V, 2D 200 V, 2E 250 V, 2G 400 V, 2J 630 V'],
   ['Ceramic dielectrics','C0G/NP0 stable; X7R ±15% (−55 to 125 °C); X5R ±15% (−55 to 85 °C); Y5V +22/−82%: loses capacity with voltage and temperature']],
  'Use the decoder below for a code.')
table('pinouts','electrical','Connector pinouts','IEC 61076-2-101, TIA-568, EIA-232',['Connector','Pin','Function / colour'],
  [['M12 A-coded sensor (4-pin)','1','+V (brown)'],['','2','2nd output / NC (white)'],['','3','0 V (blue)'],['','4','signal / NO output (black)'],['M8 sensor (3-pin)','1, 3, 4','+V brown, 0 V blue, signal black'],
   ['RJ45 T568B','1–8','1 white/orange, 2 orange, 3 white/green, 4 blue, 5 white/blue, 6 green, 7 white/brown, 8 brown'],['RJ45 T568A','1–8','swaps the orange and green pairs: 1 white/green, 2 green, 3 white/orange, 6 orange'],
   ['','10/100 Ethernet','uses pins 1, 2, 3, 6; gigabit uses all four pairs'],['DB9 RS-232 (DTE, male)','1–9','1 DCD, 2 RXD, 3 TXD, 4 DTR, 5 GND, 6 DSR, 7 RTS, 8 CTS, 9 RI'],
   ['USB-A','1–4','1 VBUS +5 V (red), 2 D− (white), 3 D+ (green), 4 GND (black)'],['UK BS 1363 plug (wiring side, earth at top)','','bottom left blue (N), bottom right brown (L), top green/yellow (E)'],
   ['IEC C13 / C14','','10 A appliance connector ("kettle lead"); C15/C16 for hot appliances, C19/C20 16 A']],
  'Sensor pin colours follow IEC 60947-5-2; always check the device data sheet.')

# ---------------- general ----------------
table('iso2768','general','General tolerances ISO 2768-1 (linear, mm)','ISO 2768-1',['Size range (mm)','f (fine)','m (medium)','c (coarse)','v (very coarse)'],
  [['0.5–3','±0.05','±0.1','±0.2','–'],['3–6','±0.05','±0.1','±0.3','±0.5'],['6–30','±0.1','±0.2','±0.5','±1.0'],['30–120','±0.15','±0.3','±0.8','±1.5'],
   ['120–400','±0.2','±0.5','±1.2','±2.5'],['400–1000','±0.3','±0.8','±2.0','±4.0'],['1000–2000','±0.5','±1.2','±3.0','±6.0'],['2000–4000','–','±2.0','±4.0','±8.0']],
  'Applies to dimensions with no tolerance of their own when the title block says, e.g., "ISO 2768-mK". The second letter (H, K, L) sets general geometric tolerances (ISO 2768-2).')
table('iso2768-ang','general','General tolerances ISO 2768-1 (angles)','ISO 2768-1',['Shorter side (mm)','f and m','c','v'],
  [['up to 10','±1°','±1°30′','±3°'],['10–50','±0°30′','±1°','±2°'],['50–120','±0°20′','±0°30′','±1°'],['120–400','±0°10′','±0°15′','±0°30′'],['over 400','±0°5′','±0°10′','±0°20′']])
GALV = [['Graphite / carbon fibre', 0.00],['Gold, platinum', 0.00],['Silver', 0.15],['Titanium', 0.15],['Nickel, Monel', 0.30],['Copper', 0.35],['Brass, bronze', 0.40],['Stainless steel (passive, 18% Cr)', 0.50],
        ['Chrome plate, 12% Cr stainless', 0.60],['Tin, solder', 0.65],['Lead', 0.70],['Aluminium 2xxx', 0.75],['Carbon steel, cast iron', 0.85],['Aluminium (other wrought, cast Al-Si)', 0.90],
        ['Cadmium, cast aluminium (non-Si)', 0.95],['Galvanised (hot-dip zinc)', 1.20],['Zinc', 1.25],['Magnesium', 1.75]]
out = dict(_about='Look-up tables for the Reference tabs, compiled from the standards named on each table by scripts/build_reference.py. Not checked against the original documents: confirm critical values against the current standard.', tables=T, galvanic=GALV)
p = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'data', 'reference.json')
json.dump(out, open(p, 'w'), ensure_ascii=False, separators=(',', ':'))
print(len(T), 'tables', os.path.getsize(p), 'bytes')
