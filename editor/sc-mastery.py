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

DRV = '/home/claude/work/drive/clean/'  # cleaned photos (labels wiped by work/drive/wipe.py)
def A90(title, by='Anatomist90'):
    return {"by": by, "lic": "CC BY-SA 3.0", "url": "https://commons.wikimedia.org/wiki/User:Anatomist90", "note": title + '; labels removed, pins added in the app'}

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
        [fu('What is the usual subpubic angle in an adult female pelvis?', ['About 80–90 degrees', 'About 50–60 degrees', 'About 30–40 degrees', 'About 110–120 degrees', 'About 140–150 degrees'],
            'In females it is about 80 to 90 degrees (roughly the angle between your thumb and index finger). In males it is narrower, about 50 to 60 degrees (index and middle fingers). A wide arch helps childbirth.')],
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
        [fu('Which joint is deformed in hallux valgus (a bunion)?', ['First metatarsophalangeal joint', 'First tarsometatarsal joint', 'Interphalangeal joint of the great toe', 'Second metatarsophalangeal joint', 'Talonavicular joint'],
            'In hallux valgus the great toe bends towards the other toes at the first metatarsophalangeal joint, and the head of the first metatarsal sticks out on the medial side as a bunion.')]),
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

ITEMS += [
 dict(id='MC-01', key='d01', src=DRV + 'c_trachea_root.jpg', system='hn', spec='cadaver', name='Root of the neck: dissection',
      alt='Dissection of the front of the lower neck and upper chest: thyroid gland, trachea, carotid arteries, vagus nerves and the great veins',
      credit=A90('Trachea.jpg'),
      parts=[
   part('Thyroid gland', 215, 140, ['Parathyroid gland', 'Thymus', 'Submandibular gland', 'Sternothyroid muscle'],
        'The thyroid gland sits on the front and sides of the upper trachea. Its two lobes are joined by an isthmus over the 2nd to 4th tracheal rings.',
        [fu('Which nerve, running close to the inferior thyroid artery, is at risk in thyroid surgery?', ['Recurrent laryngeal nerve', 'Phrenic nerve', 'Cervical sympathetic trunk', 'Ansa cervicalis', 'Accessory nerve'],
            'The recurrent laryngeal nerve runs up in the groove between the trachea and oesophagus, crossing near the inferior thyroid artery. Cutting it paralyses the vocal fold on that side and makes the voice hoarse.')]),
   part('Trachea', 255, 330, ['Oesophagus', 'Larynx', 'Right main bronchus', 'Thyroid cartilage'],
        'The trachea is the windpipe, kept open by C-shaped rings of cartilage.',
        [fu('At which vertebral level does it begin, below the cricoid cartilage?', ['C6', 'C4', 'C3', 'T1', 'T4'],
            'The trachea begins at the lower border of the cricoid cartilage (C6) and ends by dividing at the sternal angle (T4/T5).')]),
   part('Right vagus nerve', 96, 233, ['Right phrenic nerve', 'Right sympathetic trunk', 'Ansa cervicalis', 'Right recurrent laryngeal nerve'],
        'The vagus nerve runs down the neck inside the carotid sheath, behind and between the common carotid artery and the internal jugular vein.',
        [fu('As it crosses in front of the right subclavian artery, which branch does it give off?', ['Right recurrent laryngeal nerve', 'Right phrenic nerve', 'Superior laryngeal nerve', 'Ansa subclavia', 'Right external laryngeal nerve'],
            'The right recurrent laryngeal nerve hooks under the right subclavian artery and climbs back up to the larynx.')]),
   part('Left vagus nerve', 367, 240, ['Left phrenic nerve', 'Left sympathetic trunk', 'Left hypoglossal nerve', 'Left recurrent laryngeal nerve'],
        'The left vagus runs down beside the left common carotid artery into the chest.',
        [fu('Around which structure does its recurrent laryngeal branch hook?', ['Arch of the aorta', 'Left subclavian artery', 'Left common carotid artery', 'Pulmonary trunk', 'Left brachiocephalic vein'],
            'The left recurrent laryngeal nerve hooks under the arch of the aorta, beside the ligamentum arteriosum. An aortic aneurysm or a lung cancer here can cause hoarseness.')]),
   part('Right common carotid artery', 165, 270, ['Right internal jugular vein', 'Brachiocephalic trunk', 'Right vertebral artery', 'Right subclavian artery'],
        'The right common carotid artery runs up the neck beside the trachea and larynx.',
        [fu('From which vessel does it arise?', ['Brachiocephalic trunk', 'Arch of the aorta', 'Right subclavian artery', 'Ascending aorta', 'Thyrocervical trunk'],
            'The right common carotid comes from the brachiocephalic trunk behind the right sternoclavicular joint. The left one comes straight from the arch of the aorta.'),
         fu('At which level does it divide into the internal and external carotid arteries?', ['Upper border of thyroid cartilage (C4)', 'Lower border of cricoid cartilage (C6)', 'Angle of the mandible (C2)', 'Body of the hyoid bone (C3)', 'Sternoclavicular joint (T1)'],
            'It divides at the level of the upper border of the thyroid cartilage (C3/C4). The carotid sinus and carotid body lie at the division.')]),
   part('Left common carotid artery', 335, 267, ['Left internal jugular vein', 'Left subclavian artery', 'Left vertebral artery', 'Left brachiocephalic vein'],
        'The left common carotid artery runs up beside the trachea on the left.',
        []),
   part('Recurrent laryngeal nerve', 197, 285, ['Vagus nerve', 'Superior laryngeal nerve', 'Phrenic nerve', 'Sympathetic trunk'],
        'The recurrent laryngeal nerve climbs up in the groove between the trachea and the oesophagus to reach the larynx.',
        [fu('It supplies the only muscle that opens (abducts) the vocal folds. Which muscle?', ['Posterior cricoarytenoid', 'Lateral cricoarytenoid', 'Cricothyroid', 'Thyroarytenoid', 'Transverse arytenoid'],
            'Posterior cricoarytenoid is the only abductor of the vocal folds. If both recurrent nerves are cut, the folds cannot open and breathing is blocked.')]),
   part('Brachiocephalic trunk', 195, 378, ['Right common carotid artery', 'Right brachiocephalic vein', 'Arch of the aorta', 'Right subclavian artery'],
        'The brachiocephalic trunk is the first and largest branch of the arch of the aorta. It runs up to the right.',
        [fu('Which two arteries does it divide into?', ['Right subclavian and right common carotid', 'Right subclavian and right vertebral', 'Right common carotid and right vertebral', 'Right internal and external carotid', 'Right subclavian and internal thoracic'],
            'Behind the right sternoclavicular joint it divides into the right subclavian and right common carotid arteries.')]),
   part('Right brachiocephalic vein', 82, 435, ['Left brachiocephalic vein', 'Superior vena cava', 'Right internal jugular vein', 'Brachiocephalic trunk'],
        'The right brachiocephalic vein is short and runs almost straight down to join the left one.'),
   part('Left brachiocephalic vein', 280, 445, ['Right brachiocephalic vein', 'Arch of the aorta', 'Left subclavian artery', 'Superior vena cava'],
        'The left brachiocephalic vein is long. It crosses from left to right in front of the branches of the arch of the aorta.',
        [fu('Which two veins join to form it?', ['Left internal jugular and left subclavian', 'Left external jugular and left subclavian', 'Left internal jugular and left vertebral', 'Left subclavian and left axillary', 'Left internal and external jugular'],
            'It forms behind the left sternoclavicular joint where the internal jugular and subclavian veins meet. The thoracic duct opens near this junction.')]),
   part('Superior vena cava', 137, 580, ['Inferior vena cava', 'Ascending aorta', 'Right brachiocephalic vein', 'Azygos vein'],
        'The superior vena cava forms where the two brachiocephalic veins join, and drains into the right atrium.',
        [fu('Which vein drains into its back just before it enters the pericardium?', ['Azygos vein', 'Hemiazygos vein', 'Left brachiocephalic vein', 'Internal thoracic vein', 'Right superior intercostal vein'],
            'The azygos vein arches forward over the root of the right lung to join the back of the superior vena cava.')]),
   part('Arch of the aorta', 338, 522, ['Ascending aorta', 'Pulmonary trunk', 'Left brachiocephalic vein', 'Brachiocephalic trunk'],
        'The arch of the aorta lies behind the manubrium and gives off three large branches.',
        [fu('At which level does the arch begin and end?', ['Sternal angle (T4/T5)', 'Jugular notch (T2)', 'Xiphisternal joint (T9)', 'Cricoid cartilage (C6)', 'Seventh thoracic vertebra (T7)'],
            'The arch starts and ends at the level of the sternal angle (T4/T5). Its top reaches the middle of the manubrium.')],
        short='Arch of the aorta'),
 ],
      multi=[['Thyroid gland', 'Trachea', 'Right common carotid artery'],
             ['Brachiocephalic trunk', 'Left brachiocephalic vein', 'Superior vena cava', 'Arch of the aorta'],
             ['Right vagus nerve', 'Left vagus nerve', 'Left common carotid artery']]),
 dict(id='MC-02', key='d02', src=DRV + 'c_abd_aorta.jpg', system='abdpel', spec='cadaver', name='Posterior abdominal wall: dissection',
      alt='Dissection of the posterior abdominal wall: kidneys, abdominal aorta, inferior vena cava, ureters and psoas major',
      credit=A90('Abdominal_aorta_2.jpg'),
      parts=[
   part('Right kidney', 270, 125, ['Left kidney', 'Right suprarenal gland', 'Duodenum', 'Liver'],
        'The kidneys lie on the posterior abdominal wall on each side of the vertebral column, from about T12 to L3.',
        [fu('Why does the right kidney usually lie a little lower than the left?', ['The liver lies above it', 'The spleen lies above it', 'The aorta lies on the right', 'Its ureter is shorter', 'The right renal artery is longer'],
            'The large right lobe of the liver sits above the right kidney and pushes it down, so the right kidney is about 1 to 2 cm lower.')]),
   part('Left kidney', 690, 122, ['Right kidney', 'Spleen', 'Left suprarenal gland', 'Descending colon'],
        'The left kidney lies a little higher than the right, partly under the spleen and the tail of the pancreas.'),
   part('Abdominal aorta', 490, 232, ['Inferior vena cava', 'Common iliac artery', 'Psoas major', 'Inferior mesenteric artery'],
        'The abdominal aorta runs down on the front of the lumbar vertebrae, a little to the left of the midline.',
        [fu('At which vertebral level does it divide into the common iliac arteries?', ['L4', 'L2', 'L1', 'S1', 'T12'],
            'The aorta divides at L4, about at the level of the umbilicus and the highest points of the iliac crests.')]),
   part('Inferior vena cava', 415, 240, ['Abdominal aorta', 'Right ureter', 'Psoas major', 'Right renal vein'],
        'The inferior vena cava runs up on the right side of the aorta and carries blood from the lower body to the right atrium.',
        [fu('Which vein crosses in front of the aorta, just below the superior mesenteric artery, to reach it?', ['Left renal vein', 'Left gonadal vein', 'Inferior mesenteric vein', 'Left suprarenal vein', 'Hemiazygos vein'],
            'The left renal vein is long: it crosses in front of the aorta, in the angle below the superior mesenteric artery, to join the IVC. If the two arteries squeeze it, blood backs up into the left kidney and left gonadal vein (nutcracker syndrome).')]),
   part('Inferior mesenteric artery', 525, 160, ['Superior mesenteric artery', 'Coeliac trunk', 'Left renal artery', 'Left gonadal artery'],
        'The inferior mesenteric artery is the smallest of the three gut arteries from the front of the aorta.',
        [fu('At which vertebral level does it arise?', ['L3', 'L1', 'T12', 'L4', 'L5'],
            'The coeliac trunk arises at T12, the superior mesenteric artery at L1 and the inferior mesenteric artery at L3.'),
         fu('Where along the colon does its territory begin?', ['Distal third of the transverse colon', 'Hepatic flexure', 'Caecum', 'Proximal third of the transverse colon', 'Middle of the ascending colon'],
            'The inferior mesenteric artery supplies the hindgut: from the distal third of the transverse colon through the descending and sigmoid colon to the upper rectum. The superior mesenteric artery supplies the colon before that point.')]),
   part('Right ureter', 372, 368, ['Right gonadal vein', 'Inferior vena cava', 'Genitofemoral nerve', 'Right common iliac artery'],
        'The ureter runs down on the psoas major and crosses the pelvic brim in front of the bifurcation of the common iliac artery.',
        [fu('Where is the ureter narrow, so a stone may stick there?', ['Where it crosses the pelvic brim', 'Where it crosses the psoas tendon', 'Where it passes the renal vein', 'Where it passes behind the colon', 'Where it crosses the IVC'],
            'The ureter is narrowest at three places: where the renal pelvis joins it, where it crosses the pelvic brim (the iliac vessels), and where it enters the bladder wall.')]),
   part('Left ureter', 625, 445, ['Left gonadal vein', 'Inferior mesenteric vein', 'Genitofemoral nerve', 'Sympathetic trunk'],
        'The left ureter runs down on the left psoas major, behind the sigmoid mesocolon in the pelvis.'),
   part('Common iliac artery', 425, 400, ['External iliac artery', 'Internal iliac artery', 'Inferior vena cava', 'Median sacral artery'],
        'The two common iliac arteries are the end branches of the abdominal aorta.',
        [fu('Where does it divide into the internal and external iliac arteries?', ['In front of the sacroiliac joint', 'At the inguinal ligament', 'In front of the L4 vertebral body', 'At the pubic symphysis', 'At the sacral promontory'],
            'Each common iliac artery divides in front of the sacroiliac joint, at the pelvic brim. L4 is where the aorta itself divides.')]),
   part('Psoas major', 687, 370, ['Quadratus lumborum', 'Iliacus', 'Transversus abdominis', 'Descending colon'],
        'Psoas major arises from the sides of the lumbar vertebrae and runs down into the thigh with iliacus to the lesser trochanter.',
        [fu('Which nerve leaves its lateral border to supply the front of the thigh?', ['Femoral nerve', 'Obturator nerve', 'Genitofemoral nerve', 'Ilioinguinal nerve', 'Sciatic nerve'],
            'The femoral nerve (L2 to L4) comes out at the lateral border of psoas. The obturator nerve leaves at the medial border, and the genitofemoral nerve comes through its front.')]),
   part('Descending colon', 800, 395, ['Sigmoid colon', 'Transverse colon', 'Jejunum', 'Left ureter'],
        'The descending colon runs down the left side of the posterior abdominal wall to the sigmoid colon.',
        [fu('Like this part, which other part of the large intestine is retroperitoneal, with no mesentery?', ['Ascending colon', 'Transverse colon', 'Sigmoid colon', 'Vermiform appendix', 'Rectosigmoid junction'],
            'The ascending and descending colon are pressed onto the posterior abdominal wall with peritoneum only on their front and sides. The transverse colon, sigmoid colon and appendix each hang on their own mesentery.')]),
   part('Lateral femoral cutaneous nerve', 268, 226, ['Genitofemoral nerve', 'Ilioinguinal nerve', 'Femoral nerve', 'Femoral branch of genitofemoral nerve'],
        'This nerve crosses the iliacus towards the anterior superior iliac spine.',
        [fu('Where does it usually leave the abdomen to reach the thigh?', ['Under the inguinal ligament near the ASIS', 'Through the obturator canal with its vessels', 'Through the femoral canal', 'Through the greater sciatic foramen', 'Through the deep inguinal ring'],
            'It passes under (or through) the inguinal ligament just medial to the ASIS. Pressure there (tight belts) can cause burning pain on the side of the thigh: meralgia paraesthetica.')]),
 ],
      multi=[['Right kidney', 'Inferior vena cava', 'Abdominal aorta'],
             ['Right ureter', 'Common iliac artery', 'Left ureter', 'Psoas major'],
             ['Inferior mesenteric artery', 'Descending colon', 'Lateral femoral cutaneous nerve']]),
 dict(id='MC-03', key='d03', src=DRV + 'c_portal.jpg', system='abdpel', spec='cadaver', name='Formation of the portal vein: dissection',
      alt='Dissection behind the neck of the pancreas showing the veins that form the portal vein, below the liver',
      credit=A90('Abdominal_cavity.jpg'),
      parts=[
   part('Portal vein', 382, 345, ['Inferior vena cava', 'Splenic vein', 'Superior mesenteric vein', 'Common bile duct'],
        'The portal vein carries blood from the gut, spleen and pancreas to the liver.',
        [fu('Which two veins join behind the neck of the pancreas to form it?', ['Splenic and superior mesenteric veins', 'Splenic and inferior mesenteric veins', 'Superior and inferior mesenteric veins', 'Left gastric and splenic veins', 'Hepatic and splenic veins'],
            'The splenic vein and the superior mesenteric vein join behind the neck of the pancreas (at about L1/L2) to form the portal vein.')]),
   part('Left gastric vein', 495, 340, ['Right gastric vein', 'Splenic vein', 'Left gastroepiploic vein', 'Inferior mesenteric vein'],
        'The left gastric vein runs along the lesser curvature of the stomach and drains into the portal vein.',
        [fu('Its oesophageal branches meet systemic veins. What can form there in portal hypertension?', ['Oesophageal varices', 'Caput medusae', 'Haemorrhoids', 'Splenomegaly', 'Rectal (anorectal) varices'],
            'At the lower oesophagus the left gastric vein (portal) meets oesophageal veins that drain to the azygos (systemic). High portal pressure swells these into varices, which can bleed badly.')]),
   part('Splenic vein', 540, 405, ['Splenic artery', 'Left renal vein', 'Superior mesenteric vein', 'Left gastric vein'],
        'The splenic vein runs from the spleen along the back of the pancreas.',
        [fu('Which vein usually drains into it?', ['Inferior mesenteric vein', 'Superior mesenteric vein', 'Left renal vein', 'Right gastric vein', 'Left gonadal vein'],
            'The inferior mesenteric vein usually joins the splenic vein behind the body of the pancreas.')]),
   part('Superior mesenteric vein', 470, 460, ['Superior mesenteric artery', 'Inferior mesenteric vein', 'Portal vein', 'Splenic vein'],
        'The superior mesenteric vein drains the midgut. It lies to the right of the superior mesenteric artery.'),
   part('Proper hepatic artery', 240, 375, ['Common hepatic artery', 'Gastroduodenal artery', 'Portal vein', 'Cystic artery'],
        'The proper hepatic artery runs up in the free edge of the lesser omentum to the liver.',
        [fu('Which artery continues as it?', ['Common hepatic artery', 'Splenic artery', 'Left gastric artery', 'Gastroduodenal artery', 'Superior mesenteric artery'],
            'The common hepatic artery (from the coeliac trunk) gives off the gastroduodenal artery and then continues as the proper hepatic artery.')]),
   part('Common hepatic duct', 155, 413, ['Cystic duct', 'Bile duct', 'Proper hepatic artery', 'Main pancreatic duct'],
        'The common hepatic duct is formed by the right and left hepatic ducts at the porta hepatis. Bile has stained it green here.',
        [fu('Which duct joins it to form the bile duct?', ['Cystic duct', 'Main pancreatic duct', 'Right hepatic duct', 'Accessory pancreatic duct', 'Left hepatic duct'],
            'The cystic duct from the gallbladder joins the common hepatic duct to form the bile (common bile) duct.')]),
 ],
      multi=[['Portal vein', 'Splenic vein', 'Superior mesenteric vein'],
             ['Proper hepatic artery', 'Common hepatic duct', 'Portal vein'],
             ['Left gastric vein', 'Splenic vein', 'Superior mesenteric vein', 'Proper hepatic artery']]),
 dict(id='MC-04', key='d04', src=DRV + 'c_neck_muscles.jpg', system='hn', spec='cadaver', name='Muscles of the side of the neck: dissection',
      alt='Dissection of the side of the neck showing sternocleidomastoid, the strap muscles, the scalenes and omohyoid',
      credit=A90('Anterior_region_of_neck.jpg (AnatomyUMFTM)'),
      parts=[
   part('Sternocleidomastoid', 437, 312, ['Sternohyoid', 'Anterior scalene', 'Trapezius', 'Superior belly of omohyoid'],
        'Sternocleidomastoid runs from the manubrium and clavicle up to the mastoid process. It divides the neck into anterior and posterior triangles.',
        [fu('Which nerve gives its motor supply?', ['Accessory nerve (CN XI)', 'Hypoglossal nerve (CN XII)', 'Ansa cervicalis (C1–C3)', 'Facial nerve (CN VII)', 'Vagus nerve (CN X)'],
            'The spinal accessory nerve (CN XI) supplies sternocleidomastoid and trapezius. Branches of C2 and C3 carry sensation from them.')]),
   part('Sternohyoid', 185, 335, ['Sternothyroid', 'Omohyoid', 'Sternocleidomastoid', 'Thyrohyoid'],
        'Sternohyoid is a flat strap muscle running from the manubrium up to the hyoid bone.',
        [fu('Which nerve supplies it?', ['Ansa cervicalis', 'Hypoglossal nerve', 'Accessory nerve', 'Facial nerve', 'Glossopharyngeal nerve'],
            'The ansa cervicalis (C1 to C3) supplies sternohyoid, sternothyroid and omohyoid. Thyrohyoid gets C1 fibres that travel with the hypoglossal nerve.')]),
   part('Superior belly of omohyoid', 310, 185, ['Inferior belly of omohyoid', 'Sternohyoid', 'Thyrohyoid', 'Posterior belly of digastric'],
        'Omohyoid has two bellies joined by a tendon. The superior belly runs up to the hyoid bone.'),
   part('Inferior belly of omohyoid', 785, 420, ['Superior belly of omohyoid', 'Posterior scalene', 'Subclavius', 'Levator scapulae'],
        'The inferior belly of omohyoid runs across the lower part of the posterior triangle to the scapula.',
        [fu('Its intermediate tendon is held down by a sling of fascia to which bone?', ['Clavicle', 'Hyoid bone', 'First rib', 'Scapula', 'Manubrium'],
            'A fascial sling holds the intermediate tendon of omohyoid down towards the clavicle, so the muscle bends at an angle.')]),
   part('Anterior scalene', 590, 330, ['Middle scalene', 'Posterior scalene', 'Sternocleidomastoid', 'Longus colli'],
        'Anterior scalene runs from the cervical transverse processes down to the first rib.',
        [fu('Which nerve runs down on its front surface?', ['Phrenic nerve', 'Vagus nerve', 'Accessory nerve', 'Long thoracic nerve', 'Suprascapular nerve'],
            'The phrenic nerve (C3 to C5) runs down on the front of anterior scalene to reach the diaphragm.'),
         fu('Which subclavian vessel passes in front of it, and which behind?', ['Vein in front, artery behind', 'Artery in front, vein behind', 'Both vessels in front', 'Both vessels behind'],
            'The subclavian vein passes in front of anterior scalene. The subclavian artery and the roots of the brachial plexus pass behind it, between anterior and middle scalene.')]),
   part('Middle scalene', 655, 285, ['Anterior scalene', 'Posterior scalene', 'Levator scapulae', 'Splenius capitis'],
        'Middle scalene is the largest scalene. The brachial plexus and subclavian artery pass between it and anterior scalene.',
        [fu('Which nerve to serratus anterior pierces it?', ['Long thoracic nerve', 'Phrenic nerve', 'Accessory nerve', 'Suprascapular nerve', 'Thoracodorsal nerve'],
            'The long thoracic nerve (C5 to C7) pierces middle scalene and runs down the side of the chest to serratus anterior.')]),
   part('Posterior scalene', 737, 265, ['Middle scalene', 'Levator scapulae', 'Anterior scalene', 'Trapezius'],
        'Posterior scalene is the smallest scalene and attaches to the second rib.'),
   part('Levator scapulae', 750, 180, ['Trapezius', 'Splenius capitis', 'Middle scalene', 'Rhomboid minor'],
        'Levator scapulae runs from the upper cervical transverse processes down to the upper medial border of the scapula.',
        [fu('Which nerve supplies it, together with C3 and C4?', ['Dorsal scapular nerve', 'Long thoracic nerve', 'Accessory nerve', 'Suprascapular nerve', 'Thoracodorsal nerve'],
            'The dorsal scapular nerve (C5) supplies levator scapulae and the rhomboids.')]),
   part('Trapezius', 905, 160, ['Levator scapulae', 'Sternocleidomastoid', 'Splenius capitis', 'Rhomboid major'],
        'Trapezius forms the back edge of the posterior triangle of the neck.'),
 ],
      multi=[['Sternocleidomastoid', 'Sternohyoid', 'Superior belly of omohyoid'],
             ['Anterior scalene', 'Middle scalene', 'Posterior scalene'],
             ['Levator scapulae', 'Trapezius', 'Inferior belly of omohyoid']]),
 dict(id='MC-05', key='d05', src=DRV + 'c_sec_t11.jpg', system='abdpel', spec='cadaver', name='Cross-section at the oesophageal hiatus',
      alt='Horizontal section of the body at about the level of the diaphragm: liver, stomach, spleen, oesophagus, aorta and vertebra',
      credit=A90('Esophagus_1.jpg'),
      parts=[
   part('Liver', 285, 140, ['Stomach', 'Spleen', 'Diaphragm', 'Right lung'],
        'At this level the liver fills most of the section, on the right side of the body.'),
   part('Stomach', 205, 310, ['Spleen', 'Liver', 'Oesophagus', 'Left kidney'],
        'The fundus and body of the stomach lie on the left, under the diaphragm.'),
   part('Spleen', 215, 370, ['Stomach', 'Left kidney', 'Liver', 'Diaphragm'],
        'The spleen lies at the back on the left, behind the stomach.',
        [fu('Which ribs does it lie against?', ['9th to 11th ribs', '5th to 7th ribs', '7th to 9th ribs', '11th and 12th ribs', '10th to 12th ribs'],
            'The spleen lies under the left 9th, 10th and 11th ribs, with its long axis along the 10th rib. A fracture of these ribs can tear it.')]),
   part('Oesophagus', 297, 290, ['Aorta', 'Inferior vena cava', 'Diaphragm', 'Stomach'],
        'Here the oesophagus is passing through the diaphragm to join the stomach.',
        [fu('At which vertebral level does it pass through the diaphragm?', ['T10', 'T8', 'T12', 'L1', 'T6'],
            'The oesophageal hiatus is at T10. Its edges are formed by fibres of the right crus of the diaphragm, which act like a sphincter around the oesophagus.')]),
   part('Aorta', 315, 330, ['Oesophagus', 'Inferior vena cava', 'Azygos vein', 'Thoracic duct'],
        'The aorta lies in front of the vertebral body, behind the oesophagus.',
        [fu('At which vertebral level does it pass behind the diaphragm?', ['T12', 'T10', 'T8', 'L2', 'T11'],
            'The aorta passes behind the median arcuate ligament at T12, so it does not go through the diaphragm itself.')]),
   part('Inferior vena cava', 350, 265, ['Aorta', 'Oesophagus', 'Portal vein', 'Right hepatic vein'],
        'The inferior vena cava is buried in the back of the liver at this level.'),
   part('Diaphragm', 260, 376, ['Pericardium', 'Psoas major', 'Quadratus lumborum', 'Oesophagus'],
        'The crura of the diaphragm hug the oesophagus and aorta at the back.'),
 ],
      multi=[['Liver', 'Stomach', 'Spleen'],
             ['Oesophagus', 'Aorta', 'Inferior vena cava', 'Diaphragm'],
             ['Vertebral body', 'Spinal cord', 'Aorta']]),
 dict(id='MC-06', key='d06', src=DRV + 'c_sec_thorax.jpg', system='thorax', spec='cadaver', name='Cross-section of the thorax at heart level',
      alt='Horizontal section of the chest through the heart: sternum, pericardium, atria, lungs, oesophagus, aorta and chest wall muscles',
      credit=A90('Thorax_section_10.jpg'),
      parts=[
   part('Sternum', 334, 35, ['Costal cartilage', 'Pericardium', 'Rib', 'Pectoralis major'],
        'The sternum is at the front of the section, in the midline.'),
   part('Pericardium', 232, 87, ['Pleura', 'Sternum', 'Diaphragm', 'Epicardium'],
        'The pericardium is the fibrous and serous sac around the heart.',
        [fu('Which nerve runs down on the outside of the fibrous pericardium?', ['Phrenic nerve', 'Vagus nerve', 'Recurrent laryngeal nerve', 'Sympathetic trunk', 'Intercostal nerve'],
            'Both phrenic nerves run down on the sides of the fibrous pericardium, in front of the lung roots, to the diaphragm.')]),
   part('Right atrium', 354, 145, ['Left atrium', 'Right ventricle', 'Pulmonary trunk', 'Ascending aorta'],
        'The right atrium receives the venae cavae and the coronary sinus.'),
   part('Left atrium', 250, 160, ['Right atrium', 'Left ventricle', 'Pulmonary trunk', 'Oesophagus'],
        'The left atrium is the most posterior chamber of the heart and receives the four pulmonary veins.',
        [fu('Which tube lies directly behind it, so an enlarged left atrium can press on it?', ['Oesophagus', 'Trachea', 'Thoracic duct', 'Azygos vein', 'Left main bronchus'],
            'The oesophagus lies right behind the left atrium. A barium swallow can show it pushed back when the left atrium is enlarged (e.g. mitral stenosis).')]),
   part('Pulmonary artery', 337, 180, ['Ascending aorta', 'Right atrium', 'Pulmonary vein', 'Superior vena cava'],
        'The pulmonary arteries carry blood from the right ventricle to the lungs.'),
   part('Pleura', 537, 255, ['Pericardium', 'Lung', 'Endothoracic fascia', 'Diaphragm'],
        'The pleura is the thin serous membrane around each lung.',
        [fu('Pain from the parietal pleura on the central diaphragm is felt at the shoulder tip. Which nerve carries it?', ['Phrenic nerve', 'Intercostal nerves', 'Vagus nerve', 'Sympathetic trunk', 'Greater splanchnic nerve'],
            'The phrenic nerve (C3 to C5) carries pain from the mediastinal and central diaphragmatic pleura, so it is felt in the C4 skin of the shoulder tip. The costal pleura is supplied by the intercostal nerves. Visceral pleura has no pain fibres.')]),
   part('Aorta', 327, 293, ['Oesophagus', 'Azygos vein', 'Pulmonary trunk', 'Thoracic duct'],
        'The descending thoracic aorta runs down beside the vertebral column, behind the heart.'),
   part('Oesophagus', 372, 293, ['Aorta', 'Trachea', 'Azygos vein', 'Thoracic duct'],
        'The oesophagus runs down in the posterior mediastinum, behind the left atrium.'),
   part('Pectoralis major', 534, 85, ['Pectoralis minor', 'Serratus anterior', 'Latissimus dorsi', 'Subscapularis'],
        'Pectoralis major is the large muscle on the front of the chest wall.'),
   part('Pectoralis minor', 555, 150, ['Pectoralis major', 'Serratus anterior', 'Subclavius', 'Subscapularis'],
        'Pectoralis minor lies under pectoralis major and runs to the coracoid process.',
        [fu('Which nerve supplies it?', ['Medial pectoral nerve', 'Long thoracic nerve', 'Thoracodorsal nerve', 'Axillary nerve', 'Musculocutaneous nerve'],
            'The medial pectoral nerve supplies pectoralis minor (and part of pectoralis major). It pierces pectoralis minor on its way.')]),
   part('Subscapularis', 120, 380, ['Infraspinatus', 'Serratus anterior', 'Teres major', 'Latissimus dorsi'],
        'Subscapularis lies on the front (costal) surface of the scapula.',
        [fu('Where does it insert?', ['Lesser tubercle of the humerus', 'Greater tubercle of the humerus', 'Intertubercular sulcus', 'Deltoid tuberosity', 'Coracoid process'],
            'Subscapularis inserts on the lesser tubercle. It is the rotator cuff muscle that turns the arm inward (medial rotation).')]),
   part('Infraspinatus', 82, 423, ['Subscapularis', 'Supraspinatus', 'Teres minor', 'Latissimus dorsi'],
        'Infraspinatus covers the back of the scapula below the spine.',
        [fu('Which nerve supplies it?', ['Suprascapular nerve', 'Axillary nerve', 'Subscapular nerves', 'Thoracodorsal nerve', 'Dorsal scapular nerve'],
            'The suprascapular nerve supplies supraspinatus and infraspinatus. The axillary nerve supplies teres minor and deltoid.')]),
   part('Latissimus dorsi', 665, 410, ['Serratus anterior', 'Teres major', 'Infraspinatus', 'Trapezius'],
        'Latissimus dorsi is the broad muscle of the back and side of the trunk.',
        [fu('Which nerve supplies it?', ['Thoracodorsal nerve', 'Long thoracic nerve', 'Axillary nerve', 'Suprascapular nerve', 'Dorsal scapular nerve'],
            'The thoracodorsal nerve (C6 to C8) from the posterior cord supplies latissimus dorsi.')]),
 ],
      multi=[['Sternum', 'Pericardium', 'Right atrium', 'Left atrium'],
             ['Pectoralis major', 'Pectoralis minor', 'Latissimus dorsi'],
             ['Aorta', 'Oesophagus', 'Lung']]),
 dict(id='MC-07', key='d07', src=DRV + 'c_pancreas.jpg', system='abdpel', spec='cadaver', name='Pancreas and duodenum: specimen',
      alt='The pancreas removed with part of the duodenum, the bile duct and the pancreatic duct',
      credit=A90('Pancreas_1.jpg'),
      parts=[
   part('Head of the pancreas', 545, 203, ['Body of the pancreas', 'Tail of the pancreas', 'Duodenum', 'Uncinate process'],
        'The head of the pancreas sits in the C-shaped curve of the duodenum.',
        [fu('Cancer in the head often first shows as painless jaundice. Why?', ['It blocks the bile duct', 'It blocks the pancreatic duct', 'It blocks the portal vein', 'It blocks the hepatic artery', 'It blocks the cystic duct'],
            'The bile duct runs through or behind the head of the pancreas, so a tumour there squeezes it and bile backs up into the blood.')]),
   part('Body of the pancreas', 440, 110, ['Head of the pancreas', 'Tail of the pancreas', 'Neck of the pancreas', 'Duodenum'],
        'The body of the pancreas crosses the aorta and the left kidney, behind the stomach.'),
   part('Tail of the pancreas', 58, 77, ['Body of the pancreas', 'Head of the pancreas', 'Spleen', 'Uncinate process'],
        'The tail is the narrow left end of the pancreas.',
        [fu('Which organ does the tail reach, in the splenorenal ligament?', ['Spleen', 'Left kidney', 'Stomach', 'Left suprarenal gland', 'Descending colon'],
            'The tail runs in the splenorenal ligament to the hilum of the spleen. It can be hurt when the spleen is removed.')]),
   part('Bile duct', 608, 67, ['Main pancreatic duct', 'Cystic duct', 'Portal vein', 'Common hepatic duct'],
        'The bile duct runs down behind the first part of the duodenum and the head of the pancreas.'),
   part('Main pancreatic duct', 630, 241, ['Bile duct', 'Accessory pancreatic duct', 'Cystic duct', 'Splenic vein'],
        'The main pancreatic duct runs the length of the gland and joins the bile duct at the duodenum.',
        [fu('Where does it open, with the bile duct?', ['Major duodenal papilla', 'Minor duodenal papilla', 'Duodenojejunal flexure', 'First part of duodenum', 'Pyloric canal'],
            'It joins the bile duct at the hepatopancreatic ampulla and opens on the major duodenal papilla in the second part of the duodenum.')]),
   part('Duodenum', 735, 97, ['Jejunum', 'Stomach', 'Head of the pancreas', 'Gallbladder'],
        'The duodenum curves around the head of the pancreas.',
        [fu('Which part of the duodenum receives the bile and pancreatic ducts?', ['Second (descending) part', 'First (superior) part', 'Third (horizontal) part', 'Fourth (ascending) part'],
            'The ducts open into the second (descending) part of the duodenum, about 7 to 10 cm from the pylorus.')]),
 ],
      multi=[['Head of the pancreas', 'Body of the pancreas', 'Tail of the pancreas'],
             ['Bile duct', 'Main pancreatic duct', 'Duodenum']]),
 dict(id='MC-08', key='d08', src=DRV + 'c_ileocaecal.jpg', system='abdpel', spec='cadaver', name='Caecum opened: ileocaecal region',
      alt='The caecum cut open to show the ileocaecal valve and the opening of the appendix, with the ileum and ascending colon',
      credit=A90('Ileo-cecal_valve.jpg (AnatomyUMFTM)'),
      parts=[
   part('Ileocaecal valve', 438, 333, ['Orifice of the appendix', 'Caecum', 'Ascending colon', 'Ileum'],
        'The ileocaecal valve is where the ileum opens into the large intestine, at the junction of caecum and ascending colon.',
        [fu('What does it mainly do?', ['Slows ileal emptying and limits backflow', 'Secretes mucus to lubricate the colon', 'Absorbs most of the vitamin B12', 'Stores faeces until the colon is ready', 'Absorbs bile salts'],
            'Its lips slow the passage of ileal contents into the colon and limit backflow of colonic contents into the ileum.')]),
   part('Orifice of the appendix', 458, 540, ['Ileocaecal valve', 'Caecum', 'Opening of the terminal ileum', 'Ascending colon'],
        'The appendix opens into the back of the caecum, about 2 cm below the ileocaecal valve.',
        [fu('Where is McBurney’s point, the surface marking of the base of the appendix?', ['One third from ASIS to umbilicus', 'Halfway from ASIS to umbilicus', 'One third from umbilicus to ASIS', 'At the midinguinal point', 'Two thirds from ASIS to umbilicus'],
            'McBurney’s point is one third of the way along the line from the right anterior superior iliac spine to the umbilicus.')]),
   part('Caecum', 330, 440, ['Ascending colon', 'Ileum', 'Appendix', 'Rectum'],
        'The caecum is the blind pouch at the start of the large intestine.',
        [fu('Which artery supplies the appendix, running in its small mesentery?', ['Appendicular artery', 'Right colic artery', 'Middle colic artery', 'Marginal artery of colon', 'Superior rectal artery'],
            'The appendicular artery, a branch of the ileocolic artery (from the superior mesenteric), runs in the mesoappendix. It is an end artery, so if it clots the appendix can become gangrenous.')]),
   part('Ascending colon', 535, 125, ['Caecum', 'Ileum', 'Transverse colon', 'Descending colon'],
        'The ascending colon runs up the right side from the caecum to the hepatic flexure.'),
   part('Ileum', 680, 600, ['Jejunum', 'Caecum', 'Ascending colon', 'Appendix'],
        'The terminal ileum joins the large intestine at the ileocaecal valve.',
        [fu('Which substance is absorbed mainly in the terminal ileum?', ['Vitamin B12', 'Iron', 'Glucose', 'Calcium', 'Folic acid (folate)'],
            'Vitamin B12 (bound to intrinsic factor) and bile salts are absorbed in the terminal ileum. Iron and calcium are absorbed mainly in the duodenum.')]),
 ],
      multi=[['Ileocaecal valve', 'Orifice of the appendix', 'Caecum'],
             ['Ascending colon', 'Ileum', 'Caecum']]),
 dict(id='MC-09', key='d09', src=DRV + 'c_heart_top.jpg', system='thorax', spec='cadaver', name='Heart from above: great vessels cut',
      alt='A heart seen from above with the aorta and pulmonary trunk cut across, showing the pulmonary valve and both auricles',
      credit=A90('Heart,_aorta_and_pulmonary_artery.jpg'),
      parts=[
   part('Ascending aorta', 170, 197, ['Pulmonary trunk', 'Superior vena cava', 'Left atrium', 'Right auricle'],
        'The ascending aorta leaves the left ventricle. Here it is cut across, so you see its thick round wall.',
        [fu('Which arteries arise just above the aortic valve?', ['Right and left coronary arteries', 'Brachiocephalic and left carotid', 'Right and left bronchial arteries', 'Right and left pulmonary arteries', 'Right and left internal thoracic'],
            'The right and left coronary arteries arise from the aortic sinuses just above the cusps of the aortic valve.')]),
   part('Pulmonary trunk', 425, 217, ['Ascending aorta', 'Superior vena cava', 'Left auricle', 'Right ventricle'],
        'The pulmonary trunk leaves the right ventricle, in front of and to the left of the aorta.',
        [fu('Which fetal channel joined it to the aorta?', ['Ductus arteriosus', 'Ductus venosus', 'Foramen ovale', 'Umbilical vein', 'Ligamentum teres'],
            'In the fetus the ductus arteriosus carried blood from the pulmonary trunk to the aorta, bypassing the lungs. After birth it closes to form the ligamentum arteriosum.')]),
   part('Pulmonary valve', 355, 352, ['Aortic valve', 'Tricuspid valve', 'Mitral valve', 'Valve of coronary sinus'],
        'The pulmonary valve guards the start of the pulmonary trunk.',
        [fu('How many cusps does it have?', ['Three', 'Two', 'Four', 'One'],
            'The pulmonary valve has three semilunar cusps, like the aortic valve.')]),
   part('Superior vena cava', 108, 62, ['Ascending aorta', 'Pulmonary trunk', 'Right auricle', 'Right pulmonary artery'],
        'The superior vena cava lies to the right of the ascending aorta.',
        [fu('At which level does it open into the right atrium?', ['3rd right costal cartilage', '2nd right costal cartilage', '4th left costal cartilage', '5th right costal cartilage', 'Sternal angle'],
            'The superior vena cava forms behind the 1st right costal cartilage and opens into the right atrium at the level of the 3rd right costal cartilage.')]),
   part('Right auricle', 112, 407, ['Left auricle', 'Right ventricle', 'Superior vena cava', 'Ascending aorta'],
        'The right auricle is the ear-shaped pouch of the right atrium. It wraps around the root of the aorta.'),
   part('Left auricle', 540, 292, ['Right auricle', 'Pulmonary trunk', 'Left ventricle', 'Left atrium wall'],
        'The left auricle is the ear-shaped pouch of the left atrium. It lies beside the pulmonary trunk.',
        [fu('In atrial fibrillation, where do clots most often form?', ['Left auricle (appendage)', 'Right atrial appendage', 'Pulmonary trunk', 'Coronary sinus', 'Left ventricle apex'],
            'Blood stagnates in the left atrial appendage (auricle) when the atrium fibrillates, and clots that form there can travel to the brain and cause a stroke.')]),
 ],
      multi=[['Ascending aorta', 'Pulmonary trunk', 'Superior vena cava'],
             ['Right auricle', 'Left auricle', 'Pulmonary valve']]),
]

COL = ['red', 'green', 'yellow', 'blue']

# How each photo is seen, shown above every question (so left/right questions are fair), a neutral title
# (it must not name what is asked), and the Originals stations that ask the same facts on the same photo
# (left out of Image MCQs when these sets are included, so nothing is asked twice).
META = {
 'MP-01': dict(title='Bony pelvis', view='Seen from the front. The body\'s right is on your left.', replaces=['GO-H06']),
 'MP-02': dict(title='Bones of the foot', view='A left foot seen from above. Toes on the left, heel on the right.', replaces=['GO-O24']),
 'MP-03': dict(title='Mandible', view='Seen from the side. The chin is on the right.', replaces=['GO-O05', 'GO-H01']),
 'MP-04': dict(title='First cervical vertebra', view='Seen from above. The front is at the bottom.', replaces=['GO-O06']),
 'MC-01': dict(title='Neck and upper chest: dissection', view='Seen from the front. The body\'s right is on your left.'),
 'MC-02': dict(title='Abdomen: dissection', view='Seen from the front, gut removed. The body\'s right is on your left.'),
 'MC-03': dict(title='Upper abdomen: dissection', view='Seen from the front, liver lifted up. The body\'s right is on your left.'),
 'MC-04': dict(title='Neck: dissection', view='The right side of the neck. Front of the neck on the left.'),
 'MC-05': dict(title='Body section', view='Horizontal section seen from below. The front is at the top; the body\'s left is on your left.'),
 'MC-06': dict(title='Body section', view='Horizontal section seen from below. The front is at the top; the body\'s left is on your left.'),
 'MC-07': dict(title='Abdominal organ specimen', view='Seen from the front, removed from the body.'),
 'MC-08': dict(title='Bowel specimen, opened', view='Opened specimen seen from the front.'),
 'MC-09': dict(title='Heart specimen', view='Seen from above and in front. The body\'s right is on your left.'),
}

def multi_opts(names, pool, rnd):
    """right list first, then four wrong lists: two swaps and two replacements from the same photo."""
    right = list(names); outs = [right]; seen = {tuple(right)}
    others = [p for p in pool if p not in names]
    tries = 0
    while len(outs) < 5 and tries < 300:
        tries += 1; o = list(right)
        if len(outs) < 3 or not others:
            i, j = rnd.sample(range(len(o)), 2); o[i], o[j] = o[j], o[i]
        else:
            i = rnd.randrange(len(o)); o[i] = rnd.choice(others)
            if rnd.random() < .5: a, b = rnd.sample(range(len(o)), 2); o[a], o[b] = o[b], o[a]
        if tuple(o) not in seen: seen.add(tuple(o)); outs.append(o)
    return [' | '.join(o) for o in outs]

def ident_opts(p, parts, rnd):
    """right name + mostly other structures on the same photo (nearest first), topped up with hand-written look-alikes;
    keeps the right answer from standing out as the longest."""
    right = p['opts'][0]; low = {right.lower()}
    near = sorted((x for x in parts if x is not p), key=lambda x: (x['x'] - p['x']) ** 2 + (x['y'] - p['y']) ** 2)
    pick = []
    for x in near:
        n = x['opts'][0]
        if len(pick) < 3 and n.lower() not in low and not (n.lower() in right.lower() or right.lower() in n.lower()): pick.append(n); low.add(n.lower())
    for n in p['opts'][1:]:
        if len(pick) < 4 and n.lower() not in low: pick.append(n); low.add(n.lower())
    if len(pick) >= 4 and len(right) > max(len(x) for x in pick) + 2:  # swap in a longer look-alike if one exists
        longer = [n for n in p['opts'][1:] + [x['opts'][0] for x in near] if n.lower() not in low and len(n) >= len(right) - 2]
        if longer: pick[min(range(len(pick)), key=lambda i: len(pick[i]))] = longer[0]
    return [right] + pick[:4]

def groups_of(names):
    n = len(names)
    if n < 3: return [], names
    k = n // 3; sizes = [3] * k
    for i in range(n - 3 * k): sizes[i % k] += 1  # remainders make some groups of 4
    out, i = [], 0
    for z in sizes:
        if z > 4: out.append(names[i:i + 3]); out.append(names[i + 3:i + z]); i += z; continue
        out.append(names[i:i + z]); i += z
    return [g for g in out if len(g) >= 3], [x for g in out if len(g) < 3 for x in g]

def build():
    out = []
    for it in ITEMS:
        src = it['src'] if os.path.isabs(it['src']) else os.path.join(SRC, it['src']); im = Image.open(src).convert('RGB'); W, H = im.size
        for p in it['parts']:  # pins may be given in pixels of the cleaned photo
            if p['x'] > 1 or p['y'] > 1: p['x'], p['y'] = round(p['x'] / W, 4), round(p['y'] / H, 4)
        img = {}
        for L, tag in ((900, 'src'), (1400, 'src2x')):
            c = im.copy(); c.thumbnail((L, L)); pth = 'img/sc/mast-%s-%d.webp' % (it['key'], L)
            c.save(os.path.join(R, pth), 'WEBP', quality=80, method=6); img[tag] = pth
            if L == 900: img['w'], img['h'] = c.size
            else: img['w2x'] = c.size[0]
        img['alt'] = it['alt']; img['credit'] = it['credit']
        meta = META.get(it['id'], {})
        qs, rnd = [], random.Random(it['id'])
        byname = {p['name']: p for p in it['parts']}
        # each part is tested once: parts with follow-ups get their own pin; the rest are named in 3-4-pin groups
        solo = [p for p in it['parts'] if p['follow']]
        grouped, extra = groups_of([p['name'] for p in it['parts'] if not p['follow']])
        solo += [byname[n] for n in extra]
        solo.sort(key=lambda p: it['parts'].index(p))
        for n, p in enumerate(solo, 1):
            pin = [dict(x=p['x'], y=p['y'], c='red')]
            qs.append(dict(k='p%d' % n, type='short', text='Identify the structure at the red pin', answer=p['opts'][0], opts=ident_opts(p, it['parts'], rnd), explain=p['explain'], pins=pin))
            for m, f in enumerate(p['follow'], 1):
                qs.append(dict(k='p%d%s' % (n, 'abcdef'[m - 1]), type='short', text=f['text'], answer=f['opts'][0], opts=f['opts'], explain=f['explain'], pins=pin, about=p['opts'][0]))
        pool = [p['opts'][0] for p in it['parts']]
        for n, names in enumerate(grouped, 1):
            cols = COL[:len(names)]; right = [byname[x]['opts'][0] for x in names]
            opts = multi_opts(right, pool, rnd)
            qs.append(dict(k='m%d' % n, type='short', text='Identify the structures at the ' + ', '.join(cols[:-1]) + ' and ' + cols[-1] + ' pins', answer=opts[0], opts=opts, multi=cols,
                           explain=' '.join('%s: %s.' % (c.capitalize(), byname[x]['explain']) for c, x in zip(cols, names)),
                           pins=[dict(x=byname[x]['x'], y=byname[x]['y'], c=c) for c, x in zip(cols, names)]))
        out.append(dict(id=it['id'], spec=it['spec'], system=it['system'], set='mset-1', order=len(out), title=meta.get('title', it['name']), view=meta.get('view', ''),
                        replaces=meta.get('replaces', []), lead='', name=it['name'], image=img, pointers=[], questions=qs))
    systems = json.load(open(os.path.join(R, 'data/steeplechase/grossorig.json')))['systems']
    d = {"note": "Label every part: one photo, pins drawn by the app. Built by editor/sc-mastery.py.", "systems": systems,
         "sets": [{"id": "mset-1", "title": "Label every part"}], "stations": out}
    json.dump(d, open(os.path.join(R, 'data/steeplechase/mastery.json'), 'w'), ensure_ascii=False, indent=1)
    seen = {}
    for st in out:
        for q in st['questions']:
            o = q['opts']; assert len(o) == len(set(o)), (st['id'], q['k'], o)
            if len(o) < 4 and not q.get('multi'): print('few options:', st['id'], q['k'])
            if len(o) > 2 and not q.get('multi') and len(o[0]) > max(len(x) for x in o[1:]) + 2: print('right answer is longest:', st['id'], q['k'], o[0], o[1:])
            if not q['k'].startswith('m') and '?' in q['text']:  # the same follow-up asked twice anywhere
                key = q['text'].lower()
                if key in seen: print('asked twice:', st['id'], seen[key], q['text'][:60])
                seen[key] = st['id']
    print(len(out), 'items,', sum(len(s['questions']) for s in out), 'questions')

build()
