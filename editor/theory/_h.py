def S(k, text, answer, explain, acc=()):
    return {"k": k, "text": text, "type": "short", "answer": answer, "accept": list(acc), "explain": explain, "marks": 1}

def P(k, text, pts, need, explain):
    return {"k": k, "text": text, "type": "points", "points": pts, "need": need, "marks": need, "answer": "; ".join(pts), "explain": explain}
