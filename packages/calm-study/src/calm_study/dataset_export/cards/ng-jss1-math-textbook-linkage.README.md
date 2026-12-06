---
pretty_name: Nigerian JSS1 Mathematics Textbook and Objective Linkage
license: other
license_name: cc-by-3.0-and-cc-by-4.0
license_link: LICENSE.md
language:
- en
tags:
- education
- mathematics
- open-textbook
- curriculum-alignment
- nigeria
- junior-secondary
size_categories:
- $size_category
configs:
- config_name: linked_records
  data_files:
  - split: train
    path: textbook/jsonl/linked/records.jsonl
  default: true
---

# Nigerian JSS1 Mathematics Textbook and Objective Linkage

Siyavula's open textbook *Mathematics JSS-1*, digitised into chapters and records with its images, and a linkage
from the atomic objectives of the Nigerian JSS1 mathematics curriculum to the textbook records
that teach them. The CALM prototype is seeded from this linkage.

This is one of four datasets released with the CALM framework (called CLCG in the dissertation) from the MSc study *Design and Evaluation of a Framework for Curriculum- and Lesson-Constrained Generation and Personalisation of Learning Materials: A Case Study of Nigerian Junior Secondary Mathematics* (University of Lagos, 2026).

$file_count files, $size.

## Contents

| path | what it holds |
| --- | --- |
| `textbook/Table of Content.md`, `textbook/markdown/` | the book as Markdown, one file for each of its 17 chapters |
| `textbook/jsonl/linked/` | the book as 1,500 records in 90 packets, each record linked to a curriculum subtopic, with `records.jsonl`, the subtopic catalogue and a validation report |
| `textbook/images/` | 535 images the Markdown and the records show, each named as the last part of its URL |
| `captions/textbook-images.json` | a written description of 57 of those images, keyed by file name |
| `linkage/jss1-math-*.json` | 78 rows, one per curriculum subtopic: its atomic objectives and the records that teach each, shared foundation records, excluded records, review items, candidate objectives, and the row's status with its reasons |
| `linkage/manifest.json` | the rows, and the objective, record and prompt-template paths they were produced from |
| `linkage/review_triage.json` | the review categories, counted across rows |
| `linkage/review_audit/` | the audit behind each status: a file per subtopic (78), per atomic objective (158) and per chapter (18), with 45 candidate atomic objectives proposed for expert review |
| `LICENSE.md` | the two licences, and what each covers |
| `PROVENANCE.json` | every file with its SHA-256, and the repository commit it was read from |

## How far to trust a row

Every row states its status and the reasons for it. Of the 78 rows, **31 are mapped, 44 need
review, and 3 have no records** in the textbook for their subtopic. Across 2,031 source records,
243 are shared foundation, 512 are excluded and 279 are held for review. Rely on a `mapped` row;
read a `needs_review` row as a proposal, with the review audit giving the evidence either way.

The prototype's seed reads the 78 row files and skips `manifest.json` and `review_triage.json`.
Seeded, the linkage gives 78 rows, 158 atomic objectives and 997 record links.

The subtopic and atomic objective ids are those of the curriculum dataset
(`ng-jss1-math-curriculum`), where each objective's source wording and specification are kept.

## Licence and credit

Two licences apply; `LICENSE.md` sets out which covers what.

- `textbook/`: adapted from *Mathematics JSS-1* by
  [Siyavula](https://ng.siyavula.com/read/ng/mathematics/jss-1), under
  [CC BY 3.0](https://creativecommons.org/licenses/by/3.0/). Siyavula confirmed in writing that its
  Nigerian JSS1–3 mathematics content may be used under this licence.
- `linkage/` and `captions/`: this work's, under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).

## Limitations

- 44 of the 78 rows still need expert review, and 3 subtopics have no textbook records at all.
- The Markdown and the records are a conversion of the book; for anything that matters, check the
  book itself.
- The Markdown and the records link each image by its URL in the Siyavula images gallery. Two of
  those images are missing there, so they are not in `textbook/images/` either:
  `ebw-jss1-12-093.png` (chapter 12) and `ebw-jss1-14-0858.png` (chapter 14).
- The book gives its images no captions. A vision model wrote the 57 in `captions/` by viewing
  each image; they cover 57 of the 535 images. Check a caption against its image before relying
  on it.
- JSS1 mathematics only.

## Related datasets

- [`ng-jss1-math-curriculum`](https://huggingface.co/datasets/tosinamuda/ng-jss1-math-curriculum): the curriculum and scheme of work these objectives come from
- [`ng-jss1-math-lesson-plans`](https://huggingface.co/datasets/tosinamuda/ng-jss1-math-lesson-plans): six lessons a teacher planned and taught against the same curriculum
- [`ng-jss1-math-alignment-ratings`](https://huggingface.co/datasets/tosinamuda/ng-jss1-math-alignment-ratings): what the framework generated from those lessons, and how it was rated

## Citation

```bibtex
@mastersthesis{amuda2026calm,
  author = {Amuda, Tosin},
  title  = {Design and Evaluation of a Framework for Curriculum- and Lesson-Constrained Generation and Personalisation of Learning Materials: A Case Study of Nigerian Junior Secondary Mathematics},
  school = {University of Lagos},
  type   = {MSc dissertation},
  year   = {2026}
}
```
