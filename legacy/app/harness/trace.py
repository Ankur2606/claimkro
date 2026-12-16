"""Trace recorder: one row per agent decision, in order, with cost."""
import time
import uuid

from ..models import TraceEvent


class Trace:
    def __init__(self, run_id: str | None = None, session=None):
        self.run_id = run_id or uuid.uuid4().hex[:12]
        self.seq = 0
        self._t0 = time.perf_counter()
        self._last = self._t0
        self._session = session
        self.events = []
        self.tokens = 0
        self.cost_paise = 0

    def record(self, actor, decision, tool=None, input_summary="", output_summary="",
               latency_ms=None, tokens=0, cost_paise=0, blocked=False, session=None):
        self.seq += 1
        now = time.perf_counter()
        step_ms = int((now - self._last) * 1000)
        self._last = now
        ev = dict(run_id=self.run_id, seq=self.seq, actor=actor, decision=decision, tool=tool,
                  input_summary=str(input_summary)[:2000], output_summary=str(output_summary)[:2000],
                  latency_ms=int(latency_ms if latency_ms is not None else step_ms),
                  tokens=tokens, cost_paise=cost_paise, blocked=blocked)
        self.events.append(ev)
        self.tokens += tokens
        self.cost_paise += cost_paise
        sess = session or self._session
        if sess is not None:
            sess.add(TraceEvent(**ev))
        return ev

    def summary(self):
        return dict(run_id=self.run_id, steps=len(self.events),
                    tokens=self.tokens, cost_paise=self.cost_paise,
                    wall_ms=int((time.perf_counter() - self._t0) * 1000))
