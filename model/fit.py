"""Fit a small offline linear classifier. Run from repository root with python model/fit.py."""
import json, base64, collections
from pathlib import Path
import numpy as np
from sklearn.feature_extraction.text import TfidfVectorizer
from sklearn.svm import LinearSVC
from corpus import examples, normalize, ROOT, GROUPS

rows=examples()
heldout=[t for group in json.loads((ROOT/"challenge.json").read_text()).values() for t in group]
heldout.extend(row["text"] for row in json.loads((ROOT/"train-data.json").read_text())["tests"])
for text in heldout:
    rows.pop(normalize(text),None)
docs=[" "+t+" " for t in rows]
labels=list(rows.values())
# Fit on presence rather than raw counts, so repeated words can't dominate.
vector=TfidfVectorizer(analyzer="char",ngram_range=(3,5),binary=True,min_df=2,lowercase=False,sublinear_tf=False)
X=vector.fit_transform(docs)
clf=LinearSVC(class_weight="balanced",C=2.0,dual=False,random_state=42,max_iter=2000).fit(X,labels)
# Select the most informative local substrings, then refit on the retained set.
strength=np.abs(clf.coef_).max(axis=0)
keep=np.argsort(-strength,kind="stable")[:4500]
vocab=vector.get_feature_names_out()[keep].tolist()
vector.set_params(vocabulary={k:i for i,k in enumerate(vocab)},min_df=1)
X=vector.fit_transform(docs)
clf.fit(X,labels)
def encode(arr):
    return base64.b64encode(arr.tobytes()).decode("ascii")
scale=127/np.abs(clf.coef_).max()
params={
    "version":"0.3","labels":clf.classes_.tolist(),"samples":len(rows),
    "vocab":vocab,"idf":encode(np.round(vector.idf_*20).astype("uint8")),
    "weights":encode(np.round(clf.coef_.T*scale).astype("int8")),
    "scale":float(scale),"bias":clf.intercept_.tolist()
}
data=json.dumps(params,separators=(",",":"),ensure_ascii=False)
(ROOT.parent/"router-weights.js").write_text('"use strict";\nwindow.HAQQ_ROUTER='+data+';\n',encoding='utf8')
print(len(rows),collections.Counter(labels),len(vocab),len(data.encode()),"bytes")
