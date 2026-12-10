"""Retry history of a task's jobs and the rules to keep only the last attempt of each job."""

from collections import defaultdict

from django.db.models import F
from rest_api.job.constants import JOB_FAIL_STATES
from rest_api.job.models import JediJobRetryHistory
from rest_api.job.utils.utils import is_event_service


def fetch_retries(jeditaskid: int) -> list[tuple]:
    """(oldpandaid, newpandaid, relationtype) of the task's retry history, ordered by newpandaid."""
    return list(
        JediJobRetryHistory.objects.filter(jeditaskid=jeditaskid)
        .exclude(oldpandaid=F("newpandaid"))
        .order_by("newpandaid")
        .values_list("oldpandaid", "newpandaid", "relationtype")
    )


class RetryRules:
    """
    Decides if a job is a previous attempt to be dropped.

    Relations in jedi_job_retry_history:
        retry        - simple retry (old run job -> new run job)
        jobset_id    - job cloning (old jobset -> new jobs)
        jobset_retry - retry of a whole jobset
        merge        - retry of a merge job and run -> merge relation
    The decision for a job depends only on the job itself and the retry history, so jobs can be checked one by one.
    """

    def __init__(self, retries: list[tuple], task_status: str | None):
        """
        Args:
            retries: (oldpandaid, newpandaid, relationtype) rows ordered by newpandaid
            task_status: status of the task
        """
        self.task_status = task_status
        # one relation per oldpandaid, the last one by newpandaid wins
        self.last_relation: dict[int, tuple[int, str]] = {}
        merge_parents: dict[int, list[int]] = defaultdict(list)
        merge_children: dict[int, list[int]] = defaultdict(list)
        retried_roots = set()
        for oldpandaid, newpandaid, relationtype in retries:
            self.last_relation[oldpandaid] = (newpandaid, relationtype)
            if relationtype == "merge":
                merge_children[oldpandaid].append(newpandaid)
                merge_parents[newpandaid].append(oldpandaid)
            if relationtype == "retry":
                retried_roots.add(oldpandaid)
        self.merge_parents = merge_parents

        # merge jobs below a run job that was retried itself, any depth: the whole branch is dropped
        self.retried_merge_chain = set()
        for root in retried_roots:
            stack = [root]
            while stack:
                for child in merge_children.get(stack.pop(), []):
                    if child not in self.retried_merge_chain:
                        self.retried_merge_chain.add(child)
                        stack.append(child)

    def _relation_type(self, pandaid) -> str | None:
        relation = self.last_relation.get(pandaid)
        return relation[1] if relation else None

    def is_dropped(self, job: dict) -> bool:
        pandaid = job["pandaid"]
        status = job["jobstatus"]
        relation_type = self._relation_type(pandaid)
        jobset_relation = self.last_relation.get(job.get("jobsetid"))

        # unsuccessful build jobs of done tasks
        if self.task_status == "done" and status in JOB_FAIL_STATES and job.get("is_buildgen"):
            return True

        if not is_event_service(job):
            if relation_type == "retry":
                return True
            if jobset_relation:
                new_pandaid, jobset_relation_type = jobset_relation
                if jobset_relation_type == "jobset_retry":
                    return True
                if jobset_relation_type == "jobset_id" and pandaid != new_pandaid and status in JOB_FAIL_STATES:
                    return True
            if job.get("processingtype") == "pmerge":
                if any(self._relation_type(parent) == "retry" for parent in self.merge_parents.get(pandaid, [])):
                    return True
                if relation_type == "merge" and status in JOB_FAIL_STATES:
                    return True
                if pandaid in self.retried_merge_chain:
                    return True
            return False

        if relation_type == "retry" and status not in ("finished", "merging"):
            return True
        if jobset_relation and jobset_relation[1] == "jobset_retry":
            return True
        return status == "closed" and job.get("jobsubstatus") in ("es_unused", "es_inaction")
