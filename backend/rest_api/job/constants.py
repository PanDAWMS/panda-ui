from types import MappingProxyType

JOB_ERROR_CATEGORIES = MappingProxyType(
    {
        "0": "Uncategorized",
        "1": "File and Storage Issues",
        "2": "Execution and Payload Failures",
        "3": "Network and Communication Errors",
        "4": "Job Termination and Kill Signals",
        "5": "Software and Environment Issues",
        "6": "Internal and Unknown Errors",
    }
)

JOB_ERROR_CATEGORY_DESCRIPTIONS = MappingProxyType(
    {
        "0": "The error has not been mapped yet. You should inspect the Full Error Diag and the job's stdout to identify the root cause.",
        "1": "Problem with input/output registration or local disk failure. Verify input file availability or wait for a job retry.",
        "2": "The payload failed during execution. You need to check the job logs (stderr/stdout) for code crashes or limit violations.",
        "3": "Connectivity drops between the node and storage. These are often transient; the system usually recovers on retry.",
        "4": "The job was forced to stop by the batch system. Check if the job exceeded wall-time or was preempted by the site.",
        "5": "Mismatch in setup or missing CVMFS repository. Ensure your release setup and environment variables are correct.",
        "6": "Systemic grid or pilot failure. Most likely a transient infrastructure error; the system should overcome it automatically.",
    }
)

# job error code and diagnostics fields per component, in the order errors are reported
JOB_ERROR_COMPONENTS = (
    MappingProxyType({"name": "brokerage", "error": "brokerageerrorcode", "diag": "brokerageerrordiag", "title": "Brokerage error"}),
    MappingProxyType({"name": "dataservice", "error": "ddmerrorcode", "diag": "ddmerrordiag", "title": "DDM error"}),
    MappingProxyType({"name": "executor", "error": "exeerrorcode", "diag": "exeerrordiag", "title": "Executable error"}),
    MappingProxyType({"name": "jobdispatcher", "error": "jobdispatchererrorcode", "diag": "jobdispatchererrordiag", "title": "Dispatcher error"}),
    MappingProxyType({"name": "pilot", "error": "piloterrorcode", "diag": "piloterrordiag", "title": "Pilot error"}),
    MappingProxyType({"name": "taskbuffer", "error": "taskbuffererrorcode", "diag": "taskbuffererrordiag", "title": "Task buffer error"}),
    MappingProxyType({"name": "transform", "error": "transexitcode", "diag": None, "title": "Transformation exit code"}),
    MappingProxyType({"name": "supervisor", "error": "superrorcode", "diag": "superrordiag", "title": "Supervisor error"}),
)

JOB_ERROR_CODE_FIELDS = tuple(comp["error"] for comp in JOB_ERROR_COMPONENTS)
JOB_ERROR_DIAG_FIELDS = tuple(comp["diag"] for comp in JOB_ERROR_COMPONENTS if comp["diag"])

JOB_STATES_FINAL = ("finished", "failed", "cancelled", "closed")
JOB_FAIL_STATES = ("failed", "cancelled", "closed")

# job categories, in display order
JOB_CATEGORIES = ("build", "run", "merge")

JOB_SCOUT_TYPES = ("cpuTime", "walltime", "ramCount", "ioIntensity", "outDiskCount")

# Resource plots of jobs (stacked histograms by site). Plots from jobmetrics/pilottiming are not included yet.
JOB_RESOURCE_PLOTS = MappingProxyType(
    {
        "nevents": {"title": "Number of events", "unit": "N events", "states": ("finished",)},
        "maxpss": {"title": "Max PSS", "unit": "MB", "states": ("finished", "failed")},
        "maxpsspercore": {"title": "Max PSS per core", "unit": "MB", "states": ("finished", "failed")},
        "queuetime": {"title": "Time to start", "unit": "s", "states": ("finished", "failed")},
        "walltime": {"title": "Walltime", "unit": "s", "states": ("finished", "failed")},
        "walltimeperevent": {"title": "Walltime per event", "unit": "s", "states": ("finished", "failed")},
        "hs06s": {"title": "HS06s", "unit": "HS06s", "states": ("finished", "failed")},
        "hs06sperevent": {"title": "HS06s per event", "unit": "HS06s", "states": ("finished", "failed")},
        "cputime": {"title": "CPU time", "unit": "s", "states": ("finished", "failed")},
        "cputimeperevent": {"title": "CPU time per event", "unit": "s", "states": ("finished", "failed")},
        "cpuefficiency": {"title": "CPU efficiency", "unit": "%", "states": ("finished", "failed")},
        "walltime_bycpuunit": {"title": "Walltime by CPU type", "unit": "s", "states": ("finished", "failed"), "group_by": "cpuconsumptionunit"},
    }
)
