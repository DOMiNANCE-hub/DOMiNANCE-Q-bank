import os, sys; sys.path.insert(0, os.path.dirname(__file__))
from _h import S, P

ST = [
("Parts of a growing long bone",
 "Imagine the femur of a 10-year-old sawn in half lengthwise, showing a long shaft, two wide ends, and a thin line of cartilage near each end.",
 [P("a", "Name the parts", ["Diaphysis (shaft)", "Epiphysis (end)", "Metaphysis (flared part of the shaft next to the plate)", "Epiphyseal (growth) plate"], 4, "The epiphyseal plate is the line of cartilage. When growth stops it turns to bone, leaving an epiphyseal line."),
  S("b", "Which part makes the bone grow in length?", "Epiphyseal (growth) plate", "Cartilage cells multiply on the epiphysis side of the plate and are replaced by bone on the metaphysis side. A fracture through the plate in a child can stunt growth.", ["epiphyseal plate", "growth plate", "epiphyseal growth plate", "physis", "epiphyseal cartilage"]),
  S("c", "Which part is the commonest site of bone infection (osteomyelitis) in children?", "Metaphysis", "The metaphysis has many hairpin loops of blood vessels where blood flows slowly, so bacteria in the blood settle there easily.", ["metaphysis"]),
  S("d", "Name the artery that enters the shaft through a hole leading to the marrow", "Nutrient artery", "The nutrient foramen points away from the end that grows more ('to the elbow I go, from the knee I flee'), so in the arm it points towards the elbow and in the leg away from the knee.", ["nutrient artery", "nutrient"])]),

("Classifying bones by shape",
 "On a tray you have a femur, a carpal bone, a parietal bone, a vertebra and a patella.",
 [P("a", "Classify each by shape", ["Femur: long bone", "Carpal: short bone", "Parietal: flat bone", "Vertebra: irregular bone", "Patella: sesamoid bone"], 5, "A long bone has a shaft and two ends. Short bones are cube-shaped. Flat bones are two plates of compact bone with spongy bone (diploë) between. Sesamoid bones develop in tendons."),
  S("b", "What type of bone, such as the maxilla, contains air spaces?", "Pneumatic bone", "Pneumatic bones (maxilla, frontal, sphenoid, ethmoid, mastoid part of the temporal) contain air-filled sinuses, which lighten the skull and give resonance to the voice.", ["pneumatic", "pneumatic bone", "pneumatised bone"]),
  S("c", "Which long bone lies horizontally and has no medullary (marrow) cavity?", "Clavicle", "The clavicle is an unusual long bone: it lies horizontally, has no medullary cavity, and is formed mostly in membrane.", ["clavicle", "collar bone", "collarbone"])]),

("Ossification",
 "Think about how bones are formed before birth and during growth.",
 [P("a", "Name the two ways bone forms, with an example of each", ["Intramembranous: directly in mesenchyme, e.g. flat bones of the skull vault, clavicle", "Endochondral: by replacing a cartilage model, e.g. long bones, vertebrae, base of the skull"], 2, "The skull vault forms in membrane, which is why the newborn skull has fontanelles; the skull base forms in cartilage."),
  S("b", "Which bone is the first in the body to start ossifying?", "Clavicle", "The clavicle begins ossifying in the 5th–6th week of development, from two primary centres in the shaft. Its sternal end has the last secondary centre to fuse (in the mid-20s).", ["clavicle", "collar bone", "collarbone"]),
  S("c", "Where does the primary ossification centre of a long bone appear?", "In the shaft (diaphysis)", "Primary centres appear in the diaphysis before birth; secondary centres appear in the epiphyses, mostly after birth.", ["diaphysis", "shaft", "in the shaft", "middle of the shaft"]),
  S("d", "Which secondary centre is usually present at birth, so that it is used to judge whether a baby is full-term?", "Lower end of the femur", "The secondary centre at the lower end of the femur appears just before birth. Its presence on X-ray suggests the baby is mature.", ["lower end of femur", "distal femur", "distal end of femur", "lower end of the femur", "distal femoral epiphysis"])]),

("A typical rib",
 "Pick up a typical rib, such as the 6th, and turn it in your hand from its back end to its front end.",
 [P("a", "Name its parts from back to front", ["Head (with two facets)", "Neck", "Tubercle", "Angle", "Shaft (body) with the costal groove"], 4, "The head joins the bodies of two vertebrae; the tubercle joins the transverse process of its own vertebra. The front end joins its costal cartilage."),
  S("b", "On which edge of the inner surface is the costal groove?", "Lower (inferior) edge", "The costal groove runs along the lower edge of the inner surface and protects the intercostal vein, artery and nerve. That is why needles enter just above a rib.", ["lower edge", "inferior border", "lower border", "inferior edge", "inferior"]),
  P("c", "Name the atypical ribs", ["1st", "2nd", "10th", "11th", "12th"], 5, "The 1st is short, broad and flat; the 2nd has a rough tuberosity for serratus anterior; the 10th–12th have one facet on the head; the 11th and 12th have no neck or tubercle."),
  P("d", "Which ribs are true, false and floating?", ["True: 1–7 (each joins the sternum by its own cartilage)", "False: 8–10 (join the cartilage above)", "Floating: 11–12 (free front ends)"], 3, "Strictly, the floating ribs are also false ribs, because they do not reach the sternum.")]),

("The first rib",
 "You are handed a short, broad, flat rib, very strongly curved, with a small sharp bump on its inner border.",
 [S("a", "Which rib is it?", "First rib", "The first rib is the shortest, broadest and most curved. Its surfaces face up and down, not in and out.", ["first rib", "1st rib", "first", "1st"]),
  S("b", "Name the bump and the muscle attached to it", "Scalene tubercle, for scalenus anterior", "Scalenus anterior inserts on the scalene tubercle. It is the key landmark: the subclavian vein passes in front of it, the subclavian artery behind.", ["scalene tubercle", "scalene tubercle scalenus anterior", "scalenus anterior", "tubercle for scalenus anterior"]),
  P("c", "What crosses the upper surface in front of and behind this bump?", ["In front: subclavian vein", "Behind: subclavian artery and the lower trunk of the brachial plexus"], 2, "They leave grooves on the upper surface of the rib."),
  S("d", "An extra rib arising from C7 compresses these structures, causing a cold, numb hand. What is this condition called?", "Thoracic outlet syndrome (cervical rib)", "A cervical rib raises the floor of the passage the artery and lower trunk cross, squeezing them. The T1 root is most often affected, causing weakness of the small hand muscles.", ["thoracic outlet syndrome", "cervical rib syndrome", "cervical rib"])]),

("Sternum",
 "Picture the sternum from the front, from the notch at its top to the small tip at its bottom.",
 [P("a", "Name its three parts", ["Manubrium", "Body", "Xiphoid process"], 3, "The manubrium lies at T3–T4, the body at T5–T9 and the xiphoid at T9 to T10."),
  S("b", "Which costal cartilage joins the sternum at the sternal angle?", "2nd costal cartilage", "So the sternal angle is the starting point for counting ribs. The 1st cartilage joins the manubrium alone and is hard to feel under the clavicle.", ["2nd costal cartilage", "second costal cartilage", "2nd", "second", "2nd rib"]),
  S("c", "Which bone joins the notch at each side of the top part of the sternum?", "Clavicle", "The clavicular notches form the sternoclavicular joints, the only bony joint between the upper limb and the trunk.", ["clavicle", "collar bone"]),
  S("d", "At what vertebral level is the xiphisternal joint?", "T9", "The xiphisternal joint lies at T9, at the level of the lower border of the heart and the upper surface of the liver.", ["t9", "ninth thoracic", "9th thoracic"])]),

("Vertebrae by region",
 "Three vertebrae lie on the table. The first has a hole in each transverse process. The second has small round facets on the sides of its body. The third has a large kidney-shaped body and a short, square spine.",
 [P("a", "Name the region of each", ["Hole in each transverse process: cervical", "Facets on the body: thoracic", "Large kidney-shaped body: lumbar"], 3, "The sacrum and coccyx are fused vertebrae."),
  S("b", "Which cervical vertebra has the longest spine, not forked, felt at the base of the neck?", "C7 (vertebra prominens)", "C7 has a long, non-bifid spine that is the first easily felt at the back of the neck. Catch: T1 is often just as prominent.", ["c7", "vertebra prominens", "seventh cervical vertebra", "7th cervical"]),
  S("c", "Between which lumbar spines is a lumbar puncture done in adults?", "L3/L4 or L4/L5", "In adults the spinal cord ends at about L1/L2, so a needle below L3 enters the CSF without hitting the cord. In newborns the cord ends lower (about L3).", ["l3 l4", "l3/l4", "l4 l5", "l4/l5", "l3-l4", "l4-l5", "l3 l4 or l4 l5"]),
  S("d", "A line joining the highest points of the iliac crests crosses which vertebra?", "L4", "The supracristal plane, through the L4 spine, guides lumbar puncture.", ["l4", "fourth lumbar", "4th lumbar", "l4 spine"])]),

("Male and female pelvis",
 "Two pelves lie side by side. One has a wide, round inlet and a wide angle beneath the pubic symphysis. The other has a heart-shaped inlet and a narrow angle.",
 [S("a", "Which is the female pelvis?", "The one with the round inlet and wide subpubic angle", "The female pelvis is built for childbirth: a wide, roomy canal with a round inlet.", ["first", "the first", "round inlet", "wide subpubic angle", "the first one", "round inlet and wide subpubic angle", "round"]),
  P("b", "State three features of the female pelvis", ["Round or oval inlet", "Wide subpubic angle (about 80–90° or more, vs about 50–60° in men)", "Wide greater sciatic notch", "Shallower, wider pelvis with lighter bones", "Smaller acetabulum", "Oval or triangular obturator foramen"], 3, "The subpubic angle can be judged with your hand: the angle between thumb and index finger is about female; between index and middle finger, about male."),
  S("c", "Where do the three bones of the hip bone meet?", "Acetabulum", "The ilium, ischium and pubis meet at a Y-shaped cartilage in the acetabulum and fuse by about 15–17 years.", ["acetabulum"]),
  S("d", "Name the bony point at the front end of the iliac crest, felt easily under the skin", "Anterior superior iliac spine", "The ASIS gives attachment to the inguinal ligament and sartorius. It is used to measure leg length (ASIS to medial malleolus).", ["anterior superior iliac spine", "asis"])]),

("Upper limb: bones and the nerves at risk",
 "Think of places where a nerve lies directly against a bone of the upper limb, so that it is at risk when that bone breaks.",
 [P("a", "Match each site with the nerve at risk", ["Surgical neck of the humerus: axillary nerve", "Radial groove of the shaft: radial nerve", "Back of the medial epicondyle: ulnar nerve", "Supracondylar region of the humerus: median nerve (and brachial artery)"], 4, "Supracondylar fractures are common in children; damage to the brachial artery here can cause Volkmann's ischaemic contracture of the forearm flexors."),
  S("b", "A young man falls on his outstretched hand and is tender in the anatomical snuffbox. Which bone has he most likely broken?", "Scaphoid", "The scaphoid lies in the floor of the anatomical snuffbox and is the most commonly fractured carpal bone. The fracture may not show on the first X-ray.", ["scaphoid"]),
  S("c", "What is the main risk of this fracture, and to which fragment?", "Avascular necrosis of the proximal fragment", "Blood enters the scaphoid mostly from its distal end, so a fracture across the waist can cut off the supply to the proximal part, which may die.", ["avascular necrosis of proximal fragment", "avascular necrosis", "avn of proximal fragment", "proximal fragment avascular necrosis", "avascular necrosis proximal"])]),

("Lower limb: bones and structures at risk",
 "Think of the bones of the lower limb that have nerves or vessels close against them, and the injuries that put those structures at risk.",
 [P("a", "Match each injury with the structure at risk", ["Fracture of the neck of the fibula: common fibular nerve", "Posterior dislocation of the hip: sciatic nerve", "Supracondylar fracture of the femur: popliteal artery", "Intracapsular fracture of the femoral neck: retinacular branches of the medial circumflex femoral artery"], 3, "In a supracondylar femur fracture, the lower fragment is tipped backwards by gastrocnemius and can tear the popliteal artery."),
  S("b", "Which bone of the leg lies just under the skin along its whole medial surface, so its fractures are often open?", "Tibia", "The medial surface of the tibia has no muscle over it, so a fracture easily breaks the skin. Its blood supply is also poor in its lower third, so fractures there heal slowly.", ["tibia", "shin bone", "shinbone"]),
  S("c", "A twisting ankle injury (foot turned inwards) most often breaks which part of a leg bone?", "Lateral malleolus (of the fibula)", "With inversion, the lateral ligament is stretched and may tear, or the lateral malleolus is pulled off. With eversion, the strong deltoid ligament usually holds and the medial malleolus breaks instead.", ["lateral malleolus", "lateral malleolus of fibula", "fibula", "distal fibula"])]),

("Skull: foramina of the middle cranial fossa",
 "Imagine looking down on the floor of the middle cranial fossa, at the openings in and around the greater wing of the sphenoid.",
 [P("a", "Name what passes through each of these: foramen rotundum, foramen ovale, foramen spinosum", ["Foramen rotundum: maxillary nerve (V2)", "Foramen ovale: mandibular nerve (V3)", "Foramen spinosum: middle meningeal artery"], 3, "They lie in a curve from front to back: rotundum, ovale, spinosum. The lesser petrosal nerve and accessory meningeal artery also pass through the foramen ovale."),
  P("b", "Name three structures that pass through the superior orbital fissure", ["Oculomotor nerve (III)", "Trochlear nerve (IV)", "Abducent nerve (VI)", "Ophthalmic nerve branches: lacrimal, frontal and nasociliary", "Superior ophthalmic vein"], 3, "A lesion here paralyses all the eye muscles and numbs the forehead (superior orbital fissure syndrome)."),
  P("c", "What passes through the optic canal?", ["Optic nerve (II)", "Ophthalmic artery"], 2, "Catch: the ophthalmic artery is the only artery in the optic canal; the ophthalmic veins pass through the superior orbital fissure."),
  P("d", "Name three structures passing through the jugular foramen", ["Glossopharyngeal nerve (IX)", "Vagus nerve (X)", "Accessory nerve (XI)", "Internal jugular vein (from the sigmoid sinus)", "Inferior petrosal sinus"], 3, "A tumour here can paralyse IX, X and XI together (jugular foramen syndrome). Catch: the hypoglossal nerve (XII) leaves through its own canal.")]),
]
