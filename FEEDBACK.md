# Feedback

This describes OpticEZ 0.9.1.

OpticEZ 0.9.1 is a public preview. Reports of scientific errors, wrong instrument behaviour, bugs, usability problems and
ideas are welcome, from students, instructors, researchers and engineers. The app needs no account,
registration, name or e-mail to make a report, and it sends nothing.

## How to make a report

1. Press **Feedback** in the header (also on the Progress page and in the experiment list). The bench is paused
   while the window is open; close it at any time with Close or Escape.
2. Choose what it is about:
   1. Scientific or physics error
   2. Incorrect instrument behavior
   3. Software bug
   4. Usability problem
   5. Educational difficulty
   6. Visual or accessibility issue
   7. Feature suggestion
   8. General feedback

   or the **short questionnaire** (optional questions, about two minutes).
3. Write what you want to say.
4. Under **What to include in your report**, your written feedback is included; add the experiment configuration
   and reproduction details, your attempt and performance, or a screenshot if you like (see PRIVACY.md).
5. **Preview report** to see every line (and take any out), or **Save locally** (JSON) or **Copy** straight away.
   A line you take out in the preview stays out until you tick it again, whatever you edit, save or copy afterwards.
   From the preview you can also save CSV or the picture as PNG. If the text looks as if it holds an e-mail
   address, a path, a phone number or the saved trainee name, Save and Copy open the preview first and point it out.
   If you chose a picture file, the window says "Preparing image…" while your browser reads it; Preview, Save locally
   and Copy wait until it is ready or you press **Cancel image**. The preview shows the picture that will be saved.
6. Pass the report to the maintainers yourself. In the preview, **Open the issue form on GitHub** opens the matching empty
   form of https://github.com/MR-AMJAD/OpticEZ/issues in a new tab; paste the copied report there, read it once more and submit it.
   That needs a GitHub account. **An issue is public:** anyone can read it, and your account name is shown with it.
   Without an account, or for something that should not be public, give the saved file to your instructor or to the
   person who gave you OpticEZ. Nothing goes anywhere until you do one of these.

## Scientific errors

The form asks for the experiment, the instrument, what you observed, what physical behaviour you expected, the
conditions (difficulty, laser power, what you changed) and, optionally, a reference. Include **Experiment
configuration and reproduction details**: with the difficulty, start number, optical configuration and the list of
knob turns, the maintainers can replay your bench to the last digit (`AT.replay(options, actions, endTick)` in the
engine). Please say how you know: a textbook result, a calculation, or a measurement on a real bench. Agreement with
laboratory measurements has not been established yet, so measured comparisons are especially welcome.

## In an Exam

The Feedback button works during an Exam, but a report then holds only the application version, the experiment, the
kind of report and what you write. Technical details are unavailable during an active Exam.
Two fixed items are also there: the JSON file starts with its format name (`"schema": "opticez-feedback/1"`), and a
questionnaire carries its fixed note that it does not measure learning outcomes. Neither says anything
about the attempt.

## The questionnaire

All questions are optional and it never appears by itself: it is offered once as a small link under a finished
level's result, and in the Feedback window. If you answer that you noticed incorrect optical behaviour, it offers
the scientific error form. Your impressions help improve OpticEZ; the questionnaire does not measure learning
outcomes.

## For maintainers

* Issue forms: `.github/ISSUE_TEMPLATE/` (scientific error, bug, feature, educational feedback). Blank issues are
  off; security reports go through the private route in SECURITY.md.
* The repository button uses `repository` in `src/ui/owner_settings.js`. A copy published by somebody else needs its own
  address there, a new build and a test; with an empty setting the app shows no GitHub link.
* A report's JSON has `"schema": "opticez-feedback/1"` and groups `about`, `written`, `reproduction`,
  `performance` and `screenshot`, each present only if the person kept it.
