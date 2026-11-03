# Draw the picture on a slide

The three drawings below are shapes to build from. Replace every number and label with the lesson's
own; none of the numbers in them belongs on your slide.

A picture is shown to a whole class from the back of a room. Draw one idea, large and plain.

- One `tikzpicture` environment, and nothing outside it.
- Lines at least `thick`. Labels `\large` or bigger, at most seven on a slide.
- Every label and number in the drawing is a number of the example on the slide. A drawing that
  disagrees with its points teaches the class the wrong thing.
- Place things by calculation, not by eye: on a number line that runs from 0 to 10,000 over 5 cm,
  a mark at 7,500 sits at `x = 3.75`, because 7,500 × 0.0005 = 3.75.
- Load no library: a drawing is one `tikzpicture` and only the core of TikZ is there.
- Colour is for emphasis only, one colour besides black, and the slide still reads in black and
  white.
- Draw a plain shape, angle, number line, bar or array. Never draw a construction that a ruler and
  compasses make: a construction drawn by guesswork is wrong more often than right. Copy the
  note's own drawing of it, exactly as it is.
- Put what the drawing shows in a title or one point, and what to point at in the speaker notes.

## A number line, with a number marked and rounded

Mark the whole number below the number and the whole number above it, and the number itself.
Choose the positions by calculation: the first mark at 0, the last at 10, and every other mark at
10 × (its value − first value) ÷ (last value − first value). A number a tenth of the way along is a
tenth of the line from its whole number; never put it halfway.

```latex
\begin{tikzpicture}
  \draw[thick] (0,0) -- (10,0);
  \foreach \x/\label in {0/FIRST, 5/MIDDLE, 10/LAST} {
    \draw[thick] (\x,0.15) -- (\x,-0.15);
    \node[below=4pt] at (\x,0) {\large \label};
  }
\end{tikzpicture}
```

Give the labels room: the line is 10 long for labels of up to three characters, such as 6.9,
and longer for wider ones, about 14 for 6,900.

Write each mark as `position/value` in the one `\foreach` list, with the values of the lesson in
place of FIRST, MIDDLE and LAST and a position for each worked out as above. Add the number you
round as one more mark in the list.

## A bar model: a whole split into parts

```latex
\begin{tikzpicture}
  \draw[thick] (0,0) rectangle (8,1);
  \draw[thick] (3,0) -- (3,1);
  \node at (1.5,0.5) {\Large 3 parts};
  \node at (5.5,0.5) {\Large 5 parts};
  \draw[thick] (0,1.3) -- (8,1.3);
  \node[above] at (4,1.3) {\Large 8 parts in all};
\end{tikzpicture}
```

## An array of equal groups

```latex
\begin{tikzpicture}
  \foreach \row in {0,1,2} {
    \foreach \col in {0,1,2,3} {
      \fill (\col*0.8, -\row*0.8) circle (0.25);
    }
  }
  \node[right] at (3.6,-0.8) {\Large 3 rows of 4};
\end{tikzpicture}
```
