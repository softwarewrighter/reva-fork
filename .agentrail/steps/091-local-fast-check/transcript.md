# Transcript: step 091-local-fast-check

- session: `8113cfdd-33bb-487c-a5d4-c49ff7277cda`
- log lines: 8897–8998 (102 lines)
- log sha256: `b036a8f0ab93af17b8687ad5edeef1e1670b1fa4176ae6367b52e43f980d7c99` (the log's first 8998 lines)
- commits: f2dec6d46612268c5e2d57489d8d3fa8066fba2c
- tokens: 12 input, 10182 output, 1260577 cache read, 302445 cache write

Prompts and replies only. Tool calls, tool results, thinking and metadata are
omitted; the full log is kept outside the repository (`agentrail sessions path`).

---

**Assistant** · 2026-12-16T23:38:16.769Z

That's the answer: the goldens take 3.5 minutes one at a time on a single core of ten, while everything else in a quick check takes seconds. Finding the slow ones:

One test, `parity-examples`, takes 184 of the 211 seconds. Without it, and with the rest run in parallel, the goldens should take well under a minute. Writing the two checks:

**16 seconds**, against more than ten minutes before. A gate also has to fail when it should, so I'll break a golden and a component on purpose, then update the written rule.

The fast check caught the broken golden, the broken component and the unformatted file. Now the written rule, the commit, the step order, and the first thorough run in the background.
