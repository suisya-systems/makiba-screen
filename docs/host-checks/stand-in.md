# The stand-in

To see a part without making makiba reach that state (a fault of the whole
organization, a waiting secretary, cards, ranges, ready rows), press
**Settings** (then **Other settings** when it is there) and point
**makiba program** for a moment at a stand-in that prints a recorded
answer, for example an executable file `/abs/path/stand-in` holding

```
#!/bin/sh
cat /abs/path/makiba-screen/tests/fixtures/model-interface-2-org-fault.json
```

(the fixture is real output of makiba's screen model with one fault of the
whole organization and the secretary waiting for input). Each part's first
paragraph names the recording it uses in place of this one. With the
stand-in, a press runs `stand-in send secretary <line>`, which prints the
fixture and exits 0, so the screen shows the line as sent while nothing
reaches the secretary: check sending with the real program (send.md). Set
the program back to the absolute path of `makiba` afterwards.
