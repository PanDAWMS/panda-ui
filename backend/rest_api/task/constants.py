"""
Task constants
"""

# task states in which its jobs do not change anymore
TASK_STATES_FINAL = ("done", "finished", "failed", "broken", "aborted")

# job summary of a task
JOB_SUMMARY_MODES = ("drop", "nodrop")  # drop: only the last attempt of each job, nodrop: all attempts
JOB_SUMMARY_N_TOP_ERROR_CODES = 3
JOB_SUMMARY_N_TOP_ERROR_SITES = 3
JOB_SUMMARY_CACHE_TIMEOUT_FINAL_TASK = 60 * 60 * 24
JOB_SUMMARY_CACHE_TIMEOUT_ACTIVE_TASK = 60 * 10
