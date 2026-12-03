"""Builds data/steeplechase/mastery.json: 'Label every part' sets for Image MCQs.

One photo per item, stored once. The app draws the coloured pins over the photo for each
question, so the same photo serves every part. Each part gets:
  * an identify question (one red pin, five options, first one right), then
  * follow-up questions about that part (same pin).
At the end of each item, multi-pin questions: 3 or 4 coloured pins, and each option is a full
list (red | green | yellow | blue). Wrong lists are made by swapping or replacing parts.

Coordinates are fractions of the image width and height, checked by eye on zoomed crops
(work/mast/pins.py). Images: img/sc/mast-KEY-900.webp and -1400.webp.

Run: python3 editor/sc-mastery.py /path/to/sources
"""
import json, os, sys, random
from PIL import Image

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = sys.argv[1] if len(sys.argv) > 1 else '/tmp/wc'

def part(name, x, y, opts, explain, follow=(), short=None):
    """opts: the four wrong names (the right one, `short` or `name`, is added first)."""
    return dict(name=name, x=x, y=y, opts=[short or name] + list(opts), explain=explain, follow=list(follow))

def fu(text, opts, explain):
    """follow-up question: opts[0] is right."""
    return dict(text=text, opts=list(opts), explain=explain)

ITEMS = [
 dict(id='MP-01', key='n15', src='img2/n15.jpg', system='abdpel', spec='bone', name='Bony pelvis: front view',
      alt='Articulated bony pelvis seen from the front and a little above: both hip bones, the sacrum and the pubic symphysis',
      credit={"by": "MAKY.OREL", "lic": "CC0", "url": "https://commons.wikimedia.org/wiki/File:Pelvis_-_os_coxae,_os_sacrum_(frontal_view).jpg", "note": "resized; pins added in the app"},
      parts=[
   part('Iliac crest', .18, .09, ['Arcuate line', 'Iliac tubercle', 'Anterior border of the ilium', 'Auricular surface'],
        'The iliac crest is the long curved upper border of the ilium. You can feel it along your side between the ribs and the hip.',
        [fu('A line joining the highest points of the two iliac crests crosses the vertebral column at which level?', ['L4', 'L1', 'L2', 'T12', 'S1'],
            'This is the supracristal plane, at the L4 spinous process (or the L3/L4 gap). Doctors use it to find the right gap for a lumbar puncture, below the end of the spinal cord at L1/L2.')]),
   part('Anterior superior iliac spine', .13, .42, ['Anterior inferior iliac spine (AIIS)', 'Iliopubic eminence', 'Tubercle of the iliac crest', 'Posterior superior iliac spine (PSIS)'],
        'The anterior superior iliac spine (ASIS) is the front end of the iliac crest. It is easy to feel at the front of the hip.',
        [fu('Which ligament stretches from this point to the pubic tubercle?', ['Inguinal ligament', 'Lacunar ligament', 'Pectineal ligament', 'Iliolumbar ligament', 'Sacrotuberous ligament'],
            'The inguinal ligament is the rolled-under lower edge of the external oblique aponeurosis. It runs from the ASIS to the pubic tubercle and forms the floor of the inguinal canal.'),
         fu('Which muscle arises from this point?', ['Sartorius', 'Rectus femoris', 'Gracilis', 'Iliacus', 'Pectineus'],
            'Sartorius arises from the ASIS. Rectus femoris (straight head) arises from the spine just below it, the anterior inferior iliac spine.')],
        short='Anterior superior iliac spine (ASIS)'),
   part('Iliac fossa', .25, .27, ['Gluteal surface of the ilium', 'Acetabular fossa', 'Greater sciatic notch', 'Auricular surface'],
        'The iliac fossa is the smooth, hollow inner surface of the wing of the ilium. It faces forward and inward, towards the abdomen.',
        [fu('Which muscle arises from this surface?', ['Iliacus', 'Psoas major', 'Gluteus medius', 'Quadratus lumborum', 'Obturator internus'],
            'Iliacus fills the iliac fossa. It joins psoas major to form iliopsoas, which inserts on the lesser trochanter of the femur and is the strongest flexor of the hip.')]),
   part('Sacral promontory', .50, .285, ['Ala of the sacrum', 'Body of L5', 'Sacral hiatus', 'Median sacral crest'],
        'The sacral promontory is the front edge of the top of the body of S1. It bulges forward into the pelvis.',
        [fu('Which vertebra forms this landmark?', ['First sacral vertebra (S1)', 'Fifth lumbar vertebra (L5)', 'Second sacral vertebra (S2)', 'Fourth lumbar vertebra (L4)', 'First coccygeal segment'],
            'The promontory is the anterior lip of the body of S1. The line from it to the top of the pubic symphysis is the true conjugate, the front-to-back diameter of the pelvic inlet.')]),
   part('Ala of the sacrum', .40, .25, ['Sacral promontory', 'Iliac fossa', 'Lateral sacral crest', 'Auricular surface of ilium'],
        'The ala (wing) is the flat part of the sacrum on each side of the body of S1. It joins the ilium at the sacroiliac joint.'),
   part('Anterior sacral foramen', .574, .341, ['Posterior sacral foramen', 'Sacral hiatus', 'Obturator foramen', 'Intervertebral foramen'],
        'The four pairs of anterior (pelvic) sacral foramina open on the front of the sacrum, between its fused bodies.',
        [fu('What passes through these openings?', ['Anterior rami of the sacral nerves', 'Posterior rami of the sacral nerves', 'The sacral sympathetic trunk', 'The median sacral artery', 'The filum terminale'],
            'The anterior (ventral) rami of S1 to S4 leave through these foramina and join the sacral plexus. The posterior rami leave through the posterior sacral foramina at the back.')]),
   part('Sacroiliac joint', .35, .33, ['Lumbosacral joint', 'Hip joint', 'Pubic symphysis', 'Sacrococcygeal joint'],
        'The sacroiliac joint is where the auricular (ear-shaped) surfaces of the sacrum and ilium meet, on each side of the sacrum.',
        [fu('What type of joint is it?', ['Synovial plane joint', 'Secondary cartilaginous joint', 'Primary cartilaginous joint', 'Fibrous joint (suture)', 'Synovial hinge joint'],
            'It is a synovial joint of the plane type at the front, held behind by very strong interosseous sacroiliac ligaments (a fibrous part). It moves very little, which makes it stable for carrying body weight.')]),
   part('Pubic symphysis', .513, .62, ['Sacroiliac joint', 'Pubic tubercle', 'Obturator crest', 'Ischiopubic ramus'],
        'The pubic symphysis is the joint in the midline where the bodies of the two pubic bones meet, joined by a disc of fibrocartilage.',
        [fu('What type of joint is it?', ['Secondary cartilaginous joint', 'Primary cartilaginous joint', 'Synovial plane joint', 'Fibrous joint (syndesmosis)', 'Synovial hinge joint'],
            'A symphysis is a secondary cartilaginous joint: hyaline cartilage covers each bone end, and a fibrocartilage disc joins them. It loosens a little in late pregnancy.')]),
   part('Superior pubic ramus', .33, .52, ['Inferior pubic ramus', 'Ramus of the ischium', 'Body of the pubis', 'Body of the ischium'],
        'The superior pubic ramus runs from the body of the pubis outwards and upwards to the acetabulum.',
        [fu('Which sharp ridge on its upper surface continues the pelvic brim?', ['Pecten pubis (pectineal line)', 'Pubic crest', 'Arcuate line of the ilium', 'Obturator crest of the pubis', 'Iliac crest'],
            'The pecten pubis is the sharp ridge on the upper surface of the superior ramus. With the pubic crest, the arcuate line of the ilium and the sacral promontory it forms the pelvic brim (linea terminalis).')]),
   part('Obturator foramen', .40, .66, ['Greater sciatic foramen', 'Lesser sciatic foramen', 'Acetabular notch', 'Pelvic inlet'],
        'The obturator foramen is the large opening in the hip bone below the acetabulum, framed by the pubis and the ischium.',
        [fu('What closes most of this opening in life?', ['Obturator membrane', 'Sacrospinous ligament', 'Inguinal ligament', 'Pubic arcuate ligament', 'Iliopectineal arch'],
            'The obturator membrane closes the foramen except for a small gap at the top, the obturator canal. The obturator nerve and vessels pass through that canal into the thigh.')]),
   part('Ischiopubic ramus', .46, .80, ['Superior pubic ramus', 'Ischial spine', 'Body of the pubis', 'Iliopubic eminence'],
        'The ischiopubic ramus is the bar of bone below the obturator foramen. It is made of the inferior pubic ramus joined to the ramus of the ischium.'),
   part('Ischial tuberosity', .34, .84, ['Ischial spine', 'Lesser trochanter', 'Ischiopubic ramus', 'Body of the pubis'],
        'The ischial tuberosity is the thick, rough lower part of the ischium. You sit on it.',
        [fu('Which group of muscles arises from it?', ['Hamstrings', 'Adductor longus and brevis', 'Gluteus maximus', 'Quadriceps femoris', 'Iliopsoas'],
            'The hamstrings (semitendinosus, semimembranosus and the long head of biceps femoris) arise from the ischial tuberosity. Part of adductor magnus does too.')]),
   part('Pubic arch', .5125, .81, ['Greater sciatic notch', 'Obturator foramen', 'Acetabular notch', 'Pelvic outlet (inferior aperture)'],
        'The pubic arch is formed by the two ischiopubic rami meeting at the pubic symphysis. The angle between them is the subpubic angle.',
        [fu('How does the subpubic angle differ between the sexes?', ['Wider in females', 'Wider in males', 'The same in both sexes'],
            'In females it is about 80 to 90 degrees (roughly the angle between your thumb and index finger). In males it is narrower, about 50 to 60 degrees (the angle between your index and middle fingers). A wide arch helps childbirth.')],
        short='Pubic arch (subpubic angle)'),
 ],
      multi=[['Iliac crest', 'Anterior superior iliac spine', 'Iliac fossa'],
             ['Sacral promontory', 'Ala of the sacrum', 'Anterior sacral foramen', 'Sacroiliac joint'],
             ['Obturator foramen', 'Ischial tuberosity', 'Pubic symphysis']]), dict(id='MP-02', key='w26', src='img/w26.jpg', system='ll', spec='bone', name='Bones of the foot: from above',
      alt='Skeleton of a left foot seen from above, toes to the left and the heel to the right',
      credit={"by": "MAKY.OREL", "lic": "CC0", "url": "https://commons.wikimedia.org/wiki/File:Ossa_pedis_(sin)_-_superior_view.jpg", "note": "resized; pins added in the app"},
      parts=[
   part('Talus', .75, .40, ['Calcaneus', 'Navicular', 'Cuboid', 'Medial cuneiform'],
        'The talus sits on top of the calcaneus. Its upper surface, the trochlea, is the part that fits into the ankle joint.',
        [fu('The trochlea on top of this bone joins which bones at the ankle joint?', ['Tibia and fibula', 'Tibia only', 'Calcaneus and navicular', 'Fibula and calcaneus', 'Tibia and calcaneus'],
            'The ankle (talocrural) joint is between the trochlea of the talus below and the lower ends of the tibia and fibula above, which grip it like a mortise.'),
         fu('Which special feature does this bone have?', ['No muscle attaches to it', 'It is the largest tarsal bone', 'It has a groove for fibularis longus', 'It carries the sustentaculum tali', 'It is a sesamoid bone'],
            'No muscle attaches to the talus. Its blood supply enters mainly through the neck, so a fracture of the neck can cut off the supply to the body (avascular necrosis).')]),
   part('Head of the talus', .655, .40, ['Body of the talus', 'Navicular', 'Medial cuneiform', 'Sustentaculum tali'],
        'The rounded head of the talus points forward and joins the navicular at the talonavicular joint.',
        [fu('Which ligament supports this part from below?', ['Spring ligament', 'Long plantar ligament', 'Deltoid ligament', 'Short plantar ligament', 'Calcaneofibular ligament'],
            'The spring (plantar calcaneonavicular) ligament runs from the sustentaculum tali to the navicular and holds up the head of the talus, keeping up the medial longitudinal arch.')]),
   part('Calcaneus', .86, .57, ['Talus', 'Cuboid', 'Navicular', 'Lateral cuneiform'],
        'The calcaneus (heel bone) is the largest tarsal bone. It takes your weight when you stand and walk.',
        [fu('Which large tendon attaches to the back of this bone?', ['Tendo calcaneus (Achilles)', 'Tibialis posterior tendon', 'Fibularis longus tendon', 'Tibialis anterior tendon', 'Flexor hallucis longus tendon'],
            'The tendo calcaneus (Achilles tendon) of gastrocnemius and soleus attaches to the back of the calcaneus. They lift the heel (plantarflexion).')]),
   part('Navicular', .60, .38, ['Cuboid', 'Medial cuneiform', 'Head of the talus', 'Intermediate cuneiform'],
        'The navicular is the boat-shaped bone on the medial side, between the head of the talus and the three cuneiforms.',
        [fu('Which tendon inserts mainly on the tuberosity of this bone?', ['Tibialis posterior', 'Tibialis anterior', 'Fibularis longus', 'Flexor hallucis longus', 'Extensor hallucis longus'],
            'Tibialis posterior inserts mainly on the navicular tuberosity (with slips to other tarsal bones). It inverts the foot and supports the medial arch.')]),
   part('Medial cuneiform', .519, .353, ['Intermediate cuneiform', 'Lateral cuneiform', 'Navicular', 'Base of first metatarsal'],
        'The medial cuneiform is the largest of the three cuneiforms. It joins the navicular behind and the first metatarsal in front.',
        [fu('Which two tendons attach to this bone and the base of the first metatarsal?', ['Tibialis anterior and fibularis longus', 'Tibialis posterior and fibularis brevis', 'Extensor hallucis longus and brevis', 'Flexor hallucis longus and brevis', 'Fibularis tertius and tibialis anterior'],
            'Tibialis anterior (from the front) and fibularis longus (from under the foot) both attach here. Together they work like a stirrup under the medial side of the foot.')]),
   part('Intermediate cuneiform', .529, .419, ['Medial cuneiform', 'Lateral cuneiform', 'Cuboid', 'Base of second metatarsal'],
        'The intermediate cuneiform is the smallest cuneiform. It is set back, so the base of the second metatarsal locks in between the medial and lateral cuneiforms.'),
   part('Lateral cuneiform', .529, .488, ['Intermediate cuneiform', 'Medial cuneiform', 'Cuboid', 'Navicular'],
        'The lateral cuneiform lies between the intermediate cuneiform and the cuboid, and joins the third metatarsal.'),
   part('Cuboid', .57, .56, ['Calcaneus', 'Lateral cuneiform', 'Navicular', 'Base of fifth metatarsal'],
        'The cuboid is the cube-shaped bone on the lateral side, between the calcaneus behind and the fourth and fifth metatarsals in front.',
        [fu('Which tendon runs in the groove on the underside of this bone?', ['Fibularis longus', 'Fibularis brevis', 'Tibialis posterior', 'Flexor digitorum longus', 'Flexor hallucis longus'],
            'The fibularis (peroneus) longus tendon turns under the foot in the groove on the cuboid, then crosses the sole to the medial cuneiform and first metatarsal.')]),
   part('First metatarsal', .373, .384, ['Second metatarsal', 'Proximal phalanx of the great toe', 'Medial cuneiform', 'Fifth metatarsal'],
        'The first metatarsal is the shortest and thickest metatarsal. Its head carries two sesamoid bones underneath and takes much of the weight when you push off.'),
   part('Second metatarsal', .379, .455, ['First metatarsal', 'Third metatarsal', 'Intermediate cuneiform', 'Fourth metatarsal'],
        'The second metatarsal is the longest metatarsal. Its base is wedged between the cuneiforms, which makes it the most fixed one.',
        [fu('Which metatarsal most often gets a stress (march) fracture?', ['Second metatarsal', 'First metatarsal', 'Fifth metatarsal', 'Fourth metatarsal'],
            'The long, fixed second metatarsal takes repeated load in long marches or running and is the classic site of a stress (march) fracture, with the third close behind.')]),
   part('Fifth metatarsal', .47, .662, ['Fourth metatarsal', 'Cuboid', 'First metatarsal', 'Third metatarsal'],
        'The fifth metatarsal is on the lateral edge of the foot. Its base sticks out as a tuberosity you can feel on the side of the foot.'),
   part('Tuberosity of the fifth metatarsal', .55, .665, ['Head of the fifth metatarsal', 'Tuberosity of the navicular bone', 'Groove on the cuboid', 'Base of the fourth metatarsal'],
        'The tuberosity is the bump at the base of the fifth metatarsal, on the outer edge of the foot.',
        [fu('Which tendon inserts here, and can pull it off in an inversion injury?', ['Fibularis brevis', 'Fibularis longus', 'Tibialis anterior', 'Extensor digitorum longus', 'Tibialis posterior'],
            'Fibularis (peroneus) brevis inserts on the tuberosity. A sudden twist inward (inversion) can pull off a small piece of bone with it: an avulsion fracture.')]),
   part('Proximal phalanx of the great toe', .2115, .391, ['Distal phalanx of the great toe', 'First metatarsal', 'Middle phalanx of the second toe', 'Head of the first metatarsal'],
        'The great toe has two phalanges: a proximal and a distal one. The proximal phalanx joins the head of the first metatarsal.',
        [fu('How many phalanges does the great toe have?', ['Two', 'Three', 'One', 'Four'],
            'Like the thumb, the great toe (hallux) has only two phalanges, proximal and distal. The other toes have three each.')]),
   part('Distal phalanx of the great toe', .119, .379, ['Proximal phalanx of the great toe', 'Middle phalanx of the great toe', 'Head of the first metatarsal', 'Sesamoid bone'],
        'The distal phalanx is the tip bone of the great toe, under the nail.'),
 ],
      multi=[['Talus', 'Navicular', 'Medial cuneiform', 'Cuboid'],
             ['Calcaneus', 'Cuboid', 'Tuberosity of the fifth metatarsal'],
             ['First metatarsal', 'Proximal phalanx of the great toe', 'Distal phalanx of the great toe'],
             ['Medial cuneiform', 'Intermediate cuneiform', 'Lateral cuneiform']]),
 dict(id='MP-03', key='w04', src='img/w04.jpg', system='hn', spec='bone', name='Mandible: side view',
      alt='A mandible seen from the side, chin to the right; the inner surface of the far ramus shows behind',
      credit={"by": "MAKY.OREL", "lic": "CC0", "url": "https://commons.wikimedia.org/wiki/File:Cranium_-_mandibula_(lateral_view).jpg", "note": "resized; pins added in the app"},
      parts=[
   part('Condylar process', .215, .355, ['Coronoid process', 'Mandibular notch', 'Angle of the mandible', 'Styloid process'],
        'The condylar process is the back of the two processes at the top of the ramus. Its rounded head fits into the mandibular fossa of the temporal bone.',
        [fu('Which joint does its head form?', ['Temporomandibular joint', 'Atlanto-occipital joint', 'Incudomallear joint', 'Zygomaticotemporal suture', 'Lateral atlanto-axial joint'],
            'The head of the condyle and the mandibular fossa of the temporal bone form the temporomandibular joint (TMJ). It has an articular disc inside.'),
         fu('Which muscle inserts on the front of its neck?', ['Lateral pterygoid', 'Medial pterygoid', 'Temporalis', 'Masseter', 'Buccinator'],
            'Lateral pterygoid inserts on the pterygoid fovea on the front of the neck of the condyle and on the disc. It pulls the condyle forward to open the mouth.')]),
   part('Coronoid process', .325, .36, ['Condylar process', 'Mandibular notch', 'Styloid process', 'Lingula'],
        'The coronoid process is the thin, pointed front process at the top of the ramus.',
        [fu('Which muscle inserts on it?', ['Temporalis', 'Masseter', 'Lateral pterygoid', 'Medial pterygoid', 'Buccinator'],
            'Temporalis passes down deep to the zygomatic arch and inserts on the coronoid process and the front of the ramus. It closes the jaw and its back fibres pull it backwards.')]),
   part('Mandibular notch', .287, .395, ['Coronoid process', 'Mental foramen', 'Mandibular foramen', 'Angle of the mandible'],
        'The mandibular notch is the curved dip between the coronoid and condylar processes.',
        [fu('Which nerve and vessels pass through this notch to reach the masseter?', ['Masseteric nerve and vessels', 'Buccal nerve and vessels', 'Lingual nerve and vessels', 'Inferior alveolar nerve and vessels', 'Auriculotemporal nerve and vessels'],
            'The masseteric nerve (from the mandibular nerve, V3) and the masseteric vessels pass laterally through the notch to supply the masseter.')]),
   part('Ramus of the mandible', .31, .52, ['Body of the mandible', 'Angle of the mandible', 'Alveolar part', 'Coronoid process'],
        'The ramus is the flat, upright part at the back of the mandible. It carries the condylar and coronoid processes at the top.',
        [fu('Which muscle covers the outer surface of the ramus?', ['Masseter', 'Temporalis', 'Medial pterygoid', 'Lateral pterygoid', 'Buccinator'],
            'Masseter runs from the zygomatic arch to the outer surface of the ramus and angle. Medial pterygoid covers the inner surface in the same way.')]),
   part('Angle of the mandible', .355, .68, ['Ramus of the mandible', 'Mental protuberance', 'Condylar process', 'Body of the mandible'],
        'The angle is the corner where the back edge of the ramus meets the lower border of the body.',
        [fu('Which ligament runs from the styloid process to near this angle?', ['Stylomandibular ligament', 'Sphenomandibular ligament', 'Stylohyoid ligament', 'Lateral temporomandibular ligament', 'Pterygomandibular raphe'],
            'The stylomandibular ligament runs from the styloid process to the angle and back of the ramus. It is a thickening of the deep cervical fascia.')]),
   part('Body of the mandible', .52, .64, ['Ramus of the mandible', 'Angle of the mandible', 'Mental protuberance', 'Coronoid process'],
        'The body is the horizontal, horseshoe-shaped part that carries the lower teeth.'),
   part('Alveolar part', .55, .56, ['Base of the mandible', 'Oblique line', 'Mylohyoid line', 'Mental protuberance'],
        'The alveolar part is the upper edge of the body that holds the sockets (alveoli) of the teeth. When teeth are lost, it slowly wears away.'),
   part('Mental foramen', .605, .677, ['Mandibular foramen', 'Infraorbital foramen', 'Supraorbital foramen', 'Mandibular notch'],
        'The mental foramen is the small hole on the outer surface of the body, usually below the second premolar.',
        [fu('Which nerve comes out through it?', ['Mental nerve', 'Lingual nerve', 'Buccal nerve', 'Infraorbital nerve', 'Mylohyoid nerve'],
            'The mental nerve is the end branch of the inferior alveolar nerve. It supplies the skin of the chin and the lower lip.')]),
   part('Mental protuberance', .735, .665, ['Mental foramen', 'Angle of the mandible', 'Alveolar part', 'Genial tubercles'],
        'The mental protuberance is the triangular bump at the front of the chin.'),
   part('Mandibular foramen', .585, .447, ['Mental foramen (near side)', 'Foramen ovale', 'Mandibular notch (far side)', 'Lingula of the far ramus'],
        'Here you see the inner surface of the far ramus. The mandibular foramen is the opening near its centre, leading into the mandibular canal.',
        [fu('Which nerve enters the mandible through this opening?', ['Inferior alveolar nerve', 'Lingual nerve', 'Mental nerve', 'Auriculotemporal nerve', 'Nerve to mylohyoid'],
            'The inferior alveolar nerve and vessels enter the mandibular foramen and run in the mandibular canal to supply the lower teeth. Dentists inject local anaesthetic near here.')],
        short='Mandibular foramen (far side)'),
 ],
      multi=[['Condylar process', 'Coronoid process', 'Mandibular notch'],
             ['Angle of the mandible', 'Body of the mandible', 'Mental foramen', 'Mental protuberance'],
             ['Ramus of the mandible', 'Alveolar part', 'Mandibular foramen']]),
 dict(id='MP-04', key='w05', src='img/w05.jpg', system='back', spec='bone', name='Atlas (C1): from above',
      alt='The atlas, first cervical vertebra, seen from above: a ring of bone with two lateral masses',
      credit={"by": "MAKY.OREL", "lic": "CC0", "url": "https://commons.wikimedia.org/wiki/File:Vertebra_-_atlas.jpg", "note": "resized; pins added in the app"},
      parts=[
   part('Anterior arch', .51, .715, ['Posterior arch', 'Lateral mass', 'Transverse process', 'Anterior tubercle'],
        'The anterior arch is the short, front part of the ring. The atlas has no body: the dens of the axis takes its place.',
        [fu('Which part of the axis touches a facet on the back of this arch?', ['Dens (odontoid process)', 'Body of the axis', 'Spinous process of the axis', 'Superior articular facet', 'Transverse process of the axis'],
            'The dens of the axis touches the facet on the back of the anterior arch. The transverse ligament holds it there from behind, forming the median atlanto-axial joint.')]),
   part('Anterior tubercle', .505, .775, ['Posterior tubercle', 'Transverse process', 'Lateral mass', 'Anterior arch'],
        'The anterior tubercle is the small bump in the middle of the front of the anterior arch.',
        [fu('Which neck muscle attaches here?', ['Longus colli', 'Longus capitis', 'Rectus capitis posterior minor', 'Scalenus anterior', 'Semispinalis capitis'],
            'Longus colli (a deep front neck muscle) attaches to the anterior tubercle of the atlas, as does the anterior longitudinal ligament.')]),
   part('Posterior arch', .40, .31, ['Anterior arch', 'Lateral mass', 'Lamina of the axis', 'Transverse process'],
        'The posterior arch is the longer, curved back part of the ring. It is thin and can break in a fall onto the head.'),
   part('Posterior tubercle', .515, .265, ['Anterior tubercle', 'Spinous process', 'Transverse process', 'Lateral mass'],
        'The posterior tubercle is a small bump on the back of the posterior arch. The atlas has no proper spinous process; this is all that is left of it.',
        [fu('Which small suboccipital muscle arises here?', ['Rectus capitis posterior minor', 'Rectus capitis posterior major', 'Obliquus capitis inferior', 'Obliquus capitis superior', 'Longus colli'],
            'Rectus capitis posterior minor runs from the posterior tubercle of the atlas up to the occipital bone. Rectus capitis posterior major comes from the spine of the axis instead.')]),
   part('Superior articular facet', .29, .56, ['Inferior articular facet', 'Facet for the dens', 'Transverse process', 'Vertebral foramen'],
        'The superior articular facets are the large kidney-shaped hollows on top of the lateral masses.',
        [fu('Which bone does it join, and which movement happens there?', ['Occipital condyle: nodding (yes)', 'Occipital condyle: rotation (no)', 'Axis: nodding (yes)', 'Axis: rotation (no)', 'Mastoid process: nodding (yes)'],
            'The occipital condyles sit in these facets at the atlanto-occipital joints, where you nod (the yes movement). Turning the head (no) happens between atlas and axis.')]),
   part('Transverse process', .14, .50, ['Lateral mass', 'Posterior tubercle', 'Anterior tubercle', 'Superior articular facet'],
        'The transverse processes of the atlas are long and stick out far to the sides. You can feel their tips between the mastoid process and the angle of the jaw.'),
   part('Foramen transversarium', .212, .585, ['Vertebral foramen', 'Intervertebral foramen', 'Groove for vertebral artery', 'Jugular foramen'],
        'The foramen transversarium is the hole in each transverse process of a cervical vertebra.',
        [fu('Which artery passes through it?', ['Vertebral artery', 'Internal carotid artery', 'Ascending cervical artery', 'Deep cervical artery', 'Occipital artery'],
            'The vertebral artery runs up through the foramina transversaria of C6 to C1, then curves back over the posterior arch of the atlas to enter the skull through the foramen magnum.')]),
   part('Groove for the vertebral artery', .33, .42, ['Foramen transversarium', 'Posterior tubercle', 'Superior articular facet', 'Facet for the dens on the arch'],
        'On top of the posterior arch, just behind each lateral mass, is a groove where the vertebral artery curves backwards.',
        [fu('Which nerve lies in this groove with the artery?', ['Suboccipital nerve (C1)', 'Greater occipital nerve (C2)', 'Lesser occipital nerve', 'Third occipital nerve (C3)', 'Accessory nerve (CN XI)'],
            'The suboccipital nerve (posterior ramus of C1) lies between the artery and the bone here. It supplies the small suboccipital muscles.')]),
   part('Vertebral foramen', .50, .47, ['Foramen transversarium', 'Foramen magnum', 'Intervertebral foramen', 'Groove for the vertebral artery'],
        'The vertebral foramen of the atlas is large. The front part holds the dens, the back part the spinal cord.',
        [fu('Which ligament divides this opening into a front part for the dens and a back part for the spinal cord?', ['Transverse ligament of the atlas', 'Alar ligament', 'Apical ligament of the dens', 'Tectorial membrane', 'Posterior atlanto-occipital membrane'],
            'The transverse ligament of the atlas runs between the two lateral masses behind the dens. If it tears, the dens can press on the spinal cord.')]),
 ],
      multi=[['Anterior arch', 'Posterior arch', 'Superior articular facet'],
             ['Anterior tubercle', 'Posterior tubercle', 'Transverse process', 'Foramen transversarium'],
             ['Vertebral foramen', 'Groove for the vertebral artery', 'Superior articular facet']]),
]

COL = ['red', 'green', 'yellow', 'blue']

def multi_opts(names, pool, rnd):
    """right list first, then four wrong lists: two swaps and two replacements from the same photo."""
    right = list(names); outs = [right]; seen = {tuple(right)}
    others = [p for p in pool if p not in names]
    tries = 0
    while len(outs) < 5 and tries < 200:
        tries += 1; o = list(right)
        if len(outs) < 3 or not others:
            i, j = rnd.sample(range(len(o)), 2); o[i], o[j] = o[j], o[i]
        else:
            i = rnd.randrange(len(o)); o[i] = rnd.choice(others)
            if rnd.random() < .5: a, b = rnd.sample(range(len(o)), 2); o[a], o[b] = o[b], o[a]
        if tuple(o) not in seen: seen.add(tuple(o)); outs.append(o)
    return [' | '.join(o) for o in outs]

def build():
    out = []
    for it in ITEMS:
        src = os.path.join(SRC, it['src']); im = Image.open(src).convert('RGB'); W, H = im.size
        img = {}
        for L, tag in ((900, 'src'), (1400, 'src2x')):
            c = im.copy(); c.thumbnail((L, L)); p = 'img/sc/mast-%s-%d.webp' % (it['key'], L)
            c.save(os.path.join(R, p), 'WEBP', quality=80, method=6); img[tag] = p
            if L == 900: img['w'], img['h'] = c.size
            else: img['w2x'] = c.size[0]
        img['alt'] = it['alt']; img['credit'] = it['credit']
        qs, byname, rnd = [], {}, random.Random(it['id'])
        for n, p in enumerate(it['parts'], 1):
            byname[p['name']] = p; pin = [dict(x=p['x'], y=p['y'], c='red')]
            qs.append(dict(k='p%d' % n, type='short', text='Identify the part marked by the red pin', answer=p['opts'][0], opts=p['opts'], explain=p['explain'], pins=pin))
            for m, f in enumerate(p['follow'], 1):
                qs.append(dict(k='p%d%s' % (n, 'abcdef'[m - 1]), type='short', text=f['text'], answer=f['opts'][0], opts=f['opts'], explain=f['explain'], pins=pin, about=p['opts'][0]))
        pool = [p['name'] for p in it['parts']]
        for n, names in enumerate(it.get('multi', []), 1):
            cols = COL[:len(names)]
            opts = multi_opts(names, pool, rnd)
            qs.append(dict(k='m%d' % n, type='short', text='Identify the parts marked by the ' + ', '.join(cols[:-1]) + ' and ' + cols[-1] + ' pins', answer=opts[0], opts=opts, multi=cols,
                           explain='Read the pins in order: ' + '; '.join('%s: %s' % (c.capitalize(), x) for c, x in zip(cols, names)) + '.',
                           pins=[dict(x=byname[x]['x'], y=byname[x]['y'], c=c) for c, x in zip(cols, names)]))
        out.append(dict(id=it['id'], spec=it['spec'], system=it['system'], set='mset-1', order=len(out), title=it['name'], lead='', name=it['name'], image=img, pointers=[], questions=qs))
    systems = json.load(open(os.path.join(R, 'data/steeplechase/grossorig.json')))['systems']
    d = {"note": "Label every part: one photo, pins drawn by the app. Built by editor/sc-mastery.py.", "systems": systems,
         "sets": [{"id": "mset-1", "title": "Label every part"}], "stations": out}
    json.dump(d, open(os.path.join(R, 'data/steeplechase/mastery.json'), 'w'), ensure_ascii=False, indent=1)
    # the same quality rules as the hand-written options: no duplicates, right answer not the longest
    for st in out:
        for q in st['questions']:
            o = q['opts']; assert len(o) == len(set(o)), (st['id'], q['k'])
            if len(o) > 2 and not q.get('multi') and len(o[0]) > max(len(x) for x in o[1:]) + 2: print('right answer is longest:', st['id'], q['k'], o[0])
    print(len(out), 'items,', sum(len(s['questions']) for s in out), 'questions')

build()
