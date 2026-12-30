---
title: How to see the real rating of a LeetCode problem, and remember what you solved
date: "2026-12-30"
tags: [Chrome extensions, LeetCode, spaced repetition]
project: "leetcode-analytics"
status: draft
visibility: public
---

LeetCode calls a problem Easy, Medium or Hard. Medium can mean 1300 or 2100. The community keeps a rating for every problem that appeared in a rated contest, worked out from who solved it during the contest, and that number is the honest one. My extension, LeetCode Rating Analytics, puts it next to the label.

How do I see the rating of a LeetCode problem? Install the extension and open the problem. Next to the difficulty you get the rating, the contest it came from and its slot, Q1 to Q4. In the problem list every rated row carries its number. Problems that never appeared in a rated contest have no rating, and the extension says so instead of guessing.

What rating of problems can I solve? Open your own profile. The extension shows what share of each rating band you have solved, and the rating where that drops below half. That one number is a better answer to "how good am I" than a count of mediums.

How do I find my weak topics? The Topics tab compares each topic with your own overall level, not with other people. A topic you solve far less of than your level would predict is the one to practise.

How do I stop forgetting problems I already solved? Solving a problem once does not mean you can do it again in a month. After an accepted solution the extension asks one thing: did you solve it yourself, or look it up? Solved alone, it comes back in 7 days, then 21, 60 and 150. Looked up, it comes back in 3. The toolbar icon shows how many are due today, five at most.

Everything runs in your browser. There is no account and no server, and the only permission it asks for is storage.

It is free, and the code is on GitHub.
