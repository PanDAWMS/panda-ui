"""
Job summary of a task: job states, resource usage, top errors and scouts.

Built for minimal load on the production DB:
  * one narrow query over jobsarchived4/jobsactive4/jobsdefined4 (no diagnostics, no jobmetrics/pilottiming texts),
    streamed and aggregated row by row, so memory does not grow with jobs x columns;
  * one query for the task's retry history (only in "drop" mode);
  * at most one small primary-key query for the diagnostics of the top error codes that have no description;
  * the result is cached, for long once the task is in a final state, and only one request computes a task at a time.
"""

import logging
import time
from array import array
from collections import Counter, defaultdict
from datetime import UTC, datetime

from rest_api.common.utils.cache import get_or_compute, make_cache_key
from rest_api.common.utils.histogram import build_stack_histogram
from rest_api.job.constants import (
    JOB_CATEGORIES,
    JOB_ERROR_CATEGORIES,
    JOB_ERROR_CATEGORY_DESCRIPTIONS,
    JOB_ERROR_COMPONENTS,
    JOB_RESOURCE_PLOTS,
)
from rest_api.job.querysets import fetch_error_diagnostics, iter_task_jobs
from rest_api.job.utils.errors import get_error_descriptions, job_error_category, job_error_codes
from rest_api.job.utils.retries import RetryRules, fetch_retries
from rest_api.job.utils.utils import job_category, job_plot_values, parse_scout_types, summary_status
from rest_api.task.constants import (
    JOB_SUMMARY_CACHE_TIMEOUT_ACTIVE_TASK,
    JOB_SUMMARY_CACHE_TIMEOUT_FINAL_TASK,
    JOB_SUMMARY_MODES,
    JOB_SUMMARY_N_TOP_ERROR_CODES,
    JOB_SUMMARY_N_TOP_ERROR_SITES,
    TASK_STATES_FINAL,
)

_logger = logging.getLogger(__name__)


class TaskJobSummary:
    """Collects all parts of the summary in one pass over the task's jobs."""

    def __init__(self, jeditaskid: int, task_status: str | None, mode: str = "drop"):
        if mode not in JOB_SUMMARY_MODES:
            raise ValueError(f"mode must be one of {JOB_SUMMARY_MODES}")
        self.jeditaskid = jeditaskid
        self.task_status = task_status
        self.mode = mode
        self.now = datetime.now(UTC).replace(tzinfo=None)  # DB times are naive UTC

        self.n_jobs = Counter()
        self.state_counts: dict[str, Counter] = defaultdict(Counter)
        self.totals: dict[tuple, dict] = defaultdict(lambda: defaultdict(float))
        self.plot_values: dict[tuple, array] = defaultdict(lambda: array("d"))
        self.nevents_by_site: dict[str, dict] = defaultdict(Counter)
        self.errors: dict[int, dict] = {}
        self.scouts: dict[str, list] = defaultdict(list)

    def compute(self) -> dict:
        start = time.monotonic()
        error_descriptions = get_error_descriptions()
        rules = RetryRules(fetch_retries(self.jeditaskid), self.task_status) if self.mode == "drop" else None
        _logger.debug("task %s: got retries in %.2fs", self.jeditaskid, time.monotonic() - start)

        seen = set()
        for job in iter_task_jobs(self.jeditaskid):
            if job["pandaid"] in seen:
                self.n_jobs["duplicates"] += 1
                continue
            seen.add(job["pandaid"])
            if rules and rules.is_dropped(job):
                self.n_jobs["dropped"] += 1
                continue
            self.n_jobs["total"] += 1
            self._add_job(job, error_descriptions)
        _logger.info("task %s: summary of %d jobs in %.2fs", self.jeditaskid, len(seen), time.monotonic() - start)

        return {
            "jeditaskid": self.jeditaskid,
            "mode": self.mode,
            "generated_at": self.now.isoformat(),
            "njobs": {"total": self.n_jobs["total"], "dropped": self.n_jobs["dropped"], "duplicates": self.n_jobs["duplicates"]},
            "states": self._states(),
            "resources": {"totals": self._totals(), "plots": self._plots()},
            "errors": self._errors(error_descriptions),
            "scouts": {t: sorted(ids) for t, ids in self.scouts.items()},
        }

    def _add_job(self, job: dict, error_descriptions: dict) -> None:
        category = job_category(job)
        status = summary_status(job)
        self.state_counts[category][status] += 1

        for scout_type in parse_scout_types(job.get("scout_metrics")):
            self.scouts[scout_type].append(job["pandaid"])

        # resources: final jobs only, by the original job status
        raw_status = job["jobstatus"]
        if raw_status in ("finished", "failed"):
            values = job_plot_values(job, self.now)
            site = job.get("computingsite") or "unknown"
            for plot_name, value in values.items():
                if raw_status not in JOB_RESOURCE_PLOTS[plot_name]["states"]:
                    continue
                group = job.get(JOB_RESOURCE_PLOTS[plot_name].get("group_by", "computingsite")) or "unknown"
                self.plot_values[(plot_name, raw_status, category, group)].append(value)
            if "nevents" in values:
                self.nevents_by_site[category][site] += values["nevents"]
            totals = self.totals[(category, raw_status)]
            totals["njobs"] += 1
            totals["walltime_core_s"] += (values.get("walltime") or 0) * float(job.get("actualcorecount") or 1)
            totals["cputime_s"] += values.get("cputime") or 0
            totals["hs06s"] += values.get("hs06s") or 0
            totals["nevents"] += float(job.get("nevents") or 0)

        if status == "failed":
            self._add_error(job, error_descriptions)

    def _add_error(self, job: dict, error_descriptions: dict) -> None:
        codes = job_error_codes(job)
        category_id = job_error_category(codes, error_descriptions)
        category = self.errors.setdefault(category_id, {"count": 0, "sites": Counter(), "codes": {}})
        category["count"] += 1
        category["sites"][job.get("computingsite") or "unknown"] += 1
        code_key = ",".join(codes)
        code = category["codes"].setdefault(code_key, {"codes": codes, "count": 0, "examples": []})
        code["count"] += 1
        if len(code["examples"]) < 3:
            code["examples"].append(job["pandaid"])

    def _states(self) -> list[dict]:
        categories = [c for c in JOB_CATEGORIES if c in self.state_counts]
        return [{"category": c, "counts": dict(self.state_counts[c])} for c in categories]

    def _totals(self) -> list[dict]:
        rows = [
            {"category": category, "jobstatus": status, **{k: int(v) if k == "njobs" else round(v, 1) for k, v in values.items()}}
            for (category, status), values in self.totals.items()
        ]
        return sorted(rows, key=lambda r: (JOB_CATEGORIES.index(r["category"]), r["jobstatus"]))

    def _plots(self) -> list[dict]:
        # group values: plot -> status -> category ("all" included) -> group -> values
        grouped: dict[tuple, dict[str, dict[str, array]]] = defaultdict(lambda: defaultdict(lambda: defaultdict(lambda: array("d"))))
        for (plot_name, status, category, group), values in self.plot_values.items():
            for cat in (category, "all"):
                grouped[(plot_name, status)][cat][group].extend(values)

        plots = []
        for (plot_name, status), by_category in grouped.items():
            definition = JOB_RESOURCE_PLOTS[plot_name]
            n_decimals = 2 if "per" in plot_name else 1
            plots.append(
                {
                    "name": f"{plot_name}_{status}",
                    "metric": plot_name,
                    "jobstatus": status,
                    "title": f"{definition['title']} ({status} jobs)",
                    "unit": definition["unit"],
                    "group_by": definition.get("group_by", "computingsite"),
                    "type": "stack_bar",
                    "data": {cat: build_stack_histogram(by_group, n_decimals) for cat, by_group in by_category.items()},
                }
            )
        if self.nevents_by_site:
            pie = {cat: dict(sites.most_common()) for cat, sites in self.nevents_by_site.items()}
            pie["all"] = dict(sum(self.nevents_by_site.values(), Counter()).most_common())
            plots.append(
                {
                    "name": "nevents_sum_finished",
                    "metric": "nevents_sum",
                    "jobstatus": "finished",
                    "title": "Number of events (finished jobs)",
                    "unit": "N events",
                    "group_by": "computingsite",
                    "type": "pie",
                    "data": pie,
                }
            )
        # finished first, then failed
        return sorted(plots, key=lambda p: (p["jobstatus"] != "finished", p["name"]))

    def _errors(self, error_descriptions: dict) -> list[dict]:
        run_counts = self.state_counts.get("run", Counter())
        n_run_final = run_counts["finished"] + run_counts["failed"]

        summary = []
        for category_id, category in self.errors.items():
            top_codes = sorted(category["codes"].values(), key=lambda c: -c["count"])[:JOB_SUMMARY_N_TOP_ERROR_CODES]
            summary.append(
                {
                    "id": category_id,
                    "name": JOB_ERROR_CATEGORIES.get(str(category_id), JOB_ERROR_CATEGORIES["0"]),
                    "description": JOB_ERROR_CATEGORY_DESCRIPTIONS.get(str(category_id), ""),
                    "count": category["count"],
                    "pct": round(100.0 * category["count"] / n_run_final, 1) if n_run_final else 0,
                    "sites": [{"name": s, "count": n} for s, n in category["sites"].most_common(JOB_SUMMARY_N_TOP_ERROR_SITES)],
                    "codes": top_codes,
                }
            )
        summary.sort(key=lambda c: -c["count"])
        self._add_error_details(summary, error_descriptions)
        return summary

    @staticmethod
    def _add_error_details(summary: list[dict], error_descriptions: dict) -> None:
        """Description per error code; diagnostics from the first example job only where no description exists."""
        need_diag = set()
        for category in summary:
            for code in category["codes"]:
                for comp_code in code["codes"]:
                    component = comp_code.split(":")[0]
                    if comp_code not in error_descriptions and component != "transform":
                        need_diag.add(code["examples"][0])
        diagnostics = fetch_error_diagnostics(sorted(need_diag))

        diag_field = {comp["name"]: comp["diag"] for comp in JOB_ERROR_COMPONENTS}
        for category in summary:
            for code in category["codes"]:
                example_diag = diagnostics.get(code["examples"][0], {})
                details = []
                for comp_code in code["codes"]:
                    component, number = comp_code.split(":")
                    known = error_descriptions.get(comp_code)
                    if known:
                        details.append({"code": comp_code, "diagnostics": known["diagnostics"] or "", "description": known["description"] or ""})
                    elif component == "transform":
                        details.append({"code": comp_code, "diagnostics": f"Unknown transformation exit code {number}", "description": ""})
                    else:
                        details.append({"code": comp_code, "diagnostics": example_diag.get(diag_field[component]) or "", "description": ""})
                code["code"] = ",".join(code.pop("codes"))
                code["details"] = details


def get_task_job_summary(jeditaskid: int, task_status: str | None, mode: str = "drop") -> dict:
    """
    Cached job summary of a task. Only one request computes a given task at a time, the others wait for its result.

    Args:
        jeditaskid: task id
        task_status: status of the task, sets how long the summary is cached and is used by the retry rules
        mode: "drop" - only the last attempt of each job, "nodrop" - all attempts
    """
    timeout = JOB_SUMMARY_CACHE_TIMEOUT_FINAL_TASK if task_status in TASK_STATES_FINAL else JOB_SUMMARY_CACHE_TIMEOUT_ACTIVE_TASK
    return get_or_compute(
        make_cache_key("task_job_summary", jeditaskid, mode),
        lambda: TaskJobSummary(jeditaskid, task_status, mode).compute(),
        timeout,
    )
