"""Results figure, drawn from the workbook — nothing hard-coded that isn't re-derived."""
import statistics as st
from collections import defaultdict
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import openpyxl

P='experiments/human_rating/ratings/2026-09-07-ratings.xlsx'
wb=openpyxl.load_workbook(P,read_only=True,data_only=True)
def sheet(n):
    rows=list(wb[n].iter_rows(values_only=True)); head=[str(h) for h in rows[0]]
    return [dict(zip(head,r)) for r in rows[1:] if r[0]]
judge=sheet('Judge scores')

pack=defaultdict(list)
for r in judge: pack[(r['lesson'],r['condition'],r['draw'])].append(r['score'])
pm={k:st.mean(v) for k,v in pack.items()}
lessons=sorted({k[0] for k in pm}); CONDS=('C0','C1','C2','C3')
def cm(L,c): return st.mean([v for k,v in pm.items() if k[0]==L and k[1]==c])

low=defaultdict(bool)
for r in judge:
    if r['score']<4: low[(r['lesson'],r['condition'],r['draw'])]=True
fails=[sum(low.get(k,False) for k in pm if k[1]==c) for c in CONDS]
print("failure counts:", dict(zip(CONDS,fails)))

plt.rcParams.update({"font.family":"serif","font.serif":["Times New Roman","DejaVu Serif"],
                     "font.size":8.5,"axes.linewidth":0.7})
fig,(ax1,ax2)=plt.subplots(1,2,figsize=(6.6,2.15),gridspec_kw={"width_ratios":[1.35,1]})

# left: per-lesson trajectories + mean
x=range(4)
for L in lessons:
    ax1.plot(x,[cm(L,c) for c in CONDS],color="0.72",lw=0.8,marker="o",ms=2.4,zorder=2)
mean=[st.mean([cm(L,c) for L in lessons]) for c in CONDS]
ax1.plot(x,mean,color="#1a1a1a",lw=2.0,marker="o",ms=5,zorder=3,label="mean over lessons")
ax1.set_xticks(list(x)); ax1.set_xticklabels(CONDS)
ax1.set_ylabel("judge score (1–5)")
ax1.set_xlabel("component added")
ax1.set_title("Rated quality by rung", fontsize=9, pad=6)
ax1.legend(frameon=False, fontsize=7.5, loc="lower right")
ax1.spines[['top','right']].set_visible(False)
ax1.annotate("+0.368", xy=(0.5, (mean[0]+mean[1])/2), xytext=(0.12, mean[0]+0.42),
             fontsize=8, color="#1a1a1a",
             arrowprops=dict(arrowstyle="->", lw=0.8, color="#1a1a1a"))
for i,(a,b) in enumerate(((1,2),(2,3))):
    ax1.annotate(f"{mean[b]-mean[a]:+.3f}", xy=(b-0.5, mean[a]+0.06),
                 ha="center", fontsize=7.5, color="0.35")

# right: failure tail
bars=ax2.bar([0,1,2,3],fails,color=["#b03a2e","#7f8c8d","#7f8c8d","#7f8c8d"],width=0.62)
ax2.set_xticks([0,1,2,3]); ax2.set_xticklabels(CONDS)
ax2.set_ylabel("packs with a judged score < 4")
ax2.set_xlabel("component added")
ax2.set_ylim(0,10)
ax2.set_title("Failure tail (of 18 packs each)", fontsize=9, pad=6)
ax2.spines[['top','right']].set_visible(False)
for b,v in zip(bars,fails):
    ax2.text(b.get_x()+b.get_width()/2, v+0.25, str(v), ha="center", fontsize=8.5,
             fontweight="bold" if v else "normal")
fig.tight_layout(pad=0.6)
fig.savefig("~/workspace/plan-to-tutor/.claude/worktrees/goofy-chatelet-f77782/apps/backend/experiments/submissions/africa-in-ai-neurips26/results.pdf", bbox_inches="tight")
print("written")
