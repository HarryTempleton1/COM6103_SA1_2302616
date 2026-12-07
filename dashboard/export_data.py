"""Builds data/data.js and data.json from data/processed (outputs of notebook 01).
Run from the dashboard folder:  python export_data.py"""
import json, numpy as np, pandas as pd
from pathlib import Path
from scipy import stats
P = Path("data/processed")
rd = lambda f: pd.read_csv(P/f, index_col=0, parse_dates=True)
idx, real, yoy = rd("index_jan2016_100.csv"), rd("real_index_jan2016_100.csv"), rd("yoy_pct.csv")
FOOD, ALL = "Food & non-alc. drink", "All-items CPI"
ESS = ["Bread & cereals", "Milk, cheese & eggs", "Oils & fats", "Vegetables & potatoes"]
OTH = ["Meat", "Fruit", "Sugar & confectionery"]
CATS = ESS + OTH
g = 100*np.log(idx).diff().dropna()
CUT = pd.Timestamp("2021-09-01")
def rs(x, rng, b=6):
    L = len(x); st = rng.integers(0, L-b+1, size=int(np.ceil(L/b)))
    return np.concatenate([x[s:s+b] for s in st])[:L]
def cmp(s, brk):
    pre, post = s[s.index < brk], s[s.index >= brk]
    rng = np.random.default_rng(1)
    d = [rs(post.values, rng).mean()-rs(pre.values, rng).mean() for _ in range(5000)]
    lo, hi = np.percentile(d, [2.5, 97.5])
    ann = lambda m: (np.exp(12*m/100)-1)*100
    return dict(brk=brk.strftime("%Y-%m"), pre=pre.mean(), post=post.mean(), diff=post.mean()-pre.mean(), lo=lo, hi=hi,
                p=stats.ttest_ind(post, pre, equal_var=False).pvalue, mw=stats.mannwhitneyu(post, pre).pvalue,
                annPre=ann(pre.mean()), annPost=ann(post.mean()))
def gap(s, label):
    rng = np.random.default_rng(2)
    b = [rs(s.values, rng).mean() for _ in range(5000)]; lo, hi = np.percentile(b, [2.5, 97.5])
    return dict(label=label, mean=s.mean(), lo=lo, hi=hi, perYear=12*s.mean())
ess_all = g[ESS].mean(axis=1); ess_no = g[[c for c in ESS if c != "Oils & fats"]].mean(axis=1); oth = g[OTH].mean(axis=1)
q3 = [gap(ess_all-oth, "Full period"), gap((ess_all-oth)[g.index < CUT], "Before Sep 2021"),
      gap((ess_all-oth)[g.index >= CUT], "From Sep 2021"), gap(ess_no-oth, "Full period, oils & fats removed from essentials")]
r1 = lambda s: [None if pd.isna(v) else round(float(v), 2) for v in s]
D = dict(
  months=[d.strftime("%Y-%m") for d in idx.index],
  idx={c: r1(idx[c]) for c in idx.columns}, real={c: r1(real[c]) for c in real.columns},
  yoy={c: r1(yoy[c]) for c in yoy.columns}, cats=CATS, ess=ESS, oth=OTH, food=FOOD, all=ALL,
  q1=[dict(name=c, nominal=round(float(idx[c].iloc[-1]-100), 1), real=None if c == ALL else round(float(real[c].iloc[-1]-100), 1),
           peak=round(float(yoy[c].max()), 1), peakMonth=yoy[c].idxmax().strftime("%Y-%m")) for c in idx.columns],
  q2=dict(main=cmp(g[FOOD], CUT), allItems=cmp(g[ALL], CUT),
          sens=[cmp(g[FOOD], pd.Timestamp(d)) for d in ["2021-03-01","2021-06-01","2021-09-01","2021-12-01","2022-03-01"]],
          autocorr=round(float(g[FOOD].autocorr(1)), 2)),
  q3=dict(rows=q3, essReal=r1(real[ESS].mean(axis=1)), othReal=r1(real[OTH].mean(axis=1))),
  shop=round(float(idx[FOOD].iloc[-1]), 0))
def clean(o):
    if isinstance(o, dict): return {k: clean(v) for k, v in o.items()}
    if isinstance(o, list): return [clean(v) for v in o]
    if isinstance(o, (float, np.floating)): return round(float(o), 4)
    return o
D = clean(D)
Path("data/data.json").write_text(json.dumps(D))
Path("data/data.js").write_text("window.DATA = " + json.dumps(D) + ";\n")
print("wrote data.js:", len(D["months"]), "months,", D["months"][0], "to", D["months"][-1])
