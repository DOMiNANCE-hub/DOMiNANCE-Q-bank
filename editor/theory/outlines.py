import os, sys; sys.path.insert(0, os.path.dirname(__file__))
from _h import S, P

# Gaps found by checking the lecturers' 2026/27 practical outlines (sessions 1A-14B) against the bank:
# the clinical correlations each outline asks you to "briefly explain", plus the limb and pelvic vessels,
# thoracic wall muscles and joints, and laryngeal joints and spaces that no station asked yet.
SYSMAP = {}
ST = []
def add(sysid, name, lead, qs):
    SYSMAP[name] = sysid; ST.append((name, lead, qs))

add("cvs", "Pericardial effusion and pericardial tap",
 "A man has a large collection of fluid around his heart. His neck veins are full, his blood pressure is low and his heart sounds are faint.",
 [S("a", "Name a collection of fluid in the pericardial cavity", "Pericardial effusion", "Normally the pericardial cavity holds only about 20-50 mL of serous fluid. More than that is a pericardial effusion.", ["pericardial effusion", "effusion"]),
  S("b", "If the fluid builds up so fast that the heart can no longer fill, what is it called?", "Cardiac tamponade", "The fibrous pericardium cannot stretch quickly, so the fluid squeezes the heart. Low blood pressure, raised neck veins and muffled heart sounds (Beck's triad) follow.", ["cardiac tamponade", "tamponade", "pericardial tamponade"]),
  S("c", "A needle is pushed up and back from the angle between the xiphoid process and the left costal margin to drain the fluid. Name this entry point", "Larrey's point (left xiphocostal angle)", "Going in below the xiphoid keeps the needle away from the pleura, the lungs and the internal thoracic artery.", ["larrey's point", "larreys point", "larrey point", "xiphisternal angle", "left xiphocostal angle", "subxiphoid", "xiphocostal angle"]),
  P("d", "In the parasternal approach (left 5th or 6th intercostal space beside the sternum), name two structures the needle must avoid", ["Internal thoracic artery (about 1 cm from the edge of the sternum)", "Pleura and lung", "Anterior intercostal vessels"], 2, "Keep close to the edge of the sternum, in the area left bare by the cardiac notch of the left lung, but not so close that you hit the internal thoracic artery."),
  S("e", "In pericarditis the two layers become rough and rub together as the heart beats. What is heard with a stethoscope?", "Pericardial friction rub", "A scratchy sound, like leather rubbing on leather, heard best at the left sternal border with the patient leaning forward.", ["pericardial rub", "friction rub", "pericardial friction rub", "rub"])])

add("cvs", "Mediastinitis and mediastinal shift",
 "A boy swallows a fish bone that pierces his oesophagus in the chest. Two days later he has a high fever and severe pain behind the sternum.",
 [S("a", "Name an infection of the mediastinum", "Mediastinitis", "Infection spreads easily through the loose connective tissue of the mediastinum. It is dangerous because it lies around the heart and great vessels.", ["mediastinitis"]),
  S("b", "Through which space can an infection in the neck spread down into the posterior mediastinum?", "Retropharyngeal space", "The retropharyngeal space, behind the pharynx and oesophagus, runs straight down into the superior and posterior mediastinum.", ["retropharyngeal space", "retropharyngeal", "danger space"]),
  S("c", "Air under pressure in the right pleural cavity pushes the heart and trachea to the left. Name this", "Mediastinal shift", "The mediastinum is movable, so pressure or collapse on one side moves it. Look for the trachea moved away from a tension pneumothorax, or towards a collapsed lung.", ["mediastinal shift", "shift of the mediastinum"]),
  S("d", "Which structures in the mediastinum are most easily kinked by this shift, cutting the blood returning to the heart?", "The venae cavae (great veins)", "The thin-walled venae cavae kink easily, so venous return and blood pressure fall. This is why a tension pneumothorax kills quickly.", ["venae cavae", "great veins", "superior vena cava", "inferior vena cava", "svc", "ivc", "vena cava"])])

add("cvs", "Coronary angiography, angioplasty and bypass",
 "A woman has crushing chest pain whenever she walks uphill. Her doctors want to see her coronary arteries and open a narrowed one.",
 [S("a", "A thin tube is passed from the femoral or radial artery up to the root of the aorta, and dye is injected into each coronary opening. Name this test", "Coronary angiography (cardiac catheterisation)", "X-ray pictures then show where an artery is narrowed or blocked.", ["coronary angiography", "angiography", "cardiac catheterisation", "cardiac catheterization", "coronary angiogram"]),
  S("b", "A balloon is passed into the narrowed part and blown up, often leaving a small metal mesh tube (stent). Name the procedure", "Angioplasty (percutaneous coronary intervention, PCI)", "Also called balloon angioplasty or coronary artery balloon dilation.", ["angioplasty", "pci", "percutaneous coronary intervention", "balloon angioplasty", "coronary angioplasty", "stenting", "coronary stenting"]),
  S("c", "If several arteries are blocked, a surgeon joins a new vessel from the aorta to the artery beyond the block. Name the operation", "Coronary artery bypass graft (CABG)", "Blood is sent round the blockage through the graft.", ["coronary artery bypass graft", "cabg", "bypass graft", "coronary bypass", "coronary artery bypass grafting"]),
  P("d", "Name two vessels used as the graft", ["Internal thoracic (mammary) artery", "Great saphenous vein", "Radial artery"], 2, "The left internal thoracic artery joined to the LAD stays open longest. A length of great saphenous vein is reversed so its valves do not block the flow.")])

add("resp", "Pneumothorax and tension pneumothorax",
 "A young man is stabbed in the side of the chest. Air gets into his pleural cavity and the lung on that side collapses.",
 [S("a", "Name air in the pleural cavity", "Pneumothorax", "Once air breaks the seal between the pleural layers, the lung's own elastic recoil makes it collapse.", ["pneumothorax"]),
  S("b", "The wound acts as a one-way valve: air gets in with each breath but cannot get out, so the pressure keeps rising. Name the condition", "Tension pneumothorax", "This is an emergency: the rising pressure pushes the mediastinum across and kinks the great veins.", ["tension pneumothorax"]),
  P("c", "State two signs of this emergency", ["Trachea pushed to the opposite side", "No breath sounds and a hyper-resonant chest on the injured side", "Falling blood pressure with distended neck veins", "Severe breathlessness and a fast heart rate"], 2, "Treat on clinical signs; do not wait for an X-ray."),
  S("d", "Where is a needle put in quickly to let the air out?", "2nd intercostal space in the midclavicular line (or the 4th/5th space in front of the midaxillary line)", "Then a chest drain is put in, in the safe triangle of the axilla.", ["2nd intercostal space midclavicular line", "second intercostal space midclavicular line", "2nd intercostal space", "second intercostal space", "5th intercostal space midaxillary line", "4th intercostal space"])])

add("resp", "Pleurisy, pleural effusion and pleural tap",
 "A woman with pneumonia has sharp chest pain on breathing in. A week later the bottom of her chest is dull when tapped, and the breath sounds there are faint.",
 [S("a", "Name inflammation of the pleura that gives sharp pain on breathing", "Pleurisy (pleuritis)", "The rough, inflamed layers rub as the lung moves, so pain comes with each breath, and a pleural rub may be heard.", ["pleurisy", "pleuritis"]),
  S("b", "Why is this pain sharp and easy to point to?", "The parietal pleura has a somatic nerve supply (intercostal and phrenic nerves)", "The visceral pleura has only autonomic nerves and feels no pain. Pain from the central diaphragmatic pleura (phrenic nerve) is felt at the shoulder tip.", ["parietal pleura has somatic nerves", "somatic nerve supply", "intercostal nerves", "somatic innervation", "supplied by intercostal nerves"]),
  S("c", "Name fluid collecting in the pleural cavity", "Pleural effusion", "Fluid settles first in the costodiaphragmatic recess, blunting the costophrenic angle on an upright chest X-ray.", ["pleural effusion", "effusion"]),
  P("d", "To drain it (thoracocentesis), where is the needle put, and why?", ["Below the top of the fluid, usually the 7th-9th intercostal space in the midaxillary or posterior scapular line", "Just above the upper border of the rib below, to avoid the intercostal vein, artery and nerve in the costal groove"], 2, "Remember VAN: vein, artery, nerve, from above down, under the rib above.")])

add("cvs", "Arteries of the axilla",
 "Imagine the axillary artery running from the outer border of the first rib to the lower border of teres major. Pectoralis minor crosses in front of its middle part and divides it into three parts.",
 [S("a", "Name the only branch of the first part", "Superior thoracic artery", "First part: one branch. Second part: two. Third part: three.", ["superior thoracic artery", "superior thoracic"]),
  P("b", "Name the two branches of the second part", ["Thoracoacromial artery", "Lateral thoracic artery"], 2, "The thoracoacromial trunk pierces the clavipectoral fascia and gives pectoral, deltoid, acromial and clavicular branches. The lateral thoracic artery follows pectoralis minor down and supplies the side of the breast."),
  P("c", "Name the three branches of the third part", ["Subscapular artery", "Anterior circumflex humeral artery", "Posterior circumflex humeral artery"], 3, "The subscapular artery is the largest branch; it gives the circumflex scapular and thoracodorsal arteries."),
  S("d", "Which branch runs with the axillary nerve through the quadrangular space, around the surgical neck of the humerus?", "Posterior circumflex humeral artery", "A fracture of the surgical neck can injure both the artery and the axillary nerve.", ["posterior circumflex humeral artery", "posterior circumflex humeral"])])

add("cvs", "Arteries of the forearm and hand",
 "The brachial artery ends in front of the elbow, at the level of the neck of the radius, by dividing in two.",
 [P("a", "Name its two end branches", ["Radial artery", "Ulnar artery"], 2, "The radial pulse is felt lateral to the tendon of flexor carpi radialis at the wrist."),
  S("b", "Which branch of the ulnar artery divides into the anterior and posterior interosseous arteries?", "Common interosseous artery", "It arises just below the elbow and divides at the upper border of the interosseous membrane.", ["common interosseous artery", "common interosseous"]),
  S("c", "Which recurrent artery runs up the lateral side of the forearm to join the network of arteries around the elbow?", "Radial recurrent artery", "Recurrent branches from the radial and ulnar arteries join the collateral branches of the brachial artery, so blood can still reach the forearm if the brachial artery is blocked.", ["radial recurrent artery", "radial recurrent"]),
  S("d", "Which artery forms most of the superficial palmar arch?", "Ulnar artery", "The superficial arch is mainly the ulnar artery, completed by a small branch of the radial artery. It lies level with the outstretched thumb.", ["ulnar artery", "ulnar", "superficial branch of ulnar artery"]),
  S("e", "Which artery forms most of the deep palmar arch?", "Radial artery", "The deep arch is mainly the radial artery, completed by the deep branch of the ulnar. It lies about 1 cm above the superficial arch.", ["radial artery", "radial", "deep branch of radial artery"]),
  P("f", "Name the two arteries in the palm that go to the thumb and the index finger", ["Princeps pollicis artery", "Radialis indicis artery"], 2, "Princeps pollicis supplies the thumb; radialis indicis runs along the radial side of the index finger.")])

add("cvs", "Superficial veins of the upper limb",
 "A tourniquet is tied round a student's arm before blood is taken. Veins stand out on the back of the hand and the front of the elbow.",
 [S("a", "Name the network on the back of the hand where the main superficial veins begin", "Dorsal venous arch (network)", "Its lateral end continues as the cephalic vein, its medial end as the basilic vein.", ["dorsal venous arch", "dorsal venous network", "dorsal venous arch of hand", "dorsal venous network of hand"]),
  S("b", "Which vein runs up the lateral (thumb) side, through the deltopectoral groove, to end in the axillary vein?", "Cephalic vein", "It pierces the clavipectoral fascia to join the axillary vein.", ["cephalic vein", "cephalic"]),
  S("c", "Which vein runs up the medial side and joins the brachial veins to form the axillary vein?", "Basilic vein", "It pierces the deep fascia in the middle of the arm and becomes the axillary vein at the lower border of teres major.", ["basilic vein", "basilic"]),
  S("d", "Which vein crosses the front of the elbow, joining the two, and is the usual site for taking blood?", "Median cubital vein", "It lies on the bicipital aponeurosis, which protects the brachial artery and median nerve underneath.", ["median cubital vein", "median cubital"])])

add("abd", "Branches of the internal iliac artery",
 "Imagine the internal iliac artery dividing near the upper border of the greater sciatic foramen into a short posterior division and a longer anterior division.",
 [P("a", "Name the three branches of the posterior division", ["Iliolumbar artery", "Lateral sacral arteries", "Superior gluteal artery"], 3, "All three are parietal (body wall) branches. The superior gluteal artery is the largest and leaves above piriformis."),
  S("b", "Which is the largest branch of the anterior division, leaving the pelvis below piriformis?", "Inferior gluteal artery", "The anterior division gives the visceral branches (vesical, uterine, middle rectal) plus the obturator, inferior gluteal and internal pudendal arteries.", ["inferior gluteal artery", "inferior gluteal"]),
  S("c", "Which end branch passes below piriformis, round the ischial spine and through the pudendal canal to supply the perineum?", "Internal pudendal artery", "It runs in the pudendal canal in the lateral wall of the ischioanal fossa, with the pudendal nerve.", ["internal pudendal artery", "internal pudendal"]),
  P("d", "Name two branches of that end artery", ["Inferior rectal artery", "Perineal artery", "Artery of the bulb", "Dorsal artery of the penis (or clitoris)", "Deep artery of the penis (or clitoris)"], 2, "The deep arteries supply the erectile tissue; the dorsal arteries supply the skin and glans.")])

add("cvs", "Arteries around the knee",
 "The femoral artery passes through an opening in adductor magnus and becomes the popliteal artery behind the knee.",
 [S("a", "Name the opening in adductor magnus", "Adductor hiatus", "At the adductor hiatus the femoral artery and vein become the popliteal vessels.", ["adductor hiatus", "hiatus in adductor magnus"]),
  S("b", "Which branch of the femoral artery, given just before this opening, joins the network around the knee?", "Descending genicular artery", "It arises in the adductor canal.", ["descending genicular artery", "descending genicular"]),
  P("c", "Name the genicular branches of the popliteal artery", ["Superior medial and superior lateral genicular", "Middle genicular", "Inferior medial and inferior lateral genicular"], 2, "Five genicular branches join the descending genicular and recurrent tibial branches to keep blood flowing round the knee when it bends."),
  P("d", "Name the two end branches of the popliteal artery", ["Anterior tibial artery", "Posterior tibial artery"], 2, "The anterior tibial passes through the interosseous membrane and becomes the dorsalis pedis at the ankle. The posterior tibial gives the fibular artery and ends as the medial and lateral plantar arteries.")])

add("cvs", "Muscles of the thoracic wall",
 "Imagine stripping the chest wall from the inside after the lungs and pleura have been removed.",
 [P("a", "Name the three layers of intercostal muscle, from outside in", ["External intercostal", "Internal intercostal", "Innermost intercostal"], 3, "External fibres run down and forward (hands in pockets). Internal fibres run at right angles to them."),
  S("b", "Between which two layers do the intercostal nerve and vessels run?", "Internal and innermost intercostals", "They lie in the costal groove, between the internal and innermost layers, in the order vein, artery, nerve from above down.", ["internal and innermost intercostals", "between internal and innermost intercostal", "internal and innermost"]),
  P("c", "Name the three muscles of the deepest layer", ["Innermost intercostals", "Subcostal muscles (subcostales)", "Transversus thoracis"], 3, "Subcostales lie at the back near the angles of the lower ribs; transversus thoracis lies at the front, behind the lower sternum and costal cartilages 2-6."),
  S("d", "Which small muscles run from the transverse processes of C7-T11 to the rib below and help raise the ribs?", "Levatores costarum", "They lie at the back, beside the vertebral column, and are supplied by the posterior rami.", ["levatores costarum", "levator costae", "levatores costae"])])

add("cvs", "Joints of the thoracic cage",
 "Imagine moving round the thoracic cage from the sternum to the vertebral column and sorting each joint by type.",
 [S("a", "Only one of the sternocostal joints is not synovial. Which one?", "The first (between the 1st costal cartilage and the manubrium)", "The first costal cartilage is joined straight to the manubrium by cartilage, giving stability. Sternocostal joints 2-7 are synovial.", ["first", "1st", "first sternocostal joint", "1st sternocostal joint", "first sternochondral joint", "the first"]),
  S("b", "What type of joint joins the bodies of the thoracic vertebrae (with the disc between them)?", "Secondary cartilaginous joint (symphysis)", "Symphyses have fibrocartilage between hyaline cartilage plates and lie in the midline.", ["secondary cartilaginous joint", "symphysis", "secondary cartilaginous", "symphyses"]),
  P("c", "Name two synovial joints of the thoracic cage", ["Costovertebral joints (heads of the ribs)", "Costotransverse joints", "Sternocostal joints of ribs 2-7", "Interchondral joints (between costal cartilages 6-9)"], 2, "These allow the small gliding movements that raise the ribs in breathing."),
  S("d", "What type of joint joins a rib to its costal cartilage (costochondral joint)?", "Primary cartilaginous joint (synchondrosis)", "The bone of the rib is continuous with its hyaline costal cartilage, with no movement.", ["primary cartilaginous joint", "synchondrosis", "primary cartilaginous"])])

add("resp", "Larynx: joints, spaces and the inlet",
 "Imagine looking down into the larynx from above, through the inlet.",
 [P("a", "Name the two pairs of synovial joints of the larynx", ["Cricothyroid joints", "Cricoarytenoid joints"], 2, "At the cricothyroid joints the thyroid cartilage tilts forward to tense the cords; at the cricoarytenoid joints the arytenoids glide and rotate to open and close the glottis."),
  S("b", "Name the gap between the two vestibular (false) folds", "Rima vestibuli", "It lies above the laryngeal ventricle and is wider than the rima glottidis below.", ["rima vestibuli", "rima vestibule"]),
  S("c", "Name the gap between the two vocal (true) folds", "Rima glottidis", "The narrowest part of the larynx in adults. Posterior cricoarytenoid is the only muscle that opens it.", ["rima glottidis", "glottis", "rima glottides"]),
  P("d", "Name two muscles that help close the laryngeal inlet when you swallow", ["Oblique arytenoid", "Aryepiglotticus", "Transverse arytenoid"], 2, "The oblique arytenoids continue into the aryepiglottic folds as aryepiglotticus and pull them together like a purse string. Thyroepiglotticus widens the inlet."),
  P("e", "Name the two structures that pierce the thyrohyoid membrane", ["Internal laryngeal nerve", "Superior laryngeal artery (and vein)"], 2, "The internal laryngeal nerve (from the superior laryngeal branch of the vagus) carries sensation from the larynx above the vocal folds. The superior laryngeal artery comes from the superior thyroid artery.")])
