#!/usr/bin/env python3
"""Build data/steeplechase/theory.json: text-only ('imagine it') gross anatomy stations.
Each station paints a scene in words (lead), then asks 3-4 questions, as in a steeplechase station.
Topics follow what has been taught in class. Content lives in editor/theory/*.py (one file per topic, list ST)."""
import json, os, importlib.util, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(R, 'data/steeplechase/theory.json')
SYSTEMS = [
 {"id": "cvs", "title": "Cardiovascular system: mediastinum, heart, great vessels and thoracic wall", "emo": "🫀"},
 {"id": "resp", "title": "Respiratory system (incl. diaphragm)", "emo": "🫁"},
 {"id": "abd", "title": "Digestive system: abdominal wall, peritoneum and organs", "emo": "🫃"},
 {"id": "hn", "title": "Head and neck: oral cavity and anterior neck", "emo": "👅"},
 {"id": "osteo", "title": "Osteology", "emo": "🦴"},
]
# content files are written by topic as taught; each station is filed under the body system it belongs to
FILES = ["cvs", "resp", "oral", "walls", "abd", "osteo", "outlines"]
HOME = {"oral": "hn", "walls": None}
WALLS = {"Layers of an intercostal space": "cvs", "Intercostal nerves and dermatomes": "cvs", "Internal thoracic artery": "cvs",
         "Diaphragm: openings and nerves": "resp"}  # the rest of the walls file is abdominal wall: digestive

def main():
    st, n = [], {}
    for fname in FILES:
        f = os.path.join(R, 'editor/theory', fname + '.py')
        spec = importlib.util.spec_from_file_location('t_' + fname, f); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
        for name, lead, qs in m.ST:
            for q in qs: assert q['k'] and q['text'] and q['explain'], (name, q)
            sysid = m.SYSMAP[name] if hasattr(m, 'SYSMAP') else WALLS.get(name, 'abd') if fname == 'walls' else HOME.get(fname, fname)
            n[sysid] = n.get(sysid, 0) + 1
            st.append({"id": "TH-%s-%02d" % (sysid, n[sysid]), "system": sysid, "set": "tset-all", "order": len(st),
                       "title": "Station %d" % n[sysid], "lead": lead, "pointers": [], "questions": qs, "name": name})
    order = [x['id'] for x in SYSTEMS]; st.sort(key=lambda x: (order.index(x['system']), x['order']))
    for i, x in enumerate(st): x['order'] = i
    have = {s['system'] for s in st}
    d = {"note": "Text-only gross anatomy stations: picture the specimen from the description. Built by editor/sc-theory.py from editor/theory/*.py.",
         "systems": [s for s in SYSTEMS if s['id'] in have],
         "sets": [{"id": "tset-all", "title": "All topics, mixed"}], "stations": st}
    json.dump(d, open(OUT, 'w'), ensure_ascii=False, indent=1)
    print(len(st), 'stations', {s: sum(1 for x in st if x['system'] == s) for s in have})

if __name__ == '__main__': main()
