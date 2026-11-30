import json
from datetime import datetime, timedelta

from django.contrib.auth import get_user_model
from django.test import SimpleTestCase
from django.urls import reverse
from rest_api.job.constants import JOB_ERROR_DIAG_FIELDS
from rest_api.job.models import JobsArchived4
from rest_api.job.querysets import JOB_TABLES_MOST_FINAL_FIRST, TASK_JOB_COLUMNS
from rest_api.job.utils.errors import job_error_category, job_error_codes
from rest_api.job.utils.retries import RetryRules
from rest_api.job.utils.utils import is_event_service, job_category, job_plot_values, parse_scout_types
from rest_framework import status
from rest_framework.test import APISimpleTestCase

User = get_user_model()


class JobListTests(APISimpleTestCase):
    databases = {"default"}

    @classmethod
    def setUpClass(cls):
        # query the BP to get a ids of objects to test views of single objects like /job/<pandaid>/, /task/<taskid>/ etc
        cls.test_data = {
            "pandaid": None,
            "jeditaskid": None,
            "lfn": None,
            "produsername": None,
            "computingsite": None,
        }
        # get last job
        job = JobsArchived4.objects.order_by("-pandaid").first()
        if job:
            cls.test_data["pandaid"] = job.pandaid if job.pandaid is not None else 0
            cls.test_data["jeditaskid"] = job.jedi_task_id if job.jedi_task_id is not None else 0
            cls.test_data["computingsite"] = job.computingsite if job.computingsite is not None else ""
            cls.test_data["produsername"] = job.produsername if job.produsername is not None else ""
        print("[JobListTests] Test data for views:", cls.test_data)

    def setUp(self):
        """Get the last task from existing database and force auth for client."""
        self.url = reverse("job-list", kwargs={"version": "v1"})
        # force authentication on the DRF test client with testuser
        self.user, _ = User.objects.get_or_create(username="testuser")
        self.client.force_authenticate(user=self.user)

    def test_unknown_parameter_raises_400(self):
        """Typo Check: Passing unknown query params should fail with HTTP 400."""
        response = self.client.get(self.url, {"invalid_param": "test"})
        self.assertEqual(response.status_code, status.HTTP_400_BAD_REQUEST)
        self.assertIn("unknown_params", response.data)

    def test_indexed_param_bypasses_time_fallback(self):
        """Indexed Search: Searching by jeditaskid shouldn't enforce default 12h time limit."""
        response = self.client.get(self.url, {"jedi_task_id": self.test_data["jeditaskid"], "hours": 12})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("X-Applied-Filters", response)
        applied_filters = json.loads(response["X-Applied-Filters"])
        self.assertIn("jedi_task_id", applied_filters)
        ignored_filters = json.loads(response["X-Ignored-Filters"])
        self.assertDictEqual(ignored_filters, {})

    def test_unindexed_param_triggers_time_fallback(self):
        """Unindexed Search: Querying without indexed fields falls back to time limit."""
        response = self.client.get(self.url, {"computingsite": self.test_data["computingsite"]})
        self.assertEqual(response.status_code, status.HTTP_200_OK)
        self.assertIn("X-Applied-Filters", response)
        applied_filters = json.loads(response["X-Applied-Filters"])
        self.assertIn("default_hours", applied_filters)


def make_job(pandaid, **kwargs):
    job = {
        "pandaid": pandaid,
        "jobstatus": "finished",
        "jobsubstatus": None,
        "jobsetid": None,
        "processingtype": "reco",
        "eventservice": None,
        "specialhandling": None,
        "is_build": 0,
        "is_buildgen": 0,
    }
    job.update(kwargs)
    return job


class RetryRulesTests(SimpleTestCase):
    """Dropping of previous job attempts."""

    def test_simple_retry_drops_old_attempt_only(self):
        rules = RetryRules([(1, 2, "retry")], task_status="running")
        self.assertTrue(rules.is_dropped(make_job(1, jobstatus="failed")))
        self.assertFalse(rules.is_dropped(make_job(2)))

    def test_jobset_retry_drops_jobs_of_old_jobset(self):
        rules = RetryRules([(100, 200, "jobset_retry")], task_status="running")
        self.assertTrue(rules.is_dropped(make_job(1, jobsetid=100)))
        self.assertFalse(rules.is_dropped(make_job(2, jobsetid=200)))

    def test_jobset_cloning_drops_failed_clones_only(self):
        rules = RetryRules([(100, 5, "jobset_id")], task_status="running")
        self.assertTrue(rules.is_dropped(make_job(4, jobsetid=100, jobstatus="closed")))
        self.assertFalse(rules.is_dropped(make_job(5, jobsetid=100, jobstatus="closed")), "the chosen clone is kept")
        self.assertFalse(rules.is_dropped(make_job(6, jobsetid=100, jobstatus="finished")))

    def test_merge_chain_below_retried_run_job_is_dropped(self):
        # run 1 -> merge 2 -> merge 3, then run 1 retried as 4
        rules = RetryRules([(1, 2, "merge"), (2, 3, "merge"), (1, 4, "retry")], task_status="running")
        self.assertTrue(rules.is_dropped(make_job(2, processingtype="pmerge")))
        self.assertTrue(rules.is_dropped(make_job(3, processingtype="pmerge")))
        self.assertFalse(rules.is_dropped(make_job(4)))

    def test_failed_merge_with_new_merge_is_dropped(self):
        rules = RetryRules([(10, 11, "merge")], task_status="running")
        self.assertTrue(rules.is_dropped(make_job(10, processingtype="pmerge", jobstatus="failed")))
        self.assertFalse(rules.is_dropped(make_job(10, processingtype="pmerge", jobstatus="finished")))

    def test_last_relation_of_a_job_wins(self):
        # only the relation with the highest newpandaid counts
        rules = RetryRules([(1, 2, "retry"), (1, 3, "merge")], task_status="running")
        self.assertFalse(rules.is_dropped(make_job(1, jobstatus="failed")))

    def test_event_service_rules(self):
        rules = RetryRules([(1, 2, "retry")], task_status="running")
        es = {"eventservice": 1, "specialhandling": "eventservice"}
        self.assertTrue(rules.is_dropped(make_job(1, jobstatus="failed", **es)))
        self.assertFalse(rules.is_dropped(make_job(1, jobstatus="finished", **es)), "finished ES jobs are kept")
        self.assertTrue(rules.is_dropped(make_job(7, jobstatus="closed", jobsubstatus="es_unused", **es)))

    def test_failed_build_jobs_of_done_task(self):
        job = make_job(1, jobstatus="failed", is_build=1, is_buildgen=1)
        self.assertTrue(RetryRules([], task_status="done").is_dropped(job))
        self.assertFalse(RetryRules([], task_status="running").is_dropped(job))


class JobAttributeTests(SimpleTestCase):
    def test_event_service(self):
        self.assertTrue(is_event_service({"eventservice": 1, "specialhandling": "eventservice"}))
        self.assertFalse(is_event_service({"eventservice": 1, "specialhandling": "eventservice,sc:1"}))
        self.assertFalse(is_event_service({"eventservice": None, "specialhandling": "eventservice"}))

    def test_job_category(self):
        self.assertEqual(job_category(make_job(1, is_build=1, processingtype="pmerge")), "build")
        self.assertEqual(job_category(make_job(1, processingtype="pmerge")), "merge")
        self.assertEqual(job_category(make_job(1, eventservice=2)), "merge")
        self.assertEqual(job_category(make_job(1)), "run")

    def test_plot_values(self):
        start = datetime(2026, 1, 1)
        job = make_job(
            1,
            creationtime=start,
            starttime=start + timedelta(seconds=60),
            endtime=start + timedelta(seconds=1060),
            actualcorecount=8,
            cpuconsumptiontime=4000,
            maxpss=2048,
            nevents=100,
            hs06sec=None,
            cpuconsumptionunit="Intel",
        )
        values = job_plot_values(job, now=start + timedelta(days=1))
        self.assertEqual(values["queuetime"], 60)
        self.assertEqual(values["walltime"], 1000)
        self.assertEqual(values["walltimeperevent"], 10)
        self.assertEqual(values["cpuefficiency"], 50)
        self.assertEqual(values["maxpss"], 2)
        self.assertEqual(values["maxpsspercore"], 0.25)
        self.assertNotIn("hs06s", values)

    def test_scout_types(self):
        self.assertEqual(parse_scout_types("coreCount=8 scout=cpuTime,ramCount nEvents=10 walltime=5"), ["cpuTime", "ramCount"])
        self.assertEqual(parse_scout_types("nEvents=10"), [])
        self.assertEqual(parse_scout_types(None), [])


class JobErrorTests(SimpleTestCase):
    def test_error_codes(self):
        self.assertEqual(job_error_codes({"piloterrorcode": 1099, "exeerrorcode": 0, "transexitcode": "65"}), ["pilot:1099", "transform:65"])
        self.assertEqual(job_error_codes({"taskbuffererrorcode": 300, "exeerrorcode": 5}), ["executor:5"])
        self.assertEqual(job_error_codes({"taskbuffererrorcode": 300}), ["taskbuffer:300"])
        self.assertEqual(job_error_codes({"piloterrorcode": 1305, "exeerrorcode": 5}), ["pilot:1305"])
        self.assertEqual(job_error_codes({"transexitcode": "NULL"}), [])

    def test_error_category(self):
        descriptions = {"pilot:1": {"category": 3}, "executor:2": {"category": 6}, "executor:3": {"category": 2}}
        self.assertEqual(job_error_category([], descriptions), 0)
        self.assertEqual(job_error_category(["pilot:1", "executor:2"], descriptions), 3, "unknown (6) is dropped if others")
        self.assertEqual(job_error_category(["pilot:1", "executor:3"], descriptions), 0, "ambiguous -> uncategorized")
        self.assertEqual(job_error_category(["pilot:99"], descriptions), 0)


class JobModelFieldsTests(SimpleTestCase):
    def test_fields_used_by_task_job_summary_exist(self):
        for model in JOB_TABLES_MOST_FINAL_FIRST:
            for name in (*TASK_JOB_COLUMNS, *JOB_ERROR_DIAG_FIELDS, "transformation", "jobmetrics"):
                with self.subTest(model=model.__name__, field=name):
                    model._meta.get_field(name)
