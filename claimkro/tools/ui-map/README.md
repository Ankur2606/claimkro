# Page map

Two steps, both re-runnable.

1. `node measure.js` crawls every route on the running site at port 3101 and writes `links-measured.json`: for each page, its status, the links in the page body, and the links in the shared footer.
2. `python3 make_map.py` reads that file and writes `public/ui-map.svg`.

Nothing is placed by hand. Lanes are the shortest link distance from the landing page, boxes are ordered by the measured link counts, and an arrow is drawn only where a link in a page body points one step further out. Links that skip a step are named inside the box instead.
