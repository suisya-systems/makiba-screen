# Pull requests band

The pull requests band (Issue #44).

1. With makiba at or after 3e1262d, the pull requests band uses makiba's
   words in its language (Issue #44). Its heading reads "Pull requests · N"
   (in Japanese "プルリクエスト · N") in the ordinary text colour, in place
   of "not in the model: tab.prs · N". Under an open pull request that
   GitHub will not merge you see "GitHub blocks its merge" (or "can merge",
   "behind its base", "conflicts with its base", "not yet known whether it
   can merge", "draft"), quiet, in place of "not in the model:
   merge_state words · …". A pull request merged after another one shows
   "after pull request #N · merged" (or "after Issue #N"), with no event
   number, author or reason, in place of "not in the model: merge_order
   words · …". A pull request that belongs to more than one project shows
   "also under <project>"; one that belongs to its own project only shows
   no such line and no "not in the model: shared.also" mark. With no pull
   request the band says "No pull request". With an older makiba these
   "not in the model" marks still show.
