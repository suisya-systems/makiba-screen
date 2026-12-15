# Explain more on an answer card

"Explain more" beside "Answer yes" and "Answer no" (Issue #243). It runs
`makiba answer <id> explain`, with `--note` and the text when a note was
typed (makiba#2173). The entry stays open and the card says that an
explanation is awaited (makiba#2174's `answers.entries[].explain`). The
words are makiba's (`answers.explain_words`).

These checks use the real `makiba`, built at or after the makiba commit that
has both changes, with a pending entry that waits for the person. They ask
the secretary for an explanation, so use an entry where that is wanted.

1. With the conversation language set to English, an answer card shows
   "Explain more" after "Answer yes" and "Answer no". With it set to
   Japanese, the button reads "もっと詳しく".
2. Press "Explain more". The card opens "Ask for more explanation of entry
   N", the question, "Note (optional)" with its field, Cancel and "Ask for
   more". Nothing has run yet. Cancel closes it and nothing runs.
3. Press "Explain more" again, type a one-line note and press "Ask for
   more". "Asking for more explanation of entry N…" shows while it runs,
   then "Asked for more explanation of entry N. It stays open until you
   answer.".
4. After the screen reads again, the card is still drawn. It shows "Waiting
   for more explanation" and "You asked: " with the note, and still offers
   "Answer yes", "Answer no" and "Explain more".
5. Press "Answer yes" (or "Answer no") on that card, then Send. The entry is
   answered as before and its card goes at the next read.
