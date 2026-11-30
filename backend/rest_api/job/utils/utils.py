"""Helpers deriving attributes of a single job from its fields."""

from datetime import datetime

from rest_api.job.constants import JOB_SCOUT_TYPES, JOB_STATES_FINAL


def is_event_service(job: dict) -> bool:
    """Check if a job is an event service job"""
    eventservice = job.get("eventservice")
    specialhandling = job.get("specialhandling")
    if eventservice is None or not specialhandling:
        return False
    is_es = "eventservice" in specialhandling or "esmerge" in specialhandling or (eventservice != "ordinary" and bool(eventservice))
    return is_es and "sc:" not in specialhandling


def job_category(job: dict) -> str:
    """build, run or merge; transformation is checked in the DB (is_build)."""
    if job.get("is_build"):
        return "build"
    if job.get("processingtype") == "pmerge":
        return "merge"
    if job.get("eventservice") in (2, "esmerge"):
        return "merge"
    return "run"


def summary_status(job: dict) -> str:
    """Job status as shown in the summary, with fine-grained substates mapped to subfinished/failed."""
    substatus = job.get("jobsubstatus")
    if substatus == "fg_partial":
        return "subfinished"
    if substatus == "fg_stumble":
        return "failed"
    return job["jobstatus"]


def job_walltime(job: dict, now: datetime) -> float | None:
    """Walltime in seconds."""
    starttime, endtime = job.get("starttime"), job.get("endtime")
    if endtime is None:
        if job.get("jobstatus") not in JOB_STATES_FINAL + ("merging",):
            endtime = now
        else:
            endtime = job.get("statechangetime") or job.get("modificationtime")
    if starttime and endtime:
        return (endtime - starttime).total_seconds()
    return None


def job_queuetime(job: dict, now: datetime) -> float | None:
    """Time from creation to start in seconds, up to now if not started."""
    creationtime = job.get("creationtime")
    if creationtime is None:
        return None
    return ((job.get("starttime") or now) - creationtime).total_seconds()


def job_plot_values(job: dict, now: datetime) -> dict[str, float]:
    """Values of the job for each resource plot."""
    values = {}
    corecount = float(job.get("actualcorecount") or 1)
    nevents = float(job.get("nevents") or 0)
    cputime = float(job["cpuconsumptiontime"]) if job.get("cpuconsumptiontime") is not None else None
    hs06sec = float(job["hs06sec"]) if job.get("hs06sec") else None
    walltime = job_walltime(job, now)
    queuetime = job_queuetime(job, now)

    if nevents > 0 and job["jobstatus"] == "finished":
        values["nevents"] = nevents
    maxpss = float(job["maxpss"]) if job.get("maxpss") is not None else None
    if maxpss is not None and maxpss >= 0:
        values["maxpss"] = maxpss / 1024
        if corecount > 0:
            values["maxpsspercore"] = maxpss / 1024 / corecount
    if hs06sec:
        values["hs06s"] = hs06sec
        if nevents > 0:
            values["hs06sperevent"] = hs06sec / nevents
    if queuetime:
        values["queuetime"] = queuetime
    if walltime:
        values["walltime"] = walltime
        if nevents > 0:
            values["walltimeperevent"] = walltime / nevents
        if job.get("cpuconsumptionunit"):
            values["walltime_bycpuunit"] = walltime
    if cputime is not None and cputime > 0:
        values["cputime"] = cputime
        if nevents > 0:
            values["cputimeperevent"] = cputime / nevents
        if corecount > 0 and walltime and walltime > 0:
            values["cpuefficiency"] = 100.0 * cputime / walltime / corecount
    return values


def parse_scout_types(jobmetrics: str | None) -> list[str]:
    """Scout types of a job from jobmetrics, e.g. "... scout=cpuTime,ramCount ..." -> ["cpuTime", "ramCount"]."""
    if not jobmetrics or "scout=" not in jobmetrics:
        return []
    value = jobmetrics[jobmetrics.index("scout=") + len("scout=") :].split(" ")[0]
    return [t for t in value.split(",") if t in JOB_SCOUT_TYPES]
