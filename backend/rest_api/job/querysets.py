from django.db.models import Case, F, IntegerField, Q, Value, When
from rest_api.common.utils.filter_engine import QueryFilterEngine
from rest_api.job.constants import JOB_ERROR_CODE_FIELDS, JOB_ERROR_DIAG_FIELDS
from rest_api.job.models import JobBaseModel, JobsActive4, JobsArchived, JobsArchived4, JobsDefined4

# most final table first: a job found in two tables is taken from the first one
JOB_TABLES_MOST_FINAL_FIRST = (JobsArchived, JobsArchived4, JobsActive4, JobsDefined4)
TASK_JOB_FETCH_SIZE = 5000

# columns of the main query, in this order; short values only
TASK_JOB_COLUMNS = (
    "pandaid",
    "jobstatus",
    "jobsubstatus",
    "jobsetid",
    "processingtype",
    "eventservice",
    "specialhandling",
    "computingsite",
    "creationtime",
    "starttime",
    "endtime",
    "statechangetime",
    "modificationtime",
    "actualcorecount",
    "cpuconsumptiontime",
    "cpuconsumptionunit",
    "maxpss",
    "nevents",
    "hs06sec",
    *JOB_ERROR_CODE_FIELDS,
)
# computed in the DB so the long texts are not transferred
TASK_JOB_COMPUTED_FIELDS = {
    "is_build": Case(When(transformation__contains="build", then=Value(1)), default=Value(0), output_field=IntegerField()),
    "is_buildgen": Case(When(transformation__contains="buildGen", then=Value(1)), default=Value(0), output_field=IntegerField()),
    # jobmetrics only for the few scout jobs
    "scout_metrics": Case(When(jobmetrics__contains="scout=", then=F("jobmetrics"))),
}


class JobUnionQuerySet:
    """
    Decides which fields to get from Jobs* tables for better performance
    """

    STANDARD_TASK_FIELDS = (
        "jedi_task__jeditaskid",
        "jedi_task__taskname",
        "jedi_task__status",
        "jedi_task__username",
    )

    STANDARD_JOB_FIELDS = ("pandaid", "jedi_task_id", "jobstatus", "creationtime", "starttime", "endtime", "statechangetime", "computingsite", "produsername")

    @classmethod
    def get_values_list(cls, is_all: bool = False, is_with_task: bool = False):
        """
        Get list of values for queryset to retrieve from DB
        Args:
            is_all: bool - all of available fields
            is_with_task: bool - add standard fields of related tasks

        Returns:
            values_list: list of values for queryset
        """
        if is_all:
            values_list = [f.name for f in JobBaseModel._meta.concrete_fields if not f.is_relation]
        else:
            values_list = list(cls.STANDARD_JOB_FIELDS)
        if is_with_task:
            values_list.extend(list(cls.STANDARD_TASK_FIELDS))
        return values_list


class JobFilterFilter(QueryFilterEngine):
    """Job-specific filtering rules."""

    @classmethod
    def _get_extra_supported_params(cls) -> set:
        return {"type"}

    @classmethod
    def _get_custom_filters(cls, model, params: dict) -> Q:
        q = Q()
        applied = {}
        ignored = {}
        if "type" in params:
            val = params.pop("type")
            matched_q = None
            match val:
                case "analy":
                    matched_q = Q(prodsourcelabel="user")
                case "prod":
                    matched_q = Q(prodsourcelabel="managed")
                case "test":
                    matched_q = Q(prodsourcelabel="test")

            # Single tracking check after matching
            if matched_q:
                q &= matched_q
                applied["type"] = val
            else:
                ignored["type"] = val
        return q, applied, ignored


def iter_task_jobs(jeditaskid: int):
    """Jobs of a task as dicts, streamed table by table, most final table first."""
    for model in JOB_TABLES_MOST_FINAL_FIRST:
        queryset = model.objects.filter(jedi_task_id=jeditaskid).annotate(**TASK_JOB_COMPUTED_FIELDS).values(*TASK_JOB_COLUMNS, *TASK_JOB_COMPUTED_FIELDS)
        yield from queryset.iterator(chunk_size=TASK_JOB_FETCH_SIZE)


def fetch_error_diagnostics(pandaids: list[int]) -> dict[int, dict]:
    """Diagnostic texts of a few jobs by pandaid; a job found in several tables is taken from the most final one."""
    diagnostics = {}
    if not pandaids:
        return diagnostics
    for model in JOB_TABLES_MOST_FINAL_FIRST:
        for row in model.objects.filter(pandaid__in=pandaids).values("pandaid", *JOB_ERROR_DIAG_FIELDS):
            diagnostics.setdefault(row.pop("pandaid"), row)
    return diagnostics
