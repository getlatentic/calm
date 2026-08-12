"""Conditioned study-pack requests, model operations, and experiment workflows.

The executable story is deliberately narrow:

    condition profile -> request -> generation -> validation -> workflow -> condition run

Start with ``workflow.h1.experiment.H1Experiment.run`` or
``workflow.h2.experiment.H2Experiment.run``. Those methods narrate each complete
experiment execution. H1's entry point also owns its condition-family loop;
``GenerateConditionPack.generate`` and ``FinaliseStudyPack.finalise`` narrate the
one-pack and validation/revision operations at the next level down.

``conditions`` owns experimental policy. ``request`` owns the condition-filtered
inputs. ``generation`` owns every model call. ``section`` owns model-independent
pack content. ``validation`` owns acceptance checks. ``workflow`` sequences H1,
H2, and revision. ``condition_runs`` defines the observations and atomic write
boundary produced by those workflows, while ``infrastructure`` implements the
database-facing details.
"""
