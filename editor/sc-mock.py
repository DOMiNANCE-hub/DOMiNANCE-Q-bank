#!/usr/bin/env python3
"""Build data/steeplechase/mock.json: the temporary HB2 identification mock.

It copies stations from gross.json (past stations), grossorig.json and mastery.json (DOMiNANCE Originals),
keeps only the questions that ask the student to identify a pinned, labelled or outlined structure,
and splits each photo into stations of at most three structures, as at the real steeplechase.
Systems: bones (every bone photo), respiratory, heart and vessels, and the neck (infrahyoid muscles).
No digestive system. Faculty holds and part holds in sc.js are respected.
Nothing is written into the source files; the mock is rebuilt from them.

Run: python3 editor/sc-mock.py"""
import difflib, json, os, re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = lambda c: os.path.join(R, 'data/steeplechase', c + '.json')
OUT = SRC('mock')
# SC_MOCK_SCOPE=hb2: the same build over the whole HB2 first-semester gross pool (adds the abdomen, oral cavity,
# breast and pelvis, and identification questions worded as "Name the space..."). Used by editor/sc-hb2.py,
# which reads the stations from this module and writes nothing here. The default build (the mock) is unchanged.
SCOPE = os.environ.get('SC_MOCK_SCOPE', 'mock')

# holds, read from sc.js so the mock never shows a held station or pin
js = open(os.path.join(R, 'sc.js'), encoding='utf-8').read()
HOLDS = set(re.findall(r"'([^']+)'", re.search(r"const facultyHolds = new Set\(\[(.*?)\]\)", js).group(1)))
PART = {k: re.findall(r"'([^']+)'", v) for k, v in re.findall(r"'([A-Z0-9-]+)': \[([^\]]*)\]", re.search(r"const partHolds = \{(.*?)\};", js).group(1))}

SYSTEMS = [
    {"id": "bones", "title": "Bones (osteology)", "emo": "🦴"},
    {"id": "resp", "title": "Respiratory system", "emo": "🫁"},
    {"id": "cvs", "title": "Heart and vessels", "emo": "🫀"},
    {"id": "neck", "title": "Neck: infrahyoid region", "emo": "🧣"},
]
SETS = [
    {"id": "mock-set-1", "title": "Mock 1", "mixed": True},
    {"id": "mock-set-2", "title": "Mock 2", "mixed": True},
    {"id": "mock-set-3", "title": "Mock 3", "mixed": True},
    {"id": "mock-set-4", "title": "Mock 4", "mixed": True},
    {"id": "mock-all", "title": "Full mock: all systems"},
    {"id": "mock-past", "title": "Past stations only"},
    {"id": "mock-orig", "title": "DOMiNANCE Originals only"},
]
# Smaller practice sets inside each system, matched on the station name in order (first match wins).
# A system with no regions (the neck) is practised whole.
REGIONS = [
    ("bones-skull", "bones", "Skull and mandible", r"skull|cranial|cribriform|mandible|pterion"),
    ("bones-spine", "bones", "Vertebrae, ribs and sternum", r"atlas|axis|vertebra|rib\b|sternal|thoracic cage"),
    ("bones-ul", "bones", "Upper limb bones", r"clavicle|scapula|humerus|radius|ulna"),
    ("bones-ll", "bones", "Pelvis and lower limb bones", r"pelvis|hip bone|sacrum|femur|patella|knee|tibia|fibula|calcaneus|foot"),
    ("resp-nose", "resp", "Nose, nasal cavity and pharynx", r"nasal|nose|pharynx|head and neck"),
    ("resp-larynx", "resp", "Larynx", r"larynx"),
    ("resp-trachea", "resp", "Trachea and bronchial tree", r"trachea|bronch"),
    ("resp-lungs", "resp", "Lungs and pleura", r"lung|lobule|pleura|costodiaphragmatic"),
    ("resp-wall", "resp", "Chest wall, diaphragm and torso", r"chest|diaphragm|torso"),
    ("cvs-inside", "cvs", "Heart: chambers and valves", r"(atrium|ventricle) opened|cut open|valves"),
    ("cvs-outside", "cvs", "Heart: surfaces and coronary vessels", r"^heart(?!.*great vessels)|coronary|sulci"),
    ("cvs-vessels", "cvs", "Mediastinum and great vessels", r"."),
]


def region_of(s):
    for rid, sysid, _, pat in REGIONS:
        if sysid == s["system"] and re.search(pat, s["name"], re.I):
            return rid
    return None

# where each non-bone photo belongs; anything not listed (and not a bone) stays out of the mock
PRAC = {"pr-vg1": "cvs", "pr-vg2": "cvs", "pr-vg3": "cvs", "pr-vg4": "cvs", "pr-vg7": "resp", "pr-s10": "resp"}
BY_ID = {
    "GP-G02": "resp",
    "GO-M01": "resp", "GO-M02": "resp", "GO-M03": "resp", "GO-M04": "resp",
    "GO-M05": "cvs", "GO-M06": "cvs", "GO-M07": "cvs",
    "MM-01": "resp", "MM-02": "resp", "MM-06": "resp", "MM-07": "resp", "MM-14": "resp", "MM-15": "resp", "MM-20": "resp", "MC-10": "resp",
    "MM-12": "cvs", "MM-13": "cvs", "MM-16": "cvs", "MC-06": "cvs", "MC-09": "cvs", "MC-15": "cvs",
    "MC-01": "neck", "MC-04": "neck",
}
# identification questions the mock's wording rules miss: (station, part) checked one by one for HB2 (Dec 2026)
HB2_ID = set()
if SCOPE == 'hb2':
    SYSTEMS += [{"id": "abd", "title": "Abdomen and digestive system", "emo": "\U0001fac3"},
                {"id": "repro", "title": "Breast, urinary bladder and pelvis", "emo": "\U0001f9ec"}]
    REGIONS += [
        ("abd-oral", "abd", "Mouth and tongue", r"tongue|mouth"),
        ("abd-wall", "abd", "Abdominal walls, posterior wall and great vessels", r"abdominal wall|rectus|inguinal|side of the chest|aorta"),
        ("abd-liver", "abd", "Liver, biliary tree, pancreas and spleen", r"liver|gallbladder|pancrea|lesser omentum|portal"),
        ("abd-gut", "abd", "Stomach, intestines and peritoneum", r"."),
    ]
    PRAC.update({"pr-s15": "abd", "pr-s16": "abd"})
    BY_ID.update({k: "abd" for k in ["GP-G20", "GO-M08", "GO-M09", "GO-M10", "MC-02", "MC-03", "MC-05", "MC-07", "MC-08", "MC-11", "MC-12",
                                      "MC-13", "MC-14", "MM-03", "MM-04", "MM-05", "MM-08", "MM-09", "MM-10", "MM-11", "MM-17", "MM-18", "MM-19"]})
    BY_ID.update({"GP-G01": "repro", "GP-G08": "repro"})
    HB2_ID = {("GP-G01", "i"), ("GP-G08", "a"), ("GP-OL01", "i"), ("GP-OL05", "i"), ("GP-OL10", "a"), ("GP-OL11", "a"),
              ("GP-OL44", "a"), ("GP-OL45", "a"), ("GP-OL45", "b"), ("GO-M08", "e")}
# "Name the ..." questions that ask only for the structure shown (not its supply, function or attachments)
NAME_OK = re.compile(r"^Name (this structure|the (area painted|projection at|long rough ridge at|region outlined|large opening in the floor|opening labelled|small space between|large red vessel|orange, lobulated organ|large diamond-shaped gap|rounded ridge|smooth midline area|shelf on its medial|deep recess behind|lymphoid mass)|the dilatation)")
NOT_ID = re.compile(r"reason|function|suppl|clinical|vertebral level|lung unit|related to|passes|and (state|give|name)", re.I)
COLOURS = ["red", "blue", "green"]
OPTS = json.load(open(SRC("mcqopts"), encoding="utf-8"))
VOCAB = set()  # every word of a real structure name: a word outside it is a misspelling
for _c in ["gross", "grossorig", "mastery"]:
    for _s in json.load(open(SRC(_c), encoding="utf-8"))["stations"]:
        for _q in _s["questions"]:
            for _t in [_q.get("answer") or ""] + list(_q.get("accept") or []):
                VOCAB.update(re.findall(r"[a-z]+", _t.lower()))
for _o in OPTS.values():
    for _t in _o:
        VOCAB.update(re.findall(r"[a-z]+", _t.lower()))

# Misspellings students commonly make: y/i in Greek words, doubled or single letters, ph/f,
# swapped ie/ei, vowel slips in endings, two letters swapped. British/American variants (ae/e, oe/e)
# are never used, because both spellings are correct.
RULES = [
    # double or single letter first: the slip that catches students most
    (r"([lrstpmcnfg])\1", r"\1"), (r"(?<=[aeiou])([lrtnpscmg])(?=[aeiou])", r"\1\1"),
    (r"y(?=[nr]x|oid|al)", "i"), (r"(?<=[^aeiou])y", "i"), (r"ph", "f"),
    (r"ie", "ei"), (r"ei", "ie"), (r"eal\b", "ial"), (r"ial\b", "eal"), (r"ior\b", "ier"),
    (r"ous\b", "us"), (r"oid\b", "iod"), (r"cle\b", "cal"), (r"icle\b", "ical"), (r"ary\b", "ery"),
    (r"(?<=[a-z])um\b", "om"), (r"ch(?=[aeiou])", "c"), (r"sc(?=[aeiou])", "s"), (r"x\b", "xs"),
]


# Misspellings students actually make, chosen per structure. Checked so that none is an accepted
# spelling (British or American) or a separate real term used as the answer elsewhere.
# Some swap in a real word that means something else: ilium/ileum, malleus/malleolus are exam traps.
CURATED = {
    "sternocleidomastoid": ["sternocleidomastiod", "sternocliedomastoid", "sternocledomastoid"],
    "sternohyoid": ["sternohyiod", "sternohioid"], "sternothyroid": ["sternothyriod", "sternothryoid"],
    "omohyoid": ["omohyiod", "omohioid"], "thyrohyoid": ["thyrohyiod"], "hyoid": ["hyiod", "hioid"],
    "pharynx": ["pharnyx", "pharynks"], "nasopharynx": ["nasopharnyx", "nasopharinx"], "oropharynx": ["oropharnyx"],
    "laryngopharynx": ["laryngopharnyx", "larygopharynx"], "larynx": ["larnyx", "larinx"],
    "trachea": ["trachae", "tracheae"], "diaphragm": ["diaphram", "diaphgram"], "epiglottis": ["epiglotis", "epiglottus"],
    "arytenoid": ["arythenoid", "aretynoid"], "cricoid": ["cricold", "crycoid"], "thyroid": ["thyriod", "thryoid"],
    "ethmoid": ["ethmiod", "ethmold"], "sphenoid": ["spheniod", "sphenold"], "mastoid": ["mastiod"], "styloid": ["styliod", "stiloid"],
    "coronoid": ["coroniod", "coronid"], "coracoid": ["coracciod", "corocoid"], "odontoid": ["odontiod"], "cuboid": ["cubiod"],
    "pterygoid": ["pterigoid", "ptyergoid"], "zygomatic": ["zygometic", "zygomatric"], "pterion": ["pterium", "pteryon"],
    "acromion": ["acromian", "acromium"], "acromial": ["acromical", "acromeal"], "glenoid": ["glenioid", "glenoud"],
    "tubercle": ["tubercule", "tubercal"], "tuberosity": ["tuberocity", "tuberousity"], "trochanter": ["trochantor", "trochantar"],
    "malleolus": ["malleolous", "malleus"], "condyle": ["condile", "chondyle"], "epicondyle": ["epicondile", "epichondyle"],
    "foramen": ["formen", "foramin"], "calcaneus": ["calcaneous", "calcanious"], "patella": ["patela", "pattela"],
    "clavicle": ["clavical", "clavicule"], "sternum": ["sturnum"], "manubrium": ["manubruim", "manubreum"], "xiphoid": ["xyphoid", "xiphiod"],
    "vertebra": ["vertibra", "vetebra"], "brachiocephalic": ["bracheocephalic", "brachiocefalic"], "subclavian": ["subclavean", "subclavien"],
    "subclavius": ["subclavious", "subclavus"], "carotid": ["carotoid", "carrotid"], "jugular": ["juglar", "jugulor"], "azygos": ["azygous", "azygus"],
    "hemiazygos": ["hemiazygous", "hemiazygus"], "pericardium": ["pericardum", "pericadium"], "ventricle": ["ventrical", "ventricule"],
    "atrium": ["artium", "atruim"], "auricle": ["auracle", "auricule"], "papillary": ["pappilary", "papilary"],
    "tendineae": ["tendinae", "tendinea"], "chordae": ["cordae", "chorda"], "carneae": ["carnae", "carnea"], "trabeculae": ["trabecullae", "trabeculea"],
    "tricuspid": ["tricuspit", "tricuspic"], "mitral": ["mitrial", "mitrel"], "aorta": ["aotra", "aorter"], "aortic": ["aortric"],
    "pulmonary": ["pulmunary", "pulmonory"], "coronary": ["coronery", "cornary"], "phrenic": ["frenic", "phrenik"],
    "vagus": ["vagous", "vargus"], "laryngeal": ["laryngial", "larygeal"], "recurrent": ["recurent", "reccurent"],
    "bronchus": ["bronchous", "bronchius"], "bronchi": ["bronchii"], "lingular": ["lingullar"], "pleura": ["plura", "pleural"],
    "vestibule": ["vestible", "vestibul"], "vestibular": ["vestibullar", "vestibuler"], "choana": ["choanna", "chona"],
    "concha": ["choncha", "conchea"], "tubarius": ["tubaris", "tubarious"], "auditory": ["auditary", "auditry"],
    "palate": ["pallate", "palet"], "mandible": ["mandibule", "mandable"], "mandibular": ["mandibullar", "mandibuler"],
    "maxilla": ["maxila", "maxillia"], "olecranon": ["olecrenon", "olecranum"], "trochlea": ["trochela", "trocklea"],
    "trochlear": ["trochelar", "trocklear"], "capitulum": ["capitullum", "capitalum"], "humerus": ["humerous", "humorus"],
    "acetabulum": ["acetebulum", "acetabullum"], "obturator": ["obturater", "obdurator"], "ischial": ["ischeal", "ishial"],
    "ilium": ["ileum", "illium"], "iliac": ["illiac", "ileac"], "symphysis": ["symphisis", "symphysys"], "promontory": ["promontary", "promotory"],
    "sacroiliac": ["sacroilliac", "sacroileac"], "aspera": ["asphera", "asperra"], "linea": ["linear"],
    "sustentaculum": ["sustenaculum", "sustentaculam"], "talus": ["talas", "tallus"], "navicular": ["naviculer", "navicullar"],
    "cuneiform": ["cunieform", "cuneifrom"], "metatarsal": ["metatarsel", "metatarsial"], "phalanx": ["phalynx", "phalange"],
    "pedicle": ["pedical", "pedicule"], "spinous": ["spinus", "spinious"], "fontanelle": ["fontanele", "fontenelle"],
    "cribriform": ["cribiform", "cribriforme"], "crista": ["christa"], "galli": ["gali", "gallie"], "sella": ["sela"],
    "turcica": ["tursica", "turcia"], "magnum": ["magnam"], "petrous": ["petrus", "petreous"], "squamous": ["squamus", "squammous"],
    "occipital": ["occipetal", "ocipital"], "parietal": ["parietel", "pariental"], "glabella": ["glabela", "glabbella"],
    "infraorbital": ["infraorbitral", "infraorbitol"], "supraorbital": ["supraorbitral"], "hypophyseal": ["hypophysial", "hypophyseel"],
    "fibula": ["fibulla", "fibbula"], "tibia": ["tibea"], "scapula": ["scarpula", "scapulla"], "infraspinous": ["infraspinus", "infraspinious"],
    "supraspinous": ["supraspinus"], "intertubercular": ["intertubucular", "intertubercullar"], "bicipital": ["bicepital", "biciptal"],
    "intercondylar": ["intercondilar", "interchondylar"], "intertrochanteric": ["intertrochantric", "intertrocanteric"],
    "fissure": ["fisure", "fissue"], "horizontal": ["horizantal"], "oblique": ["obligue", "oblque"], "cardiac": ["cardic"],
    "impression": ["impresion"], "esophagus": ["esophagous"], "oesophagus": ["oesophagous", "oesophagas"], "thoracic": ["thorasic", "thoraic"],
    "splanchnic": ["splanchic", "splancnic"], "sympathetic": ["sympathatic"], "intercostal": ["intercoastal", "intercostel"],
    "mediastinum": ["mediastenum", "mediastinium"], "innominate": ["inominate"], "pectinati": ["pectinatti", "pectinate"],
    "terminalis": ["terminallis", "terminalus"], "ovalis": ["ovallis", "ovales"], "moderator": ["moderater"], "sinus": ["sinous"],
    "cusp": ["cups"], "semilunar": ["semilunnar"], "septum": ["septem"], "infundibulum": ["infundibullum", "infundibulam"],
    "conus": ["conous"], "arteriosus": ["arteriousus", "arteriosis"], "ligamentum": ["ligamantum"], "subpubic": ["subpubbic"],
    "ischiopubic": ["ischeopubic"], "ramus": ["ramous", "rammus"], "sacral": ["sacrel"], "sacrum": ["sacrom"], "atlas": ["atlus"],
    "lamina": ["lamnia"], "transverse": ["transvers", "tranverse"], "costal": ["costel", "coastal"], "facet": ["facette"],
    "scalene": ["scalane", "scaline"],
}
CURATED_SKIP = {"facet", "cusp", "linea", "coastal"}  # too close to a real word in a way that is not a fair trap


# everyday words are not where the trap is: misspell the anatomical term instead
PLAIN = {"right", "left", "lower", "upper", "first", "second", "third", "fourth", "fifth", "opening", "gland", "groove",
         "surface", "border", "angle", "process", "notch", "inferior", "superior", "anterior", "posterior", "medial", "lateral",
         "middle", "greater", "lesser", "small", "large", "joint", "fossa", "fold", "nerve", "artery", "arteries", "vein", "veins",
         "muscle", "bone", "branch", "branches", "trunk", "valve", "wall", "recess", "duct", "between", "into", "with"}


def capfix(w, nw):
    return nw[0].upper() + nw[1:] if w[0].isupper() else nw


def norm(t):
    return re.sub(r"[^a-z0-9]+", " ", t.lower().replace("(", " ").replace(")", " ")).strip()


def misspell(text, avoid, n):
    """Up to n plausible misspellings of text, none equal to an accepted spelling."""
    words = sorted(dict.fromkeys(w for w in re.findall(r"[A-Za-z]{5,}", text) if w.lower() not in PLAIN), key=len, reverse=True)  # dict, not set: the same build every run
    out = []
    for w in words:  # the slips students really make for this structure come first
        for alt in CURATED.get(w.lower(), []):
            if w.lower() in CURATED_SKIP:
                continue
            nw = alt.capitalize() if w[0].isupper() else alt
            cand = re.sub(r"\b" + re.escape(w) + r"\b", nw, text, count=1)
            if norm(cand) not in avoid and cand not in out:
                out.append(cand)
            if len(out) >= n:
                return out
    for w in words:  # then every double/single slip in every word
        for pat, rep in RULES[:2]:
            for m in re.finditer(pat, w, flags=re.I):
                nw = capfix(w, w[:m.start()] + m.expand(rep) + w[m.end():])
                cand = re.sub(r"\b" + re.escape(w) + r"\b", nw, text, count=1)
                if nw.lower() != w.lower() and norm(cand) not in avoid and cand not in out:
                    out.append(cand)
                if len(out) >= n:
                    return out
    for w in words:
        for pat, rep in RULES:
            for m in re.finditer(pat, w, flags=re.I):
                nw = capfix(w, w[:m.start()] + m.expand(rep) + w[m.end():])
                if nw.lower() == w.lower():
                    continue
                cand = re.sub(r"\b" + re.escape(w) + r"\b", nw, text, count=1)
                if norm(cand) in avoid or cand in out:
                    continue
                out.append(cand)
                break
            if len(out) >= n:
                return out
    if len(out) < n:  # last resort: swap two middle letters of the longest word
        for w in [x for x in words if len(x) >= 7]:
            i = len(w) // 2
            nw = w[:i - 1] + w[i] + w[i - 1] + w[i + 1:]
            cand = re.sub(r"\b" + re.escape(w) + r"\b", nw, text, count=1)
            if nw != w and norm(cand) not in avoid and cand not in out:
                out.append(cand)
            if len(out) >= n:
                break
    return out[:n]


# paired structures: naming one without its side earns half a mark; the side is part of the answer
PAIRED = re.compile(r"\b(lung|main bronchus|main \(primary\) bronchus|brachiocephalic vein|common carotid|subclavian|vagus|phrenic|recurrent laryngeal|pulmonary artery|pulmonary vein|internal jugular|external jugular|dome of the diaphragm)\b", re.I)
SIDE = re.compile(r"\b(right|left)\b\s*", re.I)


def lateral(q, paired=False):
    """For a paired structure with its side in the key: side-less names move from accept to half.
    paired=True marks a lab structure as paired when the PAIRED list does not name it (a muscle of the chest wall, say)."""
    a = q["answer"]
    m = SIDE.search(a)
    if not m or not (paired or PAIRED.search(a)) or re.search(r"lobe|fissure", a, re.I):
        return
    side = m.group(1).lower()
    keep, half = [], []
    for x in [a] + list(q.get("accept") or []):
        (keep if re.search(r"\b" + side + r"\b", x, re.I) else half).append(x)
    base = re.sub(r"\s+", " ", SIDE.sub("", re.sub(r"\([^)]*\)", "", a))).strip()
    half.append(base)
    q["accept"] = [x for x in keep if x != a]
    q["half"] = sorted({x.lower() for x in half if x})
    q["side"] = side


# stations whose side is known: stated in the station's own view text, or confirmed by the project owner (GP-G17).
# Only whole paired structures take the side (a muscle, a whole bone); parts of a bone do not.
STATION_SIDE = {
    "MC-04": ("right", None),  # "The right side of the neck"
    "MP-02": ("left", {"Talus", "Calcaneus", "Navicular", "Cuboid", "Medial cuneiform", "Second metatarsal", "Fifth metatarsal"}),  # "A left foot"
    "GP-G17": ("left", {"Clavicle", "Subclavius"}),  # left clavicle from below, confirmed in the project thread
}


def sided(q, side, opts):
    """Put the station's side into the key: with it, full marks; without it, half."""
    lc = lambda t: t[0].lower() + t[1:] if t[:2] != t[:2].upper() else t
    orig = q["answer"]
    q["answer"] = side.capitalize() + " " + lc(orig)
    q["half"] = sorted({x.lower() for x in [orig] + list(q.get("accept") or [])})
    q["accept"] = [side + " " + x.lower() for x in [orig] + list(q.get("accept") or [])]
    q["side"] = side
    if opts:
        q["opts"] = [side.capitalize() + " " + lc(o) for o in opts]


def opposite(t):
    def swap(m):
        w = m.group(1)
        o = "left" if w.lower() == "right" else "right"
        return (o.capitalize() if w[0].isupper() else o) + m.group(0)[len(w):]
    return SIDE.sub(swap, t, count=1)


def swapped(a, b):
    """True when b only moves a's letters about (thyriod for thyroid): an obvious slip."""
    return len(a) == len(b) and sorted(a.lower()) == sorted(b.lower()) and a.lower() != b.lower()


def twin(a, b):
    """True when b reads as a misspelling of a: one word changed into a near spelling that is not a real word
    (Anterior/Posterior or Thyroid/Parathyroid are different structures, not slips)."""
    wa, wb = re.findall(r"[A-Za-z]+", a.lower()), re.findall(r"[A-Za-z]+", b.lower())
    diff = [(x, y) for x, y in zip(wa, wb) if x != y]
    return (len(wa) == len(wb) and len(diff) == 1 and diff[0][1] not in VOCAB
            and difflib.SequenceMatcher(None, *diff[0]).ratio() > .7)


# Structures students spot at a glance (whole bones, organs, big landmarks). Only for these is the
# spelling part of the test: the answer and two close distractors each come with a misspelt twin,
# so a look-alike pair never points at the answer. Harder structures get six real structures and no
# misspellings: knowing which one it is, is the test.
EASY = {x.lower() for x in [
    "Clavicle", "Femur", "Fibula", "Humerus", "Radius", "Ulna", "Scapula", "Patella", "Sacrum", "Mandible", "Maxilla",
    "Frontal bone", "Zygomatic bone", "Hyoid bone", "Hip bone (os coxae)", "Calcaneus", "Talus", "Cuboid", "Navicular",
    "Medial cuneiform", "Fifth metatarsal", "Second metatarsal", "Atlas (C1)", "Axis (C2)", "Lumbar vertebra",
    "First rib", "Manubrium", "Body of the sternum", "Xiphoid process", "Radius (lower end)", "Ulna (upper end)",
    "Head of the femur", "Head of the humerus", "Greater trochanter", "Olecranon", "Acromion", "Spine of the scapula",
    "Iliac crest", "Foramen magnum", "Orbit", "Zygomatic arch",
    "Trachea", "Oesophagus", "Thyroid gland", "Tongue", "Lung", "Diaphragm", "Epiglottis", "Thyroid cartilage",
    "Cricoid cartilage", "Uvula", "Soft palate", "Hard palate", "Parotid gland", "Umbilicus", "Naris (nostril)",
    "Superior vena cava", "Inferior vena cava", "Ascending aorta", "Arch of the aorta", "Descending aorta",
    "Descending thoracic aorta", "Pulmonary trunk", "Atrium", "Ventricle", "Auricle", "Apex of the heart",
    "Superior lobe", "Middle lobe", "Inferior lobe", "Upper lobe of the right lung", "Middle lobe of the right lung",
    "Lower lobe of the right lung", "Upper lobe of the left lung", "Lower lobe of the left lung",
    "Sternocleidomastoid muscle", "Pectoralis major muscle"]}


def easy(right):
    return re.sub(r"^(left|right) ", "", right.lower()) in EASY


def mock_opts(q):
    """Six options. An easy structure: the answer, two close distractors and a misspelt twin of each.
    Any other: the answer and five real distractors, no misspellings."""
    base = q.get("opts") or OPTS.get(q["answer"])
    if not base or q.get("type") != "short":
        return None
    right = base[0]
    dis = [d for d in base[1:] if not twin(right, d)]  # misspellings already in the source are rebuilt below
    if q.get("side"):  # the same structure on the other side is always one of the options
        opp = opposite(right)
        if opp != right:
            dis = [opp] + [d for d in dis if d != opp]
    dis = [d for i, d in enumerate(dis) if not any(twin(e, d) for e in dis[:i])]  # real structures only
    opts = [right] + dis
    if easy(right):
        avoid = {norm(x) for x in [right, q["answer"]] + list(q.get("accept") or [])} | {norm(d) for d in dis}
        # only a slip that sounds right (a doubled or single letter, y/i, ph/f, an ending):
        # letters swapped round look wrong at a glance and fool nobody.
        slip = lambda t: [m for m in misspell(t, avoid, 8) if not swapped(t, m)][:1]
        pairs, rest = [[right] + slip(right)], []
        for d in dis:
            w = slip(d) if len(pairs) < 3 else []
            if w:
                avoid.add(norm(w[0])); pairs.append([d] + w)
            else:
                rest.append(d)
        if len(pairs[0]) == 2 and len(pairs) >= 2:  # never a lone pair: it would point at the answer
            opts = [o for p in pairs for o in p] + rest
    seen, uniq = set(), []
    for o in opts:
        if o not in seen:
            seen.add(o); uniq.append(o)
    return uniq[:6]


def is_id(q, sid=None):
    if (sid, q.get("k")) in HB2_ID:
        return True
    t = q["text"]
    if NOT_ID.search(t) or q.get("multi"):
        return False
    if re.match(r"^\[?Identif|^Part labelled", t) or NAME_OK.match(t) or t.startswith("Which chamber of the heart has been opened"):
        return True
    return False


def chunks(qs):
    n = -(-len(qs) // 3)
    size, extra = divmod(len(qs), n)
    out, i = [], 0
    for j in range(n):
        k = size + (1 if j < extra else 0)
        out.append(qs[i:i + k]); i += k
    return out


def system_of(s):
    if s["spec"] == "bone":
        return "bones"
    return BY_ID.get(s["id"]) or PRAC.get(s.get("prac"))


# A follow-up that names a second structure shares its part's pin in the source: give it its own spot,
# so two pins never sit on one tip.
PIN_AT = {
    ("MP-20", "Frontal bone"): {"x": .36, "y": .26},       # forehead, clear of the glabella
    ("MP-20", "Glabella"): {"x": .50, "y": .365},          # between the brows, above the root of the nose
    ("MM-01", "Opening of the auditory tube"): {"x": .632, "y": .322},
    ("MM-01", "Torus tubarius"): {"x": .633, "y": .299},     # the elevation above the opening
    ("MM-13", "Brachiocephalic trunk"): {"x": .42, "y": .07},  # on the first branch, not the arch
    ("MP-01", "Ischiopubic ramus"): {"x": .435, "y": .785},    # on the bar of bone, not its edge
}

stations = []
for coll in ["gross", "grossorig", "mastery"]:
    d = json.load(open(SRC(coll), encoding="utf-8"))
    for s in d["stations"]:
        if s.get("hidden") or s["id"] in HOLDS or not s.get("image"):
            continue
        sysid = system_of(s)
        if not sysid:
            continue
        held = set(PART.get(s["id"], []))
        qs = [q for q in s["questions"] if re.sub(r"^(p\d+)[a-z]$", r"\1", str(q["k"])) not in held and is_id(q, s["id"])]
        if coll == "mastery":  # every part is pinned by the app: keep the ones with exactly one pin
            qs = [q for q in qs if len(q.get("pins") or []) == 1]
        if not qs:
            continue
        past = coll == "gross"
        groups = chunks(qs)
        for gi, g in enumerate(groups):
            m = {k: v for k, v in s.items() if k not in ("questions", "set", "order", "prac", "replaces", "coll")}
            m["id"] = s["id"] + ("~" + str(gi + 1) if len(groups) > 1 else "")
            m["from"] = s["id"]
            m["src"] = coll
            m["tag"] = "Past station" if past else "DOMiNANCE Original"
            m["system"] = sysid
            m["set"] = "mock-past" if past else "mock-orig"
            m["prac"] = "mock-all"  # the second set slot: every station is also in the full mock
            m["name"] = (s.get("name") or s["title"]) + (" (part " + str(gi + 1) + " of " + str(len(groups)) + ")" if len(groups) > 1 else "")
            newq = []
            if coll == "mastery":  # the app draws these pins: one colour per structure, all on the photo at once
                pins = []
                for qi, q in enumerate(g):
                    p = dict(q["pins"][0]); p.update(PIN_AT.get((s["id"], q["answer"]), {})); p["c"] = COLOURS[qi]; pins.append(p)
                    nq = {k: v for k, v in q.items() if k != "pins"}
                    nq["k"] = str(qi + 1)
                    nq["text"] = "Identify the structure at the " + COLOURS[qi] + " pin"
                    nq["pins"] = [p]
                    newq.append(nq)
                m["pins"] = pins
            else:
                newq = [dict(q) for q in g]
            for nq in newq:
                ss = STATION_SIDE.get(s["id"])
                if ss and (ss[1] is None or nq["answer"] in ss[1]) and not SIDE.search(nq["answer"]):
                    sided(nq, ss[0], nq.get("opts") or OPTS.get(nq["answer"]))
                else:
                    lateral(nq)
                o = mock_opts(nq)
                if o:
                    nq["opts"] = o
            m["questions"] = newq
            stations.append(m)

# Lab photos (DOMiNANCE lab set, Dec 2026). Some already carry the lab's own push pins: those questions name
# the physical pin and draw none. Only names the project owner confirmed are used; the rest wait for the owner.
LABCRED = {"by": "DOMiNANCE lab photo set", "lic": "used with permission", "url": "", "note": "cropped"}


def Q(k, colour, answer, accept, opts, pin=None, paired=False, label=None, half=None, a=None):
    text = ("Identify the part labelled " + label) if label else ("Identify the structure at the " + colour + " pin")
    q = {"k": k, "type": "short", "text": text, "answer": answer,
         "accept": accept, "opts": opts, "marks": 1, "explain": ""}
    if paired:
        q["_paired"] = True
    if half:
        q["_half"] = half
    if pin:
        q["pins"] = [{"x": pin[0], "y": pin[1], "c": colour}]
        if a is not None:  # the direction the owner gave the pin on the review page, in degrees (0 = head to the right)
            q["pins"][0]["a"] = a
    return q


LAB = [
    # Every name below was confirmed by the project owner on the lab pin review page (13 Dec 2026), or is a lab number label read off the photo.
    # Pins drawn by the app (pin=...) are ours; "lab push pins" are the real pins in the photo.
    ("LAB-01", "lab-skull-front", 440, 500, "bones", "Skull: front view (lab)", "Seen from the front. The skull's right is on your left.", [
        Q("1", "red", "Frontal bone", ["frontal bone", "frontal", "squamous part of frontal bone"], ["Frontal bone", "Parietal bone", "Nasal bone", "Zygomatic bone", "Sphenoid bone"], (0.62, 0.2)),
        Q("2", "blue", "Glabella", ["glabella"], ["Glabella", "Nasion", "Superciliary arch", "Frontal eminence", "Supraorbital margin"], (0.55, 0.33)),
        Q("3", "green", "Right orbit", ["right orbit", "right orbital cavity", "orbit right"], ["Right orbit", "Left orbit", "Right maxillary sinus", "Right temporal fossa", "Right nasal cavity"], (0.33, 0.43), paired=True)]),
    ("LAB-05", "lab-thoracic-cage", 508, 900, "bones", "Thoracic cage (lab skeleton)", "Seen from the front. The body's right is on your left. Lab push pins.", [
        Q("1", "red", "Jugular notch", ["jugular notch", "suprasternal notch", "jugular notch of the manubrium"], ["Jugular notch", "Clavicular notch", "Sternal angle (angle of Louis)", "Costal notch", "Xiphisternal joint"]),
        Q("2", "green", "Sternal angle (angle of Louis)", ["sternal angle", "angle of louis", "louis angle", "manubriosternal joint", "manubriosternal junction"], ["Sternal angle (angle of Louis)", "Xiphisternal joint", "Jugular notch", "Body of the sternum", "Second costal cartilage"]),
        Q("3", "yellow", "Left 8th costal cartilage", ["left eighth costal cartilage", "left costal cartilage of the 8th rib", "left costal cartilage of the eighth rib", "costal cartilage of the left 8th rib", "costal cartilage of the left eighth rib"], ["Left 8th costal cartilage", "Right 8th costal cartilage", "Left 9th costal cartilage", "Left 7th costal cartilage", "Left 10th costal cartilage"], paired=True, half=["left costal margin", "8th costal cartilage", "eighth costal cartilage"])]),
    ("LAB-09", "lab-thoracic-cage", 508, 900, "bones", "Thoracic cage (lab skeleton)", "Seen from the front. Answer for the numbers written on the bones.", [
        Q("1", "", "Manubrium", ["manubrium", "manubrium sterni", "manubrium of the sternum"], ["Manubrium", "Body of the sternum", "Xiphoid process", "Sternal angle (angle of Louis)", "First costal cartilage"], label="10"),
        Q("2", "", "Body of the sternum", ["body of the sternum", "body of sternum", "sternal body", "gladiolus", "mesosternum"], ["Body of the sternum", "Manubrium", "Xiphoid process", "Costal cartilage", "Sternal angle (angle of Louis)"], label="11"),
        Q("3", "", "Xiphoid process", ["xiphoid process", "xiphoid", "xiphisternum", "ensiform process"], ["Xiphoid process", "Body of the sternum", "Manubrium", "Costal margin", "Xiphisternal joint"], label="12")]),
    ("LAB-16", "lab-thoracic-cage", 508, 900, "bones", "Thoracic cage (lab skeleton)", "Seen from the front. The body's right is on your left. Answer for the number written on the cartilage.", [
        Q("1", "", "Left 3rd costal cartilage", ["left third costal cartilage", "left costal cartilage of the 3rd rib", "left costal cartilage of the third rib", "costal cartilage of the left 3rd rib", "costal cartilage of the left third rib"], ["Left 3rd costal cartilage", "Right 3rd costal cartilage", "Left 2nd costal cartilage", "Left 4th costal cartilage", "Left 3rd rib"], paired=True, label="13", half=["left costal cartilage"])]),
    ("LAB-07", "lab-heart-valves", 545, 900, "cvs", "Heart: great vessels cut (lab model)", "Aorta and pulmonary trunk cut across to show their valves. Lab push pins.", [
        Q("1", "green", "Aortic valve", ["aortic valve", "aortic semilunar valve", "nodules of the aortic valve cusps", "nodule of the aortic valve cusp"], ["Aortic valve", "Pulmonary valve", "Mitral valve", "Tricuspid valve", "Aortic sinus"]),
        Q("2", "red", "Conus artery", ["conus artery", "conus arteriosus artery", "conus branch of the right coronary artery", "conal artery", "infundibular artery"], ["Conus artery", "Right marginal artery", "Anterior interventricular artery", "Small cardiac vein", "Anterior cardiac vein"])]),
    ("LAB-10", "lab-heart-aiv", 682, 900, "cvs", "Heart from the front (lab model)", "Front of the heart. Lab push pin.", [
        Q("1", "yellow", "Anterior interventricular artery", ["anterior interventricular artery", "anterior interventricular branch", "left anterior descending artery", "lad", "anterior descending artery"], ["Anterior interventricular artery", "Great cardiac vein", "Right marginal artery", "Posterior interventricular artery", "Circumflex artery"])]),
    ("LAB-08", "lab-lungs-front", 495, 900, "resp", "Lungs and mediastinum (lab model)", "Seen from the front, heart removed. The body's right is on your left. Lab push pins.", [
        Q("1", "yellow", "Tracheal cartilage", ["tracheal cartilage", "tracheal ring", "cartilage of the trachea", "tracheal cartilages", "tracheal rings"], ["Tracheal cartilage", "Annular ligament of the trachea", "Oesophagus", "Left brachiocephalic vein", "Cricoid cartilage"], half=["trachea"]),
        Q("2", "red", "Right pulmonary vein", ["right pulmonary vein", "right pulmonary veins"], ["Right pulmonary vein", "Right pulmonary artery", "Left pulmonary vein", "Right main bronchus", "Superior vena cava"])]),
    ("LAB-11", "lab-torso-front", 694, 900, "resp", "Torso: chest and abdomen opened (lab model)", "Seen from the front. The body's right is on your left. Lab push pins.", [
        Q("1", "red", "Right pectoralis major", ["right pectoralis major", "right pectoralis major muscle"], ["Right pectoralis major", "Left pectoralis major", "Right pectoralis minor", "Right serratus anterior", "Right deltoid"], paired=True),
        Q("2", "green", "Central tendon of the diaphragm", ["central tendon of the diaphragm", "central tendon of diaphragm", "central tendon"], ["Central tendon of the diaphragm", "Right dome of the diaphragm", "Oesophageal hiatus", "Right crus of the diaphragm", "Pericardium"]),
        Q("3", "yellow", "Left serratus anterior", ["left serratus anterior", "left serratus anterior muscle"], ["Left serratus anterior", "Right serratus anterior", "Left external oblique", "Left latissimus dorsi", "Left pectoralis major"], paired=True)]),
    ("LAB-12", "lab-chestwall-sec", 672, 900, "resp", "Chest wall cut away (lab model)", "Left chest wall, muscles shown layer by layer. Lab push pins.", [
        Q("1", "yellow", "Left pectoralis minor", ["left pectoralis minor", "left pectoralis minor muscle"], ["Left pectoralis minor", "Right pectoralis minor", "Left pectoralis major", "Left subclavius", "Left serratus anterior"], paired=True),
        Q("2", "red", "Left innermost intercostal", ["left innermost intercostal", "left innermost intercostal muscle", "left innermost intercostals", "left intercostalis intimus"], ["Left innermost intercostal", "Left internal intercostal", "Left external intercostal", "Left transversus thoracis", "Left subcostal"], paired=True),
        Q("3", "green", "Left transversus thoracis", ["left transversus thoracis", "left transversus thoracis muscle", "left sternocostalis"], ["Left transversus thoracis", "Right transversus thoracis", "Left innermost intercostal", "Left subcostal", "Left internal intercostal"], paired=True)]),
    ("LAB-13", "lab-bronchial-tree", 506, 900, "resp", "Bronchial tree (lab model)", "Trachea and bronchi seen from behind. Only the push pins count: the model's own coloured branches are not pins.", [
        Q("1", "green", "Annular ligament of the trachea", ["annular ligament of the trachea", "annular ligament", "annular ligaments", "anular ligament", "anular ligament of the trachea"], ["Annular ligament of the trachea", "Tracheal cartilage", "Cricotracheal ligament", "Trachealis muscle", "Carina"]),
        Q("2", "yellow", "Posterior membranous wall of the trachea", ["posterior membranous wall of the trachea", "membranous wall of the trachea", "membranous part of the trachea", "posterior membranous part of the trachea", "membranous wall"], ["Posterior membranous wall of the trachea", "Trachealis", "Annular ligament of the trachea", "Tracheal cartilage", "Carina"], half=["trachealis", "trachealis muscle"]),
        Q("3", "red", "Left segmental (tertiary) bronchus", ["left segmental bronchus", "left tertiary bronchus", "left segmental bronchi", "left tertiary bronchi", "left superior segmental bronchus", "left segmental (tertiary) bronchus"], ["Left segmental (tertiary) bronchus", "Right segmental (tertiary) bronchus", "Left lobar (secondary) bronchus", "Left main bronchus", "Left bronchial artery"], paired=True)]),
    ("LAB-14", "lab-torso-right", 672, 900, "cvs", "Torso: neck and mediastinum (lab model)", "Root of the neck and the right lung root. Lab push pins.", [
        Q("1", "red", "Inferior thyroid vein", ["inferior thyroid vein", "inferior thyroid veins"], ["Inferior thyroid vein", "Middle thyroid vein", "Internal jugular vein", "Vertebral vein", "Left brachiocephalic vein"]),
        Q("2", "yellow", "Left common carotid artery", ["left common carotid artery", "left common carotid"], ["Left common carotid artery", "Right common carotid artery", "Brachiocephalic trunk", "Left subclavian artery", "Left internal jugular vein"]),
        Q("3", "green", "Bronchus intermedius", ["bronchus intermedius", "intermediate bronchus", "right intermediate bronchus", "right bronchus intermedius"], ["Bronchus intermedius", "Right main bronchus", "Right upper lobe bronchus", "Left main bronchus", "Right middle lobe bronchus"])]),
    ("LAB-15", "lab-torso-hilum", 380, 900, "resp", "Torso: right lung and neck veins (lab model)", "Seen from the front. The body's right is on your left. Lab push pins.", [
        Q("1", "red", "Right internal jugular vein", ["right internal jugular vein", "right internal jugular", "right ijv"], ["Right internal jugular vein", "Left internal jugular vein", "Right external jugular vein", "Right common carotid artery", "Right subclavian vein"]),
        Q("2", "green", "Right pulmonary ligament", ["right pulmonary ligament", "right pulmonary ligaments"], ["Right pulmonary ligament", "Left pulmonary ligament", "Right phrenic nerve", "Right inferior pulmonary vein", "Mediastinal pleura"], paired=True),
        Q("3", "yellow", "Azygos vein", ["azygos vein", "arch of the azygos vein", "arch of azygos vein", "azygos arch", "vena azygos"], ["Azygos vein", "Hemiazygos vein", "Right pulmonary artery", "Superior vena cava", "Right main bronchus"])]),
]
# Head and neck sagittal model: every pin placed or checked by the project owner on the pin page (14 Dec 2026).
# (name, x, y, other accepted spellings).
HN = [
    ("Frontal sinus", 0.343, 0.095, ["frontal air sinus"]),
    ("Sphenoidal sinus", 0.69, 0.235, ["sphenoid sinus", "sphenoidal air sinus"]),
    ("Atrium of the nasal cavity", 0.30, 0.255, ["atrium", "atrium of the middle meatus", "nasal atrium"]),
    ("Superior nasal concha", 0.533, 0.18, ["superior concha", "superior turbinate"]),
    ("Superior meatus", 0.539, 0.229, ["superior nasal meatus"]),
    ("Middle nasal concha", 0.50, 0.227, ["middle concha", "middle turbinate"]),
    ("Middle meatus", 0.52, 0.295, ["middle nasal meatus"]),
    ("Inferior nasal concha", 0.43, 0.325, ["inferior concha", "inferior turbinate"]),
    ("Inferior meatus", 0.45, 0.365, ["inferior nasal meatus"]),
    ("Sphenoethmoidal recess", 0.592, 0.21, ["spheno-ethmoidal recess"]),
    ("Pharyngeal opening of the pharyngotympanic tube", 0.667, 0.356, ["pharyngotympanic tube opening", "opening of the pharyngotympanic tube", "pharyngeal opening of the auditory tube", "opening of the auditory tube", "opening of the eustachian tube", "pharyngeal orifice of the auditory tube"]),
    ("Torus tubarius", 0.661, 0.339, ["tubal elevation", "tubal torus"]),
    ("Pharyngeal recess", 0.735, 0.36, ["fossa of rosenmuller", "fossa of rosenmüller", "lateral pharyngeal recess"]),
    ("Salpingopalatine fold", 0.637, 0.364, ["salpingopalatine fold"]),
    ("Salpingopharyngeal fold", 0.714, 0.388, ["salpingopharyngeal fold"]),
    ("Pharyngeal tonsil", 0.76, 0.32, ["adenoid", "adenoids", "nasopharyngeal tonsil"]),
    ("Orbicularis oris", 0.155, 0.511, ["orbicularis oris muscle"]),
    ("Maxilla", 0.24, 0.385, ["maxillary bone"]),
    ("Hard palate", 0.384, 0.39, ["bony palate"]),
    ("Soft palate", 0.61, 0.415, ["velum", "velum palatinum"]),
    ("Uvula", 0.673, 0.521, ["palatine uvula"]),
    ("Tongue", 0.44, 0.473, ["body of the tongue", "dorsum of the tongue"]),
    ("Mandible", 0.24, 0.57, ["body of the mandible", "symphysis menti"]),
    ("Genioglossus", 0.42, 0.58, ["genioglossus muscle"]),
    ("Geniohyoid", 0.36, 0.636, ["geniohyoid muscle"]),
    ("Mylohyoid", 0.265, 0.648, ["mylohyoid muscle"]),
    ("Palatoglossal fold", 0.628, 0.559, ["palatoglossal arch", "anterior pillar of the fauces", "anterior faucial pillar"]),
    ("Palatine tonsil", 0.658, 0.576, ["faucial tonsil", "tonsil"]),
    ("Palatopharyngeal fold", 0.688, 0.563, ["palatopharyngeal arch", "posterior pillar of the fauces", "posterior faucial pillar"]),
    ("Lingual tonsil", 0.57, 0.60, ["lingual tonsils"]),
    ("Vallecula", 0.555, 0.65, ["epiglottic vallecula", "valleculae"]),
    ("Hyoid bone", 0.43, 0.665, ["hyoid", "body of the hyoid bone", "body of hyoid"]),
    ("Epiglottis", 0.577, 0.688, ["epiglottic cartilage"]),
    ("Thyroid cartilage", 0.385, 0.79, ["lamina of the thyroid cartilage"]),
    ("Vestibular fold", 0.521, 0.782, ["false vocal fold", "false vocal cord", "false fold", "ventricular fold"]),
    ("Vocal fold", 0.50, 0.82, ["true vocal fold", "true vocal cord", "vocal cord", "true fold"]),
    ("Arch of the cricoid cartilage", 0.44, 0.91, ["cricoid arch", "arch of cricoid", "arch of cricoid cartilage", "anterior arch of the cricoid cartilage"]),
    ("Lamina of the cricoid cartilage", 0.63, 0.89, ["cricoid lamina", "lamina of cricoid", "lamina of cricoid cartilage", "posterior lamina of the cricoid cartilage"]),
    ("Arytenoid muscle", 0.63, 0.82, ["arytenoid", "arytenoideus", "transverse arytenoid", "interarytenoid muscle", "transverse arytenoid muscle"]),
    ("Tracheal cartilage", 0.464, 0.96, ["tracheal ring", "cartilage of the trachea", "tracheal cartilages"]),
    ("Thyroid gland", 0.426, 0.964, ["isthmus of the thyroid gland", "thyroid"]),
]
HN_COL = ["red", "blue", "green"]
_n = (len(HN) + 2) // 3
for j in range(_n):
    picks = [i for i in (j, j + _n, j + 2 * _n) if i < len(HN)]  # spread each station over the model so pins do not crowd
    qs = []
    for k, i in enumerate(picks):
        nm, x, y, alt = HN[i]
        near = [HN[t][0] for t in sorted(range(len(HN)), key=lambda t: abs(t - i)) if t != i][:4]  # neighbours in the list are the look-alikes
        qs.append(Q(str(k + 1), HN_COL[k], nm, [nm.lower()] + alt, [nm] + near, (x, y)))
    LAB.append(("LAB-HN%02d" % (j + 1), "lab-headneck-sag", 350, 550, "resp", "Head and neck: sagittal section (lab model)",
                "Cut in the midline. The face is on the left; the nasal septum is removed to show the lateral wall.", qs))

# Other lab models and the "New ones" Drive folder: names, sides and pin directions placed or checked by the
# project owner on the pin page (14 Dec 2026), stored in editor/lab-pins.json. Two pins there are held, not used:
# interlobular and interalveolar septum on the lobule model sat almost on the same spot. The head (lateral) pin first
# named "Right facial artery" sits on the vessel along the zygomatic arch: renamed the transverse facial artery,
# with the owner's agreement (14 Dec 2026). The model paints no facial artery on the face.
LAB_ALT = {
    "Musculi pectinati": ["pectinate muscles", "pectinate muscle", "musculi pectinati"],
    "Opening of the coronary sinus": ["orifice of the coronary sinus", "ostium of the coronary sinus", "coronary sinus opening"],
    "Opening of the inferior vena cava": ["orifice of the inferior vena cava", "inferior vena cava opening"],
    "Tricuspid valve": ["right atrioventricular valve"],
    "Mitral valve": ["bicuspid valve", "left atrioventricular valve"],
    "Chordae tendineae": ["chorda tendinea", "chordae tendinae"],
    "Anterior papillary muscle of the right ventricle": ["anterior papillary muscle"],
    "Trabeculae carneae": ["trabecula carnea"],
    "Muscular part of the interventricular septum": ["muscular interventricular septum", "muscular septum"],
    "Membranous part of the interventricular septum": ["membranous interventricular septum", "membranous septum"],
    "Pulmonary valve": ["pulmonary semilunar valve", "pulmonic valve"],
    "Aortic vestibule": ["vestibule of the aorta"],
    "Sinus venarum": ["sinus venarum cavarum", "smooth part of the right atrium"],
    "Epicardium": ["visceral pericardium", "visceral layer of serous pericardium", "visceral layer of the serous pericardium"],
    "Interatrial septum": ["atrial septum"],
    "Anterolateral papillary muscle of the left ventricle": ["anterolateral papillary muscle"],
    "Posteromedial papillary muscle of the left ventricle": ["posteromedial papillary muscle"],
    "Carina": ["carina of the trachea", "tracheal carina"],
    "Arch of the aorta": ["aortic arch"],
    "Descending aorta": ["descending thoracic aorta", "thoracic aorta"],
    "Brachiocephalic trunk": ["innominate artery"],
    "Oesophagus": ["esophagus"],
    "Central tendon of the diaphragm": ["central tendon"],
    "Horizontal fissure": ["transverse fissure", "horizontal fissure of the right lung"],
    "Coeliac trunk": ["celiac trunk", "coeliac axis", "celiac axis"],
    "Manubrium": ["manubrium of the sternum", "manubrium sterni"],
    "Body of the sternum": ["sternal body", "gladiolus"],
    "Tracheal cartilage": ["tracheal ring", "cartilage of the trachea", "tracheal cartilages"],
    "Annular ligament of the trachea": ["annular ligament", "anular ligament"],
    "Bronchus intermedius": ["intermediate bronchus"],
    "Posterior membranous wall of the trachea": ["membranous wall of the trachea", "posterior membranous wall"],
    "Alveolar sac": ["alveolar saccule"],
    "Alveoli": ["alveolus"],
    "Branch of the pulmonary artery": ["pulmonary arteriole"],
    "Capillary network": ["pulmonary capillaries", "capillary bed", "alveolar capillary network", "pulmonary capillary network"],
    "Visceral pleura": ["pulmonary pleura"],
    "Lymphatic vessel": ["lymph vessel", "lymphatic"],
    "Tributary of the pulmonary vein": ["pulmonary venule"],
    "Transverse arytenoid": ["arytenoid muscle", "interarytenoid", "transverse arytenoideus"],
    "Conus elasticus": ["cricovocal membrane", "cricovocal ligament"],
    "Hyoid bone": ["hyoid"],
    "Thyroid gland": ["thyroid"],
    "Right parotid duct": ["right stensen's duct", "right stenson's duct", "right stensen duct", "right stenson duct"],
    "Left anterior scalene": ["left scalenus anterior"],
    "Right middle scalene": ["right scalenus medius"],
    "Right posterior scalene": ["right scalenus posterior"],
    "Left triticeal cartilage": ["left triticeous cartilage"],
}
LAB_HALF = {  # less specific names: half a mark (the trachealis is red on these models, as with LAB-13)
    "Posterior membranous wall of the trachea": ["trachealis", "trachealis muscle"],
}
NOT_PAIRED = re.compile(r"apicoposterior|atrium|ventricle", re.I)  # left lung only, or a heart chamber: the side is the name, not laterality
LAB_IDS = {"heart": "HT", "lungs": "LG", "torso": "TO", "wall": "CW", "bronchant": "BA", "bronchpost": "BP", "alv": "AL",
           "larynxpost": "LP", "larynxobl": "LO", "headfront": "HF", "headlat": "HL", "skull": "SK"}


def lab_names(nm):
    """The answer itself, the parts of a name with a bracketed alternative, and spellings without 'the'."""
    out = [nm.lower()]
    m = re.match(r"(.+?)\s*\((.+)\)$", nm)
    if m:
        out += [m.group(1).lower(), m.group(2).lower()]
    out += [x.lower() for x in LAB_ALT.get(nm, [])]
    more = []
    for x in out:
        more.append(re.sub(r"\bthe ", "", x))
        if " horn" in x:
            more.append(x.replace(" horn", " cornu"))
        if "lobe bronchus" in x:
            more.append(x.replace("lobe bronchus", "lobar bronchus"))
    return [x for x in dict.fromkeys(out + more)]


_lp = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), "lab-pins.json"), encoding="utf-8"))
for mk, md in _lp["models"].items():
    pins = [p for p in _lp["pins"] if p["m"] == mk]
    allnames = list(dict.fromkeys(p["n"] for p in pins))
    n = (len(pins) + 2) // 3
    groups = [[i for i in (j, j + n, j + 2 * n) if i < len(pins)] for j in range(n)]
    # the same name twice in one station would give one answer away: swap with the next station until it is gone
    for g in range(len(groups)):
        for t in range(len(groups[g])):
            names = [pins[i]["n"] for i in groups[g]]
            if names.count(pins[groups[g][t]]["n"]) > 1:
                for h in range(len(groups)):
                    if h == g or t >= len(groups[h]):
                        continue
                    a_, b_ = groups[g][t], groups[h][t]
                    if pins[b_]["n"] not in names and pins[a_]["n"] not in [pins[i]["n"] for k, i in enumerate(groups[h]) if k != t]:
                        groups[g][t], groups[h][t] = b_, a_
                        break
    for j, g in enumerate(groups):
        qs = []
        for k, i in enumerate(g):
            p = pins[i]
            nm = p["n"]
            ix = allnames.index(nm)
            near = [x for x in sorted(allnames, key=lambda x: abs(allnames.index(x) - ix)) if x != nm][:4]
            sided_ = bool(SIDE.search(nm)) and not NOT_PAIRED.search(nm)
            half = list(LAB_HALF.get(nm, []))
            if sided_ and re.search(r"lobe|fissure", nm, re.I):  # lateral() leaves lobes and fissures alone: same rule by hand
                half.append(re.sub(r"\s+", " ", SIDE.sub("", nm.replace(" of the right lung", "").replace(" of the left lung", ""))).strip())
            qs.append(Q(str(k + 1), HN_COL[k], nm, lab_names(nm), [nm] + near, (p["x"], p["y"]), paired=sided_, half=half or None, a=p.get("a")))
        LAB.append(("LAB-%s%02d" % (LAB_IDS[mk], j + 1), md["img"], md["w"], md["h"], md["system"], md["name"], md["view"], qs))

for sid, img, w, h, sysid, name, view, qs in LAB:
    for q in qs:
        lateral(q, q.pop("_paired", False))
        extra = q.pop("_half", None)
        if extra:  # less specific names the owner wants half marks for
            q["half"] = sorted(set(q.get("half") or []) | {x.lower() for x in extra})
        o = mock_opts(q)
        if o:
            q["opts"] = o
    st = {"id": sid, "from": sid, "src": "lab", "tag": "DOMiNANCE Original", "spec": "model" if "model" in name or "skeleton" in name else "bone",
          "system": sysid, "set": "mock-orig", "prac": "mock-all", "name": name, "view": view, "lead": "",
          "image": {"src": "img/sc/" + img + "-900.webp", "w": w, "h": h, "alt": name, "credit": LABCRED}, "pointers": [], "questions": qs}
    pins = [p for q in qs for p in q.get("pins", [])]
    if pins:
        st["pins"] = pins
    stations.append(st)

# a mixed running order: systems interleaved, past and original alternating, fixed so the full mock is the same each build
by_sys = {x["id"]: [s for s in stations if s["system"] == x["id"]] for x in SYSTEMS}
order, i = [], 0
while any(by_sys.values()):
    for sid in [x["id"] for x in SYSTEMS]:
        if by_sys[sid]:
            order.append(by_sys[sid].pop(0 if i % 2 == 0 else -1))
    i += 1
# spellings that mean the same: upper/superior and lower/inferior lobe, and a muscle named with or without "muscle"
MUSCLE = re.compile(r"(papillary|(sterno|omo|mylo|genio|thyro)hyoid|sternothyroid|pectoralis|serratus|intercostal|transversus|rectus abdominis|oblique|glossus|arytenoid|scalene|sternocleidomastoid|trapezius|orbicularis|zygomaticus|masseter|buccinator|temporalis|frontalis|occipitalis|splenius|levator|depressor|mentalis|nasalis|vocalis|thyroarytenoid|cricothyroid|subclavius|deltoid|platysma)")
NOT_MUSCLE = re.compile(r"bone|cartilage|vein|artery|nerve|sinus|gland|ligament|membrane|fold|horn|sheath|fascia|duct|line|foramen|tendon|crus|fissure|space|tubercle|tuberosity|groove|process|surface|impression|branch|muscle|musculi")


def needs_muscle(x):
    """A muscle named without the word "muscle". The lecturer requires the word (14 Dec 2026)."""
    return bool(MUSCLE.search(x.lower())) and not NOT_MUSCLE.search(x.lower())

SAME = {"arch of the aorta": ["aortic arch"], "superior vena cava": ["svc"], "inferior vena cava": ["ivc"],
        "anterior superior iliac spine": ["asis"], "main bronchus": ["primary bronchus"], "vocal fold": ["vocal cord"],
        "vestibular fold": ["false vocal cord", "false vocal fold"], "auditory tube": ["eustachian tube", "pharyngotympanic tube"],
        "anterior interventricular artery": ["left anterior descending artery", "lad"], "brachiocephalic trunk": ["innominate artery"]}


def same_names(q):
    lobes = (("upper lobe", "superior lobe"), ("lower lobe", "inferior lobe"))
    acc, half = [], set(q.get("half") or [])
    for x in list(q.get("accept") or []):
        acc.append(x)
        acc += [x.lower().replace(a, b) for a, b in lobes if a in x.lower()]
    for x in [x.lower() for x in [q["answer"]]] + [x.lower().replace(a, b) for a, b in lobes if a in q["answer"].lower()]:
        if x != q["answer"].lower():
            acc.append(x)
    for x in [q["answer"]] + list(acc):  # standard alternative names students type (aortic arch, SVC...)
        for a, bs in SAME.items():
            if re.search(r"\b" + a + r"\b", x.lower()):
                acc += [re.sub(r"\b" + a + r"\b", b, x.lower()) for b in bs]
    for h in list(half):
        half |= {h.replace(a, b) for a, b in lobes if a in h}
    lx = q["answer"].lower()
    if needs_muscle(lx) or (lx.endswith(" muscle") and MUSCLE.search(lx[:-7])):
        # without "muscle": half a mark, like a missing side. Latin names (scalenus anterior) need it too.
        if needs_muscle(lx):
            q["answer"] = q["answer"] + " muscle"
        has = lambda x: re.search(r"\bmuscles?\b|\bmusculi\b", x, re.I)
        bare = [x.lower() for x in acc if not has(x)] + [q["answer"][:-7].lower()]
        acc = [x if has(x) else x + " muscle" for x in acc]
        half |= set(bare)
        half |= {h + " muscle" for h in half if not has(h)}
        if q.get("opts"):
            names = [o for o in q["opts"] if needs_muscle(o)]
            near = lambda o: any(difflib.SequenceMatcher(None, o.lower(), m.lower()).ratio() > 0.8 for m in names)
            q["opts"] = [o + " muscle" if needs_muscle(o) or near(o) else o for o in q["opts"]]
    q["accept"] = [x for x in dict.fromkeys(acc) if x != q["answer"].lower()]
    if half:
        q["half"] = sorted(h for h in half if h not in q["accept"] and h != q["answer"].lower())


for s_ in order:
    for q in s_["questions"]:
        same_names(q)


# Fill MCQs that have fewer than six options with real structures a student could mix up:
# first the other pins of the same station, then structures of the same kind from the same region.
def kind(t):
    w = re.sub(r"\(.*?\)", "", t.lower()).split()
    return w[-1] if w else ""


def words(t):
    return frozenset(w for w in re.findall(r"[a-z0-9]+", re.sub(r"\(.*?\)", "", t.lower())) if w not in {"the", "of", "a", "an", "and"})


def ok_dis(q, o):
    bad = {norm(x) for x in [q["answer"]] + list(q.get("accept") or []) + list(q.get("half") or [])}
    if norm(o) in bad or norm(o) in {norm(x) for x in q["opts"]}:
        return False
    # not a reworded copy of an option already there, nor the answer's whole or its part ("Radius" beside "Head of the radius")
    w = words(o)
    return bool(w) and not any(v and (w <= v or v <= w) for v in (words(x) for x in [q["answer"]] + q["opts"]))


by_region = {}
for s_ in order:
    by_region.setdefault(s_.get("region") or s_["system"], []).extend(q["opts"][0] for q in s_["questions"] if q.get("opts"))
for s_ in order:
    mates = [q["opts"][0] for q in s_["questions"] if q.get("opts")]
    pool = by_region.get(s_.get("region") or s_["system"], [])
    for q in s_["questions"]:
        if not q.get("opts") or len(q["opts"]) >= 6:
            continue
        k = kind(q["answer"])
        for o in mates + [x for x in pool if kind(x) == k] + pool:
            if len(q["opts"]) >= 6:
                break
            if ok_dis(q, o):
                q["opts"].append(o)
# a station split into parts shows only the pins its own questions ask about
for s_ in order:
    asked = {m.group(1) for q in s_["questions"] for m in [re.search(r"\b(red|blue|green|yellow|purple|orange) pin", q.get("text", ""))] if m}
    if s_.get("pins") and asked and asked < {p["c"] for p in s_["pins"]}:
        s_["pins"] = [p for p in s_["pins"] if p["c"] in asked]
for n, s in enumerate(order, 1):
    s["order"] = n
    r = region_of(s)
    if r:
        s["region"] = r
# Mixed mocks: four sets of about 70 stations, each dealt evenly from every region (the neck counts as one)
NSETS = 4
dealt = [0] * NSETS
for rid in [r[0] for r in REGIONS] + [None]:
    group = [s for s in order if s.get("region") == rid]
    for s in group:  # the emptiest set takes the next station, so sizes stay within one
        k = min(range(NSETS), key=lambda i: (dealt[i], i))
        s["mset"] = "mock-set-" + str(k + 1)
        dealt[k] += 1
    s["title"] = "Mock station " + str(n)

# No orientation notes in the mock: as in the exam, working out the view and the sides is the student's job
# (owner, 14 Dec 2026). Only instructions on what to answer stay. Practice mode keeps its notes.
KEEP_VIEW = re.compile(r"^(Answer for|Only the (push )?pins count|Lab push pins?\.)")
for s in order:
    if s.get("view"):
        keep = [x for x in re.split(r"(?<=\.)\s+", s["view"]) if KEEP_VIEW.match(x)]
        if keep:
            s["view"] = " ".join(keep)
        else:
            del s["view"]

out = {"note": "Temporary HB2 identification mock, built by editor/sc-mock.py from gross.json (past stations), grossorig.json and mastery.json (DOMiNANCE Originals). Identification only; at most three structures per station. Edit the source files, then rebuild.",
       "systems": SYSTEMS, "sets": SETS, "regions": [{"id": r, "system": y, "title": t} for r, y, t, _ in REGIONS], "stations": order}
if SCOPE == 'mock':
    with open(OUT, "w", encoding="utf-8") as f:
        json.dump(out, f, ensure_ascii=False, indent=1)
        f.write("\n")
from collections import Counter
print(len(order), "stations", Counter(s["system"] for s in order), Counter(s["tag"] for s in order),
      sum(len(s["questions"]) for s in order), "structures", Counter(s.get("region") for s in order))
