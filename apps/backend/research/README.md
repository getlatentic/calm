# Research

The data of the CALM study. The study's code is the `calm-study` package ([`packages/calm-study`](../../../packages/calm-study)); it reads its inputs here and writes its runs here. Nothing in this folder is code, and nothing here touches the app's database. The platform, with its database, is `src/app`; the study's results reach it only through the study import in `src/app/domains/experiments/study_import`.

- To reproduce the study or run it on today's code: [`packages/calm-study/README.md`](../../../packages/calm-study/README.md).
- To fetch the study's inputs, and what is never fetched: [`apps/backend/dataset/README.md`](../dataset/README.md).

| Folder | What it holds |
| --- | --- |
| `h1_condition_eval` | The inputs and runs of Part 1: C0 to C3 over the frozen lesson set |
| `h2_personalisation_eval` | The runs of Part 2: P0 and P1 for each transcribed learner |
| `human_rating` | The raters' delivered documents and allocation workbooks that `calm_study.human_rating` reads, and the builds it writes |

Git ignores the fetched inputs. The tests that read them skip when they are absent.

## The thesis folder

The dataset export and the tools that read the private originals find them in the researcher's thesis folder: the study record, the transcripts, the report workbook and the dissertation's cross-references. Set its location once per machine, as one line in `~/.config/lpcg/thesis-folder`:

```bash
mkdir -p ~/.config/lpcg && echo "<path to the thesis folder>" > ~/.config/lpcg/thesis-folder
```

A tool that needs the folder stops and says so when the setting is missing (`calm_study.thesis_folder`). The app, the seed and the fetch do not read it, and the tests that read the private originals skip without it.

## Runs

- Each run writes its own folder under `<package>/runs/`, named `<label>-<UTC start>`. `calm_study.run_folders` names them.
- `--resume <folder>` continues an interrupted run in its folder.
- Git ignores the run folders. To keep a run, upload its folder to `runs/<package>/<folder>/` of the working-records dataset. Check an H2 run against the checks in [`apps/backend/.gitignore`](../.gitignore) first.
