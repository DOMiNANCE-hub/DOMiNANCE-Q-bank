#!/usr/bin/env python3
"""Build data/steeplechase/mock.json: the temporary HB2 identification mock.

It copies stations from gross.json (past stations), grossorig.json and mastery.json (DOMiNANCE Originals),
keeps only the questions that ask the student to identify a pinned, labelled or outlined structure,
and splits each photo into stations of at most three structures, as at the real steeplechase.
Systems: bones (every bone photo), respiratory, heart and vessels, and the neck (infrahyoid muscles).
No digestive system. Faculty holds and part holds in sc.js are respected.
Nothing is written into the source files; the mock is rebuilt from them.

Run: python3 editor/sc-mock.py"""
import json, os, re

R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = lambda c: os.path.join(R, 'data/steeplechase', c + '.json')
OUT = SRC('mock')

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
    {"id": "mock-all", "title": "Full mock: all systems"},
    {"id": "mock-past", "title": "Past stations only"},
    {"id": "mock-orig", "title": "DOMiNANCE Originals only"},
]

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
# "Name the ..." questions that ask only for the structure shown (not its supply, function or attachments)
NAME_OK = re.compile(r"^Name (this structure|the (area painted|projection at|long rough ridge at|region outlined|large opening in the floor|opening labelled|small space between|large red vessel|orange, lobulated organ|large diamond-shaped gap|rounded ridge|smooth midline area|shelf on its medial|deep recess behind|lymphoid mass)|the dilatation)")
NOT_ID = re.compile(r"reason|function|suppl|clinical|vertebral level|lung unit|related to|passes|and (state|give|name)", re.I)
COLOURS = ["red", "blue", "green"]
OPTS = json.load(open(SRC("mcqopts"), encoding="utf-8"))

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
    words = sorted(set(w for w in re.findall(r"[A-Za-z]{5,}", text) if w.lower() not in PLAIN), key=len, reverse=True)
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


def lateral(q):
    """For a paired structure with its side in the key: side-less names move from accept to half."""
    a = q["answer"]
    m = SIDE.search(a)
    if not m or not PAIRED.search(a) or re.search(r"lobe|fissure", a, re.I):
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


def mock_opts(q):
    """Six options: the answer, two distractors, two misspellings of the answer and one of a distractor."""
    base = q.get("opts") or OPTS.get(q["answer"])
    if not base or q.get("type") != "short":
        return None
    right, dis = base[0], [d for d in base[1:]]
    if q.get("side"):  # the same structure on the other side is always one of the options
        opp = opposite(right)
        if opp != right:
            dis = [opp] + [d for d in dis if d != opp]
    avoid = {norm(x) for x in [right, q["answer"]] + list(q.get("accept") or [])} | {norm(d) for d in dis}
    wrong_right = misspell(right, avoid, 2)
    wrong_dis = misspell(dis[0], avoid | {norm(x) for x in wrong_right}, 1) if dis else []
    opts = [right] + dis[:max(2, 5 - len(wrong_right) - len(wrong_dis))] + wrong_right + wrong_dis
    seen, uniq = set(), []
    for o in opts:
        if o not in seen:
            seen.add(o); uniq.append(o)
    return uniq[:6]


def is_id(q):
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
        qs = [q for q in s["questions"] if re.sub(r"^(p\d+)[a-z]$", r"\1", str(q["k"])) not in held and is_id(q)]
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
                    p = dict(q["pins"][0]); p["c"] = COLOURS[qi]; pins.append(p)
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

# a mixed running order: systems interleaved, past and original alternating, fixed so the full mock is the same each build
by_sys = {x["id"]: [s for s in stations if s["system"] == x["id"]] for x in SYSTEMS}
order, i = [], 0
while any(by_sys.values()):
    for sid in [x["id"] for x in SYSTEMS]:
        if by_sys[sid]:
            order.append(by_sys[sid].pop(0 if i % 2 == 0 else -1))
    i += 1
for n, s in enumerate(order, 1):
    s["order"] = n
    s["title"] = "Mock station " + str(n)

out = {"note": "Temporary HB2 identification mock, built by editor/sc-mock.py from gross.json (past stations), grossorig.json and mastery.json (DOMiNANCE Originals). Identification only; at most three structures per station. Edit the source files, then rebuild.",
       "systems": SYSTEMS, "sets": SETS, "stations": order}
with open(OUT, "w", encoding="utf-8") as f:
    json.dump(out, f, ensure_ascii=False, indent=1)
    f.write("\n")
from collections import Counter
print(len(order), "stations", Counter(s["system"] for s in order), Counter(s["tag"] for s in order),
      sum(len(s["questions"]) for s in order), "structures")
