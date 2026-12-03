#!/usr/bin/env python3
"""Build data/steeplechase/theory.json: text-only ('imagine it') gross anatomy stations.
Each station paints a scene in words (lead), then asks 3-4 questions, as in a steeplechase station.
Topics follow what has been taught in class. Content lives in editor/theory/*.py (one file per topic, list ST)."""
import json, os, importlib.util, glob
R = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(R, 'data/steeplechase/theory.json')
SYSTEMS = [
 {"id": "cvs", "title": "Cardiovascular: mediastinum, heart and great vessels", "emo": "🫀"},
 {"id": "resp", "title": "Respiratory: nose, larynx, trachea, bronchi and lungs", "emo": "🫁"},
 {"id": "oral", "title": "Oral cavity and anterior neck", "emo": "👅"},
 {"id": "walls", "title": "Thoracic and abdominal walls", "emo": "🧍"},
 {"id": "abd", "title": "Abdominal organs and peritoneum", "emo": "🫃"},
 {"id": "osteo", "title": "Osteology", "emo": "🦴"},
]

def main():
    st = []
    for sysd in SYSTEMS:
        f = os.path.join(R, 'editor/theory', sysd['id'] + '.py')
        if not os.path.exists(f): continue
        spec = importlib.util.spec_from_file_location('t_' + sysd['id'], f); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
        for i, (name, lead, qs) in enumerate(m.ST):
            for q in qs: assert q['k'] and q['text'] and q['explain'], (name, q)
            st.append({"id": "TH-%s-%02d" % (sysd['id'], i + 1), "system": sysd['id'], "set": "tset-all", "order": i,
                       "title": "Station %d" % (i + 1), "lead": lead, "pointers": [], "questions": qs, "name": name})
    have = {s['system'] for s in st}
    d = {"note": "Text-only gross anatomy stations: picture the specimen from the description. Built by editor/sc-theory.py from editor/theory/*.py.",
         "systems": [s for s in SYSTEMS if s['id'] in have],
         "sets": [{"id": "tset-all", "title": "All topics, mixed"}], "stations": st}
    json.dump(d, open(OUT, 'w'), ensure_ascii=False, indent=1)
    print(len(st), 'stations', {s: sum(1 for x in st if x['system'] == s) for s in have})

if __name__ == '__main__': main()
