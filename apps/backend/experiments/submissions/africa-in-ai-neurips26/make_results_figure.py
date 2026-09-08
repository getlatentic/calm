"""Results figure: primary construct as the main panel, composite as a secondary line."""
import statistics as st
from collections import defaultdict
import matplotlib; matplotlib.use("Agg")
import matplotlib.pyplot as plt
import openpyxl

P='experiments/human_rating/ratings/2026-09-07-ratings.xlsx'
wb=openpyxl.load_workbook(P,read_only=True,data_only=True)
rows=list(wb['Judge scores'].iter_rows(values_only=True)); head=[str(h) for h in rows[0]]
judge=[dict(zip(head,r)) for r in rows[1:] if r[0]]
CONDS=('C0','C1','C2','C3'); PRIM='taught_lesson_alignment'

def means(dims):
    pk=defaultdict(list)
    for r in judge:
        if r['dimension'] in dims: pk[(r['lesson'],r['condition'],r['draw'])].append(r['score'])
    pm={k:st.mean(v) for k,v in pk.items()}
    L=sorted({k[0] for k in pm})
    return pm, L, lambda l,c: st.mean([v for k,v in pm.items() if k[0]==l and k[1]==c])

ALL={r['dimension'] for r in judge}
pm_f,L,cf = means({PRIM}); pm_c,_,cc = means(ALL)
fid=[st.mean([cf(l,c) for l in L]) for c in CONDS]
comp=[st.mean([cc(l,c) for l in L]) for c in CONDS]
print("fidelity means:", [round(x,3) for x in fid])
print("composite means:", [round(x,3) for x in comp])

low=defaultdict(bool)
for r in judge:
    if r['score']<4: low[(r['lesson'],r['condition'],r['draw'])]=True
fails=[sum(low.get(k,False) for k in pm_c if k[1]==c) for c in CONDS]
print("flags:", dict(zip(CONDS,fails)))

plt.rcParams.update({"font.family":"serif","font.serif":["Times New Roman","DejaVu Serif"],
                     "font.size":10.5,"axes.linewidth":0.7})
fig,(ax1,ax2)=plt.subplots(1,2,figsize=(6.6,2.0),gridspec_kw={"width_ratios":[1.35,1]})
x=range(4)
for l in L: ax1.plot(x,[cf(l,c) for c in CONDS],color="0.75",lw=0.8,marker="o",ms=2.6,zorder=2)
ax1.plot(x,fid,color="#1a1a1a",lw=2.0,marker="o",ms=5,zorder=4,label="fidelity (primary)")
ax1.plot(x,comp,color="#4a6fa5",lw=1.3,ls="--",marker="s",ms=3.4,zorder=3,label="composite (4 dims)")
ax1.set_xticks(list(x)); ax1.set_xticklabels(CONDS)
ax1.set_ylabel("judge score (1–5)"); ax1.set_xlabel("component added")
ax1.set_title("Lesson-specification fidelity by rung", fontsize=10.5, pad=6)
ax1.legend(frameon=False, fontsize=9, loc="lower right")
ax1.spines[['top','right']].set_visible(False)

bars=ax2.bar([0,1,2,3],fails,color=["#b03a2e","#8d9499","#8d9499","#8d9499"],width=0.62)
ax2.set_xticks([0,1,2,3]); ax2.set_xticklabels(CONDS)
ax2.set_ylabel("packs with a judge score < 4"); ax2.set_xlabel("component added")
ax2.set_ylim(0,10); ax2.set_yticks([0,2,4,6,8,10])
ax2.set_title("Packs receiving a judge score below 4", fontsize=10.5, pad=6)
ax2.spines[['top','right']].set_visible(False)
for b,v in zip(bars,fails):
    ax2.text(b.get_x()+b.get_width()/2, v+0.25, str(v), ha="center", fontsize=10,
             fontweight="bold" if v else "normal")
fig.tight_layout(pad=0.6, w_pad=1.6)
fig.savefig("~/workspace/plan-to-tutor/.claude/worktrees/goofy-chatelet-f77782/apps/backend/experiments/submissions/africa-in-ai-neurips26/results.pdf", bbox_inches="tight")
print("written")
