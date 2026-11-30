"""Job error codes, their categories and descriptions."""

from rest_api.common.utils.cache import cached
from rest_api.job.constants import JOB_ERROR_COMPONENTS
from rest_api.job.models import ErrorDescription


def _positive_int(value) -> int | None:
    try:
        value = int(value)
    except (TypeError, ValueError):
        return None
    return value if value > 0 else None


def job_error_codes(job: dict) -> list[str]:
    """Job's errors as ["component:code", ...]."""
    error_list = []
    for comp in JOB_ERROR_COMPONENTS:
        code = _positive_int(job.get(comp["error"]))
        if code is not None:
            error_list.append(f"{comp['name']}:{code}")

    # remove less important errors if there are others
    for err in ("taskbuffer:300", "dataservice:200", "supervisor:8970"):
        if err in error_list and len(error_list) > 1:
            error_list.remove(err)
    # payload errors: other components' codes only confuse
    for pilot_err in ("pilot:1305", "pilot:1235"):
        if pilot_err in error_list:
            error_list = [pilot_err]
    return error_list


def job_error_category(error_codes: list[str], error_descriptions: dict) -> int:
    """Error category id of a job; 0 if none or ambiguous."""
    if not error_codes:
        return 0
    categories = {error_descriptions.get(err, {}).get("category") or 0 for err in error_codes}
    if len(categories) > 1:
        categories.discard(0)  # uncategorized
    if len(categories) > 1:
        categories.discard(6)  # internal and unknown
    return categories.pop() if len(categories) == 1 else 0


@cached(key="job_error_descriptions", timeout=60 * 60 * 24)
def get_error_descriptions() -> dict[str, dict]:
    """ErrorDescription rows by "component:code", cached for a day."""
    rows = ErrorDescription.objects.values("component", "code", "diagnostics", "description", "category")
    return {f"{d['component']}:{d['code']}": d for d in rows}
