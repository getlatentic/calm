"""
Seed script for SS1 and SS2 Mathematics Schemes of Work.
Based on data extracted from SyllabusNG PDF files.
"""
# ruff: noqa: E501

import os
import sys

sys.path.append(os.getcwd())

from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker

from app.domains.school.models.core import GradeLevel, Subject
from app.domains.school.models.structure import Class, Course, School
from app.domains.school.models.subject_offerings import TermClassSubject
from app.domains.teaching.models import LessonPeriod, SchemeOfWork

DATABASE_URL = os.environ.get(
    "DATABASE_URL",
    "postgresql+psycopg://plan_to_tutor:plan_to_tutor@localhost:5433/plan_to_tutor",
)
ACADEMIC_YEAR = "2024/2025"
SCHOOL_CODE = "PTRS"
SCHOOL_NAME = "Plan-to-Tutor Research School"
TERM_LABELS = {
    "1st Term": "First Term",
    "2nd Term": "Second Term",
    "3rd Term": "Third Term",
}

# SS1 Mathematics Scheme - First Term
SS1_MATH_FIRST_TERM = [
    {
        "week": 1,
        "topic": "Number Bases",
        "days": [
            "Conversion from number bases to base 10",
            "Conversion from base 10 to other bases",
            "Conversion from one number base to another",
        ],
        "objectives": ["Convert between number bases", "Apply number base concepts"],
    },
    {
        "week": 2,
        "topic": "Modular Arithmetic",
        "days": [
            "Conceptual view of modular arithmetic",
            "Simple operations of modular arithmetic",
            "Application of modular arithmetic to life",
        ],
        "objectives": ["Understand modular arithmetic", "Solve modular arithmetic problems"],
    },
    {
        "week": 3,
        "topic": "Indices",
        "days": [
            "Revision of standard form",
            "Laws of indices: multiplication and division",
            "Application of laws of indices to problem solving",
        ],
        "objectives": ["Apply laws of indices", "Solve index problems"],
    },
    {
        "week": 4,
        "topic": "Logarithms",
        "days": [
            "Definition of logarithm and deducing from indices",
            "Graph of y = 10^x",
            "Reading logarithm and antilogarithm tables",
        ],
        "objectives": ["Understand logarithms", "Use logarithm tables"],
    },
    {
        "week": 5,
        "topic": "Effective Use of Logarithm Tables",
        "days": [
            "Use of logarithm tables in calculations",
            "Logarithms for multiplication and division",
            "Application of logarithms in capital market",
        ],
        "objectives": ["Apply logarithms to calculations", "Solve real-world problems"],
    },
    {
        "week": 6,
        "topic": "Simple Equations and Variations",
        "days": [
            "Change of subject of formula",
            "Types of variation: direct, inverse, joint",
            "Application of variation to problem solving",
        ],
        "objectives": ["Change subjects of formulae", "Understand and apply variations"],
    },
    {
        "week": 7,
        "topic": "Quadratic Equations",
        "days": [
            "Factorization of quadratic expressions",
            "Solution of quadratic equations",
            "Formation of quadratic equations with given roots",
        ],
        "objectives": ["Factorize quadratic expressions", "Solve quadratic equations"],
    },
    {
        "week": 8,
        "topic": "Quadratic Graphs",
        "days": [
            "Drawing quadratic graphs",
            "Obtain roots from quadratic graphs",
            "Applications of quadratic equations to real life",
        ],
        "objectives": [
            "Draw and interpret quadratic graphs",
            "Apply quadratics to real situations",
        ],
    },
    {
        "week": 9,
        "topic": "Logical Reasoning",
        "days": [
            "Simple and compound statements",
            "Meaning and examples of statements",
            "True or false negation of statements",
        ],
        "objectives": ["Understand logical statements", "Evaluate truth values"],
    },
    {
        "week": 10,
        "topic": "Logical Operations and Symbols",
        "days": [
            "Compound statements: meaning and types",
            "Logical operators and symbols",
            "Conjunction, disjunction, conditional statements",
        ],
        "objectives": ["Use logical operators", "Construct compound statements"],
    },
    {
        "week": 11,
        "topic": "Revision",
        "days": ["Revision of first term topics", "Practice problems", "Exam preparation"],
        "objectives": ["Review all topics", "Prepare for examinations"],
    },
    {
        "week": 12,
        "topic": "Examination",
        "days": ["First term examination", "Examination continuation", "Marking and feedback"],
        "objectives": ["Assess student understanding", "Provide feedback"],
    },
]

# SS1 Mathematics Scheme - Second Term
SS1_MATH_SECOND_TERM = [
    {
        "week": 1,
        "topic": "Constructions I",
        "days": [
            "Construction of angles and triangles",
            "Bisection of special angles 30°, 45°, 60°, 90°",
            "Application of construction principles",
        ],
        "objectives": ["Construct geometric figures", "Bisect angles accurately"],
    },
    {
        "week": 2,
        "topic": "Constructions II",
        "days": [
            "Construction of equal angles",
            "Locus of moving points",
            "Equidistance from lines and points",
        ],
        "objectives": ["Construct equal angles", "Understand locus concepts"],
    },
    {
        "week": 3,
        "topic": "Proofs of Basic Theorems",
        "days": [
            "Sum of angles in a triangle is 180°",
            "Exterior angle of a triangle",
            "Application of theorems to problems",
        ],
        "objectives": ["Prove basic theorems", "Apply theorems to solve problems"],
    },
    {
        "week": 4,
        "topic": "Deductive Proofs",
        "days": [
            "Angles of parallel lines",
            "Angles in a polygon",
            "Congruent triangles and parallelograms",
        ],
        "objectives": ["Apply deductive reasoning", "Prove geometric properties"],
    },
    {
        "week": 5,
        "topic": "Trigonometric Ratios",
        "days": [
            "Trigonometric ratios of right-angled triangle",
            "Solving problems using trigonometric ratios",
            "Practical applications",
        ],
        "objectives": ["Calculate trigonometric ratios", "Solve trigonometry problems"],
    },
    {
        "week": 6,
        "topic": "Special Angles (30°, 45°, 60°)",
        "days": [
            "Trigonometric ratios of angle 30°",
            "Trigonometric ratios of angles 45° and 60°",
            "Application to problem-solving",
        ],
        "objectives": ["Recall special angle values", "Apply to calculations"],
    },
    {
        "week": 7,
        "topic": "Application of Trigonometric Ratios",
        "days": [
            "Simple problems with special angles",
            "Sine, cosine, tangent of 0° to 360°",
            "Signs of ratios in different quadrants",
        ],
        "objectives": ["Apply trigonometry to problems", "Understand angle relationships"],
    },
    {
        "week": 8,
        "topic": "Trigonometry and Unit Circle",
        "days": [
            "Trigonometric ratios related to unit circle",
            "Understanding the unit circle",
            "Applications",
        ],
        "objectives": ["Relate ratios to unit circle", "Visualize trigonometric functions"],
    },
    {
        "week": 9,
        "topic": "Graphs of Sine",
        "days": ["Drawing sine graphs", "Properties of sine graphs", "Amplitude and period"],
        "objectives": ["Draw accurate sine graphs", "Identify graph properties"],
    },
    {
        "week": 10,
        "topic": "Graphs of Cosine and Tangent",
        "days": ["Graphs of cosine", "Graphs of tangent", "Comparing trigonometric graphs"],
        "objectives": ["Draw cosine and tangent graphs", "Compare graph behaviors"],
    },
    {
        "week": 11,
        "topic": "Revision",
        "days": ["Revision of second term topics", "Practice problems", "Exam preparation"],
        "objectives": ["Review all topics", "Prepare for examinations"],
    },
    {
        "week": 12,
        "topic": "Examination",
        "days": ["Second term examination", "Examination continuation", "Marking and feedback"],
        "objectives": ["Assess student understanding", "Provide feedback"],
    },
]

# SS1 Mathematics Scheme - Third Term
SS1_MATH_THIRD_TERM = [
    {
        "week": 1,
        "topic": "Mensuration I - Length of Arcs",
        "days": ["Length of arcs of circles", "Calculating arc length", "Applications"],
        "objectives": ["Calculate arc lengths", "Apply to real problems"],
    },
    {
        "week": 2,
        "topic": "Mensuration II - Sectors and Segments",
        "days": ["Sectors and segments of circles", "Area of sectors", "Area of segments"],
        "objectives": ["Differentiate sectors and segments", "Calculate areas"],
    },
    {
        "week": 3,
        "topic": "Area of Sectors and Segments",
        "days": [
            "Area of sectors of a circle",
            "Area of segment of a circle",
            "Relationship with cone surface area",
        ],
        "objectives": ["Master area calculations", "Apply formulas"],
    },
    {
        "week": 4,
        "topic": "Surface Area of Solids",
        "days": [
            "Surface area of cube and cuboids",
            "Surface area of cylinder and cone",
            "Surface area of prisms and pyramids",
        ],
        "objectives": ["Calculate surface areas", "Apply standard formulas"],
    },
    {
        "week": 5,
        "topic": "Volume of Solids",
        "days": [
            "Volume of cube and cuboids",
            "Volume of cylinder and cone",
            "Volume of prisms and pyramids",
        ],
        "objectives": ["Calculate volumes", "Apply volume formulas"],
    },
    {
        "week": 6,
        "topic": "Area and Volume of Frustum",
        "days": [
            "Surface area of frustum of cone and pyramid",
            "Volume of frustum",
            "Compound shapes",
        ],
        "objectives": ["Handle frustum calculations", "Solve compound shape problems"],
    },
    {
        "week": 7,
        "topic": "Statistics - Data Presentation",
        "days": [
            "Collection of meaningful data",
            "Tabulation of data",
            "Data presentation methods",
        ],
        "objectives": ["Collect and organize data", "Present data effectively"],
    },
    {
        "week": 8,
        "topic": "Frequency Distribution",
        "days": [
            "Creating frequency distribution tables",
            "Linear graphs and bar graphs",
            "Histograms",
        ],
        "objectives": ["Create frequency tables", "Draw statistical graphs"],
    },
    {
        "week": 9,
        "topic": "Pie Charts",
        "days": ["Understanding pie charts", "Drawing pie charts", "Interpreting pie charts"],
        "objectives": ["Draw accurate pie charts", "Interpret data from pie charts"],
    },
    {
        "week": 10,
        "topic": "Frequency Polygons",
        "days": [
            "Understanding frequency polygons",
            "Drawing frequency polygons",
            "Comparing data sets",
        ],
        "objectives": ["Draw frequency polygons", "Use for data comparison"],
    },
    {
        "week": 11,
        "topic": "Revision",
        "days": ["Revision of third term topics", "Practice problems", "Exam preparation"],
        "objectives": ["Review all topics", "Prepare for examinations"],
    },
    {
        "week": 12,
        "topic": "Examination",
        "days": ["Third term examination", "Examination continuation", "Marking and feedback"],
        "objectives": ["Assess student understanding", "Provide feedback"],
    },
]

# SS2 Mathematics Scheme - First Term (Corrected from PDF)
SS2_MATH_FIRST_TERM = [
    {
        "week": 1,
        "topic": "Revision of SS1 Work",
        "days": [
            "Review of logarithm numbers greater than 1",
            "Comparison of characteristics of logarithm and standard form",
            "Solving questions on standard form and ordinary form",
        ],
        "objectives": ["Review previous lessons", "Compare logarithms with standard form"],
    },
    {
        "week": 2,
        "topic": "Logarithm of Numbers Less Than 1",
        "days": [
            "Logarithm including multiplication, division, powers and roots",
            "Solution of simple logarithm equations",
            "Interpreting questions into logarithmic equations and indices",
        ],
        "objectives": [
            "Solve questions involving logs of numbers less than 1",
            "Solve simple logarithmic equations",
        ],
    },
    {
        "week": 3,
        "topic": "Accuracy of Results Using Logarithm Tables",
        "days": [
            "Solving questions using logarithm tables and calculators",
            "Approximations and percentage error",
            "Application of percentage error to everyday life",
        ],
        "objectives": [
            "Compare results from tables and calculators",
            "Calculate approximation and percentage error",
        ],
    },
    {
        "week": 4,
        "topic": "Sequences and Series",
        "days": [
            "Meaning and types of sequences, examples of AP",
            "Calculation of first term, common difference, nth term",
            "Arithmetic mean and sum of AP, practical problems",
        ],
        "objectives": ["Explain Arithmetic Progression", "Apply formulas to solve AP problems"],
    },
    {
        "week": 5,
        "topic": "Geometric Progressions",
        "days": [
            "First term, common ratio, nth term of GP",
            "Sum of terms of geometric progression",
            "Sum to infinity and practical problems",
        ],
        "objectives": ["Explain Geometric Progression", "Calculate sum of GP using formulas"],
    },
    {
        "week": 6,
        "topic": "Revision of Factorization - Completing the Square",
        "days": [
            "Solution of quadratic equation by completing the square",
            "Deducing quadratic formulas",
            "Application of quadratic equations in daily life",
        ],
        "objectives": [
            "Find constant k for perfect square",
            "Solve quadratics by completing the square and formula",
        ],
    },
    {
        "week": 7,
        "topic": "Periodic/Mid-Term Test",
        "days": ["Mid-term test preparation", "Mid-term test", "Open day activities"],
        "objectives": ["Recapitulate first half term work", "Attempt test questions correctly"],
    },
    {
        "week": 8,
        "topic": "Construction of Quadratic Tables from Sum and Product of Roots",
        "days": [
            "Explain sum and product of roots",
            "Form quadratic equation from given root",
            "Word problems leading to quadratic equations",
        ],
        "objectives": [
            "Explain sum and product of roots",
            "Interpret word problems to quadratic equations",
        ],
    },
    {
        "week": 9,
        "topic": "Simultaneous Linear and Quadratic Equations",
        "days": [
            "Solution using elimination and substitution",
            "Graphical solution of linear and quadratic equations",
            "Application of quadratic graphs to everyday life",
        ],
        "objectives": [
            "Solve simultaneous linear equations",
            "Draw graphs to solve related problems",
        ],
    },
    {
        "week": 10,
        "topic": "Use of Graphical Methods to Solve Equations",
        "days": [
            "Draw graphs to solve problems related to simultaneous equations",
            "Word problems leading to simultaneous equations",
            "Apply word problems to practical situations",
        ],
        "objectives": [
            "Draw graphs for simultaneous equations",
            "Solve word problems using graphs",
        ],
    },
    {
        "week": 11,
        "topic": "Revision",
        "days": ["Revision of first term topics", "Practice problems", "Exam preparation"],
        "objectives": ["Review all topics", "Prepare for examinations"],
    },
    {
        "week": 12,
        "topic": "Examination",
        "days": ["First term examination", "Examination continuation", "Marking and feedback"],
        "objectives": ["Assess student understanding", "Provide feedback"],
    },
]

# SS2 Mathematics Scheme - Second Term (Corrected from PDF)
SS2_MATH_SECOND_TERM = [
    {
        "week": 1,
        "topic": "Revision of Last Term's Work",
        "days": [
            "Review of first term concepts",
            "Problem solving practice",
            "Addressing misconceptions",
        ],
        "objectives": ["Revise first term work", "Consolidate learning"],
    },
    {
        "week": 2,
        "topic": "Straight Line Graphs",
        "days": [
            "Gradients of straight line and curve",
            "Drawing the graph of a linear equation",
            "Drawing tangent to a curve at a given point",
        ],
        "objectives": [
            "Determine x and y intercepts",
            "Draw graphs of linear equations",
            "Determine gradient at a point",
        ],
    },
    {
        "week": 3,
        "topic": "Inequalities",
        "days": [
            "Revision of linear inequalities in one variable",
            "Solution of inequalities in two variables",
            "Range of values of combined inequalities",
        ],
        "objectives": [
            "Solve linear inequalities",
            "Combine inequalities",
            "Represent on number line and graph",
        ],
    },
    {
        "week": 4,
        "topic": "Circle Theorem - Tangent Properties",
        "days": [
            "Tangent properties of a circle",
            "Perpendicularity of tangent and radius",
            "Angles in alternate segments and two tangents from external point",
        ],
        "objectives": [
            "Solve tangent properties",
            "Prove angles in alternate segments",
            "Calculate radius from tangent",
        ],
    },
    {
        "week": 5,
        "topic": "Trigonometry",
        "days": [
            "Derivation and application of sine rule",
            "Derivation and application of cosine rule",
            "Solving questions using sine and cosine rules",
        ],
        "objectives": ["Derive and apply sine rule", "Sketch triangles for sine and cosine rules"],
    },
    {
        "week": 6,
        "topic": "Algebraic Fractions",
        "days": [
            "Simplification of fractions using LCM",
            "Operations: addition, subtraction, multiplication, division",
            "Undefined fractions and equations involving fractions",
        ],
        "objectives": [
            "Simplify algebraic fractions",
            "Solve problems on operations",
            "Determine undefined values",
        ],
    },
    {
        "week": 7,
        "topic": "Mid Term Test/Break",
        "days": ["Mid-term test preparation", "Mid-term test", "Break activities"],
        "objectives": ["Recapitulate first half term work", "Attempt test questions"],
    },
    {
        "week": 8,
        "topic": "Fractions - Substitution and Simultaneous Equations",
        "days": [
            "Substitution in fractions",
            "Simultaneous equations involving fractions",
            "Application of fractions in daily life",
        ],
        "objectives": [
            "Obtain value of fraction given known values",
            "Solve simultaneous equations with fractions",
        ],
    },
    {
        "week": 9,
        "topic": "Surd",
        "days": [
            "Meaning of rational and irrational numbers",
            "Rules of addition, subtraction, multiplication, division of surds",
            "Conjugate of binomial surds using difference of two squares",
        ],
        "objectives": [
            "Differentiate rational and irrational numbers",
            "Apply rules of surd operations",
            "Solve conjugate problems",
        ],
    },
    {
        "week": 10,
        "topic": "Chord Properties of Circles",
        "days": [
            "Perpendicular bisector of chords",
            "Distance of equal chords from center",
            "Angles subtended by two equal chords",
        ],
        "objectives": [
            "Apply Pythagoras theorem to chords",
            "Solve angles subtended by equal chords",
        ],
    },
    {
        "week": 11,
        "topic": "Circle Theorem - Angle Properties",
        "days": [
            "Angle at center is twice angle at circumference",
            "Angles in same segment and semi-circle",
            "Opposite angles of cyclic quadrilaterals are supplementary",
        ],
        "objectives": ["Prove arc and angle theorems", "Solve cyclic quadrilateral problems"],
    },
    {
        "week": 12,
        "topic": "Revision and Examinations",
        "days": ["Revision of second term topics", "Examination", "Marking and feedback"],
        "objectives": ["Review all topics", "Assess understanding"],
    },
]

# SS2 Mathematics Scheme - Third Term (Corrected from PDF)
SS2_MATH_THIRD_TERM = [
    {
        "week": 1,
        "topic": "Revision of Last Term's Work",
        "days": [
            "Review of second term concepts",
            "Problem solving practice",
            "Addressing misconceptions",
        ],
        "objectives": ["Revise second term work", "Consolidate learning"],
    },
    {
        "week": 2,
        "topic": "Graph of Linear Equality in Two Variables",
        "days": [
            "Drawing the graph of linear equalities",
            "Illustrating the region that satisfies equalities",
            "Finding maximum and minimum values of f(x,y) = ax + by",
        ],
        "objectives": [
            "Draw graphs of linear equalities",
            "Find max/min values under inequalities",
        ],
    },
    {
        "week": 3,
        "topic": "Application of Linear Inequality in Real Life",
        "days": [
            "Interpreting practical problems of linear inequalities",
            "Introduction to linear programming",
            "Solving problems leading to linear programming",
        ],
        "objectives": [
            "Interpret practical linear inequality problems",
            "Solve linear programming problems",
        ],
    },
    {
        "week": 4,
        "topic": "Bearings",
        "days": [
            "Angles of elevation and depression",
            "Definition of 4, 8, and 16 cardinal points",
            "3 digit bearing notation (Surveyor's type, Military type)",
        ],
        "objectives": [
            "Solve problems on angles of elevation/depression",
            "Draw cardinal points",
            "Solve practical bearing problems",
        ],
    },
    {
        "week": 5,
        "topic": "Statistics Revision",
        "days": [
            "Mean, median, mode, range, variance, standard deviation",
            "Calculation of class boundaries and intervals",
            "Calculation of cumulative frequency",
        ],
        "objectives": [
            "Solve central tendency problems",
            "Calculate variance and standard deviation",
            "Demonstrate cumulative frequency",
        ],
    },
    {
        "week": 6,
        "topic": "Cumulative Frequency Graph",
        "days": [
            "Drawing cumulative frequency curve (Ogive)",
            "Estimating median, quartiles, percentiles from graph",
            "Application of Ogive to everyday life (capital market, stock market)",
        ],
        "objectives": [
            "Draw cumulative frequency curves",
            "Make estimates from Ogive",
            "Apply to real life situations",
        ],
    },
    {
        "week": 7,
        "topic": "Mid-Term Break",
        "days": ["Mid-term break", "Independent study", "Practice exercises"],
        "objectives": ["Rest and review", "Independent practice"],
    },
    {
        "week": 8,
        "topic": "Determination of Mean, Median and Mode of Grouped Data",
        "days": [
            "Definition and examples of experimental outcomes",
            "Random experiments, sample space, sample points",
            "Event space and probability in daily life",
        ],
        "objectives": [
            "Determine mean, median, mode of grouped data",
            "List practical examples",
            "Apply probabilities in daily life",
        ],
    },
    {
        "week": 9,
        "topic": "Probability",
        "days": [
            "Chance instruments: dice, coins, pack of playing cards",
            "Theoretical probability and relative frequency",
            "Equiprobable sample space problems",
        ],
        "objectives": [
            "List chance instruments",
            "Explain theoretical probability",
            "Solve equiprobable sample space problems",
        ],
    },
    {
        "week": 10,
        "topic": "Addition and Multiplication Rules of Probability",
        "days": [
            "Mutually exclusive events and 'OR' rule",
            "Complementary events and probability rule",
            "Independent events and 'AND' rule, with/without replacement",
        ],
        "objectives": [
            "Explain mutually exclusive, independent, complementary events",
            "Solve probability problems",
            "Apply probability to health, finance, population",
        ],
    },
    {
        "week": 11,
        "topic": "Revision",
        "days": ["Revision of third term topics", "Practice problems", "Exam preparation"],
        "objectives": ["Review all topics", "Prepare for examinations"],
    },
    {
        "week": 12,
        "topic": "Examination",
        "days": ["Third term examination", "Examination continuation", "Marking and feedback"],
        "objectives": ["Assess student understanding", "Provide feedback"],
    },
]


def seed_schemes():
    engine = create_engine(DATABASE_URL)
    session_local = sessionmaker(bind=engine)
    db = session_local()

    try:
        # Find Mathematics Subject
        math_subject = db.query(Subject).filter(Subject.name == "Mathematics").first()
        if not math_subject:
            print("ERROR: Mathematics subject not found!")
            return

        # Find Grade Levels
        ss1_grade = db.query(GradeLevel).filter(GradeLevel.name == "SS1").first()
        ss2_grade = db.query(GradeLevel).filter(GradeLevel.name == "SS2").first()

        if not ss1_grade or not ss2_grade:
            print(f"ERROR: Grade levels not found! SS1: {ss1_grade}, SS2: {ss2_grade}")
            return

        # Find Courses
        ss1_math_course = (
            db.query(Course)
            .filter(
                Course.subject_id == math_subject.id,
                Course.grade_level_id == ss1_grade.id,
            )
            .first()
        )

        ss2_math_course = (
            db.query(Course)
            .filter(
                Course.subject_id == math_subject.id,
                Course.grade_level_id == ss2_grade.id,
            )
            .first()
        )

        if not ss1_math_course or not ss2_math_course:
            print(
                "ERROR: Courses not found! "
                f"SS1 Math: {ss1_math_course}, SS2 Math: {ss2_math_course}"
            )
            return

        print(f"Found SS1 Mathematics Course: {ss1_math_course.id}")
        print(f"Found SS2 Mathematics Course: {ss2_math_course.id}")

        school = db.query(School).filter(School.code == SCHOOL_CODE).first()
        if not school:
            school = School(code=SCHOOL_CODE, name=SCHOOL_NAME)
            db.add(school)
            db.flush()

        def get_or_create_class(name: str, grade_level_id):
            classroom = (
                db.query(Class)
                .filter(
                    Class.name == name,
                    Class.grade_level_id == grade_level_id,
                    Class.school_id == school.id,
                )
                .first()
            )
            if classroom:
                return classroom

            fallback = (
                db.query(Class)
                .filter(
                    Class.name == name,
                    Class.grade_level_id == grade_level_id,
                )
                .first()
            )
            if fallback:
                fallback.school_id = school.id
                db.flush()
                return fallback

            classroom = Class(name=name, grade_level_id=grade_level_id, school_id=school.id)
            db.add(classroom)
            db.flush()
            return classroom

        ss1_class = get_or_create_class("SS1", ss1_grade.id)
        ss2_class = get_or_create_class("SS2", ss2_grade.id)
        class_id_by_course = {
            ss1_math_course.id: ss1_class.id,
            ss2_math_course.id: ss2_class.id,
        }

        # Update existing schemes with new data
        schemes_to_update = [
            (ss1_math_course.id, "1st Term", SS1_MATH_FIRST_TERM),
            (ss1_math_course.id, "2nd Term", SS1_MATH_SECOND_TERM),
            (ss1_math_course.id, "3rd Term", SS1_MATH_THIRD_TERM),
            (ss2_math_course.id, "1st Term", SS2_MATH_FIRST_TERM),
            (ss2_math_course.id, "2nd Term", SS2_MATH_SECOND_TERM),
            (ss2_math_course.id, "3rd Term", SS2_MATH_THIRD_TERM),
        ]

        for course_id, legacy_term_label, weeks_data in schemes_to_update:
            term = TERM_LABELS.get(legacy_term_label, legacy_term_label)
            class_id = class_id_by_course[course_id]
            subject_offering = (
                db.query(TermClassSubject)
                .filter(
                    TermClassSubject.course_id == course_id,
                    TermClassSubject.class_id == class_id,
                    TermClassSubject.term == term,
                    TermClassSubject.year == ACADEMIC_YEAR,
                )
                .first()
            )

            if not subject_offering:
                fallback_offering = (
                    db.query(TermClassSubject)
                    .filter(
                        TermClassSubject.course_id == course_id,
                        TermClassSubject.term == term,
                        TermClassSubject.year == ACADEMIC_YEAR,
                    )
                    .first()
                )
                if fallback_offering:
                    fallback_offering.class_id = class_id
                    subject_offering = fallback_offering
                else:
                    print(f"Creating new subject offering for course {course_id}, term {term}")
                    subject_offering = TermClassSubject(
                        course_id=course_id,
                        class_id=class_id,
                        term=term,
                        year=ACADEMIC_YEAR,
                    )
                    db.add(subject_offering)
                    db.flush()
            else:
                subject_offering.class_id = class_id
                print(f"Updating subject offering {subject_offering.id} for {term}")
                existing_weeks = (
                    db.query(SchemeOfWork)
                    .filter(SchemeOfWork.term_class_subject_id == subject_offering.id)
                    .all()
                )
                for existing_week in existing_weeks:
                    for lesson_period in existing_week.lesson_periods:
                        db.delete(lesson_period)
                    db.delete(existing_week)
                db.flush()

            for week_data in weeks_data:
                week = SchemeOfWork(
                    term_class_subject_id=subject_offering.id,
                    week_number=week_data["week"],
                    title=week_data["topic"],
                    objectives={"goals": week_data["objectives"]},
                )
                db.add(week)
                db.flush()

                days = week_data["days"]
                if not isinstance(days, list):
                    raise TypeError("week_data.days must be a list of lesson period titles")
                for period_number, period_title in enumerate((str(day) for day in days), start=1):
                    lesson_period = LessonPeriod(
                        scheme_of_work_id=week.id,
                        period_number=period_number,
                        title=period_title,
                    )
                    db.add(lesson_period)

        db.commit()
        print("SUCCESS: All schemes updated successfully!")

    except Exception as e:
        db.rollback()
        print(f"ERROR: {e}")
        raise
    finally:
        db.close()


if __name__ == "__main__":
    seed_schemes()
