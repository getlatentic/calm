# The prompt the evaluated study sent

`first-turn-messages.json` is the message list the section composer sent on its first
turn for C0-C3, recorded with the code at `5b43e968` — the commit that recorded the study
run `c0c3-prism-objective`, whose fingerprint that code reproduces for every prompt input.
It was rendered for the snapshot fixture lesson, which is identical at that commit.

Pipeline v1 must send these messages byte for byte, with the revision pack's stored
specification injected. `tests/test_review_pack_pipelines.py` holds it to that. Never
regenerate this file from current code: it is a record of what was evaluated.
