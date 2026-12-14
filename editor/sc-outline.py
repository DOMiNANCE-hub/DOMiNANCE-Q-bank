#!/usr/bin/env python3
"""Gross steeplechase stations from the lecturers' 2026/27 virtual practical outlines
(Anatomy practical sessions 3, 4, 6 and 13 = Virtual Gross 1, 2, 3 and 7).
Each image is one specimen cut from the outline with the lecturers' own labels (i, ii, ...).
Only labels we could identify with confidence are asked; the rest are left out.
Imported by editor/sc-gross.py (stations, set gset-2) and editor/sc-mcq-opts.py (OPTS).
Rebuild images: python3 editor/sc-outline.py /path/to/cuts   (folder of vg1-A.jpg ... cut from 220-dpi page renders)"""
import os, sys
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

def S(k, a, x, acc=()): return {"k": k, "text": a, "type": "short", "answer": x[0], "accept": list(acc), "explain": x[1], "marks": 1}
def T(k, a, x, acc=()): return dict(S(k, a, x, acc), nomcq=True)  # theory part: typed or shown, not a 5-option MCQ
def P(k, a, pts, need, ex): return {"k": k, "text": a, "type": "points", "points": pts, "need": need, "marks": need, "answer": "; ".join(pts), "explain": ex}
def L(lab): return "Identify the structure labelled %s" % lab

VG = {"vg1": "Virtual Gross 1 (Practical 3: mediastinum and pericardium)", "vg2": "Virtual Gross 2 (Practical 4: the heart)",
      "vg3": "Virtual Gross 3 (Practical 6: vessels of the head, neck and upper limb)", "vg7": "Virtual Gross 7 (Practical 13: trachea, pleura and lungs)"}

# (station id, cut key, system, spec, name, questions)
ST = [
 # ---------- Virtual Gross 1: mediastinum and pericardium ----------
 ("OL01", "vg1-A", "thorax", "cadaver", "Superior mediastinum", [
   S("i", "The bracket i marks the space between the two dashed lines. Name this part of the mediastinum", ("Superior mediastinum", "The bracket spans the region containing the aortic arch and its branches. The upper boundary is the superior thoracic aperture and the lower boundary is the transverse thoracic plane through the sternal angle and T4/T5 disc. This is the superior mediastinum."), ["superior mediastinum", "superior part of the mediastinum"]),
   T("b", "At what vertebral level does the plane of the lower dashed line meet the back?", ("Lower border of T4 (the T4/T5 disc)", "The plane runs from the sternal angle (2nd costal cartilage) back to the disc between T4 and T5. It divides the mediastinum into superior and inferior parts."), ["t4/t5", "t4 t5", "t4-t5", "t4 and t5", "lower border of t4", "t4/5", "disc between t4 and t5", "intervertebral disc between t4 and t5"]),
   P("c", "List four structures found at the level of the lower dashed line (transverse thoracic plane)", ["Beginning and end of the arch of the aorta", "Bifurcation of the trachea", "Azygos vein arching into the SVC", "Ligamentum arteriosum, with the left recurrent laryngeal nerve hooking the arch", "Bifurcation of the pulmonary trunk", "Thoracic duct crossing from right to left", "Deep cardiac plexus"], 4, "A handy list for 'what does the sternal angle plane pass through': the arch of the aorta starts and ends here, the trachea divides, the azygos arches into the SVC, and the thoracic duct crosses to the left.")]),
 ("OL02", "vg1-B", "thorax", "cadaver", "Brachiocephalic veins and SVC", [
   S("i", L("i"), ("Right brachiocephalic vein", "Formed behind the right sternoclavicular joint by the right internal jugular and right subclavian veins. It runs almost straight down."), ["right brachiocephalic vein", "right brachiocephalic", "right innominate vein"]),
   S("ii", L("ii"), ("Left brachiocephalic vein", "Formed behind the left sternoclavicular joint. It crosses obliquely to the right, behind the manubrium and in front of the arch branches, to join its partner."), ["left brachiocephalic vein", "left brachiocephalic", "left innominate vein"]),
   S("iii", L("iii"), ("Superior vena cava", "The two brachiocephalic veins join behind the right 1st costal cartilage to form the SVC, which drains into the right atrium. It receives the azygos vein just before entering the pericardium."), ["superior vena cava", "svc"]),
   T("d", "Which of i and ii is longer, and why?", ("The left brachiocephalic vein (ii), because it has to cross the midline", "The left vein is about 6 cm long and crosses from the left side to the right, where the SVC lies; the right vein is only about 2.5 cm and nearly vertical."), ["left brachiocephalic vein crosses the midline", "ii crosses the midline", "left because it crosses the midline", "left brachiocephalic vein because it crosses the midline"])]),
 ("OL03", "vg1-C", "thorax", "cadaver", "Thoracic duct", [
   S("iv", L("iv"), ("Thoracic duct", "A thin, beaded (valved) channel climbing on the left side of the oesophagus, behind the left common carotid. It carries lymph from everything below the diaphragm and the left upper body."), ["thoracic duct"]),
   T("b", "Where does it end?", ("At the junction of the left internal jugular and left subclavian veins (left venous angle)", "It arches laterally at the level of C7 and opens into the left venous angle. A tear (e.g. in neck surgery) causes chylothorax or a chyle leak."), ["left venous angle", "junction of left internal jugular and left subclavian veins", "left subclavian vein", "left brachiocephalic vein", "junction of the left subclavian and internal jugular veins"])]),
 ("OL04", "vg1-D", "thorax", "cadaver", "Superior mediastinum: arch and its branches", [
   S("vi", L("vi"), ("Trachea", "The midline tube with C-shaped cartilage rings, in front of the oesophagus."), ["trachea"]),
   S("vii", L("vii"), ("Brachiocephalic trunk", "The first and largest branch of the arch. It runs up to the right and divides behind the right sternoclavicular joint into the right common carotid and right subclavian arteries."), ["brachiocephalic trunk", "brachiocephalic artery", "innominate artery"]),
   S("viii", L("viii"), ("Right vagus nerve", "It comes down from the carotid sheath, crosses in front of the right subclavian artery (giving the right recurrent laryngeal nerve, which hooks under that artery) and runs down on the right side of the trachea."), ["right vagus nerve", "right vagus", "vagus nerve", "vagus"]),
   S("ix", L("ix"), ("Left common carotid artery", "The second branch of the arch. Unlike the right one, it begins in the thorax, so it has a thoracic and a cervical part."), ["left common carotid artery", "left common carotid", "common carotid artery"]),
   S("xi", L("xi"), ("Left subclavian artery", "The third branch of the arch, lying behind and lateral to the left common carotid."), ["left subclavian artery", "left subclavian", "subclavian artery"]),
   S("xii", L("xii"), ("Left vagus nerve", "It descends across the left side of the arch of the aorta, behind the phrenic nerve, and gives off the left recurrent laryngeal nerve below the arch."), ["left vagus nerve", "left vagus", "vagus nerve", "vagus"]),
   S("xiii", L("xiii"), ("Arch of the aorta", "It begins and ends at the level of the sternal angle, arching over the root of the left lung and giving the three branches seen here."), ["arch of aorta", "arch of the aorta", "aortic arch"]),
   S("xiv", L("xiv"), ("Left recurrent laryngeal nerve", "The branch of the left vagus that hooks under the arch, behind the ligamentum arteriosum, and climbs back up in the groove between the trachea and oesophagus. An aortic aneurysm or a tumour here can cause hoarseness."), ["left recurrent laryngeal nerve", "recurrent laryngeal nerve", "left recurrent laryngeal"]),
   S("xv", L("xv"), ("Left phrenic nerve", "It runs down more laterally and in front, across the arch, then over the pericardium in front of the lung root to the diaphragm. The vagus passes behind the lung root; the phrenic passes in front."), ["left phrenic nerve", "phrenic nerve", "left phrenic"])]),
 ("OL05", "vg1-E", "thorax", "cadaver", "Internal thoracic vessels", [
   S("i", "Labels i and ii mark a pair of vessels running down behind the costal cartilages, about a finger's breadth from the sternum. Name them", ("Internal thoracic (internal mammary) artery and vein", "They run down on the inner surface of the anterior chest wall, behind the costal cartilages and in front of transversus thoracis. The artery is often used as a coronary bypass graft."), ["internal thoracic artery and vein", "internal thoracic vessels", "internal mammary vessels", "internal mammary artery and vein", "internal thoracic artery", "internal thoracic vein", "internal mammary artery"]),
   T("b", "The artery is a branch of which vessel?", ("First part of the subclavian artery", "It arises from the first part of the subclavian artery, medial to scalenus anterior."), ["subclavian artery", "first part of the subclavian artery", "1st part of subclavian artery", "subclavian"]),
   P("c", "Name its two terminal branches", ["Superior epigastric artery", "Musculophrenic artery"], 2, "It divides in the 6th intercostal space. The superior epigastric enters the rectus sheath and joins the inferior epigastric; the musculophrenic follows the costal margin.")]),
 ("OL06", "vg1-G", "thorax", "cadaver", "Middle mediastinum: pericardium opened", [
   S("i", L("i"), ("Pericardium (cut and turned back)", "The pericardial sac has been opened and reflected to show the heart. The cut edge shows the tough fibrous pericardium lined by the parietal serous layer."), ["pericardium", "fibrous pericardium", "pericardial sac", "parietal pericardium", "reflected pericardium", "cut pericardium"]),
   S("iii", L("iii"), ("Right atrium", "It forms the right border of the heart, between the SVC above and the IVC below."), ["right atrium"]),
   S("iv", L("iv"), ("Left phrenic nerve", "It runs down on the pericardium in front of the root of the left lung, to supply the diaphragm (C3, C4, C5). It also carries pain fibres from the pericardium, so pericarditis can cause shoulder-tip pain."), ["left phrenic nerve", "phrenic nerve", "left phrenic"]),
   S("v", L("v"), ("Right ventricle", "Most of the anterior (sternocostal) surface of the heart is right ventricle, covered here by epicardial fat."), ["right ventricle"])]),
 ("OL07", "vg1-H", "thorax", "cadaver", "Posterior mediastinum", [
   S("i", L("i"), ("Azygos vein", "It climbs on the right side of the vertebral bodies, collecting the right posterior intercostal veins, and arches forward over the right lung root into the SVC."), ["azygos vein", "azygos", "vena azygos"]),
   S("ii", L("ii"), ("Oesophagus", "The muscular tube behind the heart, covered here by the nerve plexus formed by the vagi."), ["oesophagus", "esophagus", "thoracic oesophagus"]),
   S("iii", L("iii"), ("Oesophageal plexus (from the vagus nerves)", "The two vagi spread out on the oesophagus as a plexus, then regroup as the anterior and posterior vagal trunks that pass through the oesophageal hiatus."), ["oesophageal plexus", "esophageal plexus", "vagus nerve", "vagal plexus", "vagus nerves", "oesophageal nerve plexus"]),
   S("iv", L("iv"), ("Descending thoracic aorta", "It runs down on the left side of the vertebral bodies, behind the oesophagus, and leaves the thorax behind the median arcuate ligament at T12."), ["descending thoracic aorta", "descending aorta", "thoracic aorta"])]),
 ("OL08", "vg1-J", "thorax", "cadaver", "Posterior mediastinum: left side", [
   S("ix", L("ix"), ("Sympathetic trunk", "A chain of ganglia running down over the heads of the ribs, outside the mediastinal pleura."), ["sympathetic trunk", "sympathetic chain", "thoracic sympathetic trunk"]),
   S("x", L("x"), ("Posterior intercostal vein", "It runs in the intercostal space with its artery and nerve (vein, artery, nerve from above down, in the costal groove)."), ["posterior intercostal vein", "intercostal vein"]),
   S("xii", L("xii"), ("Greater splanchnic nerve", "Fibres from the T5–T9 sympathetic ganglia run down and medially over the vertebral bodies, pierce the crus of the diaphragm and end in the coeliac ganglion."), ["greater splanchnic nerve", "greater splanchnic"]),
   T("d", "Which vein drains the lower spaces between the ribs on the left, crossing behind the aorta to join the azygos?", ("Hemiazygos vein", "The hemiazygos drains the lower left spaces and crosses at about T9; the accessory hemiazygos drains the upper left spaces (4th–8th) and crosses at about T8."), ["hemiazygos vein", "hemiazygos"])]),
 ("OL09", "vg1-L", "thorax", "cadaver", "Layers of the pericardium", [
   S("i", L("i"), ("Parietal pericardium (fibrous pericardium lined by the parietal serous layer)", "The outer sac, cut open here. The tough fibrous layer blends with the great vessels above and the central tendon of the diaphragm below; the parietal serous layer lines it."), ["parietal pericardium", "fibrous pericardium", "parietal layer of serous pericardium", "parietal serous pericardium", "pericardial sac"]),
   S("ii", L("ii"), ("Visceral pericardium (epicardium)", "The serous layer stuck to the surface of the heart. It reflects at the roots of the great vessels to become the parietal layer."), ["visceral pericardium", "epicardium", "visceral layer of serous pericardium", "visceral serous pericardium"]),
   T("c", "What lies in the space between i and ii?", ("A thin film of serous (pericardial) fluid", "The pericardial cavity is a potential space holding about 20–50 mL of fluid, which lets the heart glide as it beats."), ["pericardial fluid", "serous fluid", "serous pericardial fluid"]),
   T("d", "After a stab wound, blood fills this space and the heart can no longer fill. Name the condition", ("Cardiac tamponade", "Fluid in the tight fibrous sac squeezes the heart: low blood pressure, raised neck veins and muffled heart sounds (Beck's triad). It is drained by pericardiocentesis, for example from below the xiphoid (Larrey's point)."), ["cardiac tamponade", "tamponade", "pericardial tamponade"])]),
 ("OL10", "vg1-N", "thorax", "cadaver", "Transverse pericardial sinus", [
   S("a", "The gloved finger has been passed behind the great arteries, inside the pericardium. Name the space it is in", ("Transverse pericardial sinus", "The transverse sinus is a passage above the heart, behind the ascending aorta and pulmonary trunk and in front of the SVC, left atrium and pulmonary veins."), ["transverse sinus", "transverse pericardial sinus", "transverse sinus of pericardium"]),
   T("b", "Which two vessels lie in front of the finger?", ("Ascending aorta and pulmonary trunk", "The arterial outflow vessels lie in front; the venous structures (SVC, pulmonary veins, left atrium) lie behind."), ["ascending aorta and pulmonary trunk", "aorta and pulmonary trunk", "pulmonary trunk and aorta", "pulmonary trunk and ascending aorta"]),
   T("c", "State its surgical importance", ("A surgeon passes a clamp or tape through it to stop flow in the aorta and pulmonary trunk during heart surgery (e.g. bypass)", "Because only the great arteries lie in front of it, passing a finger or ligature through the sinus isolates them for clamping."), ["clamp the aorta and pulmonary trunk", "ligature around the aorta and pulmonary trunk", "to clamp the great arteries", "clamping during cardiac surgery", "cardiac surgery"])]),
 ("OL11", "vg1-O", "thorax", "cadaver", "Oblique pericardial sinus", [
   S("a", "The hand has been slipped up behind the heart from below. Name the space it is in", ("Oblique pericardial sinus", "The oblique sinus is a blind recess behind the heart, bounded by the reflections of the pericardium around the pulmonary veins and IVC."), ["oblique sinus", "oblique pericardial sinus", "oblique sinus of pericardium"]),
   T("b", "Which heart chamber lies in front of it?", ("Left atrium", "The left atrium forms the front wall of the oblique sinus; the fibrous pericardium and, behind it, the oesophagus form the back wall."), ["left atrium"]),
   T("c", "Which organ lies just behind the pericardium here?", ("Oesophagus", "That is why an enlarged left atrium (e.g. in mitral stenosis) can press on the oesophagus and cause difficulty swallowing, and why a probe in the oesophagus gives good views of the heart."), ["oesophagus", "esophagus"])]),
 # ---------- Virtual Gross 2: the heart ----------
 ("OL12", "vg2-A", "thorax", "cadaver", "Heart: surfaces and borders (front)", [
   S("i", L("i"), ("Sternocostal (anterior) surface", "The front surface, facing the sternum and costal cartilages. It is formed mostly by the right ventricle."), ["sternocostal surface", "anterior surface"]),
   S("ii", L("ii"), ("Right border", "Formed by the right atrium, between the SVC and IVC."), ["right border", "right margin"]),
   S("iii", L("iii"), ("Inferior (acute) border", "Formed mainly by the right ventricle, with a little of the left ventricle near the apex."), ["inferior border", "acute border", "acute margin", "inferior margin"]),
   S("iv", L("iv"), ("Left (obtuse) border", "Formed mainly by the left ventricle, with the left auricle at the top."), ["left border", "obtuse border", "obtuse margin", "left margin"]),
   S("v", L("v"), ("Apex of the heart", "The tip of the left ventricle, pointing down, forward and to the left."), ["apex", "apex of the heart", "cardiac apex"]),
   T("f", "What is the surface landmark for the apex?", ("Left 5th intercostal space in the midclavicular line (about 9 cm from the midline)", "This is where the apex beat is felt. A displaced apex beat suggests an enlarged heart."), ["left 5th intercostal space midclavicular line", "left fifth intercostal space midclavicular line", "5th left intercostal space midclavicular line"])]),
 ("OL13", "vg2-B", "thorax", "cadaver", "Heart: surfaces (back and below)", [
   S("vi", L("vi"), ("Diaphragmatic (inferior) surface", "The flat surface resting on the central tendon of the diaphragm, formed mainly by the left ventricle."), ["diaphragmatic surface", "inferior surface"]),
   S("viii", L("viii"), ("Base of the heart (posterior surface)", "The back of the heart, formed mainly by the left atrium, where the pulmonary veins enter."), ["base", "base of the heart", "posterior surface"]),
   T("c", "Which chamber forms most of the base?", ("Left atrium", "The base is formed mainly by the left atrium, with a small part of the right atrium."), ["left atrium"])]),
 ("OL14", "vg2-C", "thorax", "cadaver", "Heart: sulci", [
   S("i", L("i"), ("Coronary (atrioventricular) sulcus", "The groove encircling the heart between the atria and the ventricles. It carries the right coronary artery, the circumflex artery and the coronary sinus."), ["coronary sulcus", "atrioventricular groove", "atrioventricular sulcus", "coronary groove", "av groove"]),
   S("ii", L("ii"), ("Anterior interventricular sulcus", "The groove between the two ventricles on the front of the heart."), ["anterior interventricular sulcus", "anterior interventricular groove", "interventricular sulcus", "interventricular groove"]),
   T("c", "Which artery runs in the groove labelled ii?", ("Anterior interventricular artery (left anterior descending, LAD)", "The LAD, a branch of the left coronary artery, runs in it with the great cardiac vein."), ["anterior interventricular artery", "lad", "left anterior descending artery", "left anterior descending"])]),
 ("OL15", "vg2-D", "thorax", "cadaver", "Heart: anterior view", [
   S("i", L("i"), ("Superior vena cava", "It enters the top of the right atrium, to the right of the ascending aorta."), ["superior vena cava", "svc"]),
   S("ii", L("ii"), ("Right auricle", "The ear-shaped pouch of the right atrium, overlapping the root of the ascending aorta."), ["right auricle", "right atrial appendage", "auricle"]),
   S("iii", L("iii"), ("Right atrium", "It forms the right border of the heart."), ["right atrium"]),
   S("v", L("v"), ("Ascending aorta", "It leaves the left ventricle and runs up to the right, behind the pulmonary trunk at first."), ["ascending aorta", "aorta"]),
   S("vi", L("vi"), ("Pulmonary trunk", "It leaves the right ventricle and runs up to the left, in front of the aorta, then divides under the arch."), ["pulmonary trunk", "pulmonary artery"]),
   S("vii", L("vii"), ("Left ventricle", "It forms the left border and the apex of the heart."), ["left ventricle"]),
   S("viii", L("viii"), ("Apex of the heart", "The tip of the left ventricle."), ["apex", "apex of the heart"])]),
 ("OL16", "vg2-E", "thorax", "cadaver", "Heart: posterior view", [
   S("xi", L("xi"), ("Left atrium", "It forms most of the base (posterior surface) of the heart and receives the four pulmonary veins."), ["left atrium"]),
   S("xii", L("xii"), ("Inferior vena cava (cut)", "The cut IVC, with clotted blood, entering the lower part of the right atrium on the back of the heart."), ["inferior vena cava", "ivc", "opening of ivc"])]),
 ("OL17", "vg2-F", "thorax", "cadaver", "Right atrium opened", [
   S("i", L("i"), ("Crista terminalis", "The smooth muscular ridge separating the smooth sinus venarum behind from the rough pectinate part in front. It matches the sulcus terminalis outside, and the SA node lies at its top."), ["crista terminalis", "terminal crest"]),
   S("ii", L("ii"), ("Fossa ovalis", "An oval hollow on the interatrial septum: the remnant of the foramen ovale. Its raised rim is the limbus (annulus ovalis)."), ["fossa ovalis", "fossa ovale"]),
   S("iii", L("iii"), ("Musculi pectinati (pectinate muscles)", "Comb-like muscle ridges in the auricle and the front wall of the right atrium."), ["musculi pectinati", "pectinate muscles", "pectinate muscle"]),
   S("iv", L("iv"), ("Opening of the IVC (with its valve)", "The IVC opens into the lower part of the atrium, guarded by the rudimentary Eustachian valve, which in the fetus directed blood towards the foramen ovale."), ["opening of the inferior vena cava", "opening of ivc", "inferior vena cava", "ivc", "valve of the ivc", "eustachian valve", "valve of the inferior vena cava"]),
   S("v", L("v"), ("Opening of the coronary sinus (with its valve)", "Between the IVC opening and the tricuspid orifice, guarded by the thin Thebesian valve."), ["opening of the coronary sinus", "coronary sinus", "valve of the coronary sinus", "thebesian valve", "coronary sinus opening"]),
   S("f", "The AV node lies in a small triangle in the floor of this chamber, between structure v, the tricuspid ring and the tendon of Todaro. Name the triangle", ("Koch's triangle", "Its three sides are the opening of the coronary sinus (v) at the base, the attachment of the septal cusp of the tricuspid valve in front, and the tendon of Todaro behind. The AV node sits at its apex, so surgeons avoid this area."), ["koch's triangle", "kochs triangle", "triangle of koch", "koch triangle"])]),
 ("OL18", "vg2-G", "thorax", "cadaver", "Right ventricle opened", [
   S("vi", L("vi"), ("Anterior cusp of the tricuspid valve", "The largest cusp of the right atrioventricular (tricuspid) valve."), ["anterior cusp of tricuspid valve", "tricuspid valve", "anterior cusp", "cusp of tricuspid valve", "right atrioventricular valve"]),
   S("vii", L("vii"), ("Chordae tendineae", "Tendinous cords tying the valve cusps to the papillary muscles, so the cusps cannot flip back into the atrium."), ["chordae tendineae", "tendinous cords", "chorda tendinea"]),
   S("x", L("x"), ("Trabeculae carneae", "The rough muscular ridges lining the inside of the ventricle."), ["trabeculae carneae", "trabecula carnea"]),
   S("xi", L("xi"), ("Anterior papillary muscle", "The largest papillary muscle of the right ventricle. The moderator band runs to its base."), ["anterior papillary muscle", "papillary muscle"]),
   T("e", "Which part of the conducting system runs in the moderator band (septomarginal trabecula)?", ("Right bundle branch", "The moderator band carries the right bundle branch from the septum to the anterior papillary muscle, so that muscle contracts in time."), ["right bundle branch", "right branch of the av bundle", "right bundle"])]),
 ("OL19", "vg2-H", "thorax", "cadaver", "Left ventricle opened", [
   S("a", "Which chamber of the heart has been opened here?", ("Left ventricle", "A very thick wall (about three times the right ventricle) and two big papillary muscles mark the left ventricle."), ["left ventricle"]),
   S("xii", L("xii"), ("Papillary muscle", "The left ventricle has two large papillary muscles (anterior and posterior) holding the mitral valve cusps through chordae tendineae."), ["papillary muscle", "anterior papillary muscle", "posterior papillary muscle"]),
   S("xiv", L("xiv"), ("Trabeculae carneae", "Muscular ridges on the inner wall; in the left ventricle they are fine and dense, especially near the apex."), ["trabeculae carneae", "trabecula carnea"]),
   S("m", "Just below the aortic valve cusps, the top of the wall between the two ventricles is thin and fibrous, not muscular. Name this part of the septum", ("Membranous part of the interventricular septum", "Most of the septum is thick muscle, but its small upper part, just under the right and posterior aortic cusps, is a thin fibrous membrane. It develops last, from the endocardial cushions and the conus ridges, which is why most ventricular septal defects (VSDs) are found here."), ["membranous part of the interventricular septum", "membranous part", "membranous septum", "membranous interventricular septum", "pars membranacea"])]),
 ("OL20", "vg2-K", "thorax", "model", "Great vessels and the conus arteriosus", [
   S("i", L("i"), ("Brachiocephalic trunk", "The first branch of the arch of the aorta."), ["brachiocephalic trunk", "brachiocephalic artery", "innominate artery"]),
   S("ii", L("ii"), ("Left subclavian artery", "The last branch of the arch."), ["left subclavian artery", "left subclavian", "subclavian artery"]),
   S("iii", L("iii"), ("Ligamentum arteriosum", "The fibrous remnant of the ductus arteriosus, joining the left pulmonary artery to the underside of the arch."), ["ligamentum arteriosum"]),
   S("iv", L("iv"), ("Left pulmonary artery", "Shorter than the right one; it passes in front of the descending aorta to the left lung."), ["left pulmonary artery"]),
   S("v", L("v"), ("Pulmonary trunk", "It leaves the right ventricle and divides under the arch into right and left pulmonary arteries."), ["pulmonary trunk"]),
   S("vi", L("vi"), ("Conus arteriosus (infundibulum)", "The smooth-walled outflow part of the right ventricle leading to the pulmonary valve."), ["conus arteriosus", "infundibulum"]),
   T("g", "Which nerve hooks under structure iii?", ("Left recurrent laryngeal nerve", "It hooks under the arch just behind the ligamentum arteriosum."), ["left recurrent laryngeal nerve", "recurrent laryngeal nerve"])]),
 ("OL21", "vg2-M", "thorax", "cadaver", "Coronary arteries", [
   S("i", L("i"), ("Right coronary artery", "It arises from the right (anterior) aortic sinus and runs in the coronary sulcus to the right."), ["right coronary artery", "rca"]),
   S("ii", L("ii"), ("Left coronary artery", "It arises from the left (posterior) aortic sinus and passes behind the pulmonary trunk before dividing."), ["left coronary artery", "left main coronary artery", "lca"]),
   S("iii", L("iii"), ("Circumflex artery", "It runs to the left in the coronary sulcus, round the left border to the back of the heart."), ["circumflex artery", "circumflex", "left circumflex artery"]),
   S("iv", L("iv"), ("Anterior interventricular artery (LAD)", "It runs down the anterior interventricular sulcus to the apex. Its blockage is the commonest cause of a large heart attack."), ["anterior interventricular artery", "left anterior descending artery", "lad", "left anterior descending"]),
   S("v", L("v"), ("Diagonal branch", "A lateral (diagonal) branch from the LAD to the front of the left ventricle."), ["diagonal artery", "diagonal branch", "diagonal", "lateral branch"]),
   P("f", "Name two vessels used as grafts when the arteries labelled here are blocked and need a bypass", ["Internal thoracic (mammary) artery", "Great saphenous vein", "Radial artery"], 2, "The left internal thoracic artery to the LAD lasts longest; segments of great saphenous vein are also used.")]),
 # ---------- Virtual Gross 3: vessels of the head, neck and upper limb ----------
 ("OL22", "vg3-A", "hn", "cadaver", "Carotid sheath contents", [
   S("i", L("i"), ("Left common carotid artery", "The medial vessel in the carotid sheath. The left one begins in the thorax from the arch; the right one from the brachiocephalic trunk."), ["left common carotid artery", "common carotid artery", "left common carotid", "common carotid"]),
   S("ii", L("ii"), ("Vagus nerve", "It lies between and behind the artery and the vein in the carotid sheath."), ["vagus nerve", "left vagus nerve", "vagus"]),
   S("iii", L("iii"), ("Internal jugular vein", "The lateral, larger and thinner-walled vessel in the carotid sheath."), ["internal jugular vein", "left internal jugular vein", "ijv"]),
   T("d", "At what level does vessel i divide?", ("Upper border of the thyroid cartilage (C3/C4)", "It divides into internal and external carotid arteries; the carotid sinus and carotid body lie at the division."), ["upper border of thyroid cartilage", "c3/c4", "c4", "c3 c4", "upper border of the thyroid cartilage"])]),
 ("OL23", "vg3-B", "hn", "cadaver", "Carotid bifurcation", [
   S("i", L("i"), ("Internal carotid artery", "The posterior branch, which gives no branches in the neck. It enters the carotid canal to supply the brain and eye."), ["internal carotid artery", "internal carotid"]),
   S("ii", L("ii"), ("External carotid artery", "The anterior branch, which gives many branches in the neck (Some Anatomists Like Freaking Out Poor Medical Students)."), ["external carotid artery", "external carotid"]),
   T("c", "Name the dilatation at the beginning of i, and its function", ("Carotid sinus: a baroreceptor that senses blood pressure", "Stretch receptors in the sinus wall detect changes in arterial pressure. Afferents travel in the carotid sinus branch of the glossopharyngeal nerve. The nearby carotid body responds to low arterial oxygen, raised carbon dioxide and reduced pH."), ["carotid sinus baroreceptor", "carotid sinus detects changes in blood pressure", "carotid sinus senses blood pressure", "carotid sinus pressure receptor"])]),
 ("OL24", "vg3-D", "hn", "cadaver", "Subclavian artery", [
   S("i", L("i"), ("Subclavian artery", "It arches over the first rib and becomes the axillary artery at the outer border of the first rib."), ["subclavian artery", "third part of subclavian artery", "right subclavian artery"]),
   T("b", "Which muscle divides it into three parts?", ("Scalenus anterior", "The anterior scalene separates the subclavian vein in front from the artery behind. The three parts of the artery lie medial to, posterior to and lateral to the muscle. The origins of its branches vary."), ["scalenus anterior", "anterior scalene", "scalene anterior", "anterior scalene muscle"]),
   T("c", "Which trunk usually arises from the second part of the right subclavian artery?", ("Costocervical trunk", "The costocervical trunk usually arises from the second part on the right and the first part on the left. It divides into the deep cervical and supreme intercostal arteries."), ["costocervical trunk"])]),
 ("OL25", "vg3-E", "hn", "cadaver", "Root of the neck: veins", [
   S("i", L("i"), ("Right subclavian vein", "The continuation of the axillary vein from the outer border of the first rib. It lies in front of scalenus anterior, unlike the artery."), ["right subclavian vein", "subclavian vein"]),
   T("b", "Which vein joins i to form the brachiocephalic vein?", ("Internal jugular vein", "They join behind the sternoclavicular joint (the venous angle). The external jugular drains into the subclavian vein."), ["internal jugular vein", "internal jugular", "ijv"])]),
 # ---------- Virtual Gross 7: trachea, pleura and lungs ----------
 ("OL26", "vg7-A", "thorax", "cadaver", "Trachea and main bronchi", [
   S("ii", L("ii"), ("Tracheal bifurcation (carina)", "The trachea divides into right and left main bronchi. Inside, the keel-shaped ridge at the division is the carina."), ["carina", "tracheal bifurcation", "bifurcation of trachea", "bifurcation of the trachea"]),
   S("iv", L("iv"), ("Trachea", "The tube with C-shaped cartilage rings, open behind, where trachealis muscle closes the gap."), ["trachea"]),
   S("v", L("v"), ("Left main (primary) bronchus", "Longer, narrower and more horizontal than the right; it passes under the arch of the aorta."), ["left main bronchus", "left primary bronchus", "left principal bronchus", "left bronchus"]),
   T("d", "At what vertebral level does tube iv divide at ii?", ("T4/T5 (level of the sternal angle)", "In life it moves a little lower (to about T6) on deep breathing in."), ["t4/t5", "t4 t5", "t4-t5", "t4/5", "sternal angle", "t4 and t5"]),
   T("e", "Why does an inhaled peanut usually go to the right side rather than into v?", ("The right main bronchus is wider, shorter and more vertical than the left", "The right main bronchus continues almost straight down from the trachea. The carina is also very sensitive and sets off coughing when touched."), ["wider shorter and more vertical", "it is wider and more vertical", "more vertical", "wider", "shorter wider more vertical"])]),
 ("OL27", "vg7-C", "thorax", "model", "Parietal pleura: cervical part", [
   S("i", L("i"), ("Cervical pleura (cupula)", "The dome of parietal pleura rising above the first rib into the root of the neck, about 2–3 cm above the medial third of the clavicle."), ["cervical pleura", "cupula", "cupola", "pleural cupula", "dome of pleura"]),
   T("b", "Which membrane strengthens it from above?", ("Suprapleural membrane (Sibson's fascia)", "A thickening of the endothoracic fascia attached to the inner border of the first rib and the transverse process of C7."), ["suprapleural membrane", "sibson's fascia", "sibsons fascia", "sibson fascia"]),
   T("c", "Why can a stab wound just above the clavicle cause a pneumothorax?", ("The cervical pleura and lung apex rise above the clavicle into the neck", "Because the cupula projects into the root of the neck, a needle or knife there can enter the pleural cavity."), ["the pleura rises above the clavicle", "cupula is above the clavicle", "apex of lung is in the neck", "pleura extends into the neck"])]),
 ("OL28", "vg7-D", "thorax", "model", "Costodiaphragmatic recess", [
   S("iv", L("iv"), ("Costodiaphragmatic recess", "The deep gutter where costal pleura meets diaphragmatic pleura, below the lower edge of the lung. The lung only moves into it on deep breathing in."), ["costodiaphragmatic recess", "costophrenic recess", "costophrenic angle", "costodiaphragmatic angle"]),
   T("b", "State its clinical importance", ("Fluid (pleural effusion) collects here first, and it is the site for a pleural tap", "On an erect chest X-ray an effusion first blunts the costophrenic angle. A pleural tap is done here, through the lower intercostal space in the midaxillary line, keeping above the rib below to avoid the vessels and nerve."), ["pleural effusion collects here", "site of pleural tap", "fluid collects here", "thoracocentesis", "pleural tap"])]),
 ("OL29", "vg7-E", "thorax", "cadaver", "Left lung: hilum", [
   S("a", "Is this the right or the left lung?", ("Left lung", "At the left hilum the pulmonary artery is the highest structure and there is a single main bronchus. The right lung has two bronchi at the hilum (the eparterial bronchus lies above the artery)."), ["left lung", "left"]),
   S("i", L("i"), ("Left pulmonary artery", "The highest structure at the left hilum."), ["left pulmonary artery", "pulmonary artery"]),
   S("ii", L("ii"), ("Left main bronchus", "It lies behind and below the artery; its wall contains cartilage."), ["left main bronchus", "main bronchus", "left principal bronchus", "bronchus", "left primary bronchus"]),
   S("iii", L("iii"), ("Pulmonary veins", "The two pulmonary veins are the lowest and most anterior structures at the hilum."), ["pulmonary veins", "pulmonary vein", "inferior pulmonary vein", "superior pulmonary vein"])]),
 ("OL30", "vg7-F", "thorax", "cadaver", "Right lung: hilum", [
   S("iii", L("iii"), ("Bronchi (eparterial and hyparterial)", "The right lung shows two bronchi at the hilum: the superior lobe (eparterial) bronchus above the pulmonary artery, and the intermediate bronchus below it. Use RALS: Right lung, Artery Anterior to the bronchus; Left lung, artery Superior."), ["bronchi", "bronchus", "eparterial bronchus", "right main bronchus", "eparterial and hyparterial bronchi"]),
   S("i", L("i"), ("Right pulmonary artery (branches)", "The artery lies in front of the main bronchus and below the eparterial bronchus."), ["right pulmonary artery", "pulmonary artery", "branches of pulmonary artery"]),
   S("ii", L("ii"), ("Pulmonary veins", "The lowest and most anterior vessels at the hilum."), ["pulmonary veins", "pulmonary vein"]),
   T("d", "One of the tubes labelled iii arises above the artery at this hilum. What is it called?", ("Eparterial bronchus (the right superior lobe bronchus)", "It is the only lobar bronchus that lies above (epi-) the pulmonary artery, and it is found only on the right."), ["eparterial bronchus", "right superior lobe bronchus", "right upper lobe bronchus", "superior lobar bronchus", "eparterial"])]),
 ("OL31", "vg7-G", "thorax", "cadaver", "Lobes and fissures of the lungs", [
   S("i", L("i"), ("Superior (upper) lobe", "Present in both lungs."), ["superior lobe", "upper lobe"]),
   S("ii", L("ii"), ("Oblique fissure", "Present in both lungs, running from about T3 behind to the 6th costal cartilage in front."), ["oblique fissure"]),
   S("iii", L("iii"), ("Horizontal fissure", "Only in the right lung, along the 4th costal cartilage, separating the superior and middle lobes."), ["horizontal fissure", "transverse fissure"]),
   S("iv", L("iv"), ("Middle lobe (right lung)", "Only the right lung has a middle lobe; on the left its place is taken by the lingula."), ["middle lobe", "right middle lobe"]),
   S("v", L("v"), ("Inferior (lower) lobe", "Present in both lungs, below and behind the oblique fissure."), ["inferior lobe", "lower lobe"])]),
 ("OL32", "vg7-H", "thorax", "model", "Left lung: medial surface", [
   S("IV", L("IV"), ("Groove for the arch of the aorta", "The arch hooks over the root of the left lung and leaves a curved groove above the hilum."), ["groove for arch of aorta", "aortic arch groove", "groove for aortic arch", "arch of aorta", "groove for the arch of the aorta"]),
   S("VI", L("VI"), ("Groove for the descending aorta", "A long vertical groove behind the hilum and the pulmonary ligament."), ["groove for descending aorta", "descending aorta", "groove for the descending aorta", "groove for thoracic aorta"]),
   S("XI", L("XI"), ("Cardiac impression", "The deep hollow made by the heart, deeper on the left lung because the heart lies more to the left."), ["cardiac impression", "cardiac fossa"]),
   S("XII", L("XII"), ("Cardiac notch", "The notch in the anterior border of the left lung, below which lies the lingula."), ["cardiac notch"]),
   S("XIII", L("XIII"), ("Diaphragmatic surface (base)", "The concave base resting on the dome of the diaphragm."), ["diaphragmatic surface", "base", "base of lung", "base of the lung"])]),
 ("OL33", "vg7-I", "thorax", "model", "Right lung: medial surface", [
   S("X", L("X"), ("Groove for the arch of the azygos vein", "The azygos vein arches forward over the root of the right lung to join the SVC."), ["groove for azygos vein", "azygos groove", "groove for arch of azygos", "arch of azygos vein", "groove for the azygos vein", "azygos vein"]),
   S("VI", L("VI"), ("Cardiac impression", "Made by the right atrium; it is shallower than on the left lung."), ["cardiac impression"]),
   T("c", "Name one structure grooving the right lung but not the left", ("Superior vena cava (or azygos vein, or IVC)", "Right lung: SVC, azygos arch, IVC and oesophagus. Left lung: arch and descending aorta, left subclavian artery and left brachiocephalic vein."), ["superior vena cava", "svc", "azygos vein", "azygos", "inferior vena cava", "ivc"])]),
]


# ---------- 2026 HB virtual practical sessions 15 and 16: digestive system ----------
VG.update({"s15": "Practical session 15 (digestive system: mouth to anal canal)", "s16": "Practical session 16 (digestive system: abdominal walls and peritoneum)"})
ST += [
 ("OL34", "s16-IV", "abdpel", "cadaver", "Anterior abdominal wall: front view", [
   S("a", L("a"), ("External oblique", "The outermost of the three flat muscles of the side wall. Its fleshy fibres run downwards and forwards, the way your fingers point when your hands are in your front pockets."), ["external oblique", "external oblique muscle", "obliquus externus abdominis", "external abdominal oblique"]),
   S("b", L("b"), ("Aponeurosis of the external oblique", "In front, the external oblique turns into a flat sheet of tendon (an aponeurosis). It passes in front of rectus abdominis as part of the anterior rectus sheath, and its thick lower edge is the inguinal ligament."), ["aponeurosis of external oblique", "external oblique aponeurosis", "aponeurosis of the external oblique", "external oblique"]),
   S("c", L("c"), ("Rectus abdominis", "The long strap muscle on each side of the midline, seen here with the front of its sheath cut away. It runs from the pubic crest and symphysis up to the xiphoid process and the 5th–7th costal cartilages, and bends the trunk forwards."), ["rectus abdominis", "rectus abdominis muscle", "rectus"]),
   S("d", L("d"), ("Tendinous intersection", "A band of tendon crossing the muscle, usually three of them: at the xiphoid, at the umbilicus and halfway between. They are stuck to the front wall of the sheath, which gives the 'six-pack' look."), ["tendinous intersection", "tendinous intersections", "intersectio tendinea"]),
   S("e", L("e"), ("Umbilicus", "The navel lies in the linea alba at about the L3/L4 disc. Its skin is supplied by the T10 spinal nerve, which is why early appendix pain is felt around it."), ["umbilicus", "navel", "umbilical ring"]),
   T("f", "Which spinal nerve supplies the skin at e?", ("T10", "The T10 dermatome passes around the trunk at the level of the umbilicus. T7 supplies the skin over the xiphoid and L1 the skin over the pubis."), ["t10", "tenth thoracic", "10th thoracic nerve", "t10 nerve"])]),
 ("OL35", "s16-V", "abdpel", "cadaver", "Rectus sheath opened", [
   S("b", L("b"), ("Anterior layer of the rectus sheath", "On the intact side the muscle is still covered by the front wall of its sheath. Above the arcuate line this wall is made by the external oblique aponeurosis and the front half of the internal oblique aponeurosis."), ["anterior layer of rectus sheath", "anterior rectus sheath", "anterior wall of rectus sheath", "anterior lamina of rectus sheath", "rectus sheath"]),
   S("c", L("c"), ("Linea alba", "The white midline seam where the aponeuroses of both sides interlace, running from the xiphoid process to the pubic symphysis. It has few vessels, so a midline incision through it bleeds little."), ["linea alba"]),
   S("d", L("d"), ("Posterior layer of the rectus sheath", "With the muscle turned down, the back wall of the sheath is seen. Above the arcuate line it is made by the back half of the internal oblique aponeurosis and the transversus abdominis aponeurosis."), ["posterior layer of rectus sheath", "posterior rectus sheath", "posterior wall of rectus sheath", "posterior lamina of rectus sheath"]),
   S("e", L("e"), ("Inferior epigastric vessels", "A branch of the external iliac artery (with its vein) that enters the sheath at the arcuate line and climbs behind the muscle to join the superior epigastric. It marks the medial edge of the deep inguinal ring."), ["inferior epigastric vessels", "inferior epigastric artery", "inferior epigastric artery and vein", "inferior epigastric vein", "inferior epigastric"]),
   S("f", L("f"), ("Rectus abdominis (cut and turned down)", "The muscle has been cut across and folded down over the thigh to open the sheath."), ["rectus abdominis", "rectus abdominis muscle", "reflected rectus abdominis", "rectus"]),
   T("g", "Lower down, the back wall of the sheath ends in a curved free edge, below which the muscle lies straight on transversalis fascia. Name this edge", ("Arcuate line", "It lies about a third of the way from the umbilicus to the pubis. Below it all three aponeuroses pass in front of the muscle."), ["arcuate line", "linea semicircularis", "semicircular line", "arcuate line of douglas", "line of douglas"])]),
 ("OL36", "s16-VII", "abdpel", "cadaver", "Inguinal region (male)", [
   S("a", L("a"), ("Aponeurosis of the external oblique", "The tendon sheet of the external oblique covers the lower abdomen. Its rolled-under lower edge is the inguinal ligament, from the anterior superior iliac spine to the pubic tubercle."), ["aponeurosis of external oblique", "external oblique aponeurosis", "aponeurosis of the external oblique", "external oblique"]),
   S("b", L("b"), ("Superficial inguinal ring", "A triangular gap in the external oblique aponeurosis, just above and lateral to the pubic tubercle. It is the outer end of the inguinal canal."), ["superficial inguinal ring", "external inguinal ring", "superficial ring"]),
   S("c", L("c"), ("Spermatic cord", "The cord comes out through the superficial ring and runs down into the scrotum. It holds the ductus deferens, testicular artery, pampiniform plexus of veins, lymph vessels and nerves."), ["spermatic cord", "cord"]),
   T("d", "Which nerve leaves through b, lying on the cord, to supply the skin of the upper inner thigh and the front of the scrotum?", ("Ilioinguinal nerve", "It comes from L1, runs through the inguinal canal (outside the spermatic fascia) and comes out of the superficial ring. It can be caught in a hernia repair, causing numbness or pain."), ["ilioinguinal nerve", "ilioinguinal"])]),
 ("OL37", "s16-IX", "abdpel", "cadaver", "Posterior abdominal wall: muscles", [
   S("i", L("i"), ("Quadratus lumborum", "A flat four-sided muscle lateral to psoas. It runs from the iliac crest up to the 12th rib and the lumbar transverse processes, holds the 12th rib down when you breathe in and bends the trunk to the side."), ["quadratus lumborum", "quadratus lumborum muscle"]),
   S("ii", L("ii"), ("Iliacus", "It fills the iliac fossa, then joins psoas major as iliopsoas, which inserts into the lesser trochanter of the femur. It is the main flexor of the hip and is supplied by the femoral nerve."), ["iliacus", "iliacus muscle", "iliopsoas"]),
   S("iii", L("iii"), ("Diaphragm (posterior part)", "The upper part of the back wall is formed by the diaphragm, arching over the kidney and the upper ends of psoas and quadratus lumborum (under the medial and lateral arcuate ligaments)."), ["diaphragm", "diaphragm posterior part", "costal part of diaphragm", "lumbar part of diaphragm"]),
   S("v", L("v"), ("Psoas major", "The thick muscle beside the lumbar vertebrae, from the bodies and transverse processes of T12–L5 down to the lesser trochanter. The lumbar plexus forms inside it; a psoas abscess can track down to the groin."), ["psoas major", "psoas", "psoas major muscle"]),
   T("b", "Which nerve pierces and then runs down on the front of v?", ("Genitofemoral nerve", "It is the only nerve that comes out through the front of psoas (L1, L2). Its genital branch supplies cremaster and its femoral branch the skin over the femoral triangle."), ["genitofemoral nerve", "genitofemoral"])]),
 ("OL38", "s16-X", "abdpel", "cadaver", "Abdomen opened: before moving anything", [
   S("b", L("b"), ("Falciform ligament", "A sickle-shaped fold of peritoneum joining the liver to the front abdominal wall and diaphragm. It separates the right and left lobes on the front of the liver."), ["falciform ligament", "falciform"]),
   S("c", L("c"), ("Greater omentum", "The fatty apron hanging from the greater curvature of the stomach over the coils of bowel. It moves to wall off an infection, so it is called the 'policeman of the abdomen'."), ["greater omentum", "omentum", "gastrocolic omentum"]),
   T("d", "Name the cord in the free lower edge of b, and say what it is the remnant of", ("Ligamentum teres (round ligament of the liver): the remnant of the left umbilical vein", "In the fetus the left umbilical vein carried oxygen-rich blood from the placenta to the liver. In portal hypertension it can open up again (caput medusae around the umbilicus)."), ["ligamentum teres left umbilical vein", "round ligament of the liver left umbilical vein", "ligamentum teres hepatis left umbilical vein"])]),
 ("OL39", "s15-B", "hn", "cadaver", "Tongue: muscles from the side", [
   S("i", L("i"), ("Superior longitudinal muscle", "The intrinsic layer just under the mucosa of the dorsum. It shortens the tongue and curls the tip and sides upwards."), ["superior longitudinal muscle", "superior longitudinal", "superior longitudinal muscle of the tongue"]),
   P("b", "Name the four intrinsic muscles of the tongue", ["Superior longitudinal", "Inferior longitudinal", "Transverse", "Vertical"], 4, "Intrinsic muscles lie wholly inside the tongue and change its shape. The extrinsic muscles (genioglossus, hyoglossus, styloglossus, palatoglossus) attach to bone or the palate and change its position."),
   T("c", "Which nerve supplies all of these?", ("Hypoglossal nerve (CN XII)", "CN XII supplies all intrinsic and extrinsic tongue muscles except palatoglossus, which is supplied by the vagus through the pharyngeal plexus."), ["hypoglossal nerve", "hypoglossal", "cn xii", "12th cranial nerve", "cranial nerve xii"])]),
 ("OL40", "s15-D", "hn", "cadaver", "Midline section: mouth and tongue", [
   S("i", L("i"), ("Hard palate", "The bony front two-thirds of the roof of the mouth: palatine processes of the maxillae in front, horizontal plates of the palatine bones behind."), ["hard palate", "palate"]),
   S("iii", L("iii"), ("Genioglossus", "The fan-shaped extrinsic muscle from the genial tubercle of the mandible into the whole tongue. It pulls the tongue forwards (sticks it out) and stops it falling back to block the airway."), ["genioglossus", "genioglossus muscle"]),
   S("iv", L("iv"), ("Geniohyoid", "A small strap below genioglossus, from the lower genial tubercle to the hyoid body. It pulls the hyoid up and forwards. Its nerve is C1 carried by the hypoglossal nerve."), ["geniohyoid", "geniohyoid muscle"]),
   S("v", L("v"), ("Soft palate", "The movable back third of the roof of the mouth, ending in the uvula. It rises in swallowing and speech to close off the nasopharynx."), ["soft palate", "velum", "palatine velum"]),
   S("viii", L("viii"), ("Mylohyoid", "The muscle sheet forming the floor of the mouth, from the mylohyoid line of the mandible to the hyoid. It is supplied by the nerve to mylohyoid (from V3)."), ["mylohyoid", "mylohyoid muscle", "floor of the mouth"]),
   T("b", "When an unconscious patient lies on the back, which muscle (iii) relaxes and lets the tongue fall back against the pharynx?", ("Genioglossus", "That is why the jaw is thrust forward in first aid: it pulls the genioglossus and the tongue forward and opens the airway."), ["genioglossus"])]),
 ("OL41", "s15-F", "abdpel", "cadaver", "Ileocaecal region", [
   S("i", L("i"), ("Ascending colon", "It climbs from the caecum to the right colic (hepatic) flexure. It is retroperitoneal and shows taeniae, haustra and fatty tags (appendices epiploicae)."), ["ascending colon", "right colon"]),
   S("ii", L("ii"), ("Terminal ileum", "The last part of the small intestine, entering the large bowel at the ileocaecal junction. Vitamin B12 and bile salts are absorbed here."), ["terminal ileum", "ileum", "terminal part of ileum"]),
   S("iii", L("iii"), ("Caecum", "The blind pouch of large bowel below the ileocaecal junction, in the right iliac fossa. The three taeniae meet at the base of the appendix on its back."), ["caecum", "cecum"]),
   S("iv", L("iv"), ("Vermiform appendix", "A narrow worm-like tube from the back of the caecum, with its own small mesentery (mesoappendix) carrying the appendicular artery from the ileocolic artery."), ["vermiform appendix", "appendix"]),
   T("b", "Name the surface marking of the base of iv", ("McBurney's point", "One third of the way along a line from the right anterior superior iliac spine to the umbilicus. Tenderness here is a classic sign of appendicitis."), ["mcburney's point", "mcburneys point", "mcburney point", "mc burney's point"])]),
 ("OL42", "s15-G", "abdpel", "cadaver", "Greater omentum lifted", [
   S("i", L("i"), ("Transverse colon", "With the greater omentum lifted, the sacculated transverse colon is seen. It hangs on the transverse mesocolon and is the most movable part of the colon."), ["transverse colon"]),
   S("iv", L("iv"), ("Small intestine (coils of jejunum and ileum)", "The coils hang on the mesentery, whose root runs from the duodenojejunal flexure (upper left) to the ileocaecal junction (lower right)."), ["small intestine", "small bowel", "jejunum", "ileum", "jejunum and ileum", "coils of small intestine"]),
   T("b", "Name the fatty apron being lifted with the probe", ("Greater omentum", "It hangs from the greater curvature of the stomach and folds back up to the transverse colon."), ["greater omentum", "omentum", "gastrocolic omentum"])]),
 ("OL43", "s15-H", "abdpel", "cadaver", "Large intestine in place", [
   S("i", L("i"), ("Transverse colon", "It runs across the abdomen from the hepatic to the splenic flexure, hanging on the transverse mesocolon."), ["transverse colon"]),
   S("ii", L("ii"), ("Left colic (splenic) flexure", "The bend between transverse and descending colon, under the spleen. It lies higher than the right (hepatic) flexure."), ["left colic flexure", "splenic flexure", "left flexure"]),
   S("iii", L("iii"), ("Descending colon", "It runs down the left side from the splenic flexure to the pelvic brim. Like the ascending colon, it is retroperitoneal."), ["descending colon", "left colon"]),
   S("iv", L("iv"), ("Sigmoid colon", "The S-shaped loop from the pelvic brim to the rectum (at S3). It has its own mesentery, the sigmoid mesocolon, so it can twist (volvulus)."), ["sigmoid colon", "pelvic colon", "sigmoid"]),
   T("b", "Name the peritoneal fold that ties ii to the diaphragm and closes off the top of the left paracolic gutter", ("Phrenicocolic ligament", "It also supports the lower pole of the spleen. Because of it, fluid in the left paracolic gutter cannot easily spread up to the spleen."), ["phrenicocolic ligament", "phrenico-colic ligament"])]),
 ("OL44", "s15-I", "abdpel", "cadaver", "Free edge of the lesser omentum", [
   S("a", "The three labelled structures run together in the free right edge of the lesser omentum. Name this part of the lesser omentum", ("Hepatoduodenal ligament", "The lesser omentum runs from the liver to the lesser curvature (hepatogastric ligament) and to the first part of the duodenum (hepatoduodenal ligament). Its right edge is free."), ["hepatoduodenal ligament", "free edge of the lesser omentum", "free border of lesser omentum"]),
   P("b", "Name its three main contents", ["Bile duct (in front, on the right)", "Hepatic artery proper (in front, on the left)", "Portal vein (behind both)"], 3, "Remember 'DAV' from right to left: Duct, Artery, Vein, with the vein lying behind. Lymph nodes and nerves also run here."),
   T("c", "Name the opening that lies just behind this free edge", ("Omental (epiploic) foramen of Winslow", "It leads from the greater sac into the lesser sac. Pinching the free edge between finger and thumb here (Pringle manoeuvre) stops bleeding from the liver."), ["omental foramen", "epiploic foramen", "foramen of winslow", "aditus to the lesser sac"])]),
 ("OL45", "s15-K", "abdpel", "cadaver", "Anal canal: sagittal section", [
   S("a", "Name the wavy dashed line drawn across the lining of the canal", ("Pectinate (dentate) line", "It runs along the bases of the anal columns, where the anal valves are. It marks the junction of the endoderm-derived upper canal and the ectoderm-derived lower canal."), ["pectinate line", "dentate line", "pectinate", "dentate"]),
   S("b", "Name the vertical folds of mucosa just above this line", ("Anal columns", "There are 6–10 anal columns (of Morgagni), each holding a branch of the superior rectal artery and vein. Their lower ends are joined by the anal valves."), ["anal columns", "columns of morgagni", "rectal columns", "anal column"]),
   P("c", "State three differences between the canal above and below this line", ["Above: visceral nerves, so painless; below: somatic (inferior rectal) nerves, so painful", "Above: superior rectal artery and vein (portal); below: inferior rectal artery and vein (systemic)", "Above: lymph to internal iliac nodes; below: lymph to superficial inguinal nodes", "Above: columnar epithelium; below: stratified squamous"], 3, "That is why internal haemorrhoids (above) are painless and bleed, but external ones (below) are painful, and why a cancer below the line spreads to the groin nodes."),
   T("d", "Which muscle slings round the back of the anorectal junction to keep the angle between rectum and anal canal?", ("Puborectalis", "The part of levator ani that loops behind the junction and pulls it forward, making the 80-degree anorectal angle. This helps hold faeces in."), ["puborectalis", "puborectalis muscle"])]),
]


# ---------- 2026 virtual gross practical session 10: thoracic wall, nose, pharynx and larynx ----------
VG.update({"s10": "Practical session 10 (respiratory system: thoracic wall, nose, pharynx and larynx)"})
ST += [
 ("OL46", "s10-F", "thorax", "cadaver", "Diaphragm from above", [
   S("I", L("I"), ("Left phrenic nerve", "It runs down over the pericardium, in front of the lung root, to the diaphragm. It is the only motor nerve of the diaphragm (C3, C4, C5) and also carries pain from the central part of the diaphragm, felt at the shoulder tip."), ["left phrenic nerve", "phrenic nerve", "phrenic", "left phrenic"]),
   S("II", L("II"), ("Left dome of the diaphragm", "The diaphragm rises as two domes. The right dome is higher (it reaches the 5th rib) because the liver lies under it; the left dome reaches the 5th intercostal space."), ["left dome of the diaphragm", "left dome", "left cupola", "dome of diaphragm", "left hemidiaphragm"]),
   S("IV", L("IV"), ("Central tendon of the diaphragm", "The muscle fibres from the sternum, ribs and lumbar vertebrae all insert into this flat, three-leaved tendon. The fibrous pericardium is fused to it, and the IVC passes through it at T8."), ["central tendon", "central tendon of the diaphragm", "central tendon of diaphragm"]),
   P("b", "Name the three large openings of the diaphragm with their vertebral levels", ["Caval opening (IVC, right phrenic nerve branches): T8", "Oesophageal hiatus (oesophagus, vagal trunks): T10", "Aortic hiatus (aorta, thoracic duct, azygos vein): T12"], 3, "Remember 'I 8 10 eggs at 12': IVC at T8, oesophagus at T10, aorta at T12. The caval opening is in the tendon, so breathing in widens it and helps blood return; the oesophageal hiatus is in muscle (right crus), which pinches it.")]),
 ("OL47", "s10-H", "hn", "cadaver", "Nose and nasal cavity: midline section", [
   S("ii", L("ii"), ("Naris (nostril)", "The anterior opening of the nasal cavity, one on each side of the columella."), ["naris", "nostril", "anterior naris", "nares", "anterior nasal aperture"]),
   S("i", L("i"), ("Nasal vestibule", "The skin-lined space just inside the nostril, inside the ala. It has hairs (vibrissae) and sebaceous glands that trap dust, and it is a common site of boils."), ["vestibule", "nasal vestibule", "vestibule of the nose"]),
   S("iii", L("iii"), ("Choana (posterior nasal aperture)", "The opening at the back of each nasal cavity into the nasopharynx. Each choana is bounded by the vomer medially, the medial pterygoid plate laterally, the sphenoid above and the horizontal plate of the palatine bone below."), ["choana", "choanae", "posterior nasal aperture", "posterior naris", "posterior nares"]),
   T("b", "Name the bones and cartilage that form the nasal septum", ("Perpendicular plate of the ethmoid and the vomer (bone), with the septal cartilage in front", "Small parts are also formed by the nasal crests of the maxilla and palatine bones. A deviated septum is common and can block one side of the nose."), ["perpendicular plate of ethmoid, vomer and septal cartilage", "vomer perpendicular plate of ethmoid and septal cartilage", "perpendicular plate of ethmoid vomer septal cartilage"])]),
 ("OL48", "s10-I", "hn", "cadaver", "Lateral wall of the nasal cavity: conchae", [
   S("iv", L("iv"), ("Superior concha", "The smallest and highest of the three curled shelves on the lateral wall. It is part of the ethmoid bone."), ["superior concha", "superior turbinate", "superior nasal concha"]),
   S("v", L("v"), ("Middle concha", "Also part of the ethmoid. It hides the openings of the frontal, maxillary and anterior ethmoidal sinuses in the middle meatus below it."), ["middle concha", "middle turbinate", "middle nasal concha"]),
   S("vi", L("vi"), ("Inferior concha", "The largest concha, a separate bone. Its swollen mucosa warms and moistens the air, and in a cold it blocks the nose."), ["inferior concha", "inferior turbinate", "inferior nasal concha"]),
   S("i", L("i"), ("Superior meatus", "The passage under the superior concha. The posterior ethmoidal air cells open here."), ["superior meatus", "superior nasal meatus"]),
   S("ii", L("ii"), ("Middle meatus", "The passage under the middle concha. The frontal, maxillary and anterior ethmoidal sinuses drain into its curved groove, the hiatus semilunaris."), ["middle meatus", "middle nasal meatus"]),
   S("iii", L("iii"), ("Inferior meatus", "The passage under the inferior concha. Only the nasolacrimal duct opens here, so tears drain into the nose when you cry."), ["inferior meatus", "inferior nasal meatus"])]),
 ("OL49", "s10-L", "hn", "cadaver", "Lateral nasal wall and nasopharynx", [
   S("iii", L("iii"), ("Frontal sinus", "The air space in the frontal bone above the orbit. It drains through the frontonasal duct into the middle meatus (hiatus semilunaris)."), ["frontal sinus", "frontal air sinus"]),
   S("iv", L("iv"), ("Sphenoidal sinus", "The air space in the body of the sphenoid, under the pituitary gland. It opens into the sphenoethmoidal recess above the superior concha. Surgeons reach the pituitary through it."), ["sphenoidal sinus", "sphenoid sinus", "sphenoid air sinus"]),
   S("t", "On the side wall of the nasopharynx, behind the inferior concha, is the opening of the auditory tube. Name the rounded ridge of cartilage that curves over and behind this opening", ("Torus tubarius", "The torus tubarius is the end of the cartilage of the auditory tube raised under the mucosa. From its back edge the salpingopharyngeal fold runs down, and behind it lies the pharyngeal recess (fossa of Rosenmüller)."), ["torus tubarius", "tubal elevation", "torus tubarius (tubal elevation)"]),
   T("b", "Name the lymphoid mass in the roof and back wall of the nasopharynx, at v", ("Pharyngeal tonsil (adenoids when enlarged)", "In children it can enlarge, block the choanae (mouth breathing, snoring) and the auditory tube openings, causing middle ear infections."), ["pharyngeal tonsil", "adenoid", "adenoids", "nasopharyngeal tonsil"]),
   T("c", "Name the deep recess behind the torus, a common site of nasopharyngeal cancer", ("Pharyngeal recess (fossa of Rosenmüller)", "Cancer here is often silent at first; it may show as a lump in the neck or a blocked ear on one side."), ["pharyngeal recess", "fossa of rosenmuller", "fossa of rosenmüller", "rosenmuller fossa"])]),
 ("OL50", "s10-J", "hn", "cadaver", "Lateral nasal wall, conchae removed", [
   S("vi", L("vi"), ("Opening of the auditory (Eustachian) tube", "The opening lies on the side wall of the nasopharynx about 1 cm behind the inferior concha, ringed above and behind by the torus tubarius. The tube links the nasopharynx to the middle ear and equalises the pressure."), ["opening of auditory tube", "pharyngeal opening of auditory tube", "auditory tube", "eustachian tube", "opening of eustachian tube", "pharyngotympanic tube", "opening of the pharyngotympanic tube"]),
   T("b", "Explain why middle ear infections are commoner in children", ("Their auditory tube is shorter, wider and more horizontal", "Germs from the throat climb into the middle ear more easily; enlarged adenoids can also block the opening."), ["shorter wider and more horizontal", "short wide horizontal", "shorter and more horizontal", "shorter, wider, more horizontal"])]),
 ("OL51", "s10-M", "hn", "cadaver", "Pharynx opened from behind", [
   S("i", L("i"), ("Choanae", "The two posterior openings of the nasal cavities, separated by the back edge of the septum (vomer). Through them the nasal cavity opens into the nasopharynx."), ["choanae", "choana", "posterior nasal apertures", "posterior nares"]),
   S("ii", L("ii"), ("Soft palate (back surface)", "Seen from behind, the soft palate hangs from the hard palate. In swallowing it rises and meets the back wall of the pharynx to close off the nasopharynx."), ["soft palate", "back of soft palate", "posterior surface of soft palate", "velum"]),
   S("iv", L("iv"), ("Uvula", "The small finger of muscle (musculus uvulae) hanging from the middle of the soft palate. If one vagus nerve is cut, the uvula is pulled to the healthy side when the patient says 'aah'."), ["uvula"]),
   S("iii", L("iii"), ("Epiglottis", "The leaf-shaped elastic cartilage behind the tongue at the top of the laryngeal inlet. It folds back over the inlet when you swallow."), ["epiglottis"]),
   S("vi", L("vi"), ("Piriform recess (fossa)", "A gutter on each side of the laryngeal inlet, between the aryepiglottic fold and the thyroid cartilage. Fish bones lodge here, and the internal laryngeal nerve runs under its mucosa."), ["piriform recess", "piriform fossa", "pyriform fossa", "pyriform recess", "piriform sinus"]),
   P("b", "Name the three parts of the pharynx and the level that ends each", ["Nasopharynx: down to the soft palate", "Oropharynx: from the soft palate to the upper edge of the epiglottis", "Laryngopharynx: from the epiglottis to the lower border of the cricoid (C6)"], 3, "The pharynx is about 12-15 cm long, from the base of the skull to C6, where it continues as the oesophagus.")]),
 ("OL52", "s10-T", "hn", "cadaver", "Interior of the larynx", [
   S("i", L("i"), ("Epiglottis", "The leaf of elastic cartilage at the top of the larynx. It forms the front wall of the laryngeal inlet."), ["epiglottis"]),
   S("ii", L("ii"), ("Vestibular fold (false vocal cord)", "The upper, thicker fold. It covers the vestibular ligament, the free lower edge of the quadrangular membrane. The gap between the two vestibular folds is the rima vestibuli."), ["vestibular fold", "false vocal cord", "false vocal fold", "ventricular fold", "vestibular folds"]),
   S("iii", L("iii"), ("Vocal fold (true vocal cord)", "The lower, sharper fold covering the vocal ligament (the free upper edge of the conus elasticus). It runs from the back of the thyroid cartilage to the vocal process of the arytenoid. The gap between the two folds is the rima glottidis."), ["vocal fold", "true vocal cord", "vocal cord", "true vocal fold", "vocal folds"]),
   T("b", "Name the small space between ii and iii", ("Ventricle (sinus) of the larynx", "A recess on each side between the vestibular and vocal folds. Its upward pouch is the saccule, whose glands keep the vocal folds moist."), ["ventricle of the larynx", "laryngeal ventricle", "sinus of the larynx", "laryngeal sinus", "ventricle"])]),
]


# ---------- 2026 virtual gross practical session 4 (Anatomy practical session 6): blood supply of the trunk and lower limb ----------
VG.update({"s4-": "Virtual Gross 4 (Practical 6: blood supply of the trunk and lower limb)"})
ST += [
 ("OL53", "s4-D", "ll", "cadaver", "Front of the thighs: main vessels", [
   S("i", L("i"), ("Femoral artery", "In the femoral triangle the femoral artery lies between the femoral nerve (lateral) and the femoral vein (medial): remember NAVY from lateral to medial (Nerve, Artery, Vein, Y-fronts). It begins at the midinguinal point as the continuation of the external iliac artery."), ["femoral artery", "common femoral artery", "superficial femoral artery"]),
   S("ii", L("ii"), ("Great saphenous vein", "The longest vein in the body. It starts in front of the medial malleolus, climbs the medial side of the leg and thigh in the superficial fascia, and ends in the femoral vein at the saphenous opening, 3-4 cm below and lateral to the pubic tubercle. It is used for bypass grafts and is the vein that becomes varicose."), ["great saphenous vein", "long saphenous vein", "saphenous vein", "great saphenous"]),
   T("b", "Where does i become the popliteal artery?", ("At the adductor hiatus (opening in adductor magnus)", "The femoral artery leaves the femoral triangle, runs in the adductor canal under sartorius, then passes through the adductor hiatus into the popliteal fossa."), ["adductor hiatus", "hiatus in adductor magnus", "opening in adductor magnus", "adductor magnus hiatus"]),
   T("c", "Name the large branch that i gives off about 4 cm below the inguinal ligament to supply the thigh muscles", ("Profunda femoris (deep femoral) artery", "It runs deep, behind adductor longus, and gives the medial and lateral circumflex femoral arteries and the perforating arteries."), ["profunda femoris", "profunda femoris artery", "deep femoral artery", "deep artery of the thigh"])]),
]

# Image MCQ options: first is the right answer (the app shuffles); right answer never the longest
OPTS = {
 "Inferior mediastinum": ["Inferior mediastinum", "Superior mediastinum", "Anterior mediastinum", "Posterior mediastinum", "Thoracic inlet"],
 "Superior mediastinum": ["Superior mediastinum", "Inferior mediastinum", "Anterior mediastinum", "Posterior mediastinum", "Thoracic inlet"],
 "Right brachiocephalic vein": ["Right brachiocephalic vein", "Left brachiocephalic vein", "Right internal jugular vein", "Right subclavian vein", "Brachiocephalic trunk"],
 "Left brachiocephalic vein": ["Left brachiocephalic vein", "Right brachiocephalic vein", "Left subclavian vein", "Inferior thyroid vein", "Arch of the aorta"],
 "Superior vena cava": ["Superior vena cava", "Ascending aorta", "Inferior vena cava", "Azygos vein", "Pulmonary trunk"],
 "Thoracic duct": ["Thoracic duct", "Left vagus nerve", "Left phrenic nerve", "Inferior thyroid artery", "Sympathetic trunk"],
 "Trachea": ["Trachea", "Oesophagus", "Thyroid isthmus", "Brachiocephalic trunk", "Left main bronchus"],
 "Brachiocephalic trunk": ["Brachiocephalic trunk", "Right common carotid artery", "Right subclavian artery", "Left common carotid artery", "Superior vena cava"],
 "Right vagus nerve": ["Right vagus nerve", "Right phrenic nerve", "Right sympathetic trunk", "Right recurrent laryngeal nerve", "Ansa cervicalis"],
 "Left common carotid artery": ["Left common carotid artery", "Left subclavian artery", "Brachiocephalic trunk", "Left internal jugular vein", "Left vertebral artery"],
 "Left subclavian artery": ["Left subclavian artery", "Left common carotid artery", "Brachiocephalic trunk", "Left vertebral artery", "Thyrocervical trunk"],
 "Left vagus nerve": ["Left vagus nerve", "Left phrenic nerve", "Left recurrent laryngeal nerve", "Left sympathetic trunk", "Thoracic duct"],
 "Arch of the aorta": ["Arch of the aorta", "Ascending aorta", "Pulmonary trunk", "Descending aorta", "Superior vena cava"],
 "Left recurrent laryngeal nerve": ["Left recurrent laryngeal nerve", "Left superior laryngeal nerve", "Left cardiac branch of vagus", "Left phrenic nerve and vessels", "Left sympathetic trunk"],
 "Left phrenic nerve": ["Left phrenic nerve", "Left vagus nerve", "Left recurrent laryngeal nerve", "Left sympathetic trunk", "Thoracic duct"],
 "Internal thoracic (internal mammary) artery and vein": ["Internal thoracic vessels", "Musculophrenic vessels", "Anterior intercostal vessels", "Pericardiophrenic vessels", "Superior epigastric vessels"],
 "Pericardium (cut and turned back)": ["Pericardium (reflected)", "Mediastinal pleura", "Parietal pleura (reflected)", "Thymus remnant", "Visceral pericardium"],
 "Right atrium": ["Right atrium", "Right ventricle", "Left atrium", "Superior vena cava", "Right auricle"],
 "Right ventricle": ["Right ventricle", "Left ventricle", "Right atrium", "Pulmonary trunk", "Left atrium"],
 "Azygos vein": ["Azygos vein", "Hemiazygos vein", "Thoracic duct", "Sympathetic trunk", "Descending aorta"],
 "Oesophagus": ["Oesophagus", "Trachea", "Descending aorta", "Azygos vein", "Thoracic duct"],
 "Oesophageal plexus (from the vagus nerves)": ["Oesophageal plexus", "Sympathetic trunk", "Greater splanchnic nerve", "Phrenic nerve", "Cardiac plexus"],
 "Descending thoracic aorta": ["Descending thoracic aorta", "Oesophagus", "Azygos vein", "Hemiazygos vein", "Thoracic duct"],
 "Sympathetic trunk": ["Sympathetic trunk", "Greater splanchnic nerve", "Intercostal nerve", "Vagus nerve", "Phrenic nerve"],
 "Posterior intercostal vein": ["Posterior intercostal vein", "Hemiazygos vein", "Intercostal nerve", "Greater splanchnic nerve", "Sympathetic trunk"],
 "Greater splanchnic nerve": ["Greater splanchnic nerve", "Sympathetic trunk", "Lesser splanchnic nerve", "Intercostal nerve", "Hemiazygos vein"],
 "Parietal pericardium (fibrous pericardium lined by the parietal serous layer)": ["Parietal pericardium", "Visceral pericardium", "Mediastinal pleura", "Endocardium", "Myocardium"],
 "Visceral pericardium (epicardium)": ["Visceral pericardium", "Parietal pericardium", "Fibrous pericardium", "Endocardium", "Mediastinal pleura"],
 "Transverse pericardial sinus": ["Transverse pericardial sinus", "Oblique pericardial sinus", "Coronary sinus", "Costomediastinal pleural recess", "Aortic sinus"],
 "Oblique pericardial sinus": ["Oblique pericardial sinus", "Transverse pericardial sinus", "Coronary sinus", "Costodiaphragmatic recess", "Aortic sinus"],
 "Sternocostal (anterior) surface": ["Sternocostal surface", "Diaphragmatic surface", "Base of the heart", "Left pulmonary surface", "Right border"],
 "Right border": ["Right border", "Left border", "Inferior border", "Apex", "Base of the heart"],
 "Inferior (acute) border": ["Inferior border", "Left border", "Right border", "Base of the heart", "Coronary sulcus"],
 "Left (obtuse) border": ["Left border", "Right border", "Inferior border", "Apex", "Coronary sulcus"],
 "Apex of the heart": ["Apex of the heart", "Base of the heart", "Left border", "Inferior border", "Left auricle"],
 "Diaphragmatic (inferior) surface": ["Diaphragmatic surface", "Sternocostal surface", "Base of the heart", "Left border", "Right border"],
 "Base of the heart (posterior surface)": ["Base of the heart", "Apex of the heart", "Sternocostal surface", "Diaphragmatic surface", "Right border"],
 "Coronary (atrioventricular) sulcus": ["Coronary sulcus", "Anterior interventricular sulcus", "Sulcus terminalis", "Posterior interventricular sulcus", "Interatrial groove"],
 "Anterior interventricular sulcus": ["Anterior interventricular sulcus", "Coronary sulcus", "Posterior interventricular sulcus", "Sulcus terminalis", "Interatrial groove"],
 "Right auricle": ["Right auricle", "Left auricle", "Right atrium", "Superior vena cava", "Conus arteriosus"],
 "Ascending aorta": ["Ascending aorta", "Pulmonary trunk", "Superior vena cava", "Arch of the aorta", "Brachiocephalic trunk"],
 "Pulmonary trunk": ["Pulmonary trunk", "Ascending aorta", "Superior vena cava", "Left auricle", "Left pulmonary artery"],
 "Left ventricle": ["Left ventricle", "Right ventricle", "Left atrium", "Right atrium", "Interventricular septum"],
 "Left atrium": ["Left atrium", "Right atrium", "Left ventricle", "Coronary sinus", "Pulmonary trunk"],
 "Inferior vena cava (cut)": ["Inferior vena cava", "Superior vena cava", "Coronary sinus", "Pulmonary vein", "Descending aorta"],
 "Crista terminalis": ["Crista terminalis", "Limbus of fossa ovalis", "Septomarginal trabecula", "Musculi pectinati", "Valve of the IVC"],
 "Fossa ovalis": ["Fossa ovalis", "Opening of coronary sinus", "Opening of the SVC", "Koch's triangle", "Tricuspid orifice"],
 "Musculi pectinati (pectinate muscles)": ["Musculi pectinati", "Trabeculae carneae", "Chordae tendineae", "Crista terminalis", "Papillary muscles"],
 "Opening of the IVC (with its valve)": ["Opening of the IVC", "Opening of the SVC", "Fossa ovalis", "Tricuspid orifice", "Coronary sinus opening"],
 "Opening of the coronary sinus (with its valve)": ["Opening of the coronary sinus", "Opening of the IVC", "Opening of smallest cardiac veins", "Tricuspid orifice", "Opening of the SVC"],
 "Anterior cusp of the tricuspid valve": ["Anterior cusp, tricuspid valve", "Anterior cusp, mitral valve", "Pulmonary valve cusp", "Septal cusp, tricuspid valve", "Septal papillary muscle"],
 "Chordae tendineae": ["Chordae tendineae", "Trabeculae carneae", "Pectinate muscles", "Moderator band", "Valve cusps"],
 "Trabeculae carneae": ["Trabeculae carneae", "Musculi pectinati", "Chordae tendineae", "Papillary muscles", "Moderator band"],
 "Anterior papillary muscle": ["Anterior papillary muscle", "Septal papillary muscle", "Moderator band", "Supraventricular crest", "Trabeculae carneae"],
 "Papillary muscle": ["Papillary muscle", "Trabeculae carneae", "Moderator band", "Pectinate muscle", "Crista terminalis"],
 "Ligamentum arteriosum": ["Ligamentum arteriosum", "Ligamentum venosum", "Left recurrent laryngeal nerve", "Left pulmonary artery", "Ductus venosus"],
 "Left pulmonary artery": ["Left pulmonary artery", "Right pulmonary artery", "Left pulmonary vein", "Left main bronchus", "Descending aorta"],
 "Conus arteriosus (infundibulum)": ["Conus arteriosus", "Aortic vestibule", "Supraventricular crest", "Right auricle", "Fossa ovalis"],
 "Right coronary artery": ["Right coronary artery", "Left coronary artery", "Circumflex artery", "Right marginal artery", "Small cardiac vein"],
 "Left coronary artery": ["Left coronary artery", "Right coronary artery", "Great cardiac vein", "Circumflex artery", "Diagonal artery"],
 "Circumflex artery": ["Circumflex artery", "Great cardiac vein", "Right coronary artery", "Diagonal artery", "Left marginal artery"],
 "Anterior interventricular artery (LAD)": ["Anterior interventricular artery", "Posterior interventricular artery", "Great cardiac vein", "Circumflex artery", "Right marginal artery"],
 "Diagonal branch": ["Diagonal branch", "Circumflex artery", "Left marginal artery", "Great cardiac vein", "Septal branch"],
 "Left common carotid artery": ["Left common carotid artery", "Left subclavian artery", "Brachiocephalic trunk", "Left internal jugular vein", "Left vertebral artery"],
 "Vagus nerve": ["Vagus nerve", "Phrenic nerve", "Sympathetic trunk", "Hypoglossal nerve", "Ansa cervicalis"],
 "Internal jugular vein": ["Internal jugular vein", "External jugular vein", "Common carotid artery", "Anterior jugular vein", "Vertebral vein"],
 "Internal carotid artery": ["Internal carotid artery", "External carotid artery", "Common carotid artery", "Superior thyroid artery", "Internal jugular vein"],
 "External carotid artery": ["External carotid artery", "Internal carotid artery", "Common carotid artery", "Facial artery", "Lingual artery"],
 "Subclavian artery": ["Subclavian artery", "Subclavian vein", "Axillary artery", "Vertebral artery", "Common carotid artery"],
 "Right subclavian vein": ["Right subclavian vein", "Right internal jugular vein", "Right brachiocephalic vein", "Right subclavian artery", "External jugular vein"],
 "Tracheal bifurcation (carina)": ["Tracheal bifurcation (carina)", "Right main bronchus (origin)", "Arch of the aorta", "Oesophagus", "Left pulmonary artery and vein"],
 "Left main (primary) bronchus": ["Left main bronchus", "Right main bronchus", "Left pulmonary artery", "Oesophagus", "Descending aorta"],
 "Cervical pleura (cupula)": ["Cervical pleura (cupula)", "Costal pleura (upper part)", "Mediastinal pleura", "Diaphragmatic pleura", "Costodiaphragmatic recess"],
 "Costodiaphragmatic recess": ["Costodiaphragmatic recess", "Costomediastinal recess", "Oblique fissure", "Cardiac notch", "Cervical pleura"],
 "Left lung": ["Left lung", "Right lung", "Left lower lobe", "Right upper lobe", "Right middle lobe"],
 "Left pulmonary artery_": None,
 "Left main bronchus": ["Left main bronchus", "Left pulmonary artery", "Left pulmonary vein", "Right main bronchus", "Eparterial bronchus"],
 "Pulmonary veins": ["Pulmonary veins", "Pulmonary artery", "Main bronchus", "Bronchial arteries", "Lymph nodes"],
 "Bronchi (eparterial and hyparterial)": ["Bronchi (epi- and hyparterial)", "Pulmonary artery branches", "Pulmonary veins (upper and lower)", "Bronchial arteries", "Bronchopulmonary lymph nodes"],
 "Right pulmonary artery (branches)": ["Right pulmonary artery", "Pulmonary veins", "Right main bronchus", "Right superior pulmonary vein", "Azygos vein"],
 "Superior (upper) lobe": ["Superior lobe", "Middle lobe", "Inferior lobe", "Lingula", "Apex"],
 "Oblique fissure": ["Oblique fissure", "Horizontal fissure", "Cardiac notch", "Hilum", "Pulmonary ligament"],
 "Horizontal fissure": ["Horizontal fissure", "Oblique fissure", "Cardiac notch", "Hilum", "Pulmonary ligament"],
 "Middle lobe (right lung)": ["Middle lobe", "Lingula", "Superior lobe", "Inferior lobe", "Cardiac notch"],
 "Inferior (lower) lobe": ["Inferior lobe", "Superior lobe", "Middle lobe", "Lingula", "Base"],
 "Groove for the arch of the aorta": ["Groove for arch of aorta", "Groove for azygos arch", "Groove for descending aorta", "Groove for oesophagus", "Cardiac impression"],
 "Groove for the descending aorta": ["Groove for descending aorta", "Groove for arch of aorta", "Groove for oesophagus", "Groove for azygos vein", "Groove for left subclavian artery"],
 "Cardiac impression": ["Cardiac impression", "Cardiac notch", "Groove for oesophagus", "Hilum", "Diaphragmatic surface"],
 "Cardiac notch": ["Cardiac notch", "Lingula", "Cardiac impression", "Oblique fissure", "Horizontal fissure"],
 "Diaphragmatic surface (base)": ["Diaphragmatic surface", "Costal surface", "Cardiac impression", "Pulmonary ligament", "Mediastinal surface"],
 "Groove for the arch of the azygos vein": ["Groove for azygos arch", "Groove for arch of aorta", "Groove for SVC", "Groove for oesophagus", "Groove for IVC"],
 "Left ventricle_": None,
}
OPTS.update({
 "Femoral artery": ["Femoral artery", "Femoral vein", "Femoral nerve", "Great saphenous vein", "Profunda femoris artery"],
 "Great saphenous vein": ["Great saphenous vein", "Femoral vein", "Small saphenous vein", "Femoral artery", "Obturator nerve"],
 "Left phrenic nerve": ["Left phrenic nerve", "Left vagus nerve", "Left recurrent laryngeal nerve", "Left sympathetic trunk", "Thoracic duct"],
 "Left dome of the diaphragm": ["Left dome of the diaphragm", "Right dome of the diaphragm", "Central tendon of diaphragm", "Fibrous pericardium (cut)", "Left crus of the diaphragm"],
 "Central tendon of the diaphragm": ["Central tendon of the diaphragm", "Right crus of the diaphragm (cut)", "Median arcuate ligament (aortic)", "Fibrous pericardium (base)", "Left dome of the diaphragm"],
 "Naris (nostril)": ["Naris (nostril)", "Choana (posterior aperture)", "Nasal vestibule", "Limen nasi", "Nasolacrimal opening"],
 "Nasal vestibule": ["Nasal vestibule", "Naris (nostril)", "Atrium of middle meatus", "Inferior meatus", "Limen nasi"],
 "Choana (posterior nasal aperture)": ["Choana (posterior nasal aperture)", "Sphenoethmoidal recess (opening)", "Opening of the auditory tube", "Pharyngeal recess (Rosenmüller)", "Naris (anterior nasal aperture)"],
 "Superior concha": ["Superior concha", "Middle concha", "Inferior concha", "Superior meatus", "Ethmoidal bulla"],
 "Middle concha": ["Middle concha", "Superior concha", "Inferior concha", "Middle meatus", "Ethmoidal bulla"],
 "Inferior concha": ["Inferior concha", "Middle concha", "Superior concha", "Inferior meatus", "Torus tubarius"],
 "Superior meatus": ["Superior meatus", "Middle meatus", "Inferior meatus", "Sphenoethmoidal recess", "Superior concha"],
 "Middle meatus": ["Middle meatus", "Superior meatus", "Inferior meatus", "Hiatus semilunaris", "Middle concha"],
 "Inferior meatus": ["Inferior meatus", "Middle meatus", "Superior meatus", "Nasopharynx", "Inferior concha"],
 "Frontal sinus": ["Frontal sinus", "Sphenoidal sinus", "Ethmoidal air cells", "Maxillary sinus", "Anterior cranial fossa"],
 "Sphenoidal sinus": ["Sphenoidal sinus", "Frontal sinus", "Ethmoidal air cells", "Maxillary sinus", "Hypophyseal fossa"],
 "Torus tubarius": ["Torus tubarius", "Salpingopharyngeal fold", "Torus levatorius", "Pharyngeal recess", "Palatopharyngeal arch"],
 "Opening of the auditory (Eustachian) tube": ["Opening of the auditory (Eustachian) tube", "Opening of the sphenoidal sinus into its recess", "Opening of the nasolacrimal duct (inferior meatus)", "Pharyngeal recess (fossa of Rosenmüller)", "Choana (posterior nasal aperture)"],
 "Choanae": ["Choanae", "Nares", "Piriform recesses", "Pharyngeal recesses", "Valleculae"],
 "Soft palate (back surface)": ["Soft palate (back surface)", "Pharyngeal tonsil (adenoid)", "Posterior border of the vomer", "Dorsum of the tongue (back)", "Torus tubarius (cartilage)"],
 "Uvula": ["Uvula", "Epiglottis", "Palatine tonsil", "Corniculate cartilage", "Median glossoepiglottic fold"],
 "Epiglottis": ["Epiglottis", "Uvula", "Soft palate", "Thyroid cartilage", "Arytenoid cartilage"],
 "Piriform recess (fossa)": ["Piriform recess (fossa)", "Vallecula (epiglottic)", "Laryngeal ventricle (sinus)", "Pharyngeal recess", "Aryepiglottic fold"],
 "Vestibular fold (false vocal cord)": ["Vestibular fold (false vocal cord)", "Vocal fold (true vocal cord)", "Aryepiglottic fold (inlet edge)", "Ventricle of the larynx (laryngeal sinus)", "Conus elasticus (cricovocal)"],
 "Vocal fold (true vocal cord)": ["Vocal fold (true vocal cord)", "Vestibular fold (false vocal cord)", "Aryepiglottic fold (inlet edge)", "Ventricle of the larynx (sinus)", "Quadrangular membrane (edge)"],
 "Koch's triangle": ["Koch's triangle", "Triangle of Hesselbach", "Fossa ovalis", "Sinus venarum", "Tendon of Todaro"],
 "Membranous part of the interventricular septum": ["Membranous part of the interventricular septum", "Muscular part of the interventricular septum", "Septomarginal trabecula (moderator band)", "Aortic vestibule of the left ventricle", "Supraventricular crest (crista supraventricularis)"],
 "External oblique": ["External oblique", "Internal oblique", "Transversus abdominis", "Rectus abdominis", "Serratus anterior"],
 "Aponeurosis of the external oblique": ["Aponeurosis of the external oblique", "Anterior layer of the rectus sheath", "Aponeurosis of the internal oblique", "Transversalis fascia", "Membranous (Scarpa's) fascia"],
 "Rectus abdominis": ["Rectus abdominis", "External oblique", "Pyramidalis", "Transversus abdominis", "Internal oblique"],
 "Tendinous intersection": ["Tendinous intersection", "Arcuate line of the sheath", "Linea semilunaris", "Linea alba", "Anterior cutaneous nerve"],
 "Umbilicus": ["Umbilicus", "Superficial inguinal ring", "Xiphoid process", "Pubic tubercle", "Linea alba"],
 "Anterior layer of the rectus sheath": ["Anterior layer of the rectus sheath", "Posterior layer of the rectus sheath", "Aponeurosis of the external oblique", "Transversalis fascia", "Membranous (Scarpa's) fascia"],
 "Linea alba": ["Linea alba", "Linea semilunaris", "Arcuate line", "Tendinous intersection", "Median umbilical fold"],
 "Posterior layer of the rectus sheath": ["Posterior layer of the rectus sheath", "Anterior layer of the rectus sheath", "Transversalis fascia", "Parietal peritoneum", "Aponeurosis of the internal oblique"],
 "Inferior epigastric vessels": ["Inferior epigastric vessels", "Superior epigastric vessels", "Superficial epigastric vessels", "Deep circumflex iliac vessels", "Musculophrenic vessels"],
 "Rectus abdominis (cut and turned down)": ["Rectus abdominis (turned down)", "External oblique (turned down)", "Sartorius", "Pyramidalis", "Internal oblique (turned down)"],
 "Superficial inguinal ring": ["Superficial inguinal ring", "Deep inguinal ring", "Saphenous opening (fossa ovalis)", "Conjoint tendon (falx inguinalis)", "Inguinal triangle"],
 "Greater omentum": ["Greater omentum", "Lesser omentum", "Transverse mesocolon", "Mesentery of the small intestine", "Falciform ligament"],
 "Spermatic cord": ["Spermatic cord", "Round ligament of the uterus", "Ilioinguinal nerve", "Great saphenous vein", "Inguinal ligament"],
 "Quadratus lumborum": ["Quadratus lumborum", "Psoas major", "Iliacus", "Transversus abdominis", "Erector spinae"],
 "Iliacus": ["Iliacus", "Psoas major", "Quadratus lumborum", "Gluteus medius", "Obturator internus"],
 "Diaphragm (posterior part)": ["Diaphragm (posterior part)", "Quadratus lumborum (upper part)", "Transversus abdominis (aponeurosis)", "Psoas major (upper end)", "Serratus posterior inferior"],
 "Psoas major": ["Psoas major", "Quadratus lumborum", "Iliacus", "Psoas minor", "Erector spinae"],
 "Superior longitudinal muscle": ["Superior longitudinal muscle", "Inferior longitudinal muscle", "Transverse muscle of tongue", "Vertical muscle of tongue", "Genioglossus"],
 "Hard palate": ["Hard palate", "Soft palate", "Nasal septum", "Inferior nasal concha", "Floor of the nasal cavity"],
 "Genioglossus": ["Genioglossus", "Geniohyoid", "Hyoglossus", "Mylohyoid", "Styloglossus"],
 "Geniohyoid": ["Geniohyoid", "Genioglossus", "Mylohyoid", "Anterior belly of digastric", "Hyoglossus"],
 "Soft palate": ["Soft palate", "Hard palate", "Palatine tonsil", "Epiglottis", "Uvula"],
 "Mylohyoid": ["Mylohyoid", "Geniohyoid", "Genioglossus", "Anterior belly of digastric", "Platysma"],
 "Ascending colon": ["Ascending colon", "Descending colon", "Caecum", "Terminal ileum", "Transverse colon"],
 "Terminal ileum": ["Terminal ileum", "Appendix", "Jejunum", "Ascending colon", "Sigmoid colon"],
 "Caecum": ["Caecum", "Ascending colon", "Terminal ileum", "Sigmoid colon", "Urinary bladder"],
 "Vermiform appendix": ["Vermiform appendix", "Terminal ileum", "Meckel's diverticulum", "Right ureter", "Ileocolic artery"],
 "Small intestine (coils of jejunum and ileum)": ["Small intestine (jejunum and ileum)", "Transverse colon and its mesentery", "Sigmoid colon and mesocolon", "Greater omentum (folded back)", "Ascending and descending colon"],
 "Left colic (splenic) flexure": ["Left colic (splenic) flexure", "Right colic (hepatic) flexure", "Duodenojejunal flexure", "Sigmoid colon", "Descending colon"],
 "Descending colon": ["Descending colon", "Ascending colon", "Sigmoid colon", "Transverse colon", "Jejunum"],
 "Sigmoid colon": ["Sigmoid colon", "Descending colon", "Caecum", "Ileum", "Rectum"],
 "Hepatoduodenal ligament": ["Hepatoduodenal ligament", "Hepatogastric ligament", "Gastrosplenic ligament", "Falciform ligament", "Splenorenal ligament"],
 "Pectinate (dentate) line": ["Pectinate (dentate) line", "Anorectal junction (ring)", "White line (of Hilton)", "Anal verge", "Transverse rectal fold"],
 "Anal columns": ["Anal columns", "Anal valves", "Anal sinuses", "Transverse rectal folds", "Anal glands"],
})
OPTS = {k: v for k, v in OPTS.items() if v}
# the same answer text can appear in other gross files: these keep their existing options
SHARED = {"Superior vena cava", "Trachea", "Chordae tendineae", "Papillary muscle", "Right atrium", "Left ventricle", "Right ventricle", "Left atrium", "Oesophagus", "Azygos vein"}

# Labels cut off by the crop were repaired by hand in the served files: vg7-A (lower "i" -> "ii"),
# vg2-D (third "ii" -> "iii"), vg2-F ("ii" added to the unlabelled line), vg1-L (stray "i" removed).
# Rebuilding the images from the sources undoes those repairs: redo them after a rebuild.
def images(src):
    from PIL import Image
    out = {}
    for sid, key, *_ in ST:
        if not os.path.exists(os.path.join(src, key + '.jpg')): continue
        im = Image.open(os.path.join(src, key + '.jpg')).convert('RGB'); d = {}
        for Lg in (900, 1400):
            if Lg == 1400 and max(im.size) < 1200: continue
            c = im.copy(); c.thumbnail((Lg, Lg), Image.LANCZOS)
            p = 'img/sc/gout-%s-%d.webp' % (key, Lg); c.save(os.path.join(R, p), 'WEBP', quality=82, method=6)
            if Lg == 900: d.update(src=p, w=c.size[0], h=c.size[1])
            else: d.update(src2x=p, w2x=c.size[0])
        out[key] = d
    return out

# "By practical" sets: one per outline, in teaching order (station field "prac"; the old combined sets stay in "set")
PRAC = {"vg1": ("pr-vg1", "Virtual Gross 1: mediastinum and pericardium"), "vg2": ("pr-vg2", "Virtual Gross 2: the heart"),
        "vg3": ("pr-vg3", "Virtual Gross 3: vessels of the head, neck and upper limb"), "s4": ("pr-vg4", "Virtual Gross 4: vessels of the trunk and lower limb"),
        "s10": ("pr-s10", "Session 10: thoracic wall, nose, pharynx and larynx"), "vg7": ("pr-vg7", "Session 11 (Virtual Gross 7): trachea, pleura and lungs"),
        "s15": ("pr-s15", "Session 15: mouth to anal canal"), "s16": ("pr-s16", "Session 16: abdominal walls and peritoneum")}
PRAC_SETS = [{"id": v[0], "title": v[1], "prac": True} for v in PRAC.values()]

def stations(order0=0):
    import glob
    from PIL import Image
    res = []
    for i, (sid, key, sysid, spec, name, qs) in enumerate(ST):
        p9 = 'img/sc/gout-%s-900.webp' % key; p14 = 'img/sc/gout-%s-1400.webp' % key
        w, h = Image.open(os.path.join(R, p9)).size
        im = {"key": "gross/" + key, "src": p9, "w": w, "h": h}
        if os.path.exists(os.path.join(R, p14)): im.update(src2x=p14, w2x=Image.open(os.path.join(R, p14)).size[0])
        im["alt"] = "Specimen from the lecturers' %s outline, with the lecturers' labels" % VG[key[:3]].split(' (')[0]
        im["credit"] = {"by": "KNUST Anatomy lecturers' virtual practical outline", "lic": "used with permission", "url": "", "note": "cropped; labels as set"}
        res.append({"prac": PRAC[key.split("-")[0]][0], "id": "GP-" + sid, "spec": spec, "system": sysid, "set": "gset-2" if key[:3] in ("vg1", "vg2", "vg3", "vg7") else "gset-3", "order": order0 + i, "title": "Station %d" % (i + 1),
                    "lead": VG[key[:3]].split(": ")[0].rstrip(")") + "), specimen " + key.split("-", 1)[1] + ".", "image": im, "pointers": [], "questions": qs, "name": name})
    return res

if __name__ == '__main__':
    if len(sys.argv) > 1: print(len(images(sys.argv[1])), 'images')
    print(len(ST), 'stations,', sum(len(s[5]) for s in ST), 'questions')
